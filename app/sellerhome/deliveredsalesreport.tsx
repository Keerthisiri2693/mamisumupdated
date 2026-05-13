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
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { BarChart } from "react-native-chart-kit";

const API_BASE_URL = "https://api.mamisum.com";
const SCREEN_WIDTH = Dimensions.get("window").width;

/* ================= COLORS ================= */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#E5E7EB",
};

/* ================= TYPES ================= */
type OrderItem = {
  deliveryStatus: string;
};

type SalesData = {
  id: string;
  orderNo: string;
  createdAt: string;
  totalBillAmount: string;
  customerName?: string;
  orderStatus: string;
  items: OrderItem[]; // ✅ REQUIRED
};

type Shop = {
  id: string;
  shopName: string;
};

/* ================= SCREEN ================= */
export default function DeliveredOrdersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(false);

  const [sales, setSales] = useState<SalesData[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  /* ================= INIT ================= */
  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
      if (!t) {
        Alert.alert("Session expired", "Please login again");
        return;
      }
      setToken(t);
      fetchShops(t);
    })();
  }, []);

  /* ================= FETCH SHOPS ================= */
  const fetchShops = async (token: string) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const list: Shop[] = await res.json();

      if (list.length === 1) {
        setShopId(list[0].id);
      } else {
        Alert.alert("Multiple shops not handled here");
      }
    } catch {
      Alert.alert("Failed to load shops");
    }
  };

  /* ================= LOAD DELIVERED ORDERS ================= */
  useEffect(() => {
    if (token && shopId) loadDeliveredOrders();
  }, [token, shopId]);

  const loadDeliveredOrders = async () => {
    try {
      setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${shopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const list: SalesData[] = await res.json();

      // ✅ ONLY FULLY DELIVERED ORDERS
      const deliveredOrders = list.filter(order =>
        Array.isArray(order.items) &&
        order.items.length > 0 &&
        order.items.every(
          item => item.deliveryStatus?.toLowerCase() === "delivered"
        )
      );

      setSales(deliveredOrders);
    } catch {
      Alert.alert("Failed to load delivered orders");
    } finally {
      setLoading(false);
    }
  };

  /* ================= SORT (LATEST FIRST) ================= */
  const sortedSales = useMemo(() => {
    return [...sales].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  }, [sales]);

  /* ================= CHART ================= */
  const monthlyChartData = useMemo(() => {
    const map: Record<string, number> = {};

    sortedSales.forEach(s => {
      const key = format(parseISO(s.createdAt), "MMM yyyy");
      map[key] = (map[key] || 0) + Number(s.totalBillAmount);
    });

    return {
      labels: Object.keys(map),
      datasets: [{ data: Object.values(map) }],
    };
  }, [sortedSales]);

  const totalAmount = sortedSales.reduce(
    (sum, s) => sum + Number(s.totalBillAmount),
    0
  );

  /* ================= UI ================= */
  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>

        <View>
          <Text style={styles.headerTitle}>Delivered Orders</Text>
          <Text style={styles.headerSub}>Completed Sales</Text>
        </View>

        <View style={{ width: 24 }} />
      </View>

      {/* KPI */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Delivered Orders</Text>
          <Text style={styles.kpiValue}>{sortedSales.length}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Revenue</Text>
          <Text style={styles.kpiValue}>₹{totalAmount.toFixed(2)}</Text>
        </View>
      </View>

      {/* CHART */}
      {monthlyChartData.labels.length > 0 && (
        <View style={styles.chartCard}>
          <BarChart
            data={monthlyChartData}
            width={SCREEN_WIDTH - 64}
            height={220}
            fromZero
            yAxisLabel="₹"
            withInnerLines={false}
            chartConfig={{
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 0,
              color: () => COLORS.primary,
              labelColor: () => COLORS.textMuted,
              propsForBackgroundLines: { strokeDasharray: "" },
            }}
            style={{ borderRadius: 16 }}
          />
        </View>
      )}

      {/* LIST */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sortedSales}
          keyExtractor={i => i.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          renderItem={({ item }) => {
            const expanded = expandedOrderId === item.id;

            return (
              <Pressable
                onPress={() =>
                  setExpandedOrderId(expanded ? null : item.id)
                }
                style={[
                  styles.orderCard,
                  expanded && styles.orderCardExpanded,
                ]}
              >
                <View style={styles.orderTopRow}>
                  <View>
                    <Text style={styles.orderNo}>#{item.orderNo}</Text>
                    <Text style={styles.orderDate}>
                      {format(parseISO(item.createdAt), "dd MMM yyyy")}
                    </Text>
                  </View>

                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.orderAmount}>
                      ₹{Number(item.totalBillAmount).toFixed(2)}
                    </Text>
                    <MaterialCommunityIcons
                      name={expanded ? "chevron-up" : "chevron-down"}
                      size={20}
                      color={COLORS.textMuted}
                    />
                  </View>
                </View>

                {expanded && (
                  <View style={styles.orderExpand}>
                    <TouchableOpacity
                      style={styles.viewBtn}
                      onPress={() =>
                        router.push({
                          pathname: "/sellerhome/salesorderdetails",
                          params: { orderId: item.id },
                        })
                      }
                    >
                      <Text style={styles.viewBtnText}>View Details</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 16,
  },

  headerTitle: { color: "#FFF", fontSize: 19, fontWeight: "900" },
  headerSub: { color: "#D1FAE5", fontSize: 12 },

  kpiRow: { flexDirection: "row", gap: 14, padding: 16 },
  kpiCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 20,
    padding: 20,
  },
  kpiLabel: { fontSize: 12, color: COLORS.textMuted },
  kpiValue: { fontSize: 26, fontWeight: "900", color: COLORS.primary },

  chartCard: {
    backgroundColor: "#FFF",
    margin: 16,
    padding: 18,
    borderRadius: 20,
  },

  orderCard: {
    backgroundColor: "#FFF",
    margin: 16,
    padding: 18,
    borderRadius: 18,
  },
  orderCardExpanded: { backgroundColor: "#F9FFFB" },

  orderTopRow: { flexDirection: "row", justifyContent: "space-between" },
  orderNo: { fontWeight: "900" },
  orderDate: { fontSize: 12, color: COLORS.textMuted },
  orderAmount: { fontSize: 18, fontWeight: "900", color: COLORS.primary },

  orderExpand: { marginTop: 12 },
  viewBtn: {
    backgroundColor: COLORS.primary,
    padding: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  viewBtnText: { color: "#FFF", fontWeight: "900" },
});
