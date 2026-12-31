import React, { useEffect, useState } from "react";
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
import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";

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
  const { orderId, shopId } = useLocalSearchParams<{ orderId: string | string[]; shopId?: string | string[] }>();
  const resolvedOrderId = Array.isArray(orderId) ? orderId[0] : orderId;
  const resolvedShopId = Array.isArray(shopId) ? shopId[0] : shopId;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<any>(null);


const [customerProfile, setCustomerProfile] = useState<any>(null);


  /* 🎙️ VOICE STATE - Expo SDK 55 expo-audio */
  const audioPlayer = useAudioPlayer(null);
  const audioPlayerStatus = useAudioPlayerStatus(audioPlayer);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const isPlaying = audioPlayerStatus.playing;
  const [pendingInvoice, setPendingInvoice] = useState(false);

  useEffect(() => {
    if (audioPlayerStatus.didJustFinish) {
      setPlayingItemId(null);
    }
  }, [audioPlayerStatus.didJustFinish]);


useEffect(() => {
  if (resolvedOrderId) {
    fetchOrderDetails(resolvedOrderId);
    fetchCustomerProfile();
    if (resolvedShopId) fetchShopProfile(resolvedShopId);
  }
}, [resolvedOrderId, resolvedShopId]);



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
        const foundOrder = json.find((o: any) => String(o.id) === String(id));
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

  /* 🎙️ PLAY / PAUSE VOICE - expo-audio */
  const togglePlayVoice = async (itemId: string, url: string) => {
    try {
      if (playingItemId === itemId && audioPlayerStatus.playing) {
        audioPlayer.pause();
        return;
      }

      audioPlayer.pause();
      audioPlayer.replace({ uri: url });
      setPlayingItemId(itemId);
      audioPlayer.play();
    } catch (e) {
      console.log("VOICE PLAY ERROR", e);
      setPlayingItemId(null);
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



 
  const normalizedStatus = String(order?.orderStatus || "").toLowerCase();
  const getActiveStep = () => {
    if (normalizedStatus === "delivered") return 2;
    if (normalizedStatus === "inprogress" || normalizedStatus === "in progress") return 1;
    return 0;
  };

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.stateTitle}>Loading order details...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.centerState}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="receipt-text-remove-outline" size={34} color={COLORS.primary} />
        </View>
        <Text style={styles.stateTitle}>Order not found</Text>
        <Text style={styles.stateSubtitle}>We couldn't find the details for this order.</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const activeStep = getActiveStep();
  const orderItems = Array.isArray(order.items) ? order.items : [];
  const totalAmount = Number(order.totalBillAmount || 0);
  const isCancelled = normalizedStatus === "cancelled";

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top, height: 60 + insets.top }]}>
        <TouchableOpacity style={styles.headerBack} onPress={() => router.back()} activeOpacity={0.8}>
          <MaterialCommunityIcons name="arrow-left" size={23} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>{t("orderdetails")}</Text>
          <Text style={styles.headerSubtitle}>Your purchase summary</Text>
        </View>
        <View style={styles.headerRight}>
          <MaterialCommunityIcons name="receipt-text-outline" size={22} color="#FFFFFF" />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 28 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroIcon}>
              <MaterialCommunityIcons name="package-variant-closed-check" size={25} color={COLORS.primary} />
            </View>
            <View style={[styles.statusChip, { backgroundColor: getStatusColor(order.orderStatus) + "18" }]}>
              <View style={[styles.statusDot, { backgroundColor: getStatusColor(order.orderStatus) }]} />
              <Text style={[styles.statusText, { color: getStatusColor(order.orderStatus) }]}>
                {order.orderStatus || "Pending"}
              </Text>
            </View>
          </View>
          <Text style={styles.eyebrow}>ORDER NUMBER</Text>
          <Text style={styles.orderNo}>{order.orderNo || order.id}</Text>
          <View style={styles.heroDivider} />
          <View style={styles.heroBottomRow}>
            <View>
              <Text style={styles.metaLabel}>ORDER DATE</Text>
              <Text style={styles.dateText}>
                {order.createdAt && !Number.isNaN(new Date(order.createdAt).getTime())
                  ? new Date(order.createdAt).toLocaleDateString()
                  : "Date unavailable"}
              </Text>
            </View>
            <View style={styles.itemCountPill}>
              <MaterialCommunityIcons name="basket-outline" size={15} color={COLORS.primary} />
              <Text style={styles.itemCountText}>{orderItems.length} {orderItems.length === 1 ? "item" : "items"}</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionTitle}>Order tracking</Text>
          <Text style={styles.sectionHint}>{isCancelled ? "Order cancelled" : "Live progress"}</Text>
        </View>
        <View style={styles.timelineCard}>
          {isCancelled ? (
            <View style={styles.cancelledRow}>
              <MaterialCommunityIcons name="close-circle" size={23} color={COLORS.cancelled} />
              <View style={styles.cancelledCopy}>
                <Text style={styles.cancelledTitle}>This order was cancelled</Text>
                <Text style={styles.cancelledSubtitle}>Please contact the shop if you need help.</Text>
              </View>
            </View>
          ) : (
            <View style={styles.trackRow}>
              {TRACK_STEPS.map((step, index) => {
                const complete = index <= activeStep;
                return (
                  <View key={step} style={styles.trackStep}>
                    <View style={styles.trackNodeWrap}>
                      <View style={[styles.timelineDot, complete && styles.timelineDotActive]}>
                        {complete && <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" />}
                      </View>
                      {index < TRACK_STEPS.length - 1 && (
                        <View style={[styles.trackLine, index < activeStep && styles.trackLineActive]} />
                      )}
                    </View>
                    <Text style={[styles.timelineText, complete && styles.timelineTextActive]}>{step}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionTitle}>Items ordered</Text>
          <Text style={styles.sectionHint}>{orderItems.length} total</Text>
        </View>

        {orderItems.length === 0 ? (
          <View style={styles.emptyItems}>
            <MaterialCommunityIcons name="basket-off-outline" size={28} color={COLORS.textMuted} />
            <Text style={styles.emptyItemsText}>No items found for this order.</Text>
          </View>
        ) : (
          orderItems.map((item: any, index: number) => {
            const qty = Number(item.quantity || 0);
            const unit = String(item.unit || "").toLowerCase();
            const quantityLabel = unit === "g" && qty >= 1000
              ? `${(qty / 1000).toFixed(2)} kg`
              : `${qty} ${item.unit || ""}`.trim();
            const itemKey = String(item.productId || index);
            const itemStatusColor = getStatusColor(item.deliveryStatus || order.orderStatus);
            return (
              <View key={itemKey} style={styles.itemCard}>
                <View style={styles.itemIcon}>
                  <MaterialCommunityIcons name="food-steak" size={22} color={COLORS.primary} />
                </View>
                <View style={styles.itemDetails}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.itemName} numberOfLines={2}>{item.itemName || "Product"}</Text>
                    <Text style={styles.itemPrice}>₹{Number(item.price || 0).toFixed(2)}</Text>
                  </View>
                  <Text style={styles.itemMeta}>Quantity: {quantityLabel}</Text>
                  {!!item.deliveryStatus && (
                    <View style={styles.deliveryStatusWrap}>
                      <View style={[styles.statusDot, { backgroundColor: itemStatusColor }]} />
                      <Text style={[styles.deliveryStatus, { color: itemStatusColor }]}>{item.deliveryStatus}</Text>
                    </View>
                  )}
                  {item.voiceMessageUrl?.startsWith("http") && (
                    <TouchableOpacity
                      onPress={() => togglePlayVoice(item.productId || itemKey, item.voiceMessageUrl)}
                      style={styles.voiceBtn}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons
                        name={playingItemId === (item.productId || itemKey) && isPlaying ? "pause-circle" : "play-circle"}
                        size={21}
                        color={COLORS.primary}
                      />
                      <Text style={styles.voiceText}>
                        {playingItemId === (item.productId || itemKey) && isPlaying ? "Pause voice note" : "Play voice note"}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}

        <View style={styles.totalCard}>
          <View style={styles.totalTopRow}>
            <View style={styles.totalIcon}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color={COLORS.primary} />
            </View>
            <View style={styles.totalLabelWrap}>
              <Text style={styles.totalTitle}>Total payable</Text>
              <Text style={styles.totalSubtitle}>Final order amount</Text>
            </View>
            <Text style={styles.totalAmount}>₹{totalAmount.toFixed(2)}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.invoiceBtn} onPress={onInvoice} activeOpacity={0.85}>
          <MaterialCommunityIcons name="file-pdf-box" size={22} color="#FFFFFF" />
          <Text style={styles.invoiceText}>{t("invoice") || "Download invoice"}</Text>
          <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.footerNote}>Thank you for shopping with Mamisum.</Text>
      </ScrollView>
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  centerState: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 28 },
  stateTitle: { marginTop: 14, color: COLORS.textDark, fontSize: 17, fontWeight: "800" },
  stateSubtitle: { marginTop: 7, color: COLORS.textMuted, fontSize: 13, textAlign: "center", lineHeight: 19 },
  emptyIcon: { width: 68, height: 68, borderRadius: 22, backgroundColor: "#E4F3E9", alignItems: "center", justifyContent: "center" },
  backButton: { marginTop: 20, backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 13 },
  backButtonText: { color: "#FFFFFF", fontWeight: "800" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, backgroundColor: COLORS.primary, elevation: 4 },
  headerBack: { width: 40, height: 40, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.16)", alignItems: "center", justifyContent: "center" },
  headerTextWrap: { flex: 1, marginLeft: 10 },
  headerTitle: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  headerSubtitle: { marginTop: 2, fontSize: 11, color: "#DDF2E3" },
  headerRight: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  content: { padding: 16 },
  heroCard: { backgroundColor: COLORS.card, borderRadius: 22, padding: 18, marginBottom: 22, borderWidth: 1, borderColor: "#E2EFE7", elevation: 2 },
  heroTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  heroIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: "#E8F5EC", alignItems: "center", justifyContent: "center" },
  statusChip: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 20 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: "800" },
  eyebrow: { color: COLORS.textMuted, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 },
  orderNo: { color: COLORS.textDark, fontSize: 21, fontWeight: "900", marginTop: 5 },
  heroDivider: { height: 1, backgroundColor: COLORS.border, marginVertical: 16 },
  heroBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  metaLabel: { color: COLORS.textMuted, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  dateText: { marginTop: 5, fontSize: 13, color: COLORS.textDark, fontWeight: "700" },
  itemCountPill: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#EAF5ED", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 8 },
  itemCountText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: COLORS.textDark },
  sectionHint: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600" },
  timelineCard: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginBottom: 22, borderWidth: 1, borderColor: "#E5F0E9" },
  trackRow: { flexDirection: "row", justifyContent: "space-between" },
  trackStep: { flex: 1, alignItems: "center" },
  trackNodeWrap: { width: "100%", flexDirection: "row", alignItems: "center" },
  timelineDot: { width: 23, height: 23, borderRadius: 12, borderWidth: 2, borderColor: COLORS.border, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", zIndex: 1 },
  timelineDotActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  trackLine: { flex: 1, height: 3, backgroundColor: COLORS.border, marginHorizontal: 4 },
  trackLineActive: { backgroundColor: COLORS.primary },
  timelineText: { color: COLORS.textMuted, fontSize: 10, fontWeight: "700", marginTop: 8 },
  timelineTextActive: { color: COLORS.textDark },
  cancelledRow: { flexDirection: "row", alignItems: "center" },
  cancelledCopy: { flex: 1, marginLeft: 10 },
  cancelledTitle: { color: COLORS.cancelled, fontSize: 13, fontWeight: "800" },
  cancelledSubtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },
  itemCard: { flexDirection: "row", backgroundColor: COLORS.card, borderRadius: 17, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: "#E5F0E9" },
  itemIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#EAF5ED", alignItems: "center", justifyContent: "center", marginRight: 12 },
  itemDetails: { flex: 1 },
  itemHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 },
  itemName: { flex: 1, color: COLORS.textDark, fontSize: 13, fontWeight: "800", lineHeight: 19 },
  itemPrice: { color: COLORS.primary, fontSize: 13, fontWeight: "900" },
  itemMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 5 },
  deliveryStatusWrap: { flexDirection: "row", alignItems: "center", marginTop: 7, gap: 6 },
  deliveryStatus: { fontSize: 10, fontWeight: "800" },
  voiceBtn: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, marginTop: 10, backgroundColor: "#EAF5ED", paddingHorizontal: 10, paddingVertical: 7, borderRadius: 11 },
  voiceText: { color: COLORS.primary, fontSize: 11, fontWeight: "700" },
  emptyItems: { backgroundColor: COLORS.card, borderRadius: 16, padding: 24, alignItems: "center", borderWidth: 1, borderColor: COLORS.border },
  emptyItemsText: { marginTop: 8, color: COLORS.textMuted, fontSize: 12 },
  totalCard: { backgroundColor: "#E8F5EC", borderRadius: 18, padding: 16, marginTop: 12, borderWidth: 1, borderColor: "#CDE6D4" },
  totalTopRow: { flexDirection: "row", alignItems: "center" },
  totalIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  totalLabelWrap: { flex: 1, marginLeft: 10 },
  totalTitle: { color: COLORS.textDark, fontSize: 13, fontWeight: "900" },
  totalSubtitle: { color: COLORS.textMuted, fontSize: 10, marginTop: 3 },
  totalAmount: { color: COLORS.primary, fontSize: 19, fontWeight: "900" },
  invoiceBtn: { marginTop: 18, backgroundColor: COLORS.primary, paddingVertical: 15, paddingHorizontal: 17, borderRadius: 15, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10, elevation: 3 },
  invoiceText: { color: "#FFFFFF", fontWeight: "900", fontSize: 14, flex: 1, textAlign: "center" },
  footerNote: { textAlign: "center", color: COLORS.textMuted, fontSize: 11, marginTop: 16, marginBottom: 5 },
});
