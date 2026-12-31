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
  primaryDark: "#0B6419",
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
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />

      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerAction}>
            <MaterialCommunityIcons name="arrow-left" size={23} color="#FFF" />
          </TouchableOpacity>

          <View style={styles.headerTitles}>
            <Text style={styles.headerTitle}>Sales Report</Text>
            <Text style={styles.headerSubtitle}>Track your shop performance</Text>
          </View>

          <TouchableOpacity
            onPress={() => setShowShopModal(true)}
            style={styles.headerAction}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="storefront-outline" size={22} color="#FFF" />
          </TouchableOpacity>
        </View>

        {!!shopName && (
          <TouchableOpacity
            style={styles.activeShop}
            onPress={() => setShowShopModal(true)}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="storefront" size={16} color="#FFF" />
            <Text style={styles.activeShopText} numberOfLines={1}>{shopName}</Text>
            <MaterialCommunityIcons name="chevron-down" size={17} color="#FFF" />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={sortedSales}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const expanded = expandedOrderId === item.id;
          const orderDate = parseISO(item.createdAt);
          const dateValid = !Number.isNaN(orderDate.getTime());

          return (
            <View style={styles.orderCard}>
              <Pressable
                onPress={() => setExpandedOrderId(expanded ? null : item.id)}
                style={styles.orderMain}
              >
                <View style={styles.orderIcon}>
                  <MaterialCommunityIcons name="receipt-text-outline" size={21} color={COLORS.primary} />
                </View>

                <View style={styles.orderInfo}>
                  <Text style={styles.orderNo}>Order #{item.orderNo || item.id}</Text>
                  <Text style={styles.orderDate}>
                    {dateValid ? format(orderDate, "dd MMM yyyy • hh:mm a") : "Date unavailable"}
                  </Text>
                  {!!item.customerName && (
                    <Text style={styles.customerName} numberOfLines={1}>
                      <MaterialCommunityIcons name="account-outline" size={13} color={COLORS.textMuted} />{" "}
                      {item.customerName}
                    </Text>
                  )}
                </View>

                <View style={styles.orderRight}>
                  <Text style={styles.orderAmount}>
                    ₹{(Number(item.totalBillAmount) || 0).toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                  <View style={styles.orderExpandHint}>
                    <Text style={styles.expandHintText}>{expanded ? "Less" : "Details"}</Text>
                    <MaterialCommunityIcons
                      name={expanded ? "chevron-up" : "chevron-down"}
                      size={16}
                      color={COLORS.textMuted}
                    />
                  </View>
                </View>
              </Pressable>

              {expanded && (
                <View style={styles.expandedContent}>
                  <View style={styles.expandedDivider} />
                  <View style={styles.expandedMeta}>
                    <Text style={styles.metaLabel}>Order amount</Text>
                    <Text style={styles.metaValue}>
                      ₹{(Number(item.totalBillAmount) || 0).toFixed(2)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.viewDetailsButton}
                    activeOpacity={0.85}
                    onPress={() =>
                      router.push({
                        pathname: "/sellerhome/salesorderdetails",
                        params: { orderId: item.id },
                      })
                    }
                  >
                    <Text style={styles.viewDetailsText}>View order details</Text>
                    <MaterialCommunityIcons name="arrow-right" size={17} color="#FFF" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        }}
        ListHeaderComponent={
          <>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Business overview</Text>
                <Text style={styles.sectionSubtitle}>Your sales at a glance</Text>
              </View>
              <View style={styles.reportBadge}>
                <MaterialCommunityIcons name="chart-box-outline" size={14} color={COLORS.primary} />
                <Text style={styles.reportBadgeText}>REPORT</Text>
              </View>
            </View>

            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, styles.ordersCard]}>
                <View style={styles.kpiTopRow}>
                  <View style={styles.kpiIcon}>
                    <MaterialCommunityIcons name="receipt-text-check-outline" size={20} color={COLORS.primary} />
                  </View>
                  <Text style={styles.kpiCaption}>ORDERS</Text>
                </View>
                <Text style={styles.kpiValue}>{sales.length}</Text>
                <Text style={styles.kpiFootnote}>Orders in selected period</Text>
              </View>

              <View style={[styles.kpiCard, styles.revenueCard]}>
                <View style={styles.kpiTopRow}>
                  <View style={styles.kpiIcon}>
                    <MaterialCommunityIcons name="currency-inr" size={20} color={COLORS.primary} />
                  </View>
                  <Text style={styles.kpiCaption}>REVENUE</Text>
                </View>
                <Text style={styles.revenueValue} numberOfLines={1} adjustsFontSizeToFit>
                  ₹{totalAmount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </Text>
                <Text style={styles.kpiFootnote}>Total sales value</Text>
              </View>
            </View>

            <View style={styles.filterSection}>
              <View>
                <Text style={styles.sectionTitle}>Sales activity</Text>
                <Text style={styles.sectionSubtitle}>
                  {filterType ? `Filtered by ${filterType === "Last7days" ? "last 7 days" : filterType}` : "All recorded transactions"}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.filterButton, filterType && styles.filterButtonActive]}
                onPress={() => setFilterModal(true)}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name="tune-variant" size={17} color={COLORS.primary} />
                <Text style={styles.filterButtonText}>Filter</Text>
                <MaterialCommunityIcons name="chevron-down" size={16} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.chartCard}>
              <View style={styles.chartHeader}>
                <View>
                  <Text style={styles.cardTitle}>Monthly revenue</Text>
                  <Text style={styles.cardSubtitle}>Based on the selected sales</Text>
                </View>
                <View style={styles.chartIcon}>
                  <MaterialCommunityIcons name="chart-bar" size={19} color={COLORS.primary} />
                </View>
              </View>
              {monthlyChartData.labels.length > 0 ? (
                <BarChart
                  data={monthlyChartData}
                  width={SCREEN_WIDTH - 64}
                  height={205}
                  fromZero
                  yAxisLabel="₹"
                  yAxisSuffix=""
                  withInnerLines={false}
                  chartConfig={{
                    backgroundGradientFrom: "#FFFFFF",
                    backgroundGradientTo: "#FFFFFF",
                    decimalPlaces: 0,
                    color: (opacity = 1) => `rgba(18, 131, 33, ${opacity})`,
                    labelColor: () => COLORS.textMuted,
                    barPercentage: 0.55,
                    propsForLabels: { fontSize: 10, fontWeight: "600" },
                    propsForBackgroundLines: { stroke: COLORS.border, strokeDasharray: "4 5" },
                  }}
                  style={styles.chart}
                />
              ) : (
                <View style={styles.chartEmpty}>
                  <MaterialCommunityIcons name="chart-box-outline" size={34} color="#A6B9AC" />
                  <Text style={styles.chartEmptyTitle}>No chart data available</Text>
                  <Text style={styles.chartEmptyText}>Sales will appear here when transactions are recorded.</Text>
                </View>
              )}
            </View>

            <View style={styles.ordersHeading}>
              <View>
                <Text style={styles.sectionTitle}>Recent transactions</Text>
                <Text style={styles.sectionSubtitle}>Tap an order to view more information</Text>
              </View>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{sortedSales.length}</Text>
              </View>
            </View>

            {loading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.loadingText}>Loading sales report...</Text>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="file-chart-outline" size={34} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>No sales found</Text>
              <Text style={styles.emptySubtitle}>
                There are no transactions for this selection. Try another date range or reset the filter.
              </Text>
              {!!filterType && (
                <TouchableOpacity
                  style={styles.resetEmptyButton}
                  onPress={() => {
                    setFilterType(null);
                    setPickedDate(null);
                    setSales(allSales);
                  }}
                >
                  <Text style={styles.resetEmptyText}>Clear filter</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null
        }
        ListFooterComponent={
          <View style={styles.footerArea}>
            <View style={styles.exportHeading}>
              <Text style={styles.sectionTitle}>Export report</Text>
              <Text style={styles.sectionSubtitle}>Share your sales data</Text>
            </View>
            <View style={styles.exportRow}>
              <TouchableOpacity
                style={styles.exportButton}
                onPress={exportCSV}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name="file-delimited-outline" size={19} color={COLORS.primary} />
                <Text style={styles.exportButtonText}>Export CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.exportButton, styles.pdfButton]}
                onPress={exportPDF}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons name="file-pdf-box" size={19} color="#FFFFFF" />
                <Text style={styles.pdfButtonText}>Export PDF</Text>
              </TouchableOpacity>
            </View>
            <View style={{ height: 24 }} />
          </View>
        }
      />

      {/* FILTER MODAL */}
      <Modal
        visible={filterModal}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setFilterModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Filter sales report</Text>
            <Text style={styles.modalSubtitle}>Choose the period you want to review.</Text>

            {[
              { key: "date", label: "Specific date", icon: "calendar-today" },
              { key: "month", label: "By month", icon: "calendar-month-outline" },
              { key: "year", label: "By year", icon: "calendar" },
            ].map((option) => (
              <TouchableOpacity
                key={option.key}
                style={styles.modalOption}
                onPress={() => {
                  setFilterType(option.key as any);
                  setShowPicker(true);
                  setFilterModal(false);
                }}
              >
                <View style={styles.modalOptionIcon}>
                  <MaterialCommunityIcons name={option.icon as any} size={19} color={COLORS.primary} />
                </View>
                <Text style={styles.modalOptionText}>{option.label}</Text>
                <MaterialCommunityIcons name="chevron-right" size={19} color={COLORS.textMuted} />
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.modalOption}
              onPress={() => {
                setFilterType("Last7days");
                applyFilter(new Date(), "Last7days");
                setFilterModal(false);
              }}
            >
              <View style={styles.modalOptionIcon}>
                <MaterialCommunityIcons name="calendar-week" size={19} color={COLORS.primary} />
              </View>
              <Text style={styles.modalOptionText}>Last 7 days</Text>
              <MaterialCommunityIcons name="chevron-right" size={19} color={COLORS.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.resetFilterButton}
              onPress={() => {
                setFilterType(null);
                setPickedDate(null);
                setSales(allSales);
                setFilterModal(false);
              }}
            >
              <MaterialCommunityIcons name="filter-remove-outline" size={17} color={COLORS.primary} />
              <Text style={styles.resetFilterText}>Reset filters</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {showPicker && (
        <DateTimePicker
          value={pickedDate || new Date()}
          mode="date"
          display="default"
          onChange={(_, date) => {
            setShowPicker(false);
            if (!date || !filterType || filterType === "Last7days") return;
            setPickedDate(date);
            applyFilter(date, filterType);
          }}
        />
      )}

      {/* SHOP BRANCH MODAL */}
      <Modal
        visible={showShopModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowShopModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowShopModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select shop branch</Text>
            <Text style={styles.modalSubtitle}>View the sales report for a specific branch.</Text>
            {shops.map((shop) => (
              <TouchableOpacity
                key={shop.id}
                style={[styles.modalOption, shop.id === shopId && styles.selectedShopOption]}
                onPress={async () => {
                  setShopId(shop.id);
                  setShopName(shop.shopName || "");
                  const selected = shop as Shop & { shopImage?: string };
                  setShopLogoUrl(selected.shopImage || "");
                  await AsyncStorage.multiSet([
                    ["shopId", shop.id],
                    ["shopName", shop.shopName || ""],
                    ["shopImage", selected.shopImage || ""],
                  ]);
                  setShowShopModal(false);
                }}
              >
                <View style={styles.modalOptionIcon}>
                  <MaterialCommunityIcons name="storefront-outline" size={19} color={COLORS.primary} />
                </View>
                <Text style={styles.modalOptionText} numberOfLines={1}>{shop.shopName}</Text>
                {shop.id === shopId ? (
                  <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.primary} />
                ) : (
                  <MaterialCommunityIcons name="chevron-right" size={19} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingBottom: 17,
    borderBottomLeftRadius: 23,
    borderBottomRightRadius: 23,
  },
  headerTop: { flexDirection: "row", alignItems: "center" },
  headerAction: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center",
  },
  headerTitles: { flex: 1, marginLeft: 12 },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "900" },
  headerSubtitle: { color: "#D8EBDD", fontSize: 11, marginTop: 3 },
  activeShop: {
    marginTop: 14, alignSelf: "flex-start", maxWidth: "100%",
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12,
  },
  activeShopText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", flexShrink: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 20, flexGrow: 1 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13 },
  sectionTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "900" },
  sectionSubtitle: { color: COLORS.textMuted, fontSize: 10, marginTop: 4 },
  reportBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#E8F5EB", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  reportBadgeText: { color: COLORS.primary, fontSize: 9, fontWeight: "900", letterSpacing: 0.5 },
  kpiRow: { flexDirection: "row", gap: 12, marginBottom: 23 },
  kpiCard: {
    flex: 1, minHeight: 137, backgroundColor: COLORS.card, borderRadius: 18,
    padding: 14, borderWidth: 1, borderColor: COLORS.border,
    shadowColor: "#173326", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.045, shadowRadius: 9, elevation: 2,
  },
  ordersCard: { borderTopWidth: 3, borderTopColor: COLORS.primary },
  revenueCard: { borderTopWidth: 3, borderTopColor: "#78A982" },
  kpiTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kpiIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center" },
  kpiCaption: { color: "#91A398", fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  kpiValue: { color: COLORS.textDark, fontSize: 28, fontWeight: "900", marginTop: 12 },
  revenueValue: { color: COLORS.primary, fontSize: 21, fontWeight: "900", marginTop: 17 },
  kpiFootnote: { color: COLORS.textMuted, fontSize: 9, marginTop: 4 },
  filterSection: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 13 },
  filterButton: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#E8F5EB", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  filterButtonActive: { backgroundColor: "#D9EFDF" },
  filterButtonText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  chartCard: {
    backgroundColor: COLORS.card, borderRadius: 19, padding: 15,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 23,
    shadowColor: "#173326", shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04, shadowRadius: 9, elevation: 2,
  },
  chartHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 7 },
  cardTitle: { color: COLORS.textDark, fontSize: 14, fontWeight: "900" },
  cardSubtitle: { color: COLORS.textMuted, fontSize: 10, marginTop: 4 },
  chartIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center" },
  chart: { marginLeft: -10, borderRadius: 12, marginTop: 5 },
  chartEmpty: { height: 165, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  chartEmptyTitle: { color: COLORS.textDark, fontSize: 12, fontWeight: "800", marginTop: 8 },
  chartEmptyText: { color: COLORS.textMuted, fontSize: 10, textAlign: "center", marginTop: 4, lineHeight: 15 },
  ordersHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  countBadge: { minWidth: 30, height: 28, paddingHorizontal: 9, borderRadius: 14, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center" },
  countBadgeText: { color: COLORS.primary, fontSize: 11, fontWeight: "900" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 11 },
  orderCard: {
    backgroundColor: COLORS.card, borderRadius: 17, marginBottom: 10,
    borderWidth: 1, borderColor: COLORS.border, overflow: "hidden",
    shadowColor: "#173326", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035, shadowRadius: 7, elevation: 1,
  },
  orderMain: { flexDirection: "row", alignItems: "center", padding: 13 },
  orderIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center", marginRight: 11 },
  orderInfo: { flex: 1, minWidth: 0 },
  orderNo: { color: COLORS.textDark, fontSize: 12, fontWeight: "900" },
  orderDate: { color: COLORS.textMuted, fontSize: 9, marginTop: 5 },
  customerName: { color: COLORS.textMuted, fontSize: 10, marginTop: 5 },
  orderRight: { alignItems: "flex-end", marginLeft: 7 },
  orderAmount: { color: COLORS.primary, fontSize: 13, fontWeight: "900" },
  orderExpandHint: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 7 },
  expandHintText: { color: COLORS.textMuted, fontSize: 9, fontWeight: "700" },
  expandedContent: { paddingHorizontal: 13, paddingBottom: 13 },
  expandedDivider: { height: 1, backgroundColor: COLORS.border, marginBottom: 11 },
  expandedMeta: { flexDirection: "row", justifyContent: "space-between", marginBottom: 11 },
  metaLabel: { color: COLORS.textMuted, fontSize: 10 },
  metaValue: { color: COLORS.textDark, fontSize: 11, fontWeight: "800" },
  viewDetailsButton: { backgroundColor: COLORS.primary, borderRadius: 11, paddingVertical: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  viewDetailsText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  emptyCard: { backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 23, alignItems: "center", marginTop: 3 },
  emptyIcon: { width: 64, height: 64, borderRadius: 21, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { color: COLORS.textDark, fontSize: 14, fontWeight: "900" },
  emptySubtitle: { color: COLORS.textMuted, fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 7, maxWidth: 270 },
  resetEmptyButton: { marginTop: 14, backgroundColor: "#E8F5EB", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  resetEmptyText: { color: COLORS.primary, fontSize: 10, fontWeight: "900" },
  footerArea: { paddingTop: 18 },
  exportHeading: { marginBottom: 11 },
  exportRow: { flexDirection: "row", gap: 10 },
  exportButton: { flex: 1, minHeight: 47, borderRadius: 13, borderWidth: 1, borderColor: "#BBDCC3", backgroundColor: "#E8F5EB", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  exportButtonText: { color: COLORS.primary, fontSize: 11, fontWeight: "900" },
  pdfButton: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pdfButtonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(8,25,15,0.48)", justifyContent: "center", padding: 22 },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 19 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: "#DCE6DE", alignSelf: "center", marginBottom: 17 },
  modalTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: "900" },
  modalSubtitle: { color: COLORS.textMuted, fontSize: 10, lineHeight: 16, marginTop: 5, marginBottom: 13 },
  modalOption: { flexDirection: "row", alignItems: "center", padding: 11, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, marginTop: 8, gap: 10 },
  selectedShopOption: { backgroundColor: "#F0F8F2", borderColor: "#BBDCC3" },
  modalOptionIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center" },
  modalOptionText: { color: COLORS.textDark, fontSize: 11, fontWeight: "800", flex: 1 },
  resetFilterButton: { marginTop: 13, paddingVertical: 12, borderRadius: 12, backgroundColor: "#E8F5EB", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 7 },
  resetFilterText: { color: COLORS.primary, fontSize: 11, fontWeight: "900" },
});
