import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  Dimensions,
  Pressable,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { format, parseISO } from "date-fns";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { BarChart } from "react-native-chart-kit";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";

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
type SalesData = {
  id: string;
  orderNo: string;
  createdAt: string;
  totalBillAmount: string;
  customerName?: string;
};

type Shop = {
  id: string;
  shopName: string;
};

/* ================= SCREEN ================= */
export default function SalesReportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [showShopModal, setShowShopModal] = useState(false);

  const [sales, setSales] = useState<SalesData[]>([]);
  const [allSales, setAllSales] = useState<SalesData[]>([]);
  const [loading, setLoading] = useState(false);

  const [filterModal, setFilterModal] = useState(false);
  const [filterType, setFilterType] =
    useState<"date" | "month" | "year" | "Last7days" | null>(null);
  const [pickedDate, setPickedDate] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
const [shopName, setShopName] = useState<string>("");
const [shopLogoUrl, setShopLogoUrl] = useState<string>("");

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
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) throw new Error("API failed");

    const list = await res.json();
    if (!Array.isArray(list)) throw new Error("Invalid response");

    setShops(list);

    if (list.length === 1) {
      const shop = list[0];

      setShopId(shop.id);

      // ✅ THIS IS THE KEY PART
      setShopName(shop.shopName || "");
      setShopLogoUrl(shop.shopImage || "");

      await AsyncStorage.multiSet([
        ["shopName", shop.shopName || ""],
        ["shopImage", shop.shopImage || ""],
      ]);
    } else if (list.length > 1) {
      setShowShopModal(true);
    }
  } catch (e) {
    console.log("FETCH SHOPS ERROR:", e);
    Alert.alert("Failed to load shops");
  }
};



  /* ================= LOAD SALES ================= */
  useEffect(() => {
    if (token && shopId) loadSalesReport();
  }, [token, shopId]);

  const loadSalesReport = async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${shopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const list = await res.json();
      setAllSales(list);
      setSales(list);
    } catch {
      Alert.alert("Failed to load sales report");
    } finally {
      setLoading(false);
    }
  };

  /* ================= FILTER ================= */
  const applyFilter = (
    date: Date,
    type: "date" | "month" | "year" | "Last7days"
  ) => {
    let filtered: SalesData[] = [];

    if (type === "date") {
      const d = format(date, "yyyy-MM-dd");
      filtered = allSales.filter(s => s.createdAt.startsWith(d));
    }

    if (type === "month") {
      filtered = allSales.filter(s => {
        const d = parseISO(s.createdAt);
        return (
          d.getMonth() === date.getMonth() &&
          d.getFullYear() === date.getFullYear()
        );
      });
    }

    if (type === "year") {
      filtered = allSales.filter(
        s => parseISO(s.createdAt).getFullYear() === date.getFullYear()
      );
    }

    if (type === "Last7days") {
      const now = new Date();
      filtered = allSales.filter(s => {
        const diff =
          (now.getTime() - new Date(s.createdAt).getTime()) /
          (1000 * 60 * 60 * 24);
        return diff <= 7;
      });
    }

    setSales(filtered);
  };

  /* ================= CHART ================= */
  const monthlyChartData = useMemo(() => {
    const map: Record<string, number> = {};
    sales.forEach(s => {
      const key = format(parseISO(s.createdAt), "MMM yyyy");
      map[key] = (map[key] || 0) + Number(s.totalBillAmount || 0);
    });
    return {
      labels: Object.keys(map),
      datasets: [{ data: Object.values(map) }],
    };
  }, [sales]);

  const totalAmount = sales.reduce(
    (sum, s) => sum + Number(s.totalBillAmount || 0),
    0
  );

  /* ================= EXPORT ================= */
  const exportCSV = async () => {
    if (!sales.length) return Alert.alert("No data to export");

    const csv =
      `Order No,Date,Customer,Amount\n` +
      sales
        .map(
          s =>
            `${s.orderNo},${format(
              parseISO(s.createdAt),
              "dd-MM-yyyy"
            )},${s.customerName || "Guest"},${Number(
              s.totalBillAmount
            ).toFixed(2)}`
        )
        .join("\n");

    const uri =
      FileSystem.documentDirectory + `sales_${Date.now()}.csv`;
    await FileSystem.writeAsStringAsync(uri, csv);
    await Sharing.shareAsync(uri);
  };



const exportPDF = async () => {
  if (!sales || !sales.length) {
    Alert.alert("No data", "No sales available to export");
    return;
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  // 🔥 ITEM-WISE ROWS
  const rows = sales
    .flatMap((order: any, orderIndex: number) =>
      (order.items || []).map(
        (item: any, itemIndex: number) => `
        <tr>
          <td>${orderIndex + 1}.${itemIndex + 1}</td>
          <td>${order.orderNo || "-"}</td>
          <td>${order.createdAt ? formatDate(order.createdAt) : "-"}</td>
          <td>${item.itemName || "-"}</td>
          <td>${item.quantity || 0} ${item.unit || ""}</td>
          <td style="text-align:right;">₹${Number(item.price || 0).toFixed(2)}</td>
        </tr>
      `
      )
    )
    .join("");

  const html = `
  <html>
    <head>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 20px;
          color: #000;
        }
        .header {
          display: flex;
          align-items: center;
          gap: 14px;
          border-bottom: 2px solid #128321;
          padding-bottom: 12px;
          margin-bottom: 20px;
        }
        .logo {
          width: 60px;
          height: 60px;
          object-fit: contain;
        }
        .shop-name {
          font-size: 22px;
          font-weight: bold;
          color: #128321;
        }
        .title {
          text-align: center;
          font-size: 18px;
          font-weight: bold;
          margin-bottom: 10px;
        }
        .summary {
          margin-bottom: 14px;
          font-size: 14px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 12px;
          page-break-inside: auto;
        }
        tr {
          page-break-inside: avoid;
        }
        th, td {
          border: 1px solid #ccc;
          padding: 8px;
          font-size: 12px;
        }
        th {
          background-color: #128321;
          color: #fff;
          text-align: left;
        }
        tfoot td {
          font-weight: bold;
          background-color: #f0fdf4;
        }
        .footer {
          margin-top: 24px;
          font-size: 11px;
          color: #666;
          text-align: center;
        }
      </style>
    </head>

    <body>
      <!-- HEADER -->
      <div class="header">
        ${
          shopLogoUrl
            ? `<img src="${shopLogoUrl}" class="logo" />`
            : ""
        }
        <div class="shop-name">
          ${shopName || "Sales Report"}
        </div>
      </div>

      <div class="title">Sales Report</div>


      <!-- SALES TABLE -->
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Order No</th>
            <th>Date</th>
            <th>Item</th>
            <th>Qty</th>
            <th>Item Price</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="5">Grand Total</td>
            <td style="text-align:right;">₹${totalAmount.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>

            <!-- SUMMARY -->
      <div class="summary">
        <p><strong>Total Orders:</strong> ${sales.length}</p>
        <p><strong>Total Revenue:</strong> ₹${totalAmount.toFixed(2)}</p>
        <p><strong>Generated On:</strong> ${new Date().toLocaleString("en-IN")}</p>
      </div>

      <div class="footer">
        Generated by ${shopName || "Mamisum App"}
      </div>
    </body>
  </html>
  `;

  try {
    await Print.printAsync({ html });
  } catch (error) {
    console.log("PDF ERROR:", error);
    Alert.alert("Error", "Failed to export sales report");
  }
};






  const sortedSales = useMemo(() => {
  return [...sales].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() -
      new Date(a.createdAt).getTime()
  );
}, [sales]);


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
          <Text style={styles.headerTitle}>Sales Report</Text>
          <Text style={styles.headerSub}>Business Analytics</Text>
        </View>
       <TouchableOpacity
  onPress={() => setShowShopModal(true)}
  style={styles.headerIconBtn}
>
  <MaterialCommunityIcons
    name="storefront-outline"
    size={22}
    color="#FFF"
  />
</TouchableOpacity>

      </View>

      {/* KPI */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Orders</Text>
          <Text style={styles.kpiValue}>{sales.length}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Revenue</Text>
          <Text style={styles.kpiValue}>₹{totalAmount.toFixed(2)}</Text>
        </View>
      </View>

      {/* FILTER */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={styles.filterChip}
          onPress={() => setFilterModal(true)}
        >
          <MaterialCommunityIcons
            name="calendar-range"
            size={16}
            color={COLORS.primary}
          />
          <Text style={styles.filterChipText}>
            {filterType ? filterType.toUpperCase() : "FILTER"}
          </Text>
        </TouchableOpacity>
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
  yAxisSuffix=""          // ✅ REQUIRED for TypeScript
  withInnerLines={false}  // ✅ removes dotted lines
  chartConfig={{
    backgroundGradientFrom: "#fff",
    backgroundGradientTo: "#fff",
    decimalPlaces: 0,
    color: () => COLORS.primary,
    labelColor: () => COLORS.textMuted,
    propsForBackgroundLines: {
      strokeDasharray: "",
    },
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

      {/* EXPORT */}
      <View style={styles.exportRow}>
        <TouchableOpacity
          style={[styles.exportBtn, styles.csvBtn]}
          onPress={exportCSV}
        >
          <Text style={styles.exportText}>Export CSV</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.exportBtn, styles.pdfBtn]}
          onPress={exportPDF}
        >
          <Text style={styles.exportText}>Export PDF</Text>
        </TouchableOpacity>
      </View>

      {/* FILTER MODAL */}
     <Modal
  visible={filterModal}
  transparent
  animationType="fade"
  onRequestClose={() => setFilterModal(false)} // ✅ Android fix
>
  <Pressable
    style={styles.overlay}
    onPress={() => setFilterModal(false)} // ✅ close on outside tap
  >
    <Pressable style={styles.popup} onPress={() => {}}>
      <Text style={styles.popupTitle}>Filter By</Text>

      {["date", "month", "year"].map(t => (
        <TouchableOpacity
          key={t}
          style={styles.filterItem}
          onPress={() => {
            setFilterType(t as any);
            setShowPicker(true);     // ✅ open picker
            setFilterModal(false);   // ✅ close modal
          }}
        >
          <Text style={styles.filterText}>{t.toUpperCase()}</Text>
        </TouchableOpacity>
      ))}

      {/* LAST 7 DAYS */}
      <TouchableOpacity
        style={styles.filterItem}
        onPress={() => {
          setFilterType("Last7days");
          applyFilter(new Date(), "Last7days");
          setFilterModal(false);
        }}
      >
        <Text style={styles.filterText}>LAST 7 DAYS</Text>
      </TouchableOpacity>

      {/* RESET */}
      <TouchableOpacity
        style={[styles.filterItem, { marginTop: 10 }]}
        onPress={() => {
          setFilterType(null);
          setPickedDate(null);
          setSales(allSales);
          setFilterModal(false);
        }}
      >
        <Text style={{ color: "red", fontWeight: "700" }}>RESET</Text>
      </TouchableOpacity>
    </Pressable>
  </Pressable>
</Modal>


    {showPicker && (
  <DateTimePicker
    value={pickedDate || new Date()}
    mode="date" // month & year still use date internally
    display="default"
    onChange={(_, date) => {
      setShowPicker(false);
      if (!date || !filterType) return;

      setPickedDate(date);
      applyFilter(date, filterType);
    }}
  />
)}


      {/* SHOP MODAL */}
      <Modal visible={showShopModal} transparent>
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <FlatList
              data={shops}
              keyExtractor={i => i.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.branchItem}
                  onPress={() => {
                    setShopId(item.id);
                    setShowShopModal(false);
                  }}
                >
                  <Text>{item.shopName}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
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

  filterBar: { paddingHorizontal: 16 },
  filterChip: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: "#EAF7F0",
    padding: 10,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  filterChipText: { fontWeight: "800", color: COLORS.primary },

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

  exportRow: {
    flexDirection: "row",
    padding: 16,
    gap: 10,
  },
  exportBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  csvBtn: { backgroundColor: "#18f890" },
  pdfBtn: { backgroundColor: "#18f890" },
  exportText: { fontWeight: "900" },

  overlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.5)",
  justifyContent: "center",
  alignItems: "center",
},

popup: {
  backgroundColor: "#FFF",
  width: "80%",
  borderRadius: 16,
  padding: 18,
},

popupTitle: {
  fontSize: 16,
  fontWeight: "900",
  marginBottom: 12,
},

filterItem: {
  paddingVertical: 14,
},

filterText: {
  fontSize: 14,
  fontWeight: "700",
},

 

  branchItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  headerIconBtn: {
  width: 40,
  height: 40,
  justifyContent: "center",
  alignItems: "center",
},

});
