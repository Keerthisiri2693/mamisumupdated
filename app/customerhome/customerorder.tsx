import React, { useEffect, useState } from "react";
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
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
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
};

const API_BASE_URL = "https://api.mamisum.com";

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedFilter, setSelectedFilter] = useState("All");
  const [filterVisible, setFilterVisible] = useState(false);

  useEffect(() => {
    fetchOrders();

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        router.replace("/customerhome/customerhome");
        return true;
      }
    );

    return () => backHandler.remove();
  }, []);

  /* 🔄 FETCH ORDERS */
const fetchOrders = async () => {
  try {
    setLoading(true);
    const token = await AsyncStorage.getItem("token");
    if (!token) return;

    const res = await fetch(`${API_BASE_URL}/api/Order/my-orders`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const text = await res.text();

    let json: any[] = [];
    try {
      json = JSON.parse(text);
    } catch (e) {
      console.log("Invalid JSON:", text);
    }

    setOrders(Array.isArray(json) ? json.reverse() : []);
  } catch (e) {
    console.log("Fetch orders error:", e);
  } finally {
    setLoading(false);
  }
};


  const formatDateTime = (date: string) => {
  const d = new Date(date);
  return `${d.toDateString()} • ${d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

  /* ✅ CUSTOMER ORDER STATUS (DERIVED) */
  const getCustomerOrderStatus = (order: any) => {
    const items = order.items || [];

    if (items.length === 0) return "Pending";

    if (items.every((i: any) => i.deliveryStatus === "delivered"))
      return "Delivered";

    if (
      items.some((i: any) =>
        ["ready", "inprogress"].includes(i.deliveryStatus)
      )
    )
      return "InProgress";

    if (items.every((i: any) => i.deliveryStatus === "Cancelled"))
      return "Cancelled";

    return "Pending";
  };

  /* 🎨 STATUS UI */
  const getStatusConfig = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return { color: COLORS.pending, icon: "clock-outline" };
      case "inprogress":
        return { color: COLORS.progress, icon: "progress-clock" };
      case "delivered":
        return { color: COLORS.delivered, icon: "check-circle-outline" };
      case "cancelled":
        return { color: COLORS.cancelled, icon: "close-circle-outline" };
      default:
        return { color: COLORS.textMuted, icon: "help-circle-outline" };
    }
  };

  /* 🔹 FILTER */
  const filteredOrders =
    selectedFilter === "All"
      ? orders
      : orders.filter(
          (o) =>
            getCustomerOrderStatus(o).toLowerCase() ===
            selectedFilter.toLowerCase()
        );

const cancelOrder = async (order: any) => {
  Alert.alert(
    "Cancel Order",
    "Are you sure you want to cancel this order?",
    [
      { text: "No", style: "cancel" },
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

            // 🔥 FULL PAYLOAD as backend expects
            const payload = {
              ...order,
              orderStatus: "cancel", // ⚠️ backend expects lowercase
              items: (order?.items ?? []).map((i: any) => ({
  ...i,
  deliveryStatus: "cancelled",
})),
            };

            const res = await fetch(
              `${API_BASE_URL}/api/Order/${order.id}`,
              {
                method: "PUT", // ✅ MUST be PUT
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
              }
            );

            if (!res.ok) {
              const err = await res.text();
              Alert.alert("Cancel failed", err || "Unable to cancel order");
              return;
            }

            ToastAndroid.show(
              "Order cancelled successfully",
              ToastAndroid.SHORT
            );

            fetchOrders(); // 🔄 refresh list
          } catch (error) {
            console.error("Cancel order error:", error);
            Alert.alert("Error", "Something went wrong");
          }
        },
      },
    ]
  );
};

  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity onPress={() => router.replace("/customerhome/customerhome")}>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("myorder")}</Text>
        <TouchableOpacity onPress={() => setFilterVisible(true)}>
          <MaterialCommunityIcons name="filter-variant" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* FILTER MODAL */}
      <Modal transparent visible={filterVisible}>
        <TouchableOpacity style={styles.overlay} onPress={() => setFilterVisible(false)}>
          <View style={styles.dropdown}>
            {["All", "Pending", "InProgress", "Delivered", "Cancelled"].map(s => (
              <TouchableOpacity
                key={s}
                style={styles.dropdownItem}
                onPress={() => {
                  setSelectedFilter(s);
                  setFilterVisible(false);
                }}
              >
                <Text style={styles.dropdownText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : (
       <FlatList
  data={filteredOrders}
  keyExtractor={(item, index) =>
    item?.id ? item.id.toString() : index.toString()
  }
  contentContainerStyle={{ padding: 16 }}
  renderItem={({ item }) => {
    if (!item) return null;

    const displayStatus = getCustomerOrderStatus(item);
    const status = getStatusConfig(displayStatus);

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.85}
        onPress={() =>
          item?.id &&
          router.push({
            pathname: "/customerorder/customerorderdetails",
            params: { orderId: item.id.toString() },
          })
        }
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
              color="#fff"
            />
            <Text style={styles.statusText}>
              {displayStatus}
            </Text>
          </View>
        </View>

        <Text style={styles.metaText}>
          {(item?.items?.length ?? 0)} items • ₹
          {item?.totalBillAmount ?? 0}
        </Text>

        <Text style={styles.dateText}>
          {item?.createdAt
            ? formatDateTime(item.createdAt)
            : ""}
        </Text>

        {(displayStatus === "Pending" ||
          displayStatus === "InProgress") && (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => cancelOrder(item)}
          >
            <Text style={styles.cancelText}>
              CANCEL
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  }}
/>

      )}
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    height: 80,
  },
  headerTitle: { flex: 1, textAlign: "center", color: "#fff", fontWeight: "800" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", justifyContent: "center" },
  dropdown: { backgroundColor: "#fff", margin: 40, borderRadius: 14 },
  dropdownItem: { padding: 14 },
  dropdownText: { fontWeight: "700" },
  orderCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, marginBottom: 14 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between" },
  orderNo: { fontWeight: "800" },
  statusChip: { flexDirection: "row", padding: 6, borderRadius: 10 },
  statusText: { color: "#fff", fontWeight: "800", marginLeft: 4 },
  metaText: { marginTop: 8, color: COLORS.textMuted },
cancelBtn: {
  alignSelf: "flex-end",
  marginTop: 8,
  backgroundColor: COLORS.cancelled,
  paddingHorizontal: 10,
  paddingVertical: 4,
  borderRadius: 12,
},

cancelText: {
  color: "#fff",
  fontSize: 10,
  fontWeight: "800",
},

dateText: {
  marginTop: 4,
  fontSize: 12,
  color: COLORS.textMuted,
},

});
