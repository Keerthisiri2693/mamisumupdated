import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  Alert,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";

/* 🎨 THEME */
const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
};

const API_BASE_URL = "https://api.mamisum.com";

/* TYPES */
type OrderItem = {
  productId: string;
  itemName: string;
  quantity: number;
  unit: string;
  price: string;
  voiceMessageUrl?: string;
};

type Order = {
  id: string;
  orderNo: string;
  items: OrderItem[];
  totalBillAmount: string;
  orderStatus: string;
};

export default function OrderConfirmationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const orderId =
    typeof params.orderId === "string" ? params.orderId : undefined;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* 🔊 AUDIO - expo-audio */
  const audioPlayer = useAudioPlayer(null);
  const audioPlayerStatus = useAudioPlayerStatus(audioPlayer);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const isPlaying = audioPlayerStatus.playing;

  /* ⭐ REVIEW STATE */
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (orderId) fetchOrder();
  }, [orderId]);

  useEffect(() => {
    if (audioPlayerStatus.didJustFinish) {
      setPlayingIndex(null);
    }
  }, [audioPlayerStatus.didJustFinish]);

  const fetchOrder = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");
      if (!token) return setError("Session expired");

      const res = await fetch(`${API_BASE_URL}/api/Order/${orderId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) return setError("Failed to load order");

      setOrder(data);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  /* 🎙 VOICE PLAYBACK - expo-audio */
  const togglePlayVoice = async (index: number, url: string) => {
    try {
      // Pause the currently playing voice note.
      if (playingIndex === index && audioPlayerStatus.playing) {
        audioPlayer.pause();
        return;
      }

      // Stop the previous item and load the selected voice note.
      audioPlayer.pause();
      audioPlayer.replace({ uri: url });
      setPlayingIndex(index);
      audioPlayer.play();
    } catch (playError) {
      console.error("Voice playback error:", playError);
      setPlayingIndex(null);
      Alert.alert("Playback error", "Unable to play this voice note.");
    }
  };

  /* ⭐ SUBMIT REVIEW */
  const submitReview = async (item: OrderItem) => {
    const rating = ratings[item.productId];
    if (!rating) {
      Alert.alert("Rating required", "Please select a rating");
      return;
    }

    try {
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");
      if (!token || !userId) return;

      await fetch(`${API_BASE_URL}/api/Review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reviewTitle: titles[item.productId] || "",
          reviewDescription: descriptions[item.productId] || "",
          rating,
          reviewImage: "",
          userId,
          productId: item.productId,
        }),
      });

      setSubmitted((p) => ({ ...p, [item.productId]: true }));
      Alert.alert("Thank you!", "Review submitted successfully");
    } catch {
      Alert.alert("Error", "Failed to submit review");
    }
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading your order...</Text>
      </View>
    );
  }

  if (!order || error) {
    return (
      <View style={styles.loader}>
        <View style={styles.errorIcon}>
          <MaterialCommunityIcons name="alert-circle-outline" size={38} color={COLORS.primary} />
        </View>
        <Text style={styles.errorTitle}>{error || "Order not found"}</Text>
        <TouchableOpacity style={styles.confirmBtn} onPress={() => router.replace("/customerhome/customerhome")}>
          <Text style={styles.confirmText}>Go to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const status = order.orderStatus || "Pending";

  return (
    <View style={styles.safe}>
      <StatusBar style="dark" backgroundColor={COLORS.bg} />

      <SafeAreaView edges={["top"]} style={styles.headerSafe}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.replace("/customerhome/customerhome")}>
            <MaterialCommunityIcons name="arrow-left" size={23} color={COLORS.textDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Details</Text>
          <View style={styles.headerSpacer} />
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.successCard}>
          <View style={styles.successIconWrap}>
            <MaterialCommunityIcons name="check" size={38} color="#FFFFFF" />
          </View>
          <Text style={styles.successTitle}>Order placed!</Text>
          <Text style={styles.successSubtitle}>Thank you. Your order has been received successfully.</Text>
          <View style={styles.orderNumberPill}>
            <MaterialCommunityIcons name="receipt-text-outline" size={16} color={COLORS.primary} />
            <Text style={styles.orderNumberText}>{order.orderNo || order.id}</Text>
          </View>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{status}</Text>
          </View>
        </View>

        <View style={styles.sectionHeadingRow}>
          <Text style={styles.sectionHeading}>Order summary</Text>
          <Text style={styles.itemCount}>{items.length} {items.length === 1 ? "item" : "items"}</Text>
        </View>

        <View style={styles.card}>
          {items.length === 0 ? (
            <Text style={styles.emptyItemsText}>No item details are available for this order.</Text>
          ) : items.map((item, index) => {
            const qty = Number(item.quantity) || 0;
            const unit = (item.unit || "").toLowerCase();
            const quantityLabel = unit === "g" && qty >= 1000
              ? `${(qty / 1000).toFixed(2)} kg`
              : `${qty} ${item.unit || ""}`.trim();
            return (
              <View key={`${item.productId || item.itemName}-${index}`} style={[styles.productRow, index > 0 && styles.productDivider]}>
                <View style={styles.productIconWrap}>
                  <MaterialCommunityIcons name="food-apple-outline" size={24} color={COLORS.primary} />
                </View>
                <View style={styles.productInfo}>
                  <Text style={styles.productName} numberOfLines={2}>{item.itemName || "Product"}</Text>
                  <Text style={styles.productMeta}>Qty: {quantityLabel}</Text>
                  {item.voiceMessageUrl ? (
                    <TouchableOpacity style={styles.voiceBtn} onPress={() => togglePlayVoice(index, item.voiceMessageUrl!)}>
                      <MaterialCommunityIcons name={playingIndex === index && isPlaying ? "pause-circle" : "play-circle"} size={19} color={COLORS.primary} />
                      <Text style={styles.voiceText}>{playingIndex === index && isPlaying ? "Pause voice note" : "Play voice note"}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <Text style={styles.productPrice}>₹{Number(item.price || 0).toFixed(2)}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <View style={styles.billHeadingRow}>
            <View style={styles.billIconWrap}>
              <MaterialCommunityIcons name="receipt-text-outline" size={20} color={COLORS.primary} />
            </View>
            <Text style={styles.sectionHeading}>Payment summary</Text>
          </View>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Items total</Text>
            <Text style={styles.billValue}>₹{Number(order.totalBillAmount || 0).toFixed(2)}</Text>
          </View>
          <View style={styles.billDashedDivider} />
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>Total payable</Text>
              <Text style={styles.inclusiveText}>Amount for this order</Text>
            </View>
            <Text style={styles.billAmount}>₹{Number(order.totalBillAmount || 0).toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.helpCard}>
          <MaterialCommunityIcons name="information-outline" size={20} color={COLORS.primary} />
          <Text style={styles.helpText}>You can check your order status anytime from the Orders section.</Text>
        </View>
      </ScrollView>

      <SafeAreaView edges={["bottom"]} style={styles.footer}>
        <TouchableOpacity style={styles.confirmBtn} activeOpacity={0.85} onPress={() => router.replace("/customerhome/customerhome")}>
          <Text style={styles.confirmText}>Continue Shopping</Text>
          <MaterialCommunityIcons name="arrow-right" size={19} color="#FFFFFF" />
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  headerSafe: { backgroundColor: COLORS.bg },
  header: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18 },
  backButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  headerTitle: { fontSize: 18, fontWeight: "900", color: COLORS.textDark },
  headerSpacer: { width: 40 },
  loader: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.bg, padding: 24 },
  loadingText: { color: COLORS.textMuted, marginTop: 12, fontSize: 13, fontWeight: "600" },
  errorIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: "#E5F2E8", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  errorTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "800", marginBottom: 20, textAlign: "center" },
  scrollContent: { padding: 16, paddingBottom: 28 },
  successCard: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 23, alignItems: "center", marginBottom: 22, borderWidth: 1, borderColor: COLORS.border, shadowColor: "#173D2A", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 3 },
  successIconWrap: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", marginBottom: 13 },
  successTitle: { color: COLORS.textDark, fontSize: 23, fontWeight: "900" },
  successSubtitle: { color: COLORS.textMuted, fontSize: 13, textAlign: "center", lineHeight: 19, marginTop: 6, maxWidth: 270 },
  orderNumberPill: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#EDF7EF", paddingHorizontal: 13, paddingVertical: 9, borderRadius: 12, marginTop: 17 },
  orderNumberText: { color: COLORS.textDark, fontSize: 12, fontWeight: "800" },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#FFF7E8", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, marginTop: 12 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#D99A24" },
  statusText: { color: "#9A6711", fontSize: 11, fontWeight: "800" },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10, paddingHorizontal: 2 },
  sectionHeading: { color: COLORS.textDark, fontSize: 16, fontWeight: "900" },
  itemCount: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  card: { backgroundColor: COLORS.card, borderRadius: 19, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: "#E2EEE5", shadowColor: "#173D2A", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  productRow: { flexDirection: "row", alignItems: "center", paddingVertical: 5 },
  productDivider: { borderTopWidth: 1, borderTopColor: "#EDF3EE", paddingTop: 15, marginTop: 10 },
  productIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: "#EDF7EF", alignItems: "center", justifyContent: "center", marginRight: 12 },
  productInfo: { flex: 1, paddingRight: 8 },
  productName: { color: COLORS.textDark, fontSize: 14, fontWeight: "800", lineHeight: 19 },
  productMeta: { color: COLORS.textMuted, fontSize: 12, fontWeight: "600", marginTop: 5 },
  productPrice: { color: COLORS.primary, fontSize: 14, fontWeight: "900" },
  emptyItemsText: { color: COLORS.textMuted, fontSize: 13, paddingVertical: 8 },
  voiceBtn: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, marginTop: 7, backgroundColor: "#EDF7EF", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  voiceText: { color: COLORS.primary, fontSize: 11, fontWeight: "700" },
  billHeadingRow: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 15 },
  billIconWrap: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#EDF7EF", alignItems: "center", justifyContent: "center" },
  billRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  billLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  billValue: { color: COLORS.textDark, fontSize: 14, fontWeight: "700" },
  billDashedDivider: { borderTopWidth: 1, borderColor: COLORS.border, borderStyle: "dashed", marginVertical: 14 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { color: COLORS.textDark, fontSize: 14, fontWeight: "900" },
  inclusiveText: { color: COLORS.textMuted, fontSize: 10, marginTop: 3 },
  billAmount: { color: COLORS.primary, fontSize: 22, fontWeight: "900" },
  helpCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#EAF5ED", padding: 14, borderRadius: 15, marginBottom: 8 },
  helpText: { flex: 1, color: COLORS.textDark, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  footer: { backgroundColor: "#FFFFFF", borderTopWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingTop: 12 },
  confirmBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 22, paddingVertical: 15, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 7, elevation: 3 },
  confirmText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
});
