import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
  border: "#E5E7EB",
  danger: "#DC2626",
};

const API_BASE_URL = "https://api.mamisum.com";

/* Safely extract arrays from common API response formats. */
const getArrayFromResponse = (payload: any, possibleKeys: string[] = []) => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  for (const key of possibleKeys) {
    if (Array.isArray(payload[key])) return payload[key];
  }

  // Supports ASP.NET-style collection serialization.
  if (Array.isArray(payload.$values)) return payload.$values;
  if (payload.data && Array.isArray(payload.data.$values)) {
    return payload.data.$values;
  }

  return [];
};

const normalizeId = (value: any): string => {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    return String(
      value.id ?? value._id ?? value.productId ?? value.productID ?? "",
    );
  }
  return String(value);
};

const getProductId = (product: any): string =>
  normalizeId(
    product?.productId ??
      product?.ProductId ??
      product?.productID ??
      product?.product?.id ??
      product?.product?._id ??
      product?.id,
  );

const getReviewProductId = (review: any): string =>
  normalizeId(
    review?.productId ??
      review?.ProductId ??
      review?.productID ??
      review?.product?.id ??
      review?.product?._id,
  );

const getOrderItems = (order: any): any[] =>
  getArrayFromResponse(order, [
    "items",
    "Items",
    "orderItems",
    "OrderItems",
    "products",
    "Products",
  ]);

const getProductName = (product: any): string =>
  product?.itemName ||
  product?.ItemName ||
  product?.productName ||
  product?.ProductName ||
  product?.name ||
  product?.product?.name ||
  "Product";

export default function CustomerReviewOrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useTranslation();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  const [rating, setRating] = useState(0);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewDescription, setReviewDescription] = useState("");
  const [reviewedProductIds, setReviewedProductIds] = useState<string[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setOrders([]);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/Order/user/my-orders/by-status?status=delivered`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!response.ok) {
        throw new Error(`Orders API failed: ${response.status}`);
      }

      const payload = await response.json();
      const orderList = getArrayFromResponse(payload, [
        "data",
        "orders",
        "Orders",
        "result",
        "items",
      ]);
      setOrders([...orderList].reverse());
    } catch (error) {
      console.error("Fetch delivered orders error:", error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUserReviews = useCallback(async () => {
    try {
      setReviewsLoading(true);
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");

      if (!token || !userId) {
        setReviews([]);
        setReviewedProductIds([]);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/Review/user/${userId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!response.ok) {
        throw new Error(`Reviews API failed: ${response.status}`);
      }

      const payload = await response.json();
      const reviewList = getArrayFromResponse(payload, [
        "data",
        "reviews",
        "Reviews",
        "result",
      ]);
      setReviews(reviewList);

      const ids = reviewList
        .map((review: any) => getReviewProductId(review))
        .filter((id: string) => id.length > 0);
      setReviewedProductIds(ids);
    } catch (error) {
      console.error("Fetch reviews error:", error);
      // Keep the review list empty so every product visibly shows "No Review".
      setReviews([]);
      setReviewedProductIds([]);
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchUserReviews();

    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        router.replace("/customerhome/customersettings");
        return true;
      },
    );

    return () => backHandler.remove();
  }, [fetchOrders, fetchUserReviews, router]);

  const formatDateTime = (dateValue: string) => {
    if (!dateValue) return "";
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.toDateString()} • ${date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    })}`;
  };

  const findReviewForProduct = (product: any) => {
    const productId = getProductId(product);
    if (!productId) return undefined;
    return reviews.find(
      (review: any) => getReviewProductId(review) === productId,
    );
  };

  const isProductReviewed = (product: any) => {
    const productId = getProductId(product);
    return !!productId && reviewedProductIds.includes(productId);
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

    const productId = getProductId(selectedProduct);
    if (!productId) {
      Alert.alert(
        "Error",
        "Product ID not found. Please check the order product data.",
      );
      return;
    }

    try {
      setSubmitting(true);
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");
      if (!token || !userId) {
        Alert.alert("Session expired", "Please log in again.");
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/Review`, {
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
          productId,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          errorText || `Review submit failed: ${response.status}`,
        );
      }

      Alert.alert("Thank you!", "Review submitted successfully");
      setRating(0);
      setReviewTitle("");
      setReviewDescription("");
      setSelectedProduct(null);
      setSelectedProducts([]);
      setReviewModalVisible(false);
      await fetchUserReviews();
    } catch (error) {
      console.error("Submit review error:", error);
      Alert.alert("Error", "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  const openReviewModal = (orderItems: any[]) => {
    const productsToReview = orderItems.filter(
      (product) => !isProductReviewed(product),
    );

    if (productsToReview.length === 0) {
      Alert.alert(
        "Already reviewed",
        "All products in this order have been reviewed.",
      );
      return;
    }

    setSelectedProducts(productsToReview);
    setSelectedProduct(null);
    setRating(0);
    setReviewTitle("");
    setReviewDescription("");
    setReviewModalVisible(true);
  };

  const renderReviewForProduct = (product: any, index: number) => {
    const productReview = findReviewForProduct(product);
    const productId = getProductId(product);

    return (
      <View
        key={`${productId || "product"}-${index}-review`}
        style={styles.reviewItem}
      >
        <Text style={styles.reviewProduct}>{getProductName(product)}</Text>

        {productReview ? (
          <View style={styles.reviewContent}>
            <View style={styles.reviewStars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <MaterialCommunityIcons
                  key={star}
                  name={
                    star <=
                    Number(productReview.rating ?? productReview.Rating ?? 0)
                      ? "star"
                      : "star-outline"
                  }
                  size={16}
                  color={COLORS.star}
                />
              ))}
              <Text style={styles.ratingText}>
                {Number(productReview.rating ?? productReview.Rating ?? 0)}/5
              </Text>
            </View>

            {productReview.reviewTitle ||
            productReview.ReviewTitle ||
            productReview.title ? (
              <Text style={styles.savedReviewTitle}>
                {productReview.reviewTitle ||
                  productReview.ReviewTitle ||
                  productReview.title}
              </Text>
            ) : null}

            {productReview.reviewDescription ||
            productReview.ReviewDescription ||
            productReview.description ? (
              <Text style={styles.savedReviewDescription}>
                {productReview.reviewDescription ||
                  productReview.ReviewDescription ||
                  productReview.description}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.noReviewRow}>
            <MaterialCommunityIcons
              name="comment-off-outline"
              size={16}
              color={COLORS.textMuted}
            />
            <Text style={styles.noReviewText}>No Review</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <TouchableOpacity
          onPress={() => router.replace("/customerhome/customersettings")}
        >
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t("myreview")}</Text>
        <View style={{ width: 26 }} />
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item, index) =>
            String(item.id ?? item.orderId ?? item.orderNo ?? index)
          }
          contentContainerStyle={
            orders.length ? styles.listContent : styles.emptyListContent
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="receipt-text-outline"
                size={42}
                color={COLORS.disabled}
              />
              <Text style={styles.emptyTitle}>No delivered orders</Text>
              <Text style={styles.emptyDescription}>
                Your delivered orders will appear here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const orderItems = getOrderItems(item);
            const isOrderReviewed =
              orderItems.length > 0 && orderItems.every(isProductReviewed);
            const orderLabel =
              item.orderNo ||
              item.OrderNo ||
              item.orderNumber ||
              item.id ||
              "Order";
            const totalAmount =
              item.totalBillAmount ??
              item.TotalBillAmount ??
              item.totalAmount ??
              0;
            const createdAt =
              item.createdAt || item.CreatedAt || item.orderDate || "";

            return (
              <View style={styles.orderCard}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => openReviewModal(orderItems)}
                  disabled={orderItems.length === 0 || isOrderReviewed}
                >
                  <View style={styles.orderHeaderRow}>
                    <Text style={styles.orderNo}>{orderLabel}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        isOrderReviewed && styles.reviewedPill,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          isOrderReviewed && styles.reviewedPillText,
                        ]}
                      >
                        {isOrderReviewed ? "Reviewed" : "Review"}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.metaText}>
                    {orderItems.length} items • ₹{totalAmount}
                  </Text>
                  {!!formatDateTime(createdAt) && (
                    <Text style={styles.dateText}>
                      {formatDateTime(createdAt)}
                    </Text>
                  )}

                  <View style={styles.reviewHint}>
                    <MaterialCommunityIcons
                      name={isOrderReviewed ? "check-circle" : "star-outline"}
                      size={16}
                      color={
                        isOrderReviewed ? COLORS.delivered : COLORS.primary
                      }
                    />
                    <Text
                      style={[
                        styles.reviewHintText,
                        isOrderReviewed && styles.reviewedHintText,
                      ]}
                    >
                      {isOrderReviewed
                        ? "All products reviewed"
                        : "Tap to write a review"}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Always render a review status below every order. */}
                <View style={styles.reviewList}>
                  {orderItems.length > 0 ? (
                    orderItems.map(renderReviewForProduct)
                  ) : (
                    <View style={styles.noReviewRow}>
                      <MaterialCommunityIcons
                        name="comment-off-outline"
                        size={16}
                        color={COLORS.textMuted}
                      />
                      <Text style={styles.noReviewText}>No Review</Text>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}

      {/* ⭐ REVIEW MODAL */}
      <Modal
        visible={reviewModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Write a Review</Text>

            {!selectedProduct ? (
              <>
                <Text style={styles.selectTitle}>Select product to review</Text>
                <FlatList
                  data={selectedProducts}
                  keyExtractor={(product, index) =>
                    `${getProductId(product) || index}`
                  }
                  renderItem={({ item: product }) => (
                    <TouchableOpacity
                      style={styles.productRow}
                      onPress={() => {
                        setSelectedProduct(product);
                        setRating(0);
                        setReviewTitle("");
                        setReviewDescription("");
                      }}
                    >
                      <MaterialCommunityIcons
                        name="cube-outline"
                        size={20}
                        color={COLORS.primary}
                      />
                      <Text style={styles.productName}>
                        {getProductName(product)}
                      </Text>
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={
                    <Text style={styles.noReviewText}>
                      No products available.
                    </Text>
                  }
                  style={styles.productPickerList}
                  keyboardShouldPersistTaps="handled"
                />
              </>
            ) : (
              <>
                <Text style={styles.selectedProduct}>
                  Reviewing: {getProductName(selectedProduct)}
                </Text>

                <View style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <TouchableOpacity
                      key={value}
                      onPress={() => setRating(value)}
                    >
                      <MaterialCommunityIcons
                        name={value <= rating ? "star" : "star-outline"}
                        size={34}
                        color={COLORS.star}
                      />
                    </TouchableOpacity>
                  ))}
                </View>

                <TextInput
                  placeholder="Review title"
                  placeholderTextColor={COLORS.disabled}
                  style={styles.modalInput}
                  value={reviewTitle}
                  onChangeText={setReviewTitle}
                  returnKeyType="next"
                />

                <TextInput
                  placeholder="Write your experience..."
                  placeholderTextColor={COLORS.disabled}
                  style={[styles.modalInput, styles.descriptionInput]}
                  multiline
                  textAlignVertical="top"
                  value={reviewDescription}
                  onChangeText={setReviewDescription}
                />

                <TouchableOpacity
                  style={[
                    styles.submitBtn,
                    submitting && styles.disabledButton,
                  ]}
                  onPress={submitReview}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.submitText}>SUBMIT REVIEW</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.backToProducts}
                  onPress={() => setSelectedProduct(null)}
                >
                  <Text style={styles.backToProductsText}>
                    Choose another product
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => {
                setReviewModalVisible(false);
                setSelectedProduct(null);
              }}
            >
              <Text style={styles.closeText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {reviewsLoading && !loading ? (
        <View style={styles.refreshIndicator} pointerEvents="none">
          <ActivityIndicator size="small" color={COLORS.primary} />
        </View>
      ) : null}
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
  loaderContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { padding: 16, paddingBottom: 30 },
  emptyListContent: { flexGrow: 1, padding: 24, justifyContent: "center" },
  emptyState: { alignItems: "center", justifyContent: "center" },
  emptyTitle: {
    marginTop: 12,
    color: COLORS.textDark,
    fontSize: 16,
    fontWeight: "800",
  },
  emptyDescription: {
    marginTop: 5,
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: "center",
  },
  orderCard: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E8F0EA",
  },
  orderHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderNo: { fontWeight: "800", color: COLORS.textDark, flex: 1 },
  statusPill: {
    backgroundColor: "#F0FDF4",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  reviewedPill: { backgroundColor: "#DCFCE7" },
  statusPillText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  reviewedPillText: { color: COLORS.delivered },
  metaText: { marginTop: 8, color: COLORS.textMuted },
  dateText: { marginTop: 4, fontSize: 12, color: COLORS.textMuted },
  reviewHint: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  reviewHintText: {
    marginLeft: 6,
    fontWeight: "700",
    color: COLORS.primary,
    fontSize: 12,
  },
  reviewedHintText: { color: COLORS.delivered },
  reviewList: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  reviewItem: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F2",
  },
  reviewProduct: { color: COLORS.textDark, fontWeight: "800", marginBottom: 5 },
  reviewContent: { paddingLeft: 2 },
  reviewStars: { flexDirection: "row", alignItems: "center", marginBottom: 4 },
  ratingText: {
    marginLeft: 6,
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
  },
  savedReviewTitle: { color: COLORS.textDark, fontWeight: "700", marginTop: 2 },
  savedReviewDescription: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  noReviewRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 3,
  },
  noReviewText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "85%",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    color: COLORS.textDark,
  },
  selectTitle: {
    marginTop: 14,
    marginBottom: 6,
    fontWeight: "800",
    color: COLORS.textDark,
  },
  productPickerList: { maxHeight: 260 },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  productName: {
    marginLeft: 10,
    fontWeight: "700",
    color: COLORS.textDark,
    flex: 1,
  },
  selectedProduct: {
    marginTop: 12,
    textAlign: "center",
    fontWeight: "800",
    color: COLORS.textDark,
  },
  starRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginVertical: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    color: COLORS.textDark,
  },
  descriptionInput: { height: 100 },
  submitBtn: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  disabledButton: { opacity: 0.6 },
  submitText: { color: "#fff", fontWeight: "800" },
  backToProducts: { alignItems: "center", marginTop: 12, padding: 6 },
  backToProductsText: { color: COLORS.primary, fontWeight: "700" },
  closeBtn: { marginTop: 10, alignItems: "center", paddingVertical: 8 },
  closeText: { color: COLORS.textMuted, fontWeight: "700" },
  refreshIndicator: {
    position: "absolute",
    top: 90,
    right: 16,
    backgroundColor: "#fff",
    padding: 8,
    borderRadius: 20,
  },
});
