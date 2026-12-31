import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const API_BASE_URL = "https://api.mamisum.com";

/* 🎨 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  warning: "#F59E0B",
  success: "#22C55E",
  danger: "#DC2626",
  border: "#E5E7EB",
};

/* TYPES */
type Shop = {
  id: string;
  shopName: string;
};

type OrderItem = {
  productId: string;
  itemName: string;
  quantity: number;
  unit: string;
  price: string;
  deliveryStatus?: string; // API may omit this; fall back to orderStatus
};

type Order = {
  id: string;
  orderNo: string;
  orderStatus: string;
  totalBillAmount: string;
  createdAt: string;
  items?: OrderItem[];
  isPreOrder?: boolean;
  preOrderDate?: string;
};

const normalizeStatus = (value?: string | null) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");

const getItemStatus = (item: OrderItem, order?: Order) =>
  item.deliveryStatus?.trim() || order?.orderStatus?.trim() || "Pending";

const isStatus = (item: OrderItem, order: Order, status: string) =>
  normalizeStatus(getItemStatus(item, order)) === normalizeStatus(status);

export default function AdminOrder() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const onBackPress = () => {
        router.replace("/sellerhome/sellerhome"); // ✅ always go Home
        return true; // ⛔ block default back behavior
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress,
      );

      return () => subscription.remove();
    }, [router]),
  );

  const [token, setToken] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [showBranchPopup, setShowBranchPopup] = useState(false);
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
  const [activeFilter, setActiveFilter] = useState("ALL");

  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [rejectionOrderId, setRejectionOrderId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  /* 🔐 SESSION */
  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      try {
        const t = await AsyncStorage.getItem("token");
        if (!mounted) return;

        if (!t) {
          router.replace("/common/login");
          return;
        }

        setToken(t);
        await fetchShopProfiles(t);
      } catch (error) {
        console.log("Session loading error:", error);
        Alert.alert("Error", "Unable to load your session. Please try again.");
      }
    };

    loadSession();

    return () => {
      mounted = false;
    };
  }, [router]);
  const onRefresh = async () => {
    if (!selectedShopId || !token) return;

    try {
      setRefreshing(true);

      // fetchOrders already sorts latest-first ✅
      await fetchOrders(selectedShopId, token);
    } catch (e) {
      console.log("Refresh error", e);
    } finally {
      setRefreshing(false);
    }
  };

  /* 🏪 FETCH SHOPS */
  const fetchShopProfiles = async (authToken: string) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (!res.ok) {
        Alert.alert("Error", "Failed to load branches");
        return;
      }

      const list: Shop[] = await res.json();
      setShops(list);

      if (list.length === 1) {
        setSelectedShopId(list[0].id);
        fetchOrders(list[0].id, authToken);
      } else if (list.length > 1) {
        setShowBranchPopup(true);
      } else {
        setOrders([]);
        setFilteredOrders([]);
        setSelectedShopId(null);
      }
    } catch (error) {
      console.log("Fetch shop profiles error:", error);
      Alert.alert("Error", "Unable to load shop details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  /* 📦 FETCH ORDERS */
  const fetchOrders = async (shopId: string, authToken?: string) => {
    try {
      setLoading(true);
      setShowBranchPopup(false);
      setSelectedShopId(shopId);

      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${shopId}`,
        { headers: { Authorization: `Bearer ${authToken || token}` } },
      );

      if (!res.ok) {
        Alert.alert("Error", "Failed to load orders");
        return;
      }

      const payload: unknown = await res.json();
      const list: Order[] = Array.isArray(payload) ? (payload as Order[]) : [];

      // Latest orders first; invalid/missing dates are placed at the end.
      const sorted = [...list].sort((a, b) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        return (
          (Number.isFinite(dateB) ? dateB : 0) -
          (Number.isFinite(dateA) ? dateA : 0)
        );
      });

      setOrders(sorted);
      setFilteredOrders(sorted);
    } catch (error) {
      console.log("Fetch orders error:", error);
      Alert.alert("Error", "Unable to load orders. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = (type: string) => {
    setActiveFilter(type);

    let result = [...orders];

    switch (type) {
      case "PENDING":
        result = orders.filter(
          (o) =>
            (o.items ?? []).some((i) => isStatus(i, o, "pending")) ||
            (!o.items?.length && normalizeStatus(o.orderStatus) === "pending"),
        );
        break;

      case "INPROGRESS":
        result = orders.filter(
          (o) =>
            (o.items ?? []).some((i) => isStatus(i, o, "inprogress")) ||
            (!o.items?.length &&
              normalizeStatus(o.orderStatus) === "inprogress"),
        );
        break;

      case "READY":
        result = orders.filter(
          (o) =>
            (o.items ?? []).some((i) => isStatus(i, o, "ready")) ||
            (!o.items?.length && normalizeStatus(o.orderStatus) === "ready"),
        );
        break;

      case "DELIVERED":
        result = orders.filter(
          (o) =>
            (o.items ?? []).some((i) => isStatus(i, o, "delivered")) ||
            (!o.items?.length &&
              normalizeStatus(o.orderStatus) === "delivered"),
        );
        break;

      case "CANCEL":
        result = orders.filter(
          (o) =>
            (o.items ?? []).some((i) =>
              ["cancel", "cancelled", "canceled", "rejected"].includes(
                normalizeStatus(getItemStatus(i, o)),
              ),
            ) ||
            (!o.items?.length &&
              ["cancel", "cancelled", "canceled", "rejected"].includes(
                normalizeStatus(o.orderStatus),
              )),
        );
        break;

      case "AMOUNT_HIGH":
        result = [...orders].sort(
          (a, b) =>
            Number(b.totalBillAmount || 0) - Number(a.totalBillAmount || 0),
        );
        break;

      case "AMOUNT_LOW":
        result = [...orders].sort(
          (a, b) =>
            Number(a.totalBillAmount || 0) - Number(b.totalBillAmount || 0),
        );
        break;

      default:
        result = orders;
    }

    setFilteredOrders(result);
    setShowFilterModal(false);
  };

  const FilterItem = ({
    label,
    onPress,
  }: {
    label: string;
    onPress: () => void;
  }) => (
    <TouchableOpacity style={{ paddingVertical: 12 }} onPress={onPress}>
      <Text style={{ fontSize: 15, fontWeight: "700", color: COLORS.textDark }}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  /* 🔄 UPDATE STATUS */
  const updateItemStatus = async (
    orderId: string,
    productId: string,
    newStatus: string,
  ) => {
    if (!token || !selectedShopId) return;

    try {
      setUpdatingItemId(productId);

      // This screen changes one order item's delivery status. The Swagger route
      // accepts a single {id}; pass the item's productId, not orderId/productId.
      const targetId = String(productId || "").trim();
      if (!targetId) {
        Alert.alert("Unable to update", "This order item has no product ID.");
        return;
      }

      const url = `${API_BASE_URL}/api/Order/delivery-status/${encodeURIComponent(targetId)}`;
      console.log("PATCH delivery status", {
        orderId,
        productId: targetId,
        newStatus,
        url,
      });

      const res = await fetch(url, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        // Swagger request body schema is a JSON string.
        body: JSON.stringify(newStatus),
      });

      const responseText = await res.text().catch(() => "");
      if (!res.ok) {
        console.log("Delivery status update failed:", res.status, responseText);
        Alert.alert(
          "Status update failed",
          responseText ||
            `The server returned HTTP ${res.status}. Verify whether the API {id} expects productId or orderId.`,
        );
        return;
      }

      Alert.alert("Success", `Item status changed to ${newStatus}.`);
      // Refresh from backend so the displayed status matches the server.
      await fetchOrders(selectedShopId, token);
    } catch (error) {
      console.log("Delivery status update error:", error);
      Alert.alert("Error", "Unable to update order status. Please try again.");
    } finally {
      setUpdatingItemId(null);
    }
  };

  const sendPreOrderResponse = async (
    orderId: string,
    status: string,
    message: string,
  ) => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/api/Order/respond-preorder/${orderId}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status,
            message,
            audioUrl: "",
          }),
        },
      );

      if (!res.ok) {
        Alert.alert("Error", "Failed to send response");
        return;
      }

      Alert.alert("Success", `Pre-order ${status.toLowerCase()}`);
      if (selectedShopId) fetchOrders(selectedShopId);
    } catch (e) {
      Alert.alert("Error", "Action failed");
    } finally {
      setLoading(false);
      setShowRejectionModal(false);
      setRejectionReason("");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.push("/sellerhome/sellerhome")}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Orders</Text>

        <View style={{ flexDirection: "row", gap: 14 }}>
          <TouchableOpacity onPress={() => setShowBranchPopup(true)}>
            <MaterialCommunityIcons
              name="storefront-outline"
              size={22}
              color="#FFF"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* ORDER LIST */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            <View style={styles.overviewRow}>
              <View style={[styles.overviewCard, styles.overviewPrimary]}>
                <Text style={styles.overviewLabel}>Total orders</Text>
                <Text style={styles.overviewValue}>{orders.length}</Text>
                <MaterialCommunityIcons
                  name="clipboard-list-outline"
                  size={19}
                  color={COLORS.primary}
                />
              </View>
              <View style={styles.overviewCard}>
                <Text style={styles.overviewLabel}>Pending</Text>
                <Text style={styles.overviewValue}>
                  {
                    orders.filter(
                      (o) =>
                        (o.items ?? []).some((i) =>
                          isStatus(i, o, "pending"),
                        ) ||
                        (!o.items?.length &&
                          normalizeStatus(o.orderStatus) === "pending"),
                    ).length
                  }
                </Text>
                <MaterialCommunityIcons
                  name="clock-outline"
                  size={19}
                  color={COLORS.warning}
                />
              </View>
              <View style={styles.overviewCard}>
                <Text style={styles.overviewLabel}>Delivered</Text>
                <Text style={styles.overviewValue}>
                  {
                    orders.filter((o) =>
                      o.items?.length
                        ? o.items.every((i) => isStatus(i, o, "delivered"))
                        : normalizeStatus(o.orderStatus) === "delivered",
                    ).length
                  }
                </Text>
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={19}
                  color={COLORS.success}
                />
              </View>
            </View>
            <View style={styles.listHeadingRow}>
              <View>
                <Text style={styles.sectionTitle}>Recent orders</Text>
                <Text style={styles.sectionSubtitle}>
                  {filteredOrders.length}{" "}
                  {filteredOrders.length === 1 ? "order" : "orders"} shown
                </Text>
              </View>
              <TouchableOpacity
                style={styles.sortButton}
                onPress={() => setShowFilterModal(true)}
              >
                <MaterialCommunityIcons
                  name="tune-variant"
                  size={16}
                  color={COLORS.primary}
                />
                <Text style={styles.sortButtonText}>Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={36}
                color="#9CA3AF"
              />
              <Text style={styles.emptyTitle}>No orders found</Text>
              <Text style={styles.emptySubtitle}>
                New orders will appear here automatically.
              </Text>
            </View>
          ) : (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.emptySubtitle}>Loading orders...</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const isNew = isNewOrder(item.createdAt);

          return (
            <View
              style={[
                styles.orderCard,
                isNew && styles.newOrderCard, // 🟢 highlight
              ]}
            >
              {/* HEADER ROW */}
              <View style={styles.row}>
                <Text style={styles.orderNo}>{item.orderNo}</Text>

                {/* NEW BADGE */}
                {isNew && (
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>NEW</Text>
                  </View>
                )}
              </View>

              {/* ITEMS */}
              <View style={styles.itemsContainer}>
                {item.items?.map((p, index) => (
                  <View key={`${p.productId}-${index}`} style={styles.itemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemName}>
                        {(() => {
                          const qty = Number(p.quantity);
                          const unit = (p.unit || "").toLowerCase();

                          if (unit === "g" && qty >= 1000) {
                            return `${p.itemName} × ${(qty / 1000).toFixed(2)} kg`;
                          }

                          return `${p.itemName} × ${qty} ${p.unit}`;
                        })()}
                      </Text>
                      <Text style={styles.itemPrice}>
                        ₹{Number(p.price ?? 0).toFixed(2)}
                      </Text>
                    </View>

                    <ItemStatusChip
                      status={getItemStatus(p, item)}
                      loading={updatingItemId === p.productId}
                      onChange={(next) =>
                        updateItemStatus(item.id, p.productId, next)
                      }
                    />
                  </View>
                ))}
              </View>

              {/* TOTAL */}
              <View style={styles.totalRow}>
                <Text style={styles.amountLabel}>Total</Text>
                <Text style={styles.amount}>₹ {item.totalBillAmount}</Text>
              </View>

              {/* PRE-ORDER ACTIONS */}
              {item.isPreOrder && item.orderStatus === "Pending" && (
                <View style={styles.preOrderActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.acceptBtn]}
                    onPress={() =>
                      sendPreOrderResponse(item.id, "Accepted", "Accepted")
                    }
                  >
                    <MaterialCommunityIcons
                      name="check"
                      size={16}
                      color="#FFF"
                    />
                    <Text
                      style={{
                        color: "#FFF",
                        fontWeight: "700",
                        marginLeft: 4,
                      }}
                    >
                      Accept
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.rejectBtn]}
                    onPress={() => {
                      setRejectionOrderId(item.id);
                      setShowRejectionModal(true);
                    }}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={16}
                      color="#FFF"
                    />
                    <Text
                      style={{
                        color: "#FFF",
                        fontWeight: "700",
                        marginLeft: 4,
                      }}
                    >
                      Reject
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* RELATIVE TIME */}
              <Text style={styles.date}>{getRelativeTime(item.createdAt)}</Text>
            </View>
          );
        }}
      />

      {/* 🏪 BRANCH MODAL */}
      <Modal visible={showBranchPopup} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>Select Branch</Text>

            <FlatList
              data={shops}
              keyExtractor={(i) => i.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.branchItem,
                    selectedShopId === item.id && {
                      backgroundColor: COLORS.bg,
                    },
                  ]}
                  onPress={() => fetchOrders(item.id)}
                >
                  <Text style={styles.branchText}>{item.shopName}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* FILTER MODAL */}
      <Modal visible={showFilterModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>Filter Orders</Text>

            <FilterItem label="All Orders" onPress={() => applyFilter("ALL")} />
            <FilterItem
              label="Pending"
              onPress={() => applyFilter("PENDING")}
            />
            <FilterItem
              label="In Progress"
              onPress={() => applyFilter("INPROGRESS")}
            />
            <FilterItem label="Ready" onPress={() => applyFilter("READY")} />
            <FilterItem
              label="Delivered"
              onPress={() => applyFilter("DELIVERED")}
            />
            <FilterItem
              label="Cancelled"
              onPress={() => applyFilter("CANCEL")}
            />

            <View
              style={{
                height: 1,
                backgroundColor: COLORS.border,
                marginVertical: 10,
              }}
            />

            <FilterItem
              label="Amount: High → Low"
              onPress={() => applyFilter("AMOUNT_HIGH")}
            />
            <FilterItem
              label="Amount: Low → High"
              onPress={() => applyFilter("AMOUNT_LOW")}
            />

            <TouchableOpacity onPress={() => setShowFilterModal(false)}>
              <Text style={styles.closeBtn}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* REJECTION MODAL */}
      <Modal visible={showRejectionModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>Reject Pre-Order</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 8,
                padding: 10,
                minHeight: 80,
                textAlignVertical: "top",
                marginBottom: 12,
              }}
              placeholder="Enter reason for rejection"
              value={rejectionReason}
              onChangeText={setRejectionReason}
              multiline
            />
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <TouchableOpacity onPress={() => setShowRejectionModal(false)}>
                <Text style={styles.closeBtn}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (rejectionOrderId) {
                    sendPreOrderResponse(
                      rejectionOrderId,
                      "Rejected",
                      rejectionReason,
                    );
                  }
                }}
              >
                <Text style={[styles.closeBtn, { color: COLORS.danger }]}>
                  REJECT
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const ItemStatusChip = ({
  status,
  loading,
  onChange,
}: {
  status: string;
  loading?: boolean;
  onChange?: (s: string) => void;
}) => {
  const s = normalizeStatus(status || "Pending");

  const STATUS_FLOW: Record<
    string,
    { label: string; bg: string; next?: string[] }
  > = {
    pending: {
      label: "Pending",
      bg: "#F59E0B",
      next: ["inprogress", "cancel"],
    },
    inprogress: {
      label: "In Progress",
      bg: "#2563EB",
      next: ["ready", "cancel"],
    },
    ready: { label: "Ready", bg: "#8B5CF6", next: ["delivered"] },
    delivered: { label: "Delivered", bg: "#22C55E" },
    cancel: { label: "Cancelled", bg: "#DC2626" },
    cancelled: { label: "Cancelled", bg: "#DC2626" },
    canceled: { label: "Cancelled", bg: "#DC2626" },
    rejected: { label: "Rejected", bg: "#DC2626" },
  };

  const current = STATUS_FLOW[s] ?? {
    label: status?.trim() || "Pending",
    bg: "#D97706",
    next: ["inprogress", "cancel"],
  };

  const openPicker = () => {
    if (!current.next || !onChange) return;

    Alert.alert(
      "Update Item Status",
      "Choose next status",
      current.next.map((n) => ({
        text: n.toUpperCase(),
        onPress: () => onChange(n),
      })),
    );
  };

  return (
    <TouchableOpacity onPress={openPicker} disabled={!current.next || loading}>
      <View style={[styles.itemChip, { backgroundColor: current.bg }]}>
        {loading ? (
          <ActivityIndicator size="small" color="#FFF" />
        ) : (
          <Text style={styles.itemChipText}>{current.label}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};
/* ⏱ RELATIVE TIME */
const getRelativeTime = (dateString: string) => {
  const timestamp = new Date(dateString || "").getTime();
  if (!Number.isFinite(timestamp)) return "Recently";

  const diff = Math.max(0, Date.now() - timestamp);

  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;

  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;

  const days = Math.floor(hrs / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
};

/* 🟢 NEW ORDER CHECK (10 mins) */
const isNewOrder = (createdAt: string) => {
  const timestamp = new Date(createdAt || "").getTime();
  return (
    Number.isFinite(timestamp) &&
    Date.now() - timestamp >= 0 &&
    Date.now() - timestamp < 10 * 60 * 1000
  );
};

/* 🏷 STATUS CHIP */
const StatusChip = ({
  status,
  loading,
  onChange,
}: {
  status: string;
  loading?: boolean;
  onChange?: (s: string) => void;
}) => {
  const s = normalizeStatus(status || "Pending");

  const STATUS_MAP: Record<
    string,
    { label: string; bg: string; next?: string[] }
  > = {
    pending: {
      label: "Pending",
      bg: COLORS.warning,
      next: ["inprogress", "cancel"],
    },
    inprogress: {
      label: "In Progress",
      bg: "#2563EB",
      next: ["ready", "cancel"],
    },
    ready: {
      label: "Ready",
      bg: "#8B5CF6",
      next: ["delivered"],
    },
    delivered: {
      label: "Delivered",
      bg: COLORS.success,
    },
    cancel: {
      label: "Cancelled",
      bg: COLORS.danger,
    },
    cancelled: { label: "Cancelled", bg: COLORS.danger },
    canceled: { label: "Cancelled", bg: COLORS.danger },
    rejected: { label: "Rejected", bg: COLORS.danger },
  };

  const current = STATUS_MAP[s] ?? {
    label: status?.trim() || "Pending",
    bg: COLORS.warning,
    next: ["inprogress", "cancel"],
  };

  const openStatusPicker = () => {
    if (!current.next || !onChange) return;

    Alert.alert(
      "Update Status",
      "Select next status",
      current.next.map((n) => ({
        text: n.toUpperCase(),
        onPress: () => onChange(n),
      })),
    );
  };

  return (
    <TouchableOpacity
      onPress={openStatusPicker}
      disabled={!current.next || loading}
      activeOpacity={0.7}
    >
      <View style={[styles.chip, { backgroundColor: current.bg }]}>
        {loading ? (
          <>
            <ActivityIndicator size="small" color="#FFF" />
            <Text style={[styles.chipText, { marginLeft: 6 }]}>Updating…</Text>
          </>
        ) : (
          <Text style={styles.chipText}>{current.label}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F8F6" },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 30,
    flexGrow: 1,
  },
  overviewRow: { flexDirection: "row", gap: 9, marginBottom: 20 },
  overviewCard: {
    flex: 1,
    minHeight: 86,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: "#E8EEE9",
    justifyContent: "space-between",
  },
  overviewPrimary: { backgroundColor: "#EFF8F0", borderColor: "#D5EAD8" },
  overviewLabel: { color: "#6B7C70", fontSize: 10, fontWeight: "700" },
  overviewValue: { color: "#173B25", fontSize: 22, fontWeight: "900" },
  listHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: "900", color: "#173B25" },
  sectionSubtitle: { fontSize: 11, color: "#829187", marginTop: 2 },
  sortButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#D7E7DA",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sortButtonText: { color: COLORS.primary, fontSize: 12, fontWeight: "800" },
  emptyState: {
    alignItems: "center",
    paddingTop: 54,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    marginTop: 10,
    color: "#33483A",
    fontSize: 15,
    fontWeight: "800",
  },
  emptySubtitle: {
    marginTop: 5,
    color: "#89958D",
    fontSize: 12,
    textAlign: "center",
  },
  loadingState: { paddingVertical: 36, alignItems: "center", gap: 8 },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 19,
    fontWeight: "900",
  },

  orderCard: {
    backgroundColor: COLORS.card,
    padding: 13,
    borderRadius: 16,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: "#E8EEE9",
    shadowColor: "#163D25",
    shadowOpacity: 0.045,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  orderNo: {
    fontWeight: "900",
    fontSize: 14,
    color: COLORS.textDark,
  },

  preOrderActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    gap: 10,
  },

  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 8,
  },

  acceptBtn: {
    backgroundColor: COLORS.success,
  },

  rejectBtn: {
    backgroundColor: COLORS.danger,
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },

  chipText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
  },

  empty: {
    alignItems: "center",
    marginTop: 80,
  },

  emptyText: {
    marginTop: 12,
    color: COLORS.textMuted,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },

  popup: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
  },

  popupTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
    color: COLORS.textDark,
  },

  branchItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },

  branchText: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.primary,
  },
  /* ITEMS LIST */
  itemsContainer: {
    marginTop: 9,
    borderTopWidth: 1,
    borderColor: "#EDF1EE",
    paddingTop: 9,
  },

  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    alignItems: "center",
    gap: 8,
  },

  itemName: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textDark,
    flex: 1,
  },

  itemPrice: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
  },

  /* TOTAL */
  totalRow: {
    marginTop: 8,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: "#EDF1EE",
    flexDirection: "row",
    justifyContent: "space-between",
  },

  amountLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textMuted,
  },

  amount: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textDark,
  },

  /* DATE */
  date: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  itemChip: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    minWidth: 84,
    alignItems: "center",
  },

  itemChipText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },
  newOrderCard: {
    borderWidth: 2,
    borderColor: COLORS.success,
  },

  newBadge: {
    position: "absolute",
    right: 0,
    top: -2,
    backgroundColor: COLORS.success,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },

  newBadgeText: {
    color: "#FFF",
    fontSize: 10,
    fontWeight: "800",
  },
  closeBtn: {
    marginTop: 16,
    textAlign: "center",
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: "800",
  },
});
