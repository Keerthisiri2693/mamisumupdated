
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  BackHandler,
  Alert,
  ToastAndroid,
  Modal,
  Platform,
  RefreshControl,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";

/* 🌿 THEME */
const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#6B7280",
  pending: "#F59E0B",
  delivered: "#16A34A",
  cancelled: "#DC2626",
  progress: "#2563EB",
  border: "#D1E7DD",
};

const API_BASE_URL = "https://api.mamisum.com";

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedFilter, setSelectedFilter] = useState("All");
  const [filterVisible, setFilterVisible] = useState(false);

  /* ================= FETCH ORDERS ================= */

  const fetchOrders = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const token = await AsyncStorage.getItem("token");

      if (!token) {
        setOrders([]);
        return;
      }

      const res = await fetch(
        `${API_BASE_URL}/api/Order/my-orders`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      const text = await res.text();

      console.log("ORDERS API STATUS:", res.status);
      console.log("ORDERS API RESPONSE:", text);

      if (!res.ok) {
        throw new Error(
          `Orders API failed: ${res.status} ${text}`
        );
      }

      let json: any = [];

      try {
        json = text ? JSON.parse(text) : [];
      } catch (error) {
        console.log("Invalid orders JSON:", text);
        json = [];
      }

      // Handle array response or common wrapped API responses
      const orderList = Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.orders)
        ? json.orders
        : [];

      // Latest orders first
      const sortedOrders = [...orderList].reverse();

      setOrders(sortedOrders);

    } catch (error) {
      console.log("FETCH ORDERS ERROR:", error);
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* ================= INITIAL LOAD ================= */

  useEffect(() => {
    fetchOrders();
  }, []);

  /* ================= REFRESH ON SCREEN FOCUS ================= */

  useFocusEffect(
    useCallback(() => {
      const backHandler = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          router.replace("/customerhome/customerhome");
          return true;
        }
      );

      return () => backHandler.remove();
    }, [router])
  );

  /* ================= DATE FORMAT ================= */

  const formatDateTime = (date: string) => {
    const d = new Date(date);

    if (isNaN(d.getTime())) {
      return "";
    }

    return `${d.toDateString()} • ${d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  /* ================= CUSTOMER ORDER STATUS ================= */

  const getCustomerOrderStatus = (order: any) => {
    const items = order.items || [];

    if (items.length === 0) return "Pending";

    const statuses = items.map((i: any) =>
      String(i.deliveryStatus || "").toLowerCase()
    );

    if (statuses.every((s: string) => s === "delivered")) {
      return "Delivered";
    }

    if (statuses.every((s: string) => s === "cancelled")) {
      return "Cancelled";
    }

    if (
      statuses.some((s: string) =>
        ["ready", "inprogress", "in progress"].includes(s)
      )
    ) {
      return "InProgress";
    }

    return "Pending";
  };

  /* ================= STATUS UI ================= */

  const getStatusConfig = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return {
          color: COLORS.pending,
          icon: "clock-outline" as const,
        };

      case "inprogress":
        return {
          color: COLORS.progress,
          icon: "progress-clock" as const,
        };

      case "delivered":
        return {
          color: COLORS.delivered,
          icon: "check-circle-outline" as const,
        };

      case "cancelled":
        return {
          color: COLORS.cancelled,
          icon: "close-circle-outline" as const,
        };

      default:
        return {
          color: COLORS.textMuted,
          icon: "help-circle-outline" as const,
        };
    }
  };

  /* ================= FILTER ================= */

  const filteredOrders =
    selectedFilter === "All"
      ? orders
      : orders.filter(
          (order) =>
            getCustomerOrderStatus(order).toLowerCase() ===
            selectedFilter.toLowerCase()
        );

  /* ================= CANCEL ORDER ================= */

  const cancelOrder = async (order: any) => {
    Alert.alert(
      "Cancel Order",
      "Are you sure you want to cancel this order?",
      [
        {
          text: "No",
          style: "cancel",
        },
        {
          text: "Yes, Cancel",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem("token");

              if (!token) {
                Alert.alert("Error", "User not logged in");
                return;
              }

              const payload = {
                ...order,
                orderStatus: "cancel",
                items: (order?.items ?? []).map((item: any) => ({
                  ...item,
                  deliveryStatus: "cancelled",
                })),
              };

              const res = await fetch(
                `${API_BASE_URL}/api/Order/${order.id}`,
                {
                  method: "PUT",
                  headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    Accept: "application/json",
                  },
                  body: JSON.stringify(payload),
                }
              );

              if (!res.ok) {
                const errorText = await res.text();

                Alert.alert(
                  "Cancel failed",
                  errorText || "Unable to cancel order"
                );

                return;
              }

              if (Platform.OS === "android") {
                ToastAndroid.show(
                  "Order cancelled successfully",
                  ToastAndroid.SHORT
                );
              } else {
                Alert.alert(
                  "Success",
                  "Order cancelled successfully"
                );
              }

              await fetchOrders(true);

            } catch (error) {
              console.error("Cancel order error:", error);
              Alert.alert("Error", "Something went wrong");
            }
          },
        },
      ]
    );
  };

  /* ================= EMPTY ORDERS UI ================= */

  const renderEmptyOrders = () => {
    const noOrdersAtAll = orders.length === 0;

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconContainer}>
          <MaterialCommunityIcons
            name="shopping-outline"
            size={58}
            color={COLORS.primary}
          />
        </View>

        <Text style={styles.emptyTitle}>
          {noOrdersAtAll
            ? "No Recent Orders"
            : "No Orders Found"}
        </Text>

        <Text style={styles.emptySubtitle}>
          {noOrdersAtAll
            ? "You haven't placed any orders yet. Your recent orders will appear here."
            : `There are no ${selectedFilter.toLowerCase()} orders at the moment.`}
        </Text>

        {noOrdersAtAll && (
          <TouchableOpacity
            style={styles.shopButton}
            activeOpacity={0.85}
            onPress={() =>
              router.replace("/customerhome/customerhome")
            }
          >
            <MaterialCommunityIcons
              name="cart-outline"
              size={19}
              color="#FFFFFF"
            />

            <Text style={styles.shopButtonText}>
              Start Shopping
            </Text>
          </TouchableOpacity>
        )}

        {!noOrdersAtAll && (
          <TouchableOpacity
            style={styles.clearFilterButton}
            onPress={() => setSelectedFilter("All")}
          >
            <Text style={styles.clearFilterText}>
              View All Orders
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  /* ================= ORDER CARD ================= */

  const renderOrder = ({ item }: { item: any }) => {
    if (!item) return null;

    const displayStatus = getCustomerOrderStatus(item);
    const status = getStatusConfig(displayStatus);

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.85}
        onPress={() => {
          if (!item?.id) return;

          router.push({
            pathname: "/customerorder/customerorderdetails",
            params: {
              orderId: item.id.toString(),
            },
          });
        }}
      >
        <View style={styles.rowBetween}>
          <Text style={styles.orderNo}>
            {item?.orderNo ?? "Order"}
          </Text>

          <View
            style={[
              styles.statusChip,
              { backgroundColor: status.color },
            ]}
          >
            <MaterialCommunityIcons
              name={status.icon}
              size={14}
              color="#FFFFFF"
            />

            <Text style={styles.statusText}>
              {displayStatus}
            </Text>
          </View>
        </View>

        <View style={styles.orderDivider} />

        <View style={styles.orderInfoRow}>
          <MaterialCommunityIcons
            name="package-variant"
            size={17}
            color={COLORS.textMuted}
          />

          <Text style={styles.metaText}>
            {(item?.items?.length ?? 0)} items
          </Text>

          <View style={styles.dot} />

          <Text style={styles.amountText}>
            ₹{item?.totalBillAmount ?? 0}
          </Text>
        </View>

        <View style={styles.dateRow}>
          <MaterialCommunityIcons
            name="calendar-clock"
            size={15}
            color={COLORS.textMuted}
          />

          <Text style={styles.dateText}>
            {item?.createdAt
              ? formatDateTime(item.createdAt)
              : ""}
          </Text>
        </View>

        {(displayStatus === "Pending" ||
          displayStatus === "InProgress") && (
          <TouchableOpacity
            style={styles.cancelBtn}
            activeOpacity={0.8}
            onPress={() => cancelOrder(item)}
          >
            <MaterialCommunityIcons
              name="close-circle-outline"
              size={15}
              color={COLORS.cancelled}
            />

            <Text style={styles.cancelText}>
              CANCEL ORDER
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  /* ================= MAIN UI ================= */

  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 10 },
        ]}
      >
        <TouchableOpacity
          onPress={() =>
            router.replace("/customerhome/customerhome")
          }
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={26}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {t("myorder")}
        </Text>

        <TouchableOpacity
          onPress={() => setFilterVisible(true)}
        >
          <MaterialCommunityIcons
            name="filter-variant"
            size={24}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      </View>

      {/* FILTER MODAL */}
      <Modal
        transparent
        visible={filterVisible}
        animationType="fade"
        onRequestClose={() => setFilterVisible(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={() => setFilterVisible(false)}
        >
          <View style={styles.dropdown}>
            {[
              "All",
              "Pending",
              "InProgress",
              "Delivered",
              "Cancelled",
            ].map((status) => (
              <TouchableOpacity
                key={status}
                style={[
                  styles.dropdownItem,
                  selectedFilter === status &&
                    styles.selectedDropdownItem,
                ]}
                onPress={() => {
                  setSelectedFilter(status);
                  setFilterVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    selectedFilter === status &&
                      styles.selectedDropdownText,
                  ]}
                >
                  {status}
                </Text>

                {selectedFilter === status && (
                  <MaterialCommunityIcons
                    name="check"
                    size={20}
                    color={COLORS.primary}
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* LOADING / ORDER LIST / EMPTY STATE */}
      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator
            size="large"
            color={COLORS.primary}
          />

          <Text style={styles.loadingText}>
            Loading orders...
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredOrders}
          keyExtractor={(item, index) =>
            item?.id
              ? item.id.toString()
              : index.toString()
          }
          renderItem={renderOrder}
          contentContainerStyle={[
            styles.listContent,
            filteredOrders.length === 0 &&
              styles.emptyListContent,
          ]}
          ListEmptyComponent={renderEmptyOrders}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchOrders(true)}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        />
      )}
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 15,
    minHeight: 65,
    justifyContent: "space-between",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 18,
  },

  listContent: {
    padding: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },

  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },

  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textMuted,
  },

  /* EMPTY STATE */

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 40,
  },

  emptyIconContainer: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#E3F2E7",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },

  emptyTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: COLORS.textDark,
    textAlign: "center",
  },

  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
    lineHeight: 22,
    marginTop: 9,
    maxWidth: 290,
  },

  shopButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 25,
  },

  shopButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },

  clearFilterButton: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
  },

  clearFilterText: {
    color: COLORS.primary,
    fontWeight: "700",
  },

  /* ORDER CARD */

  orderCard: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 5,
  },

  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  orderNo: {
    fontWeight: "800",
    fontSize: 15,
    color: COLORS.textDark,
  },

  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 4,
  },

  statusText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 11,
  },

  orderDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },

  orderInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  metaText: {
    color: COLORS.textMuted,
    fontSize: 13,
  },

  amountText: {
    color: COLORS.textDark,
    fontWeight: "800",
    fontSize: 14,
  },

  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.textMuted,
  },

  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 9,
    gap: 6,
  },

  dateText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },

  cancelBtn: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 13,
    backgroundColor: "#FEF2F2",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },

  cancelText: {
    color: COLORS.cancelled,
    fontSize: 11,
    fontWeight: "800",
  },

  /* FILTER MODAL */

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
  },

  dropdown: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 40,
    borderRadius: 14,
    paddingVertical: 6,
    elevation: 5,
  },

  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  selectedDropdownItem: {
    backgroundColor: "#E8F5E9",
  },

  dropdownText: {
    fontWeight: "700",
    color: COLORS.textDark,
    fontSize: 14,
  },

  selectedDropdownText: {
    color: COLORS.primary,
  },
});