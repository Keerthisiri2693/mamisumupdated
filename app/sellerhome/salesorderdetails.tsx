import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Platform,
  BackHandler,
  Linking,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useRouter,
  useLocalSearchParams,
  useFocusEffect,
} from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const API_BASE_URL = "https://api.mamisum.com";

/* 🌿 THEME */
const COLORS = {
  primary: "#15803D",
  primaryDark: "#14532D",
  primarySoft: "#E9F7EE",
  bg: "#F5F9F6",
  card: "#FFFFFF",
  textDark: "#163524",
  textMuted: "#718779",
  danger: "#C0392B",
  border: "#DFEAE2",
};

/* ---------------- TYPES ---------------- */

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
  voiceMessageUrl: string;
  deliveryStatus: string;
};

type Order = {
  id: string;
  orderNo: string;
  items: OrderItem[];
  sgst: string;
  cgst: string;
  totalBillAmount: string;
  orderStatus: string;
  deliveryStatus: string;
  createdAt: string;

  // ✅ CUSTOMER FIELDS (FROM API)
  customerName?: string;
  customerMobile?: string;
  customerEmail?: string;
  customerCity?: string;
  totalOrdersByThisCustomer?: number;
};

/* ---------------- SCREEN ---------------- */

export default function SellerTotalOrders() {
  const router = useRouter();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);

  const [branches, setBranches] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const [loading, setLoading] = useState(false);
  const [showBranchPopup, setShowBranchPopup] = useState(false);
  const [hasFetchedOrders, setHasFetchedOrders] = useState(false);

  // ✅ CUSTOMER MODAL STATE
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showCustomerModal, setShowCustomerModal] = useState(false);

  const [showFilterModal, setShowFilterModal] = useState(false);
const [filteredOrders, setFilteredOrders] = useState<Order[]>([]);
const [activeFilter, setActiveFilter] = useState<string>("ALL");


  /* 🔐 LOAD SESSION */
  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
      if (!t) {
        router.replace("/common/login");
        return;
      }
      setToken(t);
      fetchBranches(t);
    })();
  }, []);

  /* 🔄 AUTO REFRESH */
  useEffect(() => {
    if (!token || !shopId) return;
    setHasFetchedOrders(false);
    fetchOrders(shopId);
  }, [token, shopId]);

  /* 🔙 ANDROID BACK */
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const onBackPress = () => {
        router.replace("/sellerhome/sellerhome");
        return true;
      };

      const sub = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );
      return () => sub.remove();
    }, [])
  );

  /* ---------------- FETCH BRANCHES ---------------- */

  const fetchBranches = async (authToken: string) => {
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
      setBranches(list);

      if (list.length === 1) {
        setShopId(list[0].id);
        fetchOrders(list[0].id);
      } else if (list.length > 1) {
        setShowBranchPopup(true);
      }
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- FETCH ORDERS ---------------- */

  const fetchOrders = async (selectedShopId: string) => {
    if (!token) return;

    try {
      setLoading(true);
      setShowBranchPopup(false);

      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${selectedShopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 401) {
        await AsyncStorage.clear();
        router.replace("/common/login");
        return;
      }

      if (!res.ok) {
        Alert.alert("Error", "Failed to load orders");
        return;
      }

      const list: Order[] = await res.json();

      const sorted = [...list].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

      setOrders(sorted);
      setFilteredOrders(sorted);
    } finally {
      setLoading(false);
      setHasFetchedOrders(true);
    }
  };
const FilterItem = ({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.filterItem} onPress={onPress}>
    <Text style={styles.filterText}>{label}</Text>
  </TouchableOpacity>
);

  const normalizeOrderStatus = (value?: string) =>
  String(value ?? "").trim().toLowerCase().replace(/[\s_-]+/g, "");

const getOrderStatus = (order: Order) => {
  // Prefer the order-level status. Some APIs leave item.deliveryStatus empty.
  const orderStatus = normalizeOrderStatus(order.orderStatus);
  if (orderStatus) return orderStatus;

  const itemStatuses = (order.items ?? [])
    .map((item) => normalizeOrderStatus(item.deliveryStatus))
    .filter(Boolean);

  return itemStatuses[0] || "pending";
};

const applyFilter = (type: string) => {
  setActiveFilter(type);

  let result = [...orders];

  switch (type) {
    case "PENDING":
      result = orders.filter((order) => getOrderStatus(order) === "pending");
      break;

    case "INPROGRESS":
      result = orders.filter((order) =>
        ["inprogress", "processing", "accepted", "confirmed", "shipped", "outfordelivery"].includes(
          getOrderStatus(order)
        )
      );
      break;

    case "DELIVERED":
      result = orders.filter((order) =>
        ["delivered", "complete", "completed"].includes(getOrderStatus(order))
      );
      break;

    case "AMOUNT_HIGH":
      result.sort((a, b) => Number(b.totalBillAmount) - Number(a.totalBillAmount));
      break;

    case "AMOUNT_LOW":
      result.sort((a, b) => Number(a.totalBillAmount) - Number(b.totalBillAmount));
      break;

    default:
      result = orders;
  }

  setFilteredOrders(result);
  setShowFilterModal(false);
};

const totalOrderCount = orders.length;
const pendingOrderCount = orders.filter(
  (order) => getOrderStatus(order) === "pending"
).length;
const deliveredOrderCount = orders.filter((order) =>
  ["delivered", "complete", "completed"].includes(getOrderStatus(order))
).length;

  /* ---------------- UI ---------------- */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.headerIconButton}
          onPress={() => router.back()}
          activeOpacity={0.75}
          hitSlop={8}
        >
          <MaterialCommunityIcons name="arrow-left" size={23} color="#FFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {status === "Pending" ? "Active Orders" : "Total Orders"}
        </Text>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => branches.length && setShowBranchPopup(true)}
            activeOpacity={0.75}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="storefront-outline" size={22} color="#FFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerIconButton}
            onPress={() => setShowFilterModal(true)}
            activeOpacity={0.75}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="filter-variant" size={22} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ORDER OVERVIEW */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: "#E8F5E9" }]}>
            <MaterialCommunityIcons name="clipboard-list-outline" size={19} color={COLORS.primary} />
          </View>
          <Text style={styles.summaryValue}>{totalOrderCount}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: "#FFF4DB" }]}>
            <MaterialCommunityIcons name="clock-outline" size={19} color="#B7791F" />
          </View>
          <Text style={styles.summaryValue}>{pendingOrderCount}</Text>
          <Text style={styles.summaryLabel}>Pending</Text>
        </View>
        <View style={styles.summaryCard}>
          <View style={[styles.summaryIcon, { backgroundColor: "#E5F7EC" }]}>
            <MaterialCommunityIcons name="check-circle-outline" size={19} color="#168044" />
          </View>
          <Text style={styles.summaryValue}>{deliveredOrderCount}</Text>
          <Text style={styles.summaryLabel}>Delivered</Text>
        </View>
      </View>

      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      )}

      {/* ORDER LIST */}
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 20,
        }}
        ListEmptyComponent={
          !loading && hasFetchedOrders ? (
            <View style={styles.emptyWrap}>
              <MaterialCommunityIcons
                name="clipboard-text-outline"
                size={72}
                color="#9CA3AF"
              />
              <Text style={styles.emptyTitle}>No orders found</Text>
              <Text style={styles.emptySub}>
                Orders from customers will appear here
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.orderCard}
            onPress={() => {
              setSelectedOrder(item);
              setShowCustomerModal(true);
            }}
          >
            <View style={styles.orderTopRow}>
              <View>
                <Text style={styles.orderNo}>{item.orderNo}</Text>
                <Text style={styles.orderTime}>
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
                <Text style={styles.itemCount}>
                  {item.items.length}{" "}
                  {item.items.length === 1 ? "item" : "items"}
                </Text>
              </View>

              <StatusChip
                status={item.items?.[0]?.deliveryStatus || item.orderStatus || "Pending"}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.amountRow}>
              <MaterialCommunityIcons
                name="currency-inr"
                size={18}
                color={COLORS.primary}
              />
              <Text style={styles.amount}>
                {Number(item.totalBillAmount).toFixed(2)}
              </Text>
            </View>

             <TouchableOpacity
                          style={styles.customerBtn}
                          onPress={() => {
                            setSelectedOrder(item);
                            setShowCustomerModal(true);
                          }}
                        >
                          <MaterialCommunityIcons
                            name="account-details-outline"
                            size={18}
                            color="#128321"
                          />
                          <Text style={styles.customerBtnText}>
                            Customer Details
                          </Text>
                        </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      {/* CUSTOMER DETAILS MODAL */}
      <Modal visible={showCustomerModal} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>Customer Details</Text>

            {selectedOrder && (
              <>
                <DetailRow
                  label="Name"
                  value={selectedOrder.customerName}
                />
               
                <DetailRow
                  label="Email"
                  value={selectedOrder.customerEmail}
                />
                <DetailRow
                  label="City"
                  value={selectedOrder.customerCity}
                />
                <DetailRow
                  label="Total Orders"
                  value={selectedOrder.totalOrdersByThisCustomer}
                />

                
              </>
            )}

            <TouchableOpacity
              onPress={() => setShowCustomerModal(false)}
            >
              <Text style={styles.closeBtn}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* BRANCH POPUP (UNCHANGED) */}
      <Modal visible={showBranchPopup} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>
              Branches ({branches.length})
            </Text>

            <FlatList
              data={branches}
              keyExtractor={(i) => i.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.branchItem}
                  onPress={() => {
                    setShowBranchPopup(false);
                    setShopId(item.id);
                    fetchOrders(item.id);
                  }}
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
      <FilterItem label="Delivered" onPress={() => applyFilter("DELIVERED")} />

      <View style={styles.divider} />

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

    </SafeAreaView>
  );
}

/* ---------------- HELPERS ---------------- */

const DetailRow = ({
  label,
  value,
}: {
  label: string;
  value?: string | number;
}) => (
  <View style={styles.detailRow}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value ?? "-"}</Text>
  </View>
);

/* ---------------- STATUS CHIP ---------------- */

const StatusChip = ({ status }: { status?: string }) => {
  // Normalize API values such as "In Progress", "in-progress", or "INPROGRESS".
  const rawStatus = String(status ?? "").trim();
  const normalized = rawStatus.toLowerCase().replace(/[\s_-]+/g, "");

  let label = "Pending";
  let bg = "#FFF4DF";
  let foreground = "#925B08";
  let border = "#F2D49B";
  let icon: keyof typeof MaterialCommunityIcons.glyphMap = "clock-outline";

  if (normalized === "delivered" || normalized === "complete" || normalized === "completed") {
    label = "Delivered";
    bg = "#E5F6EB";
    foreground = "#176B36";
    border = "#B9E3C7";
    icon = "check-circle";
  } else if (normalized === "inprogress" || normalized === "processing" || normalized === "accepted") {
    label = "In Progress";
    bg = "#EAF2FF";
    foreground = "#2457A6";
    border = "#C9DAF8";
    icon = "progress-clock";
  } else if (normalized === "cancelled" || normalized === "canceled" || normalized === "rejected") {
    label = normalized === "rejected" ? "Rejected" : "Cancelled";
    bg = "#FDECEC";
    foreground = "#B42318";
    border = "#F5C6C3";
    icon = "close-circle";
  } else if (normalized === "pending" || !normalized) {
    label = "Pending";
    bg = "#FFF4DF";
    foreground = "#925B08";
    border = "#F2D49B";
    icon = "clock-outline";
  }

  return (
    <View style={[styles.chip, { backgroundColor: bg, borderColor: border }]}>
      <MaterialCommunityIcons name={icon} size={13} color={foreground} />
      <Text style={[styles.chipText, { color: foreground }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F8F6" },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingBottom: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  headerIconButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
    flex: 1,
    textAlign: "center",
    marginHorizontal: 2,
  },
  loader: { marginTop: 14 },
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 2,
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    minHeight: 94,
    backgroundColor: "#FFF",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: "#E7EEE9",
    elevation: 1,
  },
  summaryIcon: {
    width: 31, height: 31, borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginBottom: 5,
  },
  summaryValue: { color: COLORS.textDark, fontSize: 19, fontWeight: "800" },
  summaryLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600", marginTop: 1 },
  emptyWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingTop: 75, paddingBottom: 80 },
  emptyTitle: { marginTop: 16, fontSize: 18, fontWeight: "800", color: "#374151", textAlign: "center" },
  emptySub: { marginTop: 6, fontSize: 13, color: COLORS.textMuted, textAlign: "center", paddingHorizontal: 24 },
  itemCount: { fontSize: 11, color: COLORS.textMuted, marginTop: 4, fontWeight: "700" },
  orderCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: "#E8EEE9",
    elevation: 2,
    shadowColor: "#153B25",
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  orderTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  orderNo: { fontSize: 15, fontWeight: "800", color: COLORS.textDark },
  orderTime: { marginTop: 4, fontSize: 11, color: COLORS.textMuted },
  divider: { height: 1, backgroundColor: "#EDF1EE", marginVertical: 10 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-end", backgroundColor: "#EFF8F1", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  amount: { fontSize: 16, fontWeight: "800", color: COLORS.primary },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    flexShrink: 0,
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 30,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "900",
    letterSpacing: 0.15,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  overlay: { flex: 1, backgroundColor: "rgba(10,25,16,0.48)", justifyContent: "center", alignItems: "center", padding: 18 },
  popup: { width: "100%", maxWidth: 420, backgroundColor: "#FFF", borderRadius: 20, padding: 20, elevation: 10 },
  popupTitle: { fontWeight: "800", fontSize: 18, marginBottom: 14, color: COLORS.textDark },
  branchItem: { paddingVertical: 14, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: COLORS.border },
  branchText: { fontWeight: "700", color: COLORS.textDark, fontSize: 14 },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginVertical: 9, gap: 14 },
  label: { fontSize: 12, color: COLORS.textMuted, flex: 1 },
  value: { fontSize: 13, fontWeight: "700", color: COLORS.textDark, flex: 1.5, textAlign: "right" },
  actionRow: { flexDirection: "row", justifyContent: "space-around", marginVertical: 16 },
  actionBtn: { backgroundColor: COLORS.primary, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 10 },
  actionText: { color: "#FFF", fontWeight: "700" },
  customerBtn: {
    flexDirection: "row", alignItems: "center", alignSelf: "flex-start",
    gap: 7, marginTop: 11, paddingHorizontal: 11, paddingVertical: 8,
    backgroundColor: "#EFF8F1", borderRadius: 10,
  },
  customerBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 12 },
  closeBtn: { textAlign: "center", color: COLORS.danger, fontWeight: "800", marginTop: 16, paddingVertical: 7 },
  filterItem: { paddingVertical: 13, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: "#F0F2F0" },
  filterText: { fontSize: 14, fontWeight: "700", color: COLORS.textDark },
});
