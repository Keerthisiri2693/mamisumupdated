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
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  danger: "#DC2626",
  border: "#e4e1e1ff",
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

  const applyFilter = (type: string) => {
  setActiveFilter(type);

  let result = [...orders];

  switch (type) {
    case "PENDING":
      result = orders.filter(
        o => o.items?.[0]?.deliveryStatus?.toLowerCase() === "pending"
      );
      break;

    case "INPROGRESS":
      result = orders.filter(
        o => o.items?.[0]?.deliveryStatus?.toLowerCase() === "inprogress"
      );
      break;

    case "DELIVERED":
      result = orders.filter(
        o => o.items?.[0]?.deliveryStatus?.toLowerCase() === "delivered"
      );
      break;

    case "AMOUNT_HIGH":
      result.sort(
        (a, b) =>
          Number(b.totalBillAmount) - Number(a.totalBillAmount)
      );
      break;

    case "AMOUNT_LOW":
      result.sort(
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


  /* ---------------- UI ---------------- */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={26}
            color="#FFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {status === "Pending" ? "Active Orders" : "Total Orders"}
        </Text>

        <TouchableOpacity
          onPress={() => branches.length && setShowBranchPopup(true)}
        >
          <MaterialCommunityIcons
            name="storefront-outline"
            size={26}
            color="#FFF"
          />
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setShowFilterModal(true)}>
          <MaterialCommunityIcons
    name="filter-variant"
    size={26}
    color="#FFF"
  />
</TouchableOpacity>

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
                status={item.items?.[0]?.deliveryStatus || "Pending"}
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

const StatusChip = ({ status }: { status: string }) => {
  const normalized = status.toLowerCase();
  let bg = "#E5E7EB";
  let text = "#374151";

  if (normalized === "pending") {
    bg = "#FEF3C7";
    text = "#B45309";
  } else if (normalized === "delivered") {
    bg = "#DCFCE7";
    text = "#166534";
  } else if (normalized === "inprogress") {
    bg = "#DBEAFE";
    text = "#1E40AF";
  }

  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color: text }]}>
        {status}
      </Text>
    </View>
  );
};

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  loader: { marginTop: 20 },

emptyWrap: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  paddingBottom: 80,   // keeps space
  
},


emptyTitle: {
  marginTop: 16,
  fontSize: 18,
  fontWeight: "800",
  color: "#374151",
  textAlign: "center",   
  
},

emptySub: {
  marginTop: 6,
  fontSize: 14,
  color: COLORS.textMuted,
  textAlign: "center",   
  paddingHorizontal: 24,
  
},

  itemCount: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: "600",
  },

  orderCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 4,
  },

  orderTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  orderNo: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  orderTime: {
    marginTop: 4,
    fontSize: 12,
    color: COLORS.textMuted,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 12,
  },

  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-end",
  },

  amount: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.primary,
  },

  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    alignSelf:"center",
  },

  chipText: {
    fontSize: 12,
    fontWeight: "700",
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
    fontWeight: "800",
    fontSize: 16,
    marginBottom: 12,
  },

  branchItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },

  branchText: {
    fontWeight: "700",
    color: COLORS.textDark,
  },

  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 6,
  },

  label: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  value: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textDark,
  },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginVertical: 16,
  },

  actionBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 10,
  },

  actionText: {
    color: "#FFF",
    fontWeight: "700",
  },
customerBtn: {
  flexDirection: "row",
  alignItems: "center",
  gap: 6,
  marginTop: 10,
  
},
customerBtnText: {
  color: "#128321",
  fontWeight: "700",
},

  closeBtn: {
    textAlign: "center",
    color: COLORS.danger,
    fontWeight: "800",
    marginTop: 10,
  },

  filterItem: {
  paddingVertical: 12,
},

filterText: {
  fontSize: 15,
  fontWeight: "700",
  color: COLORS.textDark,
},

});
