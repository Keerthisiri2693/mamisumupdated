
import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
  BackHandler,
  Platform,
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

/* THEME */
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

/* IMAGE URL HELPER */
const resolveImageUrl = (rawValue?: unknown): string | undefined => {
  if (typeof rawValue !== "string") return undefined;

  const value = rawValue.trim();
  if (!value) return undefined;

  // Already a complete URL
  const lowerValue = value.toLowerCase();

  if (
    lowerValue.startsWith("https://") ||
    lowerValue.startsWith("http://")
  ) {
    return value;
  }

  // Protocol-relative URL
  if (value.startsWith("//")) {
    return `https:${value}`;
  }

  // Normalize Windows-style paths
  const path = value
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");

  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
};

/* GET IMAGE FROM DIFFERENT API FIELD NAMES */
const getCartImage = (item: any): string | undefined => {
  const product = item?.product ?? item?.Product ?? {};

  const candidates = [
    item?.productImageUrl,
    item?.ProductImageUrl,
    item?.imageUrl,
    item?.ImageUrl,
    item?.productImage,
    item?.ProductImage,
    item?.image,
    item?.Image,
    item?.imagePath,
    item?.ImagePath,

    product?.productImageUrl,
    product?.ProductImageUrl,
    product?.imageUrl,
    product?.ImageUrl,
    product?.productImage,
    product?.ProductImage,
    product?.image,
    product?.Image,
    product?.imagePath,
    product?.ImagePath,
  ];

  for (const candidate of candidates) {
    const url = resolveImageUrl(candidate);
    if (url) return url;
  }

  return undefined;
};

/* TYPES */
type CartItem = {
  id: string;
  productId: string;
  productName: string;
  productImageUrl?: string;
  quantity: number;
  price: number;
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
  const [imageErrors, setImageErrors] = useState<
    Record<string, boolean>
  >({});

  /* AUDIO */
  const audioRecorder = useAudioRecorder(
    RecordingPresets.HIGH_QUALITY
  );
  const audioPlayer = useAudioPlayer(null);
  const audioPlayerStatus = useAudioPlayerStatus(audioPlayer);

  const [recordingItemId, setRecordingItemId] = useState<
    string | null
  >(null);

  const [playingItemId, setPlayingItemId] = useState<
    string | null
  >(null);

  const isPlaying = audioPlayerStatus.playing;

  useEffect(() => {
    if (audioPlayerStatus.didJustFinish) {
      setPlayingItemId(null);
    }
  }, [audioPlayerStatus.didJustFinish]);

  /* LOAD CART */
  useFocusEffect(
    useCallback(() => {
      getCartFromAPI();

      AsyncStorage.getItem("isPreOrderFlow").then((value) => {
        setIsPreOrder(value === "true");
      });
    }, [])
  );

  /* ANDROID BACK BUTTON */
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const onBackPress = () => {
        router.replace("/customerhome/customerhome");
        return true;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => subscription.remove();
    }, [])
  );

  /* GET CART API */
  const getCartFromAPI = async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        setCartItems([]);
        setTotal(0);
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/Cart`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(
          message || `Cart request failed (${response.status})`
        );
      }

      const json = await response.json();

      const rows = Array.isArray(json)
        ? json
        : Array.isArray(json?.items)
        ? json.items
        : Array.isArray(json?.data)
        ? json.data
        : [];

      const normalized: CartItem[] = rows.map((raw: any) => {
        const product = raw?.product ?? raw?.Product ?? {};

        return {
          ...raw,

          id: String(
            raw?.id ??
              raw?.cartId ??
              raw?.cartItemId ??
              ""
          ),

          productId: String(
            raw?.productId ??
              raw?.ProductId ??
              product?.id ??
              product?.productId ??
              ""
          ),

          productName:
            raw?.productName ??
            raw?.ProductName ??
            product?.productName ??
            product?.name ??
            "Product",

          productImageUrl: getCartImage(raw),

          quantity: Number(
            raw?.quantity ?? raw?.Quantity ?? 0
          ),

          price: Number(raw?.price ?? raw?.Price ?? 0),

          rating: String(
            raw?.rating ??
              raw?.unit ??
              raw?.Rating ??
              "kg"
          ).toLowerCase() as CartItem["rating"],

          voiceMessageUrl:
            raw?.voiceMessageUrl ??
            raw?.VoiceMessageUrl,

          description:
            raw?.description ??
            raw?.Description ??
            product?.description ??
            "",
        };
      });

      setImageErrors({});
      setCartItems(normalized);
      calculateTotal(normalized);
    } catch (error) {
      console.log("GET CART ERROR", error);
      Alert.alert(
        "Cart",
        "Unable to load your cart. Please try again."
      );
    }
  };

  /* CALCULATE TOTAL */
  const calculateTotal = (items: CartItem[]) => {
    const sum = items.reduce(
      (acc, item) => acc + (Number(item.price) || 0),
      0
    );

    setTotal(Number(sum.toFixed(2)));
  };

  /* UPDATE QUANTITY */
  const updateQty = async (
    item: CartItem,
    type: "plus" | "minus"
  ) => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const unit = (item.rating || "").toLowerCase();

      let stepInGrams = 1;
      const match = item.description?.match(/([\d.]+)/);

      if (unit === "kg") {
        stepInGrams = match ? Number(match[1]) : 250;
      } else if (unit === "gram" || unit === "g") {
        stepInGrams = match ? Number(match[1]) : 50;
      } else if (
        unit === "piece" ||
        unit === "pcs" ||
        unit === "nos"
      ) {
        stepInGrams = match ? Number(match[1]) : 1;
      }

      const newQty =
        type === "plus"
          ? item.quantity + stepInGrams
          : item.quantity - stepInGrams;

      if (newQty < stepInGrams) {
        Alert.alert(
          "Minimum Quantity",
          `Minimum quantity is ${stepInGrams} g`
        );
        return;
      }

      const pricePerGram =
        item.quantity > 0
          ? item.price / item.quantity
          : 0;

      const newPrice = Number(
        (newQty * pricePerGram).toFixed(2)
      );

      const response = await fetch(
        `${API_BASE_URL}/api/Cart/${item.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...item,
            quantity: Math.round(newQty),
            price: newPrice,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Unable to update quantity");
      }

      await getCartFromAPI();
    } catch (error) {
      console.log("UPDATE QTY ERROR", error);
      Alert.alert("Error", "Unable to update quantity.");
    }
  };

  /* DELETE CART ITEM */
  const deleteCartItem = async (id: string) => {
    Alert.alert(
      "Remove Item",
      "Are you sure you want to remove this item?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem("token");
              if (!token) return;

              const response = await fetch(
                `${API_BASE_URL}/api/Cart/${id}`,
                {
                  method: "DELETE",
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                }
              );

              if (!response.ok) {
                throw new Error("Delete failed");
              }

              await getCartFromAPI();
            } catch (error) {
              console.log("DELETE CART ERROR", error);
              Alert.alert(
                "Error",
                "Unable to remove item."
              );
            }
          },
        },
      ]
    );
  };

  /* START VOICE RECORDING */
  const startRecording = async (cartItemId: string) => {
    try {
      if (recordingItemId) {
        Alert.alert(
          "Recording in progress",
          "Please stop the current recording first."
        );
        return;
      }

      const permission =
        await AudioModule.requestRecordingPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Microphone Permission",
          "Please allow microphone access to record a voice message."
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();

      setRecordingItemId(cartItemId);
    } catch (error) {
      console.log("START RECORD ERROR", error);
      setRecordingItemId(null);

      Alert.alert(
        "Recording Error",
        "Unable to start voice recording."
      );
    }
  };

  /* STOP AND UPLOAD RECORDING */
  const stopRecording = async () => {
    if (!recordingItemId || !audioRecorder.isRecording) {
      return;
    }

    const currentRecordingItemId = recordingItemId;

    try {
      await audioRecorder.stop();

      const uri = audioRecorder.uri;

      if (!uri) {
        throw new Error("Recording file was not created.");
      }

      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert(
          "Session Expired",
          "Please log in again to upload your voice message."
        );
        return;
      }

      const formData = new FormData();

      formData.append(
        "file",
        {
          uri,
          name: "voice-note.m4a",
          type: "audio/mp4",
        } as any
      );

      const response = await fetch(
        `${API_BASE_URL}/api/Cart/${currentRecordingItemId}/voice-message`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      if (!response.ok) {
        const errorText = await response.text();

        throw new Error(
          errorText ||
            `Voice upload failed (${response.status})`
        );
      }

      await getCartFromAPI();

      Alert.alert(
        "Voice Message",
        "Your voice message was uploaded successfully."
      );
    } catch (error: any) {
      console.log("STOP RECORD / UPLOAD ERROR", error);

      Alert.alert(
        "Voice Message Error",
        error?.message ||
          "Unable to upload voice message."
      );
    } finally {
      setRecordingItemId(null);

      try {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
      } catch (error) {
        console.log("RESET AUDIO MODE ERROR", error);
      }
    }
  };

  /* PLAY / PAUSE VOICE MESSAGE */
  const togglePlayVoice = async (
    itemId: string,
    url: string
  ) => {
    try {
      if (
        playingItemId === itemId &&
        audioPlayerStatus.playing
      ) {
        audioPlayer.pause();
        return;
      }

      audioPlayer.pause();
      audioPlayer.replace({ uri: url });

      setPlayingItemId(itemId);
      audioPlayer.play();
    } catch (error) {
      console.log("PLAY VOICE ERROR", error);
      setPlayingItemId(null);

      Alert.alert(
        "Playback Error",
        "Unable to play this voice message."
      );
    }
  };

  /* PLACE ORDER */
  const placeOrder = async () => {
    if (loading) return;

    if (cartItems.length === 0) {
      Alert.alert(
        "Cart Empty",
        "Please add items before placing your order."
      );
      return;
    }

    setLoading(true);

    try {
      const token = await AsyncStorage.getItem("token");
      const customerId =
        await AsyncStorage.getItem("loginuserId");

      const isPreOrderFlow =
        await AsyncStorage.getItem("isPreOrderFlow");

      if (!token || !customerId) {
        Alert.alert(
          "Session Expired",
          "Please log in again."
        );
        return;
      }

      const isPreOrderValue =
        isPreOrderFlow === "true";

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
        preOrderDate: isPreOrderValue
          ? tomorrow.toISOString()
          : null,

        items: cartItems.map((item) => {
          const rating = (
            item.rating || ""
          ).toLowerCase();

          let orderQty = Math.round(item.quantity);
          let orderUnit = "g";

          if (
            rating === "pcs" ||
            rating === "piece" ||
            rating === "nos"
          ) {
            orderQty = Math.round(item.quantity);
            orderUnit = "pcs";
          }

          if (
            rating === "kg" ||
            rating === "gram" ||
            rating === "g"
          ) {
            orderQty = Math.round(item.quantity);
            orderUnit = "g";
          }

          return {
            productId: item.productId,
            itemName: item.productName,
            quantity: orderQty,
            unit: orderUnit,
            price: item.price.toFixed(2),
            voiceMessageUrl:
              item.voiceMessageUrl || "",
            deliveryStatus: "Pending",
          };
        }),
      };

      console.log("ORDER PAYLOAD", orderPayload);

      const response = await fetch(
        `${API_BASE_URL}/api/Order`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(orderPayload),
        }
      );

      if (
        response.status !== 201 &&
        response.status !== 200
      ) {
        const errorText = await response.text();

        throw new Error(
          errorText ||
            `Order failed (${response.status})`
        );
      }

      const createdOrder = await response
        .json()
        .catch(() => null);

      // Clear cart after successful order creation
      const clearResponse = await fetch(
        `${API_BASE_URL}/api/Cart/clear`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!clearResponse.ok) {
        console.log(
          "Cart clear request failed:",
          clearResponse.status
        );
      }

      router.replace({
        pathname: "/customerorder/orderconifrmation",
        params: {
          orderId:
            createdOrder?.id ||
            createdOrder?.orderNo ||
            "",
        },
      });
    } catch (error: any) {
      console.log("PLACE ORDER ERROR", error);

      Alert.alert(
        "Order Failed",
        error?.message || "Unable to place order."
      );
    } finally {
      setLoading(false);
    }
  };

  /* IMAGE COMPONENT */
  const renderProductImage = (item: CartItem) => {
    const imageUrl = item.productImageUrl;

    if (!imageUrl || imageErrors[item.id]) {
      return (
        <Image
          source={require("../../assets/images/defaultproduct.jpg")}
          style={styles.image}
          resizeMode="cover"
        />
      );
    }

    return (
      <Image
        source={{ uri: imageUrl }}
        style={styles.image}
        resizeMode="cover"
        onError={(event) => {
          console.log(
            "CART IMAGE LOAD ERROR",
            item.id,
            imageUrl,
            event.nativeEvent?.error
          );

          setImageErrors((current) => ({
            ...current,
            [item.id]: true,
          }));
        }}
      />
    );
  };

  /* QUANTITY DISPLAY */
  const getQuantityLabel = (item: CartItem) => {
    const unit = (item.rating || "").toLowerCase();
    const qty = Number(item.quantity) || 0;

    if (unit === "kg") {
      return qty >= 1000
        ? `${(qty / 1000).toFixed(2)} kg`
        : `${qty} g`;
    }

    if (unit === "gram" || unit === "g") {
      return qty >= 1000
        ? `${(qty / 1000).toFixed(2)} kg`
        : `${qty} g`;
    }

    if (
      unit === "pcs" ||
      unit === "piece" ||
      unit === "nos"
    ) {
      return `${Math.round(qty)} pcs`;
    }

    return String(qty);
  };

  /* UI */
  return (
    <SafeAreaView
      style={styles.safe}
      edges={["bottom"]}
    >
      <StatusBar
        style="light"
        backgroundColor={COLORS.primary}
      />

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
          style={styles.headerIcon}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={25}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>
            {t("mycart")}
          </Text>
          <Text style={styles.headerSubtitle}>
            {cartItems.length}{" "}
            {cartItems.length === 1 ? "item" : "items"}
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <View style={styles.headerCartWrap}>
            <MaterialCommunityIcons
              name="cart-outline"
              size={25}
              color="#FFFFFF"
            />
            {cartItems.length > 0 && (
              <View style={styles.headerCartBadge}>
                <Text style={styles.headerCartBadgeText}>
                  {cartItems.length > 99 ? "99+" : cartItems.length}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* PRE-ORDER BANNER */}
      {isPreOrder && (
        <View style={styles.preOrderBanner}>
          <MaterialCommunityIcons
            name="clock-outline"
            size={20}
            color="#FFFFFF"
          />
          <Text style={styles.preOrderBannerText}>
            This is a Pre-Order for Tomorrow only.
          </Text>
        </View>
      )}

      {/* CART LIST */}
      <FlatList
        data={cartItems}
        keyExtractor={(item, index) =>
          item.id || `${item.productId}-${index}`
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          cartItems.length === 0 &&
            styles.emptyListContent,
        ]}
        ListHeaderComponent={
          cartItems.length > 0 ? (
            <View style={styles.cartSummaryCard}>
              <View style={styles.summaryIcon}>
                <MaterialCommunityIcons name="cart-outline" size={22} color={COLORS.primary} />
              </View>
              <View style={styles.summaryTextWrap}>
                <Text style={styles.summaryTitle}>Your shopping bag</Text>
                <Text style={styles.summarySubtitle}>Review your products before checkout</Text>
              </View>
              <View style={styles.itemCountPill}>
                <Text style={styles.itemCountText}>{cartItems.length} {cartItems.length === 1 ? "ITEM" : "ITEMS"}</Text>
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name="cart-outline"
                size={58}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              Your cart is empty
            </Text>

            <Text style={styles.emptySub}>
              Add items from the shop to continue
              shopping.
            </Text>

            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() =>
                router.replace(
                  "/customerhome/customerhome"
                )
              }
            >
              <Text style={styles.emptyBtnText}>
                Go to Shop
              </Text>
              <MaterialCommunityIcons
                name="arrow-right"
                size={18}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            {/* PRODUCT IMAGE */}
            <View style={styles.imageWrap}>
              {renderProductImage(item)}
            </View>

            {/* PRODUCT DETAILS */}
            <View style={styles.details}>
              <Text
                style={styles.name}
                numberOfLines={2}
              >
                {item.productName}
              </Text>

              {/* QUANTITY */}
              <View style={styles.qtyControls}>
                <TouchableOpacity
                  onPress={() =>
                    updateQty(item, "minus")
                  }
                  style={styles.qtyButton}
                >
                  <MaterialCommunityIcons
                    name="minus-circle"
                    size={25}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>

                <Text style={styles.qtyValue}>
                  {getQuantityLabel(item)}
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    updateQty(item, "plus")
                  }
                  style={styles.qtyButton}
                >
                  <MaterialCommunityIcons
                    name="plus-circle"
                    size={25}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>
              </View>

              {/* PRICE */}
              <View style={styles.priceRow}>
                <Text style={styles.price}>₹{Number(item.price || 0).toFixed(2)}</Text>
                <Text style={styles.priceCaption}>Item total</Text>
              </View>

              {/* VOICE MESSAGE */}
              <View style={styles.voiceRow}>
                <TouchableOpacity
                  style={styles.voiceButton}
                  onPress={() =>
                    recordingItemId === item.id
                      ? stopRecording()
                      : startRecording(item.id)
                  }
                >
                  <MaterialCommunityIcons
                    name={
                      recordingItemId === item.id
                        ? "stop-circle"
                        : "microphone"
                    }
                    size={21}
                    color={
                      recordingItemId === item.id
                        ? COLORS.danger
                        : COLORS.primary
                    }
                  />

                  <Text style={styles.voiceText}>
                    {recordingItemId === item.id
                      ? "Stop"
                      : "Voice"}
                  </Text>
                </TouchableOpacity>

                {item.voiceMessageUrl && (
                  <TouchableOpacity
                    style={styles.voiceButton}
                    onPress={() =>
                      togglePlayVoice(
                        item.id,
                        resolveImageUrl(
                          item.voiceMessageUrl
                        ) || item.voiceMessageUrl!
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        playingItemId === item.id &&
                        isPlaying
                          ? "pause-circle"
                          : "play-circle"
                      }
                      size={22}
                      color={COLORS.primary}
                    />

                    <Text style={styles.voiceText}>
                      {playingItemId === item.id &&
                      isPlaying
                        ? "Pause"
                        : "Play"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* DELETE */}
            <TouchableOpacity
              style={styles.deleteIcon}
              onPress={() =>
                deleteCartItem(item.id)
              }
            >
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={21}
                color={COLORS.danger}
              />
            </TouchableOpacity>
          </View>
        )}
      />

      {/* FOOTER */}
      {cartItems.length > 0 && (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(
                insets.bottom,
                10
              ),
            },
          ]}
        >
          <View style={styles.totalContainer}>
            <Text style={styles.totalLabel}>
              {t("total")}
            </Text>

            <Text style={styles.total}>
              ₹{total.toFixed(2)}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.checkoutBtn,
              loading && styles.disabledButton,
            ]}
            onPress={placeOrder}
            disabled={loading}
          >
            <Text style={styles.checkoutText}>
              {loading
                ? "Placing..."
                : "Place Order"}
            </Text>

            {!loading && (
              <MaterialCommunityIcons
                name="arrow-right"
                size={19}
                color="#FFFFFF"
              />
            )}
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

/* STYLES */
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
    paddingHorizontal: 18,
    paddingBottom: 17,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },

  headerIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCartWrap: {
    position: "relative",
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCartBadge: {
    position: "absolute",
    top: -5,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: "#F04438",
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCartBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
  },

  headerCenter: {
    alignItems: "center",
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
  },

  headerSubtitle: {
    color: "#E1F2E5",
    fontSize: 11,
    marginTop: 2,
    fontWeight: "600",
  },

  preOrderBanner: {
    backgroundColor: "#D98A12",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 11,
    gap: 8,
  },

  preOrderBannerText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 13,
  },

  listContent: {
    padding: 14,
    paddingBottom: 145,
  },
  cartSummaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5EC",
    borderRadius: 17,
    padding: 13,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#D5EBDD",
  },
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTextWrap: { flex: 1, marginLeft: 10 },
  summaryTitle: { color: COLORS.textDark, fontSize: 13, fontWeight: "900" },
  summarySubtitle: { color: COLORS.textMuted, fontSize: 10, marginTop: 3 },
  itemCountPill: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  itemCountText: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },

  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 13,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E1EEE5",
    shadowColor: "#183D2B",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },

  imageWrap: {
    width: 100,
    height: 112,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#EDF5EF",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  details: {
    flex: 1,
    marginLeft: 13,
    paddingRight: 23,
    justifyContent: "center",
  },

  name: {
    fontWeight: "800",
    color: COLORS.textDark,
    fontSize: 14,
    lineHeight: 19,
  },

  qtyControls: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginTop: 10,
    gap: 11,
    backgroundColor: "#F0F7F2",
    borderRadius: 22,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  qtyButton: {
    width: 27,
    height: 27,
    alignItems: "center",
    justifyContent: "center",
  },

  qtyValue: {
    fontWeight: "800",
    minWidth: 68,
    textAlign: "center",
    color: COLORS.textDark,
    fontSize: 13,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
    marginTop: 8,
  },
  price: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.primary,
  },
  priceCaption: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "600",
  },

  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    gap: 16,
  },

  voiceButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#F1F7F3",
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  voiceText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
  },

  deleteIcon: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF1F1",
  },

  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 18,
    paddingTop: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#163D2B",
    shadowOffset: {
      width: 0,
      height: -4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 12,
  },

  totalContainer: {
    flex: 1,
  },

  totalLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },

  total: {
    fontSize: 21,
    fontWeight: "900",
    color: COLORS.textDark,
    marginTop: 2,
  },

  checkoutBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 15,
    minWidth: 150,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  checkoutText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14,
  },

  disabledButton: {
    opacity: 0.6,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  emptyIconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#E4F2E7",
    alignItems: "center",
    justifyContent: "center",
  },

  emptyTitle: {
    marginTop: 18,
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.textDark,
  },

  emptySub: {
    marginTop: 7,
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },

  emptyBtn: {
    marginTop: 22,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  emptyBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
});
