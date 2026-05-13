import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Alert,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { format, parseISO } from "date-fns";
import { BackHandler, Platform } from "react-native";
const API_BASE_URL = "https://api.mamisum.com";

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
  productId: string;
  itemName: string;
  quantity: number;
  unit: string;
  price: string;
  deliveryStatus: string;
};

type OrderDetails = {
  id: string;
  orderNo: string;
  items: OrderItem[];
  sgst: string;
  cgst: string;
  totalBillAmount: string;
  orderStatus: string;
  createdAt: string;
};

/* ================= SCREEN ================= */
export default function SalesOrderDetails() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderDetails | null>(null);

  useEffect(() => {
    fetchOrderDetails();
  }, []);

  useEffect(() => {
  if (Platform.OS !== "android") return;

  const backAction = () => {
    router.replace("/sellerhome/salesreport"); // ✅ your target page
    return true; // ⛔ prevent default back
  };

  const backHandler = BackHandler.addEventListener(
    "hardwareBackPress",
    backAction
  );

  return () => backHandler.remove();
}, []);


  const fetchOrderDetails = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        Alert.alert("Session expired");
        return;
      }

      const res = await fetch(
        `${API_BASE_URL}/api/Order/${orderId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await res.json();
      setOrder(data);
    } catch {
      Alert.alert("Failed to load order details");
    } finally {
      setLoading(false);
    }
  };

  /* ================= HELPERS ================= */
  const formatQuantity = (qty: number, unit: string) => {
    if (unit === "g" && qty >= 1000) {
      return `${(qty / 1000).toFixed(2)} kg`;
    }
    return `${qty} ${unit}`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <ActivityIndicator style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  }

  if (!order) return null;

  /* ================= UI ================= */
  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER (NO NOTCH GAP FIXED ✅) */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <MaterialCommunityIcons
          name="arrow-left"
          size={24}
          color="#FFF"
          onPress={() =>  router.replace("/sellerhome/salesreport")}
        />
        <Text style={styles.headerTitle}>Order Details</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* SUMMARY */}
      <View style={styles.summaryCard}>
        <Text style={styles.orderNo}>#{order.orderNo}</Text>
        <Text style={styles.date}>
          {format(parseISO(order.createdAt), "dd MMM yyyy, hh:mm a")}
        </Text>

       
      </View>

      {/* ITEMS */}
      <Text style={styles.sectionTitle}>Items</Text>

      <FlatList
        data={order.items}
        keyExtractor={(i) => i.productId}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View>
              <Text style={styles.itemName}>{item.itemName}</Text>
              <Text style={styles.itemQty}>
                {formatQuantity(item.quantity, item.unit)}
              </Text>
            </View>

            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.itemPrice}>₹{item.price}</Text>
              <Text style={styles.itemStatus}>
                {item.deliveryStatus}
              </Text>
            </View>


            
          </View>

          
        )}
      />

       <View style={styles.summaryCard}>
       

        <View style={styles.summaryRow}>
          <Text style={styles.label}>Total Amount</Text>
          <Text style={styles.total}>₹{order.totalBillAmount}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "900",
  },

  summaryCard: {
    backgroundColor: "#FFF",
    margin: 16,
    padding: 18,
    borderRadius: 16,
  },

  orderNo: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.textDark,
  },

  date: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 12,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },

  label: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  value: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textDark,
  },

  total: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.primary,
  },

  sectionTitle: {
    fontSize: 15,
    fontWeight: "900",
    marginHorizontal: 16,
    marginBottom: 8,
    color: COLORS.textDark,
  },

  itemCard: {
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  itemName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  itemQty: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  itemPrice: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.primary,
  },

  itemStatus: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
});
