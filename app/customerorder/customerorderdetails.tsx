import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Alert,ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useTranslation } from "react-i18next";
import { Audio } from "expo-av";

/* 🌿 THEME */
const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
  pending: "#F59E0B",
  delivered: "#16A34A",
  cancelled: "#DC2626",
  progress: "#2563EB",
};

const API_BASE_URL = "https://api.mamisum.com";
const TRACK_STEPS = ["Placed", "In Progress", "Delivered"];

export default function OrderDetailsScreen() {
  const { orderId,shopId } = useLocalSearchParams<{ orderId: string,shopId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<any>(null);


const [customerProfile, setCustomerProfile] = useState<any>(null);


  /* 🎙️ VOICE STATE */
  const soundRef = useRef<Audio.Sound | null>(null);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pendingInvoice, setPendingInvoice] = useState(false);


useEffect(() => {
  if (orderId) {
    fetchOrderDetails(orderId);
    fetchCustomerProfile();
  
  }
}, [orderId]);



const fetchCustomerProfile = async () => {
  try {
    const token = await AsyncStorage.getItem("token");
    if (!token) return;

    const res = await fetch(
      `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      console.log("CUSTOMER PROFILE FAILED");
      return;
    }

    const json = await res.json();
    setCustomerProfile(json);
  } catch (e) {
    console.log("CUSTOMER PROFILE ERROR", e);
  }
};

  const fetchShopProfile = async (shopId: string) => {
  try {
    const token = await AsyncStorage.getItem("token");
    if (!token) return;

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/${shopId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!res.ok) {
      console.log("SHOP PROFILE FAILED");
      return;
    }

    const json = await res.json();
    setShop(json);
  } catch (e) {
    console.log("SHOP PROFILE ERROR", e);
  }
};

const fetchShopFromProduct = async (productId: string) => {
  try {
    const token = await AsyncStorage.getItem("token");
    if (!token) return;

    const res = await fetch(
      `${API_BASE_URL}/api/Product/${productId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "*/*",
        },
      }
    );

    if (!res.ok) return;

    const json = await res.json();

    const shopId = json?.product?.shopId;
    if (shopId) {
      fetchShopProfile(shopId);
    }
  } catch (e) {
    console.log("FETCH PRODUCT ERROR", e);
  }
};



  /* 🔄 FETCH ORDER */
  const fetchOrderDetails = async (id: string) => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_BASE_URL}/api/Order`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const json = await res.json();
      if (Array.isArray(json)) {
        const foundOrder = json.find((o) => o.id === id);
        setOrder(foundOrder || null);
     const firstProductId = foundOrder?.items?.[0]?.productId;
if (firstProductId) {
  fetchShopFromProduct(firstProductId);
}

      }
    } catch (e) {
      console.log("ORDER_DETAILS_ERROR", e);
    } finally {
      setLoading(false);
    }
  };

  /* 🎙️ PLAY / PAUSE VOICE */
  const togglePlayVoice = async (itemId: string, url: string) => {
    try {
      if (playingItemId === itemId && isPlaying) {
        await soundRef.current?.pauseAsync();
        setIsPlaying(false);
        return;
      }

      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      const { sound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true }
      );

      soundRef.current = sound;
      setPlayingItemId(itemId);
      setIsPlaying(true);

      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
          setPlayingItemId(null);
          setIsPlaying(false);
          sound.unloadAsync();
          soundRef.current = null;
        }
      });
    } catch (e) {
      console.log("VOICE PLAY ERROR", e);
    }
  };

  /* 🎨 STATUS COLOR */
  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case "pending":
        return COLORS.pending;
      case "inprogress":
        return COLORS.progress;
      case "delivered":
        return COLORS.delivered;
      case "cancelled":
        return COLORS.cancelled;
      default:
        return COLORS.textMuted;
    }
  };
const fetchProductsForInvoice = async (items: any[]) => {
  const token = await AsyncStorage.getItem("token");
  const map: Record<string, any> = {};

  await Promise.all(
    items.map(async (item) => {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/Product/${item.productId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (res.ok) {
          const json = await res.json();
          map[item.productId] = json.product;
        }
      } catch (e) {
        console.log("PRODUCT FETCH ERROR", item.productId, e);
      }
    })
  );

  return map;
};

const onInvoice = async () => {
  try {
    // 🔒 HARD SAFETY CHECKS
    if (!order) {
      Alert.alert("Invoice error", "Order not loaded yet");
      return;
    }

   if (!shop) {
  setPendingInvoice(true);
  Alert.alert("Please wait", "Preparing invoice…");
  return;
}


    if (!order.items || order.items.length === 0) {
      Alert.alert("Invoice error", "Order items missing");
      return;
    }

    /* 🧑 CUSTOMER */
    const primaryAddress =
      customerProfile?.addresses?.find((a: any) => a.isPrimary) ||
      customerProfile?.addresses?.[0];

    const customer = {
      name: customerProfile?.name || "Customer",
      mobile: customerProfile?.mobileNo || "-",
      email: customerProfile?.emailId || "-",
      address: primaryAddress
        ? `${primaryAddress.addressLine}, ${primaryAddress.city}, ${primaryAddress.state}`
        : "Address not available",
    };

    /* 📦 ITEMS */
/* 📦 ITEMS (WITH PRODUCT DETAILS) */
const productMap = await fetchProductsForInvoice(order.items);
const formatProductQuantity = (
  qty: number | string,
  unit: string
) => {
  const q = Number(qty);

  if (unit === "kg") {
    // backend uses 0.001 as base kg
    if (q === 0.001) return "1 kg";
    if (q < 1) return `${q * 1000} g`; // optional
    return `${q} kg`;
  }

  return `${q} ${unit}`;
};

const itemsHtml = order.items
  .map((item: any) => {
    const product = productMap[item.productId]; // ✅ IMPORTANT

    const productQty = product
      ? formatProductQuantity(product.productQuantity, product.unit)
      : "-";

    const productPrice = product
      ? Number(product.productPrice).toFixed(2)
      : Number(item.price).toFixed(2);

    return `
      <tr>
        <td>
          <b>${item.itemName}</b><br/>
          <span style="font-size:12px;color:#555;">
            Product: ${productQty} @ ₹${productPrice}
          </span>
        </td>
        <td>
  ${(() => {
    const qty = Number(item.quantity);
    const unit = (item.unit || "").toLowerCase();

    if (unit === "g" && qty >= 1000) {
      return `${(qty / 1000).toFixed(2)} kg`;
    }

    return `${qty} ${item.unit}`;
  })()}
</td>
        <td style="text-align:right;">
          ₹${Number(item.price).toFixed(2)}
        </td>
      </tr>
    `;
  })
  .join("");




    /* 🧾 INVOICE HTML */
    const html = `
      <html>
        <head>
          <meta charset="UTF-8" />
          <style>
            body { font-family: Arial; padding: 20px; color:#333; }
            h2 { text-align:center; color:#2E7D32; }
            table { width:100%; border-collapse:collapse; margin-top:16px; }
            th, td { border:1px solid #ddd; padding:8px; font-size:13px; }
            th { background:#f3f3f3; }
            .section { margin-top:16px; font-size:13px; }
            .row { display:flex; justify-content:space-between; }
            .total { font-size:16px; font-weight:bold; }
          </style>
        </head>

        <body>
          <h2>INVOICE</h2>

          <div class="section">
            <b>${shop.shopName}</b><br/>
            ${shop.shopAddress || ""}, ${shop.shopCity || ""}<br/>
            ${shop.shopState || ""}<br/>
            Phone: ${shop.mobileNo || "-"}<br/>
            Email: ${shop.emailId || "-"}
          </div>

          <div class="section">
            <b>Billed To:</b><br/>
            ${customer.name}<br/>
            ${customer.address}<br/>
            ${customer.mobile}<br/>
            ${customer.email}
          </div>

          <div class="section row">
            <div><b>Order No:</b> ${order.orderNo}</div>
            <div><b>Date:</b> ${new Date(order.createdAt).toDateString()}</div>
          </div>

          <table>
            <tr>
              <th>Item</th>
              <th>Qty</th>
              <th style="text-align:right;">Price</th>
            </tr>
            ${itemsHtml}
          </table>

          <div class="section row total">
            <div>Total Payable</div>
            <div>₹${Number(order.totalBillAmount || 0).toFixed(2)}</div>
          </div>

          <p style="text-align:center;margin-top:20px;">
            Thank you for shopping with <b>Mamisum</b> ❤️
          </p>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: "Invoice",
      });
    } else {
      Alert.alert("Invoice generated", "Invoice saved successfully");
    }
  } catch (e) {
    console.log("INVOICE ERROR:", e);
    Alert.alert("Invoice Error", "Failed to generate invoice");
  }
};



 
  const getActiveStep = () => {
    if (order?.orderStatus === "Pending") return 0;
    if (order?.orderStatus === "InProgress") return 1;
    if (order?.orderStatus === "Delivered") return 2;
    return 0;
  };

  if (loading) {
    return <ActivityIndicator style={{ marginTop: 60 }} />;
  }

  if (!order) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Order not found</Text>
      </View>
    );
  }

  const activeStep = getActiveStep();

 return (
  <View style={styles.container}>
    {/* HEADER */}
    <View
      style={[
        styles.header,
        { paddingTop: insets.top, height: 56 + insets.top },
      ]}
    >
      <TouchableOpacity onPress={() => router.back()}>
        <MaterialCommunityIcons
          name="arrow-left"
          size={26}
          color={COLORS.card}
        />
      </TouchableOpacity>

      <Text style={styles.headerTitle}>{t("orderdetails")}</Text>
      <View style={{ width: 26 }} />
    </View>

    {/* 🔥 SCROLL VIEW ADDED */}
   <ScrollView
  contentContainerStyle={[
    styles.content,
    { paddingBottom: 40 + insets.bottom }, // 🔥 key fix
  ]}
  showsVerticalScrollIndicator={false}
>
      {/* SUMMARY */}
      <View style={styles.summaryCard}>
        <Text style={styles.orderNo}>{order.orderNo}</Text>

        <View
          style={[
            styles.statusChip,
            { backgroundColor: getStatusColor(order.orderStatus) },
          ]}
        >
          <MaterialCommunityIcons name="truck-fast" size={14} color="#fff" />
          <Text style={styles.statusText}>{order.orderStatus}</Text>
        </View>

        <Text style={styles.dateText}>
          {new Date(order.createdAt).toDateString()}
        </Text>
      </View>

      {/* TRACKING */}
      <View style={styles.timelineCard}>
        {TRACK_STEPS.map((step, index) => (
          <View key={step} style={styles.timelineRow}>
            <View
              style={[
                styles.timelineDot,
                {
                  backgroundColor:
                    index <= activeStep
                      ? COLORS.primary
                      : COLORS.border,
                },
              ]}
            />
            <Text
              style={[
                styles.timelineText,
                {
                  color:
                    index <= activeStep
                      ? COLORS.textDark
                      : COLORS.textMuted,
                },
              ]}
            >
              {step}
            </Text>
          </View>
        ))}
      </View>

      {/* ITEMS */}
      <Text style={styles.sectionTitle}>Items</Text>

      <FlatList
        data={order.items || []}
        keyExtractor={(item, index) =>
          item.productId ?? index.toString()
        }
        scrollEnabled={false}   // 🔥 key fix
        renderItem={({ item }) => (
          <View style={styles.itemCard}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemName}>{item.itemName}</Text>

              <Text style={styles.itemPrice}>
                ₹{parseFloat(item.price).toFixed(2)}
              </Text>
            </View>

           <Text style={styles.itemMeta}>
  {(() => {
    const qty = Number(item.quantity);
    const unit = (item.unit || "").toLowerCase();

    if (unit === "g" && qty >= 1000) {
      return `Qty: ${(qty / 1000).toFixed(2)} kg`;
    }

    return `Qty: ${qty} ${item.unit}`;
  })()}
</Text>


            {item.voiceMessageUrl?.startsWith("http") && (
              <TouchableOpacity
                onPress={() =>
                  togglePlayVoice(item.productId, item.voiceMessageUrl)
                }
                style={styles.voiceBtn}
              >
                <MaterialCommunityIcons
                  name={
                    playingItemId === item.productId && isPlaying
                      ? "pause-circle"
                      : "play-circle"
                  }
                  size={22}
                  color={COLORS.primary}
                />
                <Text style={styles.voiceText}>
                  {playingItemId === item.productId && isPlaying
                    ? "Pause voice"
                    : "Play voice"}
                </Text>
              </TouchableOpacity>
            )}

            <Text style={styles.deliveryStatus}>
              {item.deliveryStatus}
            </Text>
          </View>
        )}
      />

      {/* INVOICE */}
      <TouchableOpacity style={styles.invoiceBtn} onPress={onInvoice}>
        <MaterialCommunityIcons
          name="file-pdf-box"
          size={22}
          color="#fff"
        />
        <Text style={styles.invoiceText}>{t("invoice")}</Text>
      </TouchableOpacity>
    </ScrollView>
  </View>
);

}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    backgroundColor: COLORS.primary,
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.card,
  },

  content: { padding: 16 },

  summaryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },

  orderNo: { fontSize: 16, fontWeight: "800" },

  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },

  statusText: { color: "#fff", fontSize: 11, fontWeight: "800" },

  dateText: { marginTop: 8, fontSize: 12, color: COLORS.textMuted },

  timelineCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },

  timelineRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },

  timelineDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },

  timelineText: { fontSize: 14, fontWeight: "700" },

  sectionTitle: { fontSize: 16, fontWeight: "800", marginBottom: 10 },

  itemCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },

  itemHeader: { flexDirection: "row", justifyContent: "space-between" },

  rightHeader: { flexDirection: "row", alignItems: "center", gap: 10 },

  itemName: { fontSize: 14, fontWeight: "700" },

  itemPrice: { fontSize: 14, fontWeight: "800", color: COLORS.primary },

  itemMeta: { marginTop: 6, fontSize: 12, color: COLORS.textMuted },

  deliveryStatus: { marginTop: 6, fontSize: 12, fontWeight: "700" },

  voiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    backgroundColor: "#EFF6FF",
    padding: 8,
    borderRadius: 12,
    width: 140,
  },

  voiceText: { marginLeft: 6, fontSize: 12 },

  errorText: { textAlign: "center", marginTop: 60 },

  invoiceBtn: {
    marginTop: 20,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  invoiceText: { color: "#fff", fontWeight: "800" },
});
