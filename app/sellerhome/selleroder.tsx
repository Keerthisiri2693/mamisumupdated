import React, { useEffect, useState,useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,Platform,BackHandler,
  TextInput
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter,useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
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
  deliveryStatus: string; // ✅ REQUIRED
};


type Order = {
  id: string;
  orderNo: string;
  orderStatus: string;
  totalBillAmount: string;
  createdAt: string;
  items: OrderItem[];
  isPreOrder?: boolean;
  preOrderDate?: string;
};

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
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);


  const [token, setToken] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [showBranchPopup, setShowBranchPopup] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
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
    (async () => {
      const t = await AsyncStorage.getItem("token");
      if (!t) {
        router.replace("/common/login");
        return;
      }
      setToken(t);
      fetchShopProfiles(t);
    })();
  }, []);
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
      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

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
      }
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
      { headers: { Authorization: `Bearer ${authToken || token}` } }
    );

    if (!res.ok) {
      Alert.alert("Error", "Failed to load orders");
      return;
    }

    const list: Order[] = await res.json();

    // 🔥 SORT: latest orders first
    const sorted = [...list].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );

    setOrders(sorted);
    setFilteredOrders(sorted); // ✅ important

  } finally {
    setLoading(false);
  }
};


const applyFilter = (type: string) => {
  setActiveFilter(type);

  let result = [...orders];

switch (type) {
  case "PENDING":
    result = orders.filter(o =>
      o.items.some(i => i.deliveryStatus?.toLowerCase() === "pending")
    );
    break;

  case "INPROGRESS":
    result = orders.filter(o =>
      o.items.some(i => i.deliveryStatus?.toLowerCase() === "inprogress")
    );
    break;

  case "READY":
    result = orders.filter(o =>
      o.items.some(i => i.deliveryStatus?.toLowerCase() === "ready")
    );
    break;

  case "DELIVERED":
    result = orders.filter(o =>
      o.items.some(i => i.deliveryStatus?.toLowerCase() === "delivered")
    );
    break;

  case "CANCEL":
    result = orders.filter(o =>
      o.items.some(i => i.deliveryStatus?.toLowerCase() === "cancel")
    );
    break;

  case "AMOUNT_HIGH":
    result = [...orders].sort(
      (a, b) =>
        Number(b.totalBillAmount) - Number(a.totalBillAmount)
    );
    break;

  case "AMOUNT_LOW":
    result = [...orders].sort(
      (a, b) =>
        Number(a.totalBillAmount) - Number(b.totalBillAmount)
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
  newStatus: string
) => {
  if (!token || !selectedShopId) return;

  try {
    setUpdatingItemId(productId);

    const res = await fetch(
      `${API_BASE_URL}/api/Order/delivery-status/${orderId}/${productId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newStatus), // raw string
      }
    );

    if (!res.ok) {
      Alert.alert("Error", "Failed to update item status");
      return;
    }

    // 🔄 Refresh from backend (SOURCE OF TRUTH)
    await fetchOrders(selectedShopId);
  } finally {
    setUpdatingItemId(null);
  }
};

const sendPreOrderResponse = async (orderId: string, status: string, message: string) => {
  if (!token) return;
  try {
    setLoading(true);
    const res = await fetch(`${API_BASE_URL}/api/Order/respond-preorder/${orderId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status,
        message,
        audioUrl: ""
      }),
    });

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

    <TouchableOpacity onPress={() => setShowFilterModal(true)}>
      <MaterialCommunityIcons
        name="filter-variant"
        size={22}
        color="#FFF"
      />
    </TouchableOpacity>
  </View>
</View>


      {/* LOADING */}
      {loading && (
        <ActivityIndicator
          style={{ marginTop: 20 }}
          size="large"
          color={COLORS.primary}
        />
      )}

      {/* ORDER LIST */}
     <FlatList
  data={filteredOrders}
  keyExtractor={(item) => item.id}
  refreshing={refreshing}
  onRefresh={onRefresh}
  contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
 ListEmptyComponent={
  !loading ? (
    <View style={{ marginTop: 40, alignItems: "center" }}>
      <MaterialCommunityIcons
        name="clipboard-text-outline"
        size={36}
        color="#9CA3AF"
      />
      <Text style={{ marginTop: 8, fontSize: 14, color: "#6B7280" }}>
        No orders found
      </Text>
    </View>
  ) : (
    <View />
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
          <View
            key={`${p.productId}-${index}`}
            style={styles.itemRow}
          >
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
              status={p.deliveryStatus}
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
            onPress={() => sendPreOrderResponse(item.id, "Accepted", "Accepted")}
          >
            <MaterialCommunityIcons name="check" size={16} color="#FFF" />
            <Text style={{color: "#FFF", fontWeight: "700", marginLeft: 4}}>Accept</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionBtn, styles.rejectBtn]}
            onPress={() => {
              setRejectionOrderId(item.id);
              setShowRejectionModal(true);
            }}
          >
            <MaterialCommunityIcons name="close" size={16} color="#FFF" />
            <Text style={{color: "#FFF", fontWeight: "700", marginLeft: 4}}>Reject</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* RELATIVE TIME */}
      <Text style={styles.date}>
        {getRelativeTime(item.createdAt)}
      </Text>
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
                  <Text style={styles.branchText}>
                    {item.shopName}
                  </Text>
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
      <FilterItem label="Pending" onPress={() => applyFilter("PENDING")} />
      <FilterItem label="In Progress" onPress={() => applyFilter("INPROGRESS")} />
      <FilterItem label="Ready" onPress={() => applyFilter("READY")} />
      <FilterItem label="Delivered" onPress={() => applyFilter("DELIVERED")} />
      <FilterItem label="Cancelled" onPress={() => applyFilter("CANCEL")} />

      <View style={{ height: 1, backgroundColor: COLORS.border, marginVertical: 10 }} />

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
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <TouchableOpacity onPress={() => setShowRejectionModal(false)}>
                <Text style={styles.closeBtn}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (rejectionOrderId) {
                    sendPreOrderResponse(rejectionOrderId, "Rejected", rejectionReason);
                  }
                }}
              >
                <Text style={[styles.closeBtn, { color: COLORS.danger }]}>REJECT</Text>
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
  const s = status?.toLowerCase();

  const STATUS_FLOW: Record<
    string,
    { label: string; bg: string; next?: string[] }
  > = {
    pending: { label: "Pending", bg: "#F59E0B", next: ["inprogress", "cancel"] },
    inprogress: { label: "In Progress", bg: "#2563EB", next: ["ready", "cancel"] },
    ready: { label: "Ready", bg: "#8B5CF6", next: ["delivered"] },
    delivered: { label: "Delivered", bg: "#22C55E" },
    cancel: { label: "Cancelled", bg: "#DC2626" },
  };

  const current = STATUS_FLOW[s] ?? {
    label: status,
    bg: "#6B7280",
  };

  const openPicker = () => {
    if (!current.next || !onChange) return;

    Alert.alert(
      "Update Item Status",
      "Choose next status",
      current.next.map(n => ({
        text: n.toUpperCase(),
        onPress: () => onChange(n),
      }))
    );
  };

  return (
    <TouchableOpacity
      onPress={openPicker}
      disabled={!current.next || loading}
    >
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
  const diff = Date.now() - new Date(dateString).getTime();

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
  return Date.now() - new Date(createdAt).getTime() < 10 * 60 * 1000;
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
  const s = status?.toLowerCase();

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
  };

  const current = STATUS_MAP[s] ?? {
    label: status,
    bg: "#6B7280",
  };

  const openStatusPicker = () => {
    if (!current.next || !onChange) return;

    Alert.alert(
      "Update Status",
      "Select next status",
      current.next.map((n) => ({
        text: n.toUpperCase(),
        onPress: () => onChange(n),
      }))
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
            <Text style={[styles.chipText, { marginLeft: 6 }]}>
              Updating…
            </Text>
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
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  orderCard: {
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  orderNo: {
    fontWeight: "800",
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
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textDark,
  },
  /* ITEMS LIST */
  itemsContainer: {
    marginTop: 10,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 8,
  },

  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },

  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textDark,
    flex: 1,
  },

  itemPrice: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textMuted,
  },

  /* TOTAL */
  totalRow: {
    marginTop: 10,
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
  paddingHorizontal: 10,
  paddingVertical: 6,
  borderRadius: 12,
  minWidth: 90,
  alignItems: "center",
},

itemChipText: {
  color: "#FFF",
  fontSize: 12,
  fontWeight: "700",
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
