import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Dimensions,
  Pressable,
  RefreshControl,
  Modal,
  StatusBar as RNStatusBar,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { format, isValid, parseISO, subMonths, startOfMonth } from "date-fns";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { BarChart } from "react-native-chart-kit";

const API_BASE_URL = "https://api.mamisum.com";
const SCREEN_WIDTH = Dimensions.get("window").width;

const COLORS = {
  primary: "#128321",
  primaryDark: "#0B6419",
  primarySoft: "#E8F5EB",
  bg: "#F4F8F5",
  card: "#FFFFFF",
  text: "#173326",
  muted: "#789083",
  border: "#E5EDE7",
  success: "#168447",
  shadow: "#183B27",
};

type OrderItem = {
  deliveryStatus?: string;
};

type SalesData = {
  id: string;
  orderNo: string;
  createdAt: string;
  totalBillAmount: string | number;
  customerName?: string;
  orderStatus: string;
  items: OrderItem[];
};

type Shop = {
  id: string;
  shopName: string;
};

const money = (value: string | number) =>
  `₹${(Number(value) || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const safeDate = (value: string) => {
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

export default function DeliveredOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopModalVisible, setShopModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sales, setSales] = useState<SalesData[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        if (!storedToken) {
          Alert.alert("Session expired", "Please login again.");
          return;
        }
        setToken(storedToken);
        await fetchShops(storedToken);
      } catch {
        Alert.alert("Unable to start", "Please try again.");
      }
    };
    init();
  }, []);

  const fetchShops = async (authToken: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error("Shop request failed");

      const response = await res.json();
      const list: Shop[] = Array.isArray(response)
        ? response
        : Array.isArray(response?.branches)
        ? response.branches
        : Array.isArray(response?.data)
        ? response.data
        : [];

      setShops(list);

      if (list.length === 1) {
        setShopId(list[0].id);
      } else if (list.length > 1) {
        const savedShopId = await AsyncStorage.getItem("shopId");
        const savedShop = list.find((shop) => shop.id === savedShopId);
        if (savedShop) setShopId(savedShop.id);
        else setShopModalVisible(true);
      } else {
        Alert.alert("No shop found", "Please create a shop profile first.");
      }
    } catch {
      Alert.alert("Unable to load shops", "Please check your connection and try again.");
    }
  };

  useEffect(() => {
    if (token && shopId) loadDeliveredOrders();
  }, [token, shopId]);

  const loadDeliveredOrders = async (isRefresh = false) => {
    if (!token || !shopId) return;
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${shopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("Orders request failed");

      const response = await res.json();
      const list: SalesData[] = Array.isArray(response)
        ? response
        : Array.isArray(response?.data)
        ? response.data
        : [];

      const deliveredOrders = list.filter(
        (order) =>
          Array.isArray(order.items) &&
          order.items.length > 0 &&
          order.items.every(
            (item) => item.deliveryStatus?.toLowerCase() === "delivered"
          )
      );

      setSales(deliveredOrders);
    } catch {
      Alert.alert("Unable to load orders", "Please try again in a moment.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const sortedSales = useMemo(
    () =>
      [...sales].sort(
        (a, b) =>
          (safeDate(b.createdAt)?.getTime() || 0) -
          (safeDate(a.createdAt)?.getTime() || 0)
      ),
    [sales]
  );

  const monthlyChartData = useMemo(() => {
    const monthStarts = Array.from({ length: 6 }, (_, index) =>
      startOfMonth(subMonths(new Date(), 5 - index))
    );
    const totals = monthStarts.map((month) =>
      sortedSales.reduce((sum, order) => {
        const date = safeDate(order.createdAt);
        if (!date) return sum;
        return date.getFullYear() === month.getFullYear() &&
          date.getMonth() === month.getMonth()
          ? sum + (Number(order.totalBillAmount) || 0)
          : sum;
      }, 0)
    );

    return {
      labels: monthStarts.map((month) => format(month, "MMM")),
      datasets: [{ data: totals.some((value) => value > 0) ? totals : [0, 0, 0, 0, 0, 0] }],
    };
  }, [sortedSales]);

  const totalAmount = useMemo(
    () => sortedSales.reduce((sum, order) => sum + (Number(order.totalBillAmount) || 0), 0),
    [sortedSales]
  );

  const selectedShop = shops.find((shop) => shop.id === shopId);

  const selectShop = async (shop: Shop) => {
    setShopId(shop.id);
    await AsyncStorage.setItem("shopId", shop.id);
    await AsyncStorage.setItem("shopName", shop.shopName);
    setShopModalVisible(false);
  };

  const renderOrder = ({ item, index }: { item: SalesData; index: number }) => {
    const expanded = expandedOrderId === item.id;
    const date = safeDate(item.createdAt);

    return (
      <View style={styles.orderCard}>
        <Pressable
          onPress={() => setExpandedOrderId(expanded ? null : item.id)}
          style={styles.orderMain}
        >
          <View style={styles.orderIcon}>
            <MaterialCommunityIcons name="receipt-text-check-outline" size={21} color={COLORS.primary} />
          </View>

          <View style={styles.orderInfo}>
            <Text style={styles.orderNo}>Order #{item.orderNo || item.id}</Text>
            <Text style={styles.orderDate}>
              {date ? format(date, "dd MMM yyyy • hh:mm a") : "Date unavailable"}
            </Text>
            {!!item.customerName && (
              <Text style={styles.customerName} numberOfLines={1}>
                <MaterialCommunityIcons name="account-outline" size={13} color={COLORS.muted} />{" "}
                {item.customerName}
              </Text>
            )}
          </View>

          <View style={styles.orderRight}>
            <Text style={styles.orderAmount}>{money(item.totalBillAmount)}</Text>
            <View style={styles.deliveredPill}>
              <MaterialCommunityIcons name="check-circle" size={12} color={COLORS.success} />
              <Text style={styles.deliveredText}>Delivered</Text>
            </View>
          </View>
        </Pressable>

        {expanded && (
          <View style={styles.expandedArea}>
            <View style={styles.expandedDivider} />
            <View style={styles.expandedMeta}>
              <Text style={styles.expandedLabel}>Delivery status</Text>
              <Text style={styles.expandedValue}>All items delivered</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.viewButton}
              onPress={() =>
                router.push({
                  pathname: "/sellerhome/salesorderdetails",
                  params: { orderId: item.id },
                })
              }
            >
              <Text style={styles.viewButtonText}>View order details</Text>
              <MaterialCommunityIcons name="arrow-right" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
        {index !== sortedSales.length - 1 && null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
      <RNStatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <MaterialCommunityIcons name="arrow-left" size={23} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTitles}>
            <Text style={styles.headerTitle}>Delivered Orders</Text>
            <Text style={styles.headerSubtitle}>Your completed sales overview</Text>
          </View>
          <TouchableOpacity
            onPress={() => loadDeliveredOrders(true)}
            style={styles.refreshButton}
            disabled={!shopId || loading}
          >
            <MaterialCommunityIcons name="refresh" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {!!selectedShop && (
          <TouchableOpacity
            style={styles.shopSelector}
            onPress={() => setShopModalVisible(true)}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="storefront-outline" size={17} color="#FFFFFF" />
            <Text style={styles.shopSelectorText} numberOfLines={1}>{selectedShop.shopName}</Text>
            <MaterialCommunityIcons name="chevron-down" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={sortedSales}
        keyExtractor={(item) => item.id}
        renderItem={renderOrder}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDeliveredOrders(true)}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListHeaderComponent={
          <>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Sales summary</Text>
                <Text style={styles.sectionSubtitle}>Performance at a glance</Text>
              </View>
              <View style={styles.periodPill}>
                <MaterialCommunityIcons name="calendar-month-outline" size={14} color={COLORS.primary} />
                <Text style={styles.periodText}>Last 6 months</Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, styles.ordersKpi]}>
                <View style={styles.kpiIcon}>
                  <MaterialCommunityIcons name="package-variant-closed-check" size={21} color={COLORS.primary} />
                </View>
                <Text style={styles.kpiLabel}>Delivered orders</Text>
                <Text style={styles.kpiValue}>{sortedSales.length}</Text>
                <Text style={styles.kpiFootnote}>Successfully completed</Text>
              </View>

              <View style={[styles.kpiCard, styles.revenueKpi]}>
                <View style={[styles.kpiIcon, styles.revenueIcon]}>
                  <MaterialCommunityIcons name="currency-inr" size={21} color={COLORS.primary} />
                </View>
                <Text style={styles.kpiLabel}>Total revenue</Text>
                <Text style={styles.revenueValue} numberOfLines={1} adjustsFontSizeToFit>
                  {money(totalAmount)}
                </Text>
                <Text style={styles.kpiFootnote}>From delivered orders</Text>
              </View>
            </View>

            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.cardTitle}>Monthly revenue</Text>
                  <Text style={styles.cardSubtitle}>Revenue from completed deliveries</Text>
                </View>
                <View style={styles.chartIcon}>
                  <MaterialCommunityIcons name="chart-bar" size={19} color={COLORS.primary} />
                </View>
              </View>
              {sortedSales.length > 0 ? (
                <BarChart
                  data={monthlyChartData}
                  width={SCREEN_WIDTH - 66}
                  height={205}
                  fromZero
                  yAxisLabel="₹"
                  yAxisSuffix=""
                  showValuesOnTopOfBars={false}
                  withInnerLines={false}
                  withHorizontalLabels
                  chartConfig={{
                    backgroundGradientFrom: "#FFFFFF",
                    backgroundGradientTo: "#FFFFFF",
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(18, 131, 33, ${opacity})`,
                    labelColor: () => COLORS.muted,
                    barPercentage: 0.55,
                    propsForLabels: { fontSize: 10, fontWeight: "600" },
                    propsForBackgroundLines: { stroke: COLORS.border, strokeDasharray: "4 5" },
                  }}
                  style={styles.chart}
                />
              ) : (
                <View style={styles.chartEmpty}>
                  <MaterialCommunityIcons name="chart-box-outline" size={34} color="#A8BBAE" />
                  <Text style={styles.chartEmptyText}>Revenue chart will appear here</Text>
                  <Text style={styles.chartEmptySub}>Complete deliveries to view monthly sales.</Text>
                </View>
              )}
            </View>

            <View style={styles.listHeading}>
              <View>
                <Text style={styles.sectionTitle}>Delivered orders</Text>
                <Text style={styles.sectionSubtitle}>Recently completed transactions</Text>
              </View>
              <View style={styles.countPill}>
                <Text style={styles.countText}>{sortedSales.length}</Text>
              </View>
            </View>
            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadingText}>Loading delivered orders...</Text>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="truck-check-outline" size={34} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No delivered orders yet</Text>
              <Text style={styles.emptySubtitle}>
                Orders will appear here once every item in an order has been delivered.
              </Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => loadDeliveredOrders()}>
                <MaterialCommunityIcons name="refresh" size={16} color={COLORS.primary} />
                <Text style={styles.retryText}>Refresh orders</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
        ListFooterComponent={<View style={{ height: 28 }} />}
      />

      <Modal
        visible={shopModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setShopModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShopModalVisible(false)}>
          <Pressable style={styles.shopModal} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select shop branch</Text>
            <Text style={styles.modalSubtitle}>Choose the branch whose delivered orders you want to view.</Text>
            {shops.map((shop) => (
              <TouchableOpacity
                key={shop.id}
                style={[styles.shopOption, shop.id === shopId && styles.shopOptionActive]}
                onPress={() => selectShop(shop)}
              >
                <View style={styles.shopOptionIcon}>
                  <MaterialCommunityIcons name="storefront-outline" size={20} color={COLORS.primary} />
                </View>
                <Text style={styles.shopOptionText}>{shop.shopName}</Text>
                {shop.id === shopId && (
                  <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingBottom: 18,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  headerTop: { flexDirection: "row", alignItems: "center" },
  backButton: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center",
  },
  headerTitles: { flex: 1, marginLeft: 12 },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", letterSpacing: 0.1 },
  headerSubtitle: { color: "#D8EBDD", fontSize: 12, marginTop: 3 },
  refreshButton: {
    width: 40, height: 40, borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center",
  },
  shopSelector: {
    marginTop: 15, alignSelf: "flex-start", maxWidth: "100%",
    flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 12, backgroundColor: "rgba(255,255,255,0.13)",
  },
  shopSelectorText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700", flexShrink: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 20, flexGrow: 1 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13 },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  sectionSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  periodPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: COLORS.primarySoft, paddingHorizontal: 9, paddingVertical: 7,
    borderRadius: 20,
  },
  periodText: { color: COLORS.primary, fontSize: 10, fontWeight: "700" },
  kpiRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  kpiCard: {
    flex: 1, minHeight: 150, backgroundColor: COLORS.card,
    borderRadius: 18, padding: 14,
    borderWidth: 1, borderColor: COLORS.border,
    shadowColor: COLORS.shadow, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045, shadowRadius: 10, elevation: 2,
  },
  ordersKpi: { borderTopWidth: 3, borderTopColor: COLORS.primary },
  revenueKpi: { borderTopWidth: 3, borderTopColor: "#76A982" },
  kpiIcon: {
    width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.primarySoft,
    alignItems: "center", justifyContent: "center", marginBottom: 10,
  },
  revenueIcon: { backgroundColor: "#EDF5EF" },
  kpiLabel: { color: COLORS.muted, fontSize: 11, fontWeight: "600" },
  kpiValue: { color: COLORS.text, fontSize: 27, fontWeight: "900", marginTop: 3 },
  revenueValue: { color: COLORS.primary, fontSize: 21, fontWeight: "900", marginTop: 7 },
  kpiFootnote: { color: "#91A398", fontSize: 9, marginTop: 5 },
  chartCard: {
    backgroundColor: COLORS.card, borderRadius: 19, padding: 15,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 23,
    shadowColor: COLORS.shadow, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04, shadowRadius: 10, elevation: 2,
  },
  chartHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  cardTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  cardSubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  chartIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  chart: { marginLeft: -10, borderRadius: 12, marginTop: 5 },
  chartEmpty: { height: 165, alignItems: "center", justifyContent: "center" },
  chartEmptyText: { color: COLORS.text, fontSize: 12, fontWeight: "700", marginTop: 8 },
  chartEmptySub: { color: COLORS.muted, fontSize: 10, marginTop: 4, textAlign: "center" },
  listHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  countPill: { minWidth: 30, height: 28, paddingHorizontal: 9, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  countText: { color: COLORS.primary, fontSize: 12, fontWeight: "800" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 12 },
  loadingText: { color: COLORS.muted, fontSize: 11 },
  orderCard: {
    backgroundColor: COLORS.card, borderRadius: 17, marginBottom: 11,
    borderWidth: 1, borderColor: COLORS.border, overflow: "hidden",
    shadowColor: COLORS.shadow, shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035, shadowRadius: 8, elevation: 1,
  },
  orderMain: { flexDirection: "row", alignItems: "center", padding: 14 },
  orderIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", marginRight: 11 },
  orderInfo: { flex: 1, minWidth: 0 },
  orderNo: { color: COLORS.text, fontSize: 13, fontWeight: "800" },
  orderDate: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  customerName: { color: COLORS.muted, fontSize: 10, marginTop: 5 },
  orderRight: { alignItems: "flex-end", marginLeft: 8 },
  orderAmount: { color: COLORS.primary, fontSize: 14, fontWeight: "900" },
  deliveredPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#EAF6EE", paddingHorizontal: 7, paddingVertical: 4, borderRadius: 10, marginTop: 7 },
  deliveredText: { color: COLORS.success, fontSize: 9, fontWeight: "800" },
  expandedArea: { paddingHorizontal: 14, paddingBottom: 14 },
  expandedDivider: { height: 1, backgroundColor: COLORS.border, marginBottom: 12 },
  expandedMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  expandedLabel: { color: COLORS.muted, fontSize: 10 },
  expandedValue: { color: COLORS.success, fontSize: 10, fontWeight: "700" },
  viewButton: { backgroundColor: COLORS.primary, borderRadius: 11, paddingVertical: 11, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  viewButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  emptyCard: {
    backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1,
    borderColor: COLORS.border, padding: 24, alignItems: "center", marginTop: 4,
  },
  emptyIcon: { width: 66, height: 66, borderRadius: 22, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 13 },
  emptyTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  emptySubtitle: { color: COLORS.muted, fontSize: 11, lineHeight: 17, textAlign: "center", marginTop: 7, maxWidth: 260 },
  retryButton: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 17, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 11, backgroundColor: COLORS.primarySoft },
  retryText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(8,25,15,0.48)", justifyContent: "center", padding: 22 },
  shopModal: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 19 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: "#DCE6DE", alignSelf: "center", marginBottom: 17 },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: "900" },
  modalSubtitle: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 5, marginBottom: 15 },
  shopOption: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, marginTop: 8 },
  shopOptionActive: { backgroundColor: COLORS.primarySoft, borderColor: "#B9DCC1" },
  shopOptionIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: "#F0F7F1", alignItems: "center", justifyContent: "center", marginRight: 10 },
  shopOptionText: { color: COLORS.text, fontSize: 12, fontWeight: "700", flex: 1 },
});
