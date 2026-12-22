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
      </View>
    );
  }

  if (!order || error) {
    return (
      <View style={styles.loader}>
        <Text>{error || "Order not found"}</Text>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <StatusBar style="dark" backgroundColor={COLORS.bg} />

      {/* HEADER */}
      <SafeAreaView edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.replace("/customerhome/customerhome")}
          >
            <MaterialCommunityIcons name="arrow-left" size={26} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Order Confirmation</Text>
          <View style={{ width: 26 }} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        {/* SUCCESS */}
        <View style={styles.cardCenter}>
          <MaterialCommunityIcons
            name="check-circle"
            size={64}
            color={COLORS.primary}
          />
          <Text style={styles.success}>Order Placed Successfully</Text>
          <Text style={styles.orderNo}>Order No: {order.orderNo}</Text>
        </View>

        {/* ITEMS */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items</Text>

          {order.items.map((item, index) => (
            <View key={index} style={{ marginBottom: 18 }}>
              <Text style={styles.itemText}>
  {(() => {
    const qty = Number(item.quantity);
    const unit = (item.unit || "").toLowerCase();

    if (unit === "g" && qty >= 1000) {
      return `${item.itemName} (${(qty / 1000).toFixed(2)} kg) – ₹${item.price}`;
    }

    return `${item.itemName} (${qty} ${item.unit}) – ₹${item.price}`;
  })()}
</Text>


              {item.voiceMessageUrl && (
                <TouchableOpacity
                  style={styles.voiceBtn}
                  onPress={() =>
                    togglePlayVoice(index, item.voiceMessageUrl!)
                  }
                >
                  <MaterialCommunityIcons
                    name={
                      playingIndex === index && isPlaying
                        ? "pause-circle"
                        : "play-circle"
                    }
                    size={20}
                    color={COLORS.primary}
                  />
                  <Text style={styles.voiceText}>Play voice note</Text>
                </TouchableOpacity>
              )}

             
            </View>
          ))}
        </View>

        {/* 💰 BILL SUMMARY */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Bill Summary</Text>
          <View style={styles.billRow}>
            <Text style={styles.billLabel}>Total Payable</Text>
            <Text style={styles.billAmount}>
              ₹{order.totalBillAmount}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* FOOTER */}
      <SafeAreaView
        edges={["bottom"]}
        style={[styles.footer, { paddingBottom: insets.bottom || 10 }]}
      >
        <TouchableOpacity
          style={styles.confirmBtn}
          onPress={() => router.replace("/customerhome/customerhome")}
        >
          <Text style={styles.confirmText}>Go to Home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  headerTitle: { fontSize: 18, fontWeight: "800" },
  loader: { flex: 1, alignItems: "center", justifyContent: "center" },

  cardCenter: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    marginBottom: 16,
  },

  success: { fontSize: 18, fontWeight: "900", marginTop: 10 },
  orderNo: { color: COLORS.textMuted, marginTop: 4 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },

  cardTitle: { fontWeight: "800", marginBottom: 12 },
  itemText: { fontWeight: "700", marginBottom: 6 },

  voiceBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 6,
  },

  voiceText: { marginLeft: 6 },

  ratingRow: { flexDirection: "row", marginVertical: 6 },

  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
  },

  submitBtn: {
    backgroundColor: COLORS.primary,
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },

  submitText: { color: "#fff", fontWeight: "800" },
  thankYou: { color: COLORS.primary, marginTop: 6, fontWeight: "800" },

  billRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },

  billLabel: { fontSize: 14, color: COLORS.textMuted },
  billAmount: { fontSize: 18, fontWeight: "900", color: COLORS.textDark },

  footer: {
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 8, // 👈 reduced height
    alignItems: "center",
    justifyContent: "center",
  },

  confirmBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 36,
    paddingVertical: 10,
    borderRadius: 12,
  },

  confirmText: { color: "#fff", fontWeight: "900" },

  
});
