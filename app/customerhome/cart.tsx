import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AudioModule,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  RecordingPresets,
  setAudioModeAsync,
} from "expo-audio";
import { useTranslation } from "react-i18next";
import { BackHandler, Platform } from "react-native";


/* 🎨 THEME */
const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
  danger: "#DC2626",
};

const API_BASE_URL = "https://api.mamisum.com";

/* TYPES */
type CartItem = {
  id: string;
  productId: string;
  productName: string;
  productImageUrl?: string;
  quantity: number; // KG decimal (0.250)
  price: number; // Line total
  rating: "kg" | "piece";
  userId: string;
  voiceMessageUrl?: string;
  description?: string;
};

export default function CartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isPreOrder, setIsPreOrder] = useState(false);

  // expo-audio manages recorder/player lifecycles through these hooks.
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const audioPlayer = useAudioPlayer(null);
  const audioPlayerStatus = useAudioPlayerStatus(audioPlayer);

  const [recordingItemId, setRecordingItemId] = useState<string | null>(null);
  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const isPlaying = audioPlayerStatus.playing;

  // Reset the play icon when the voice message finishes.
  useEffect(() => {
    if (audioPlayerStatus.didJustFinish) {
      setPlayingItemId(null);
    }
  }, [audioPlayerStatus.didJustFinish]);

  /* 🔄 LOAD CART */
  useFocusEffect(
    useCallback(() => {
      getCartFromAPI();
      AsyncStorage.getItem("isPreOrderFlow").then(val => {
        setIsPreOrder(val === "true");
      });
    }, [])
  );
/* 🔙 ANDROID BACK → EXIT APP (CART) */
/* 🔙 ANDROID BACK → GO TO HOME */
useFocusEffect(
  useCallback(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      router.replace("/customerhome/customerhome"); // ✅ HOME
      return true; // ⛔ stop default back
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);


  const getCartFromAPI = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${API_BASE_URL}/api/Cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const items: CartItem[] = await res.json();
      setCartItems(items);
      calculateTotal(items);
    } catch (e) {
      console.log("GET CART ERROR", e);
    }
  };

  /* 💰 TOTAL */
  const calculateTotal = (items: CartItem[]) => {
    const sum = items.reduce((acc, item) => acc + item.price, 0);
    setTotal(Number(sum.toFixed(2)));
  };

/* ➕➖ UPDATE QTY (GRAM-SAFE, API SAFE) */
const updateQty = async (item: CartItem, type: "plus" | "minus") => {
  try {
    const token = await AsyncStorage.getItem("token");
    if (!token) return;

    const unit = (item.rating || "").toLowerCase();

    // 🔹 STEP MUST BE IN GRAMS (STORAGE UNIT)
    let stepInGrams = 1;
    const match = item.description?.match(/([\d.]+)/);

    if (unit === "kg") {
      // description: "250" → 250 grams
      stepInGrams = match ? Number(match[1]) : 250;
    } 
    else if (unit === "gram" || unit === "g") {
      stepInGrams = match ? Number(match[1]) : 50;
    } 
    else if (unit === "piece" || unit === "pcs" || unit === "nos") {
      stepInGrams = match ? Number(match[1]) : 1;
    }

    const newQty =
      type === "plus"
        ? item.quantity + stepInGrams
        : item.quantity - stepInGrams;

    // 🚫 Minimum quantity protection
    if (newQty < stepInGrams) {
      Alert.alert(`Minimum quantity is ${stepInGrams} g`);
      return;
    }

    // 💰 Price recalculation (price is proportional)
    const pricePerGram = item.price / item.quantity;
    const newPrice = Number((newQty * pricePerGram).toFixed(2));

    await fetch(`${API_BASE_URL}/api/Cart/${item.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...item,
        quantity: Math.round(newQty), // ✅ ALWAYS GRAMS
        price: newPrice,
      }),
    });

    getCartFromAPI();
  } catch (e) {
    console.log("UPDATE QTY ERROR", e);
  }
};



  /* ❌ DELETE ITEM */
  const deleteCartItem = async (id: string) => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      await fetch(`${API_BASE_URL}/api/Cart/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      getCartFromAPI();
    } catch {
      Alert.alert("Error", "Unable to remove item");
    }
  };

  /* 🎙️ RECORD VOICE — expo-audio */
  const startRecording = async (cartItemId: string) => {
    try {
      if (recordingItemId) {
        Alert.alert("Recording in progress", "Please stop the current recording first.");
        return;
      }

      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Microphone permission", "Please allow microphone access to record a voice message.");
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordingItemId(cartItemId);
    } catch (e) {
      console.log("START RECORD ERROR", e);
      setRecordingItemId(null);
      Alert.alert("Recording Error", "Unable to start voice recording.");
    }
  };

  const stopRecording = async () => {
    if (!recordingItemId || !audioRecorder.isRecording) return;

    const currentRecordingItemId = recordingItemId;

    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      if (!uri) {
        throw new Error("Recording file was not created.");
      }

      const token = await AsyncStorage.getItem("token");
      if (!token) {
        Alert.alert("Session expired", "Please log in again to upload your voice message.");
        return;
      }

      const formData = new FormData();
      formData.append("file", {
        uri,
        name: "voice-note.m4a",
        type: "audio/mp4",
      } as any);

      const response = await fetch(
        `${API_BASE_URL}/api/Cart/${currentRecordingItemId}/voice-message`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `Voice upload failed (${response.status})`);
      }

      await getCartFromAPI();
      Alert.alert("Voice message", "Your voice message was uploaded successfully.");
    } catch (e: any) {
      console.log("STOP RECORD / UPLOAD ERROR", e);
      Alert.alert("Voice Message Error", e?.message || "Unable to upload voice message.");
    } finally {
      setRecordingItemId(null);
      try {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch (modeError) {
        console.log("RESET AUDIO MODE ERROR", modeError);
      }
    }
  };

  /* ▶️ PLAY / ⏸ PAUSE VOICE — expo-audio */
  const togglePlayVoice = async (itemId: string, url: string) => {
    try {
      if (playingItemId === itemId && audioPlayerStatus.playing) {
        audioPlayer.pause();
        return;
      }

      // Stop the previous item before loading the selected voice message.
      audioPlayer.pause();
      audioPlayer.replace({ uri: url });
      setPlayingItemId(itemId);
      audioPlayer.play();
    } catch (e) {
      console.log("PLAY VOICE ERROR", e);
      setPlayingItemId(null);
      Alert.alert("Playback Error", "Unable to play this voice message.");
    }
  };

/* 🛒 PLACE ORDER */
const placeOrder = async () => {
  if (cartItems.length === 0) {
    Alert.alert("Cart Empty", "Please add items");
    return;
  }

  try {
    const token = await AsyncStorage.getItem("token");
    const customerId = await AsyncStorage.getItem("loginuserId");
    const isPreOrderFlow = await AsyncStorage.getItem("isPreOrderFlow");
    if (!token || !customerId) return;

    const isPreOrderValue = isPreOrderFlow === "true";
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const orderPayload = {
      id: "",
      orderNo: `ORD-${Date.now()}`,
      orderStatus: "Pending",
      sgst: "0.00",
      cgst: "0.00",
      totalBillAmount: total.toFixed(2),
      customerId,
      createdAt: new Date().toISOString(),
      isPreOrder: isPreOrderValue,
      preOrderDate: isPreOrderValue ? tomorrow.toISOString() : null,

      items: cartItems.map((item) => {
        const rating = (item.rating || "").toLowerCase();

        // 🔒 CART QUANTITY IS ALREADY NORMALIZED
        let orderQty = Math.round(item.quantity);
        let orderUnit = "g";

        // 🧩 PIECES — NO CONVERSION
        if (rating === "pcs" || rating === "piece" || rating === "nos") {
          orderQty = Math.round(item.quantity);
          orderUnit = "pcs";
        }

        // 🧩 KG / GRAM — STORED AS GRAMS
        if (rating === "kg" || rating === "gram" || rating === "g") {
          orderQty = Math.round(item.quantity); // already grams
          orderUnit = "g";
        }

        return {
          productId: item.productId,
          itemName: item.productName,
          quantity: orderQty,
          unit: orderUnit,
          price: item.price.toFixed(2),
          voiceMessageUrl: item.voiceMessageUrl || "",
          deliveryStatus: "Pending",
        };
      }),
    };

    console.log("ORDER PAYLOAD 👉", orderPayload);

    const res = await fetch(`${API_BASE_URL}/api/Order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(orderPayload),
    });

    if (!(res.status === 201 || res.status === 200)) {
      const errorText = await res.text();
      throw new Error(errorText || `Order failed (${res.status})`);
    }

    const createdOrder = await res.json().catch(() => null);

    // 🧹 clear cart AFTER success
    fetch(`${API_BASE_URL}/api/Cart/clear`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});

    router.replace({
      pathname: "/customerorder/orderconifrmation",
      params: {
        orderId: createdOrder?.id || createdOrder?.orderNo,
      },
    });
  } catch (e: any) {
    console.log("PLACE ORDER ERROR 👉", e.message);
    Alert.alert("Order Failed", e.message);
  }
};





  /* 🧾 UI */
  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* TOOLBAR */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("mycart")}</Text>
        <View style={{ width: 26 }} />
      </View>

      {/* PRE-ORDER BANNER */}
      {isPreOrder && (
        <View style={styles.preOrderBanner}>
          <MaterialCommunityIcons name="clock-outline" size={20} color="#FFF" />
          <Text style={styles.preOrderBannerText}>
            This is a Pre-Order for Tomorrow only.
          </Text>
        </View>
      )}

      {/* CART LIST */}
   <FlatList
  data={cartItems}
  keyExtractor={(i) => i.id}
  contentContainerStyle={{
    padding: 12,
    paddingBottom: cartItems.length === 0 ? 0 : 120,
    flexGrow: cartItems.length === 0 ? 1 : undefined,
  }}
  ListEmptyComponent={
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons
        name="cart-outline"
        size={64}
        color={COLORS.textMuted}
      />
      <Text style={styles.emptyTitle}>Your cart is empty</Text>
      <Text style={styles.emptySub}>
        Add items from the shop to continue
      </Text>

      <TouchableOpacity
        style={styles.emptyBtn}
        onPress={() => router.replace("/customerhome/customerhome")}
      >
        <Text style={styles.emptyBtnText}>Go to Shop</Text>
      </TouchableOpacity>
    </View>
  }
       renderItem={({ item }) => (
  <View style={styles.card}>
    <Image
      source={
        item.productImageUrl
          ? { uri: item.productImageUrl }
          : require("../../assets/images/defaultproduct.jpg")
      }
      style={styles.image}
    />

    <View style={styles.details}>
      <Text style={styles.name}>{item.productName}</Text>

      {/* ➕➖ QTY CONTROLS */}
      <View style={styles.qtyControls}>
        <TouchableOpacity onPress={() => updateQty(item, "minus")}>
          <MaterialCommunityIcons
            name="minus-circle"
            size={26}
            color={COLORS.primary}
          />
        </TouchableOpacity>

        {/* ✅ UNIT-AWARE QTY DISPLAY */}
<Text style={styles.qtyValue}>
  {(() => {
    const unit = (item.rating || "").toLowerCase();
    const qty = Number(item.quantity) || 0; // 🔒 stored grams

    // ✅ KG PRODUCTS (stored as grams)
    if (unit === "kg") {
      return qty >= 1000
        ? `${(qty / 1000).toFixed(2)} kg`
        : `${qty} g`;
    }

    // ✅ GRAM PRODUCTS → AUTO SWITCH TO KG
    if (unit === "gram" || unit === "g") {
      return qty >= 1000
        ? `${(qty / 1000).toFixed(2)} kg`
        : `${qty} g`;
    }

    // ✅ PCS / PIECE / NOS
    if (unit === "pcs" || unit === "piece" || unit === "nos") {
      return `${Math.round(qty)} pcs`;
    }

    // 🔒 fallback
    return qty;
  })()}
</Text>


        <TouchableOpacity onPress={() => updateQty(item, "plus")}>
          <MaterialCommunityIcons
            name="plus-circle"
            size={26}
            color={COLORS.primary}
          />
        </TouchableOpacity>
      </View>

      <Text style={styles.price}>₹{item.price.toFixed(2)}</Text>

    {/* 🎙️ VOICE */}
<View style={styles.voiceRow}>
  {/* 🎤 Mic / ⏹ Stop */}
  <TouchableOpacity
    onPress={() =>
      recordingItemId === item.id
        ? stopRecording()
        : startRecording(item.id)
    }
  >
    <MaterialCommunityIcons
      name={recordingItemId === item.id ? "stop-circle" : "microphone"}
      size={22}
      color={
        recordingItemId === item.id ? "#DC2626" : COLORS.primary
      }
    />
  </TouchableOpacity>

  {/* ▶️ Play / ⏸ Pause */}
  {item.voiceMessageUrl && (
    <TouchableOpacity
      onPress={() =>
        togglePlayVoice(item.id, item.voiceMessageUrl!)
      }
      style={{ marginLeft: 14 }}
    >
      <MaterialCommunityIcons
        name={
          playingItemId === item.id && isPlaying
            ? "pause-circle"
            : "play-circle"
        }
        size={24}
        color={COLORS.primary}
      />
    </TouchableOpacity>
  )}

 
</View>

    </View>

    {/* DELETE */}
    <TouchableOpacity
      style={styles.deleteIcon}
      onPress={() => deleteCartItem(item.id)}
    >
      <MaterialCommunityIcons
        name="trash-can-outline"
        size={22}
        color={COLORS.danger}
      />
    </TouchableOpacity>
  </View>
)}

      />

      {/* FOOTER */}
      <View style={[styles.footer, { paddingBottom: insets.bottom || 8 }]}>
        <View>
          <Text style={styles.totalLabel}>{t("total")}</Text>
          <Text style={styles.total}>₹{total.toFixed(2)}</Text>
        </View>

        <TouchableOpacity
          style={[styles.checkoutBtn, loading && { opacity: 0.6 }]}
          onPress={placeOrder}
          disabled={loading}
        >
          <Text style={styles.checkoutText}>
            {loading ? "Placing..." : "Place Order"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  preOrderBanner: {
    backgroundColor: "#F59E0B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 10,
    gap: 8,
  },
  preOrderBannerText: {
    color: "#FFF",
    fontWeight: "700",
    fontSize: 14,
  },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTitle: { color: "#FFF", fontSize: 18, fontWeight: "800" },

  card: {
    flexDirection: "row",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
  },
  image: { width: 80, height: 80, borderRadius: 12 },
  details: { flex: 1, marginLeft: 12 },

  name: { fontWeight: "800", color: COLORS.textDark },

  qtyControls: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 14,
  },
  qtyValue: { fontWeight: "700", minWidth: 90, textAlign: "center" },

  price: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.primary,
    marginTop: 6,
  },

  voiceRow: { flexDirection: "row", marginTop: 8 },

  deleteIcon: { position: "absolute", top: 8, right: 8 },

  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFF",
    paddingHorizontal: 16,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  totalLabel: { fontSize: 12, color: COLORS.textMuted },
  total: { fontSize: 18, fontWeight: "900" },

  checkoutBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 14,
  },
  checkoutText: { color: "#FFF", fontWeight: "900" },
  emptyContainer: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  paddingHorizontal: 24,
},

emptyTitle: {
  marginTop: 16,
  fontSize: 18,
  fontWeight: "800",
  color: COLORS.textDark,
},

emptySub: {
  marginTop: 6,
  fontSize: 13,
  color: COLORS.textMuted,
  textAlign: "center",
},

emptyBtn: {
  marginTop: 20,
  backgroundColor: COLORS.primary,
  paddingHorizontal: 24,
  paddingVertical: 12,
  borderRadius: 14,
},

emptyBtnText: {
  color: "#FFF",
  fontWeight: "800",
},

});
