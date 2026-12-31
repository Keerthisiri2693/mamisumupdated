import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  BackHandler,
  Modal,
  TextInput,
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
  delivered: "#16A34A",
  star: "#FBBF24",
  disabled: "#9CA3AF",
};

const API_BASE_URL = "https://api.mamisum.com";

export default function CustomerReviewOrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const {t} =useTranslation();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  const [rating, setRating] = useState(0);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewDescription, setReviewDescription] = useState("");
  const [reviewedProductIds, setReviewedProductIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    fetchOrders();
    fetchUserReviews();

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        router.replace("/customerhome/customersettings");
        return true;
      }
    );

    return () => backHandler.remove();
  }, []);

  /* 🔄 FETCH DELIVERED ORDERS */
  const fetchOrders = async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(
        `${API_BASE_URL}/api/Order/user/my-orders/by-status?status=delivered`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const json = await res.json();
      setOrders(Array.isArray(json) ? json.reverse() : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  /* 🔄 FETCH USER REVIEWS */
  const fetchUserReviews = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");
      if (!token || !userId) return;

      const res = await fetch(
        `${API_BASE_URL}/api/Review/user/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const json = await res.json();
      const reviewList = Array.isArray(json) ? json : [];

      // Keep the complete review data so it can be displayed under each order.
      setReviews(reviewList);

      const ids = reviewList
        .map((r: any) => r.productId)
        .filter((id: any) => id !== null && id !== undefined)
        .map((id: any) => String(id));

      setReviewedProductIds(ids);
    } catch (e) {
      console.error("Fetch reviews error:", e);
    }
  };

  const formatDateTime = (date: string) => {
    const d = new Date(date);
    return `${d.toDateString()} • ${d.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  /* ⭐ SUBMIT REVIEW */
  const submitReview = async () => {
    if (!rating) {
      Alert.alert("Rating required", "Please select a rating");
      return;
    }

    if (!selectedProduct) {
      Alert.alert("Error", "Product not selected");
      return;
    }

    try {
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");
      if (!token || !userId) return;

      const res = await fetch(`${API_BASE_URL}/api/Review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reviewTitle,
          reviewDescription,
          rating,
          reviewImage: "",
          userId,
          productId: selectedProduct.productId,
        }),
      });

      if (!res.ok) throw new Error();

      Alert.alert("Thank you!", "Review submitted successfully");

      // reset
      setRating(0);
      setReviewTitle("");
      setReviewDescription("");
      setSelectedProduct(null);
      setSelectedProducts([]);
      setReviewModalVisible(false);
      fetchUserReviews();
    } catch {
      Alert.alert("Error", "Failed to submit review");
    }
  };

  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity onPress={() => router.replace("/customerhome/customersettings")}>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("myreview")}</Text>
        <View style={{ width: 26 }} />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.primary} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 16 }}
          renderItem={({ item }) => {
            const orderItems = Array.isArray(item.items) ? item.items : [];
            const isOrderReviewed =
              orderItems.length > 0 &&
              orderItems.every((p: any) =>
                reviewedProductIds.includes(String(p.productId))
              );

            return (
              <View style={styles.orderCard}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    const productsToReview = orderItems.filter(
                      (p: any) =>
                        !reviewedProductIds.includes(String(p.productId))
                    );

                    if (productsToReview.length === 0) return;

                    setSelectedProducts(productsToReview);
                    setSelectedProduct(null);
                    setReviewModalVisible(true);
                  }}
                  disabled={isOrderReviewed}
                >
                  <Text style={styles.orderNo}>{item.orderNo}</Text>
                  <Text style={styles.metaText}>
                    {orderItems.length} items • ₹{item.totalBillAmount}
                  </Text>
                  <Text style={styles.dateText}>
                    {formatDateTime(item.createdAt)}
                  </Text>

                  <View style={styles.reviewHint}>
                    <MaterialCommunityIcons
                      name={isOrderReviewed ? "check-circle" : "star-outline"}
                      size={16}
                      color={isOrderReviewed ? COLORS.delivered : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.reviewHintText,
                        isOrderReviewed && { color: COLORS.delivered },
                      ]}
                    >
                      {isOrderReviewed ? "Reviewed" : "Tap to write a review"}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Show the saved review for each product, otherwise show No Review. */}
                <View style={styles.reviewList}>
                  {orderItems.map((product: any, index: number) => {
                    const productReview = reviews.find(
                      (review: any) =>
                        String(review.productId) === String(product.productId)
                    );

                    return (
                      <View
                        key={`${product.productId ?? index}-review`}
                        style={styles.reviewItem}
                      >
                        <Text style={styles.reviewProduct}>
                          {product.itemName || product.productName || "Product"}
                        </Text>

                        {productReview ? (
                          <View>
                            <View style={styles.reviewStars}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <MaterialCommunityIcons
                                  key={star}
                                  name={
                                    star <= Number(productReview.rating || 0)
                                      ? "star"
                                      : "star-outline"
                                  }
                                  size={15}
                                  color={COLORS.star}
                                />
                              ))}
                            </View>
                            {!!(productReview.reviewTitle || productReview.title) && (
                              <Text style={styles.savedReviewTitle}>
                                {productReview.reviewTitle || productReview.title}
                              </Text>
                            )}
                            {!!(
                              productReview.reviewDescription ||
                              productReview.description
                            ) && (
                              <Text style={styles.savedReviewDescription}>
                                {productReview.reviewDescription ||
                                  productReview.description}
                              </Text>
                            )}
                          </View>
                        ) : (
                          <Text style={styles.noReviewText}>No Review</Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* ⭐ REVIEW MODAL */}
      <Modal visible={reviewModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Write a Review</Text>

            {!selectedProduct && (
              <>
                <Text style={styles.selectTitle}>Select product to review</Text>

                {selectedProducts.map((p) => {
                  const reviewed = reviewedProductIds.includes(String(p.productId));
                  return (
                    <TouchableOpacity
                      key={p.productId}
                      disabled={reviewed}
                      style={[
                        styles.productRow,
                        reviewed && { opacity: 0.5 },
                      ]}
                      onPress={() => setSelectedProduct(p)}
                    >
                      <MaterialCommunityIcons
                        name={reviewed ? "check-circle" : "cube-outline"}
                        size={20}
                        color={reviewed ? COLORS.delivered : COLORS.primary}
                      />
                      <Text style={styles.productName}>
                        {p.itemName} {reviewed ? "(Reviewed)" : ""}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}

            {selectedProduct && (
              <>
                <Text style={styles.selectedProduct}>
                  Reviewing: {selectedProduct.itemName}
                </Text>

                <View style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <TouchableOpacity key={i} onPress={() => setRating(i)}>
                      <MaterialCommunityIcons
                        name={i <= rating ? "star" : "star-outline"}
                        size={34}
                        color={COLORS.star}
                      />
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  placeholder="Review title"
                  style={styles.modalInput}
                  value={reviewTitle}
                  onChangeText={setReviewTitle}
                />

                <TextInput
                  placeholder="Write your experience..."
                  style={[styles.modalInput, { height: 100 }]}
                  multiline
                  value={reviewDescription}
                  onChangeText={setReviewDescription}
                />

                <TouchableOpacity style={styles.submitBtn} onPress={submitReview}>
                  <Text style={styles.submitText}>SUBMIT REVIEW</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setReviewModalVisible(false)}
            >
              <Text style={styles.closeText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    height: 80,
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: "#fff",
    fontWeight: "800",
  },
  orderCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
  },
  orderNo: { fontWeight: "800", color: COLORS.textDark },
  metaText: { marginTop: 8, color: COLORS.textMuted },
  dateText: { marginTop: 4, fontSize: 12, color: COLORS.textMuted },
  reviewHint: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  reviewHintText: { marginLeft: 6, fontWeight: "700", color: COLORS.primary },
  reviewList: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  reviewItem: {
    paddingVertical: 8,
  },
  reviewProduct: {
    color: COLORS.textDark,
    fontWeight: "800",
    marginBottom: 4,
  },
  reviewStars: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  savedReviewTitle: {
    color: COLORS.textDark,
    fontWeight: "700",
    marginTop: 2,
  },
  savedReviewDescription: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  noReviewText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "600",
  },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "85%",
  },
  modalTitle: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  selectTitle: { marginTop: 14, fontWeight: "800" },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
  },
  productName: { marginLeft: 10, fontWeight: "700" },
  selectedProduct: { marginTop: 12, textAlign: "center", fontWeight: "800" },
  starRow: { flexDirection: "row", justifyContent: "center", marginVertical: 16 },
  modalInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  submitBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  submitText: { color: "#fff", fontWeight: "800" },
  closeBtn: { marginTop: 10, alignItems: "center" },
  closeText: { color: COLORS.textMuted, fontWeight: "700" },
});
