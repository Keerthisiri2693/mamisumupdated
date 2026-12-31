
import React, { useState, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  ToastAndroid,
  Platform,
  BackHandler,
  RefreshControl,
  Keyboard,
} from "react-native";

import {
  useLocalSearchParams,
  useRouter,
  useFocusEffect,
} from "expo-router";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "https://api.mamisum.com";

/* COLORS */
const COLORS = {
  primary: "#2E7D32",
  primaryDark: "#1B5E20",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
  danger: "#DC2626",
  placeholder: "#E8F3EC",
};

/* IMAGE URL HELPER */
const getProductImageUrl = (item: any): string | null => {
  if (!item) return null;

  const possibleImages = [
    item.imageUrl,
    item.productImage,
    item.productImageUrl,
    item.image,
    item.imagePath,
    item.photo,
    item.thumbnail,
    item.product?.imageUrl,
    item.product?.productImage,
    Array.isArray(item.images) ? item.images[0] : null,
  ];

  const imageValue = possibleImages.find(
    (value) =>
      typeof value === "string" && value.trim().length > 0
  );

  if (!imageValue) return null;

  const image = imageValue.trim().replace(/\\/g, "/");

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  if (image.startsWith("//")) {
    return `https:${image}`;
  }

  return `${API_BASE_URL}/${image.replace(/^\/+/, "")}`;
};

/* MESSAGE */
const showMessage = (message: string) => {
  if (Platform.OS === "android") {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert("Mamisum", message);
  }
};

export default function ShopProductsScreen() {
  const { shopId, category, isPreOrder } =
    useLocalSearchParams<{
      shopId?: string;
      category?: string;
      isPreOrder?: string;
    }>();

  const router = useRouter();
  const insets = useSafeAreaInsets();

  /* STATES */
  const [products, setProducts] = useState<any[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);

  const [categories, setCategories] = useState<string[]>(["All"]);
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [searchQuery, setSearchQuery] = useState("");

  const [quantities, setQuantities] = useState<
    Record<string, number>
  >({});

  const [brokenImages, setBrokenImages] = useState<
    Record<string, boolean>
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  /* PREORDER FLOW */
  useEffect(() => {
    if (isPreOrder === "true") {
      AsyncStorage.setItem("isPreOrderFlow", "true");
    } else {
      AsyncStorage.removeItem("isPreOrderFlow");
    }
  }, [isPreOrder]);

  /* INITIAL CATEGORY */
  useEffect(() => {
    if (category && typeof category === "string") {
      setSelectedCategory(category);
    }
  }, [category]);

  /* SEARCH + CATEGORY FILTER */
  useEffect(() => {
    let result = [...products];

    if (selectedCategory !== "All") {
      result = result.filter(
        (item) =>
          String(item.productCategoryName || "").toLowerCase() ===
          selectedCategory.toLowerCase()
      );
    }

    const search = searchQuery.trim().toLowerCase();

    if (search) {
      result = result.filter((item) => {
        const name = String(
          item.productName || ""
        ).toLowerCase();

        const productCategory = String(
          item.productCategoryName || ""
        ).toLowerCase();

        const description = String(
          item.keyFeatures || ""
        ).toLowerCase();

        return (
          name.includes(search) ||
          productCategory.includes(search) ||
          description.includes(search)
        );
      });
    }

    setFilteredProducts(result);
  }, [products, selectedCategory, searchQuery]);

  /* FETCH PRODUCTS */
  const fetchProducts = useCallback(
    async (id: string, isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        const response = await fetch(
          `${API_BASE_URL}/api/Product/shop-products/${id}`
        );

        if (!response.ok) {
          throw new Error(
            `Product API error: ${response.status}`
          );
        }

        const json = await response.json();

        const extracted = Array.isArray(json)
          ? json
              .map((entry: any) => entry?.product || entry)
              .filter(Boolean)
          : Array.isArray(json?.data)
          ? json.data
              .map((entry: any) => entry?.product || entry)
              .filter(Boolean)
          : Array.isArray(json?.products)
          ? json.products
              .map((entry: any) => entry?.product || entry)
              .filter(Boolean)
          : [];

        console.log(
          "PRODUCT IMAGE DATA:",
          extracted.slice(0, 5).map((item: any) => ({
            id: item.id,
            productName: item.productName,
            imageUrl: item.imageUrl,
            productImage: item.productImage,
            productImageUrl: item.productImageUrl,
            image: item.image,
            imagePath: item.imagePath,
            resolvedImage: getProductImageUrl(item),
          }))
        );

        const uniqueCategories = [
          "All",
          ...Array.from(
            new Set(
              extracted
                .map((item: any) => item.productCategoryName)
                .filter(
                  (name: any) =>
                    typeof name === "string" &&
                    name.trim().length > 0
                )
            )
          ),
        ] as string[];

        const initialQuantities: Record<string, number> = {};

        extracted.forEach((item: any, index: number) => {
          const productId = String(
            item.id ?? item.productId ?? index
          );
          initialQuantities[productId] = 0;
        });

        setProducts(extracted);
        setQuantities(initialQuantities);
        setCategories(uniqueCategories);
        setBrokenImages({});
      } catch (error) {
        console.log("FETCH PRODUCTS ERROR:", error);

        setProducts([]);
        setFilteredProducts([]);
        setCategories(["All"]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  /* CART COUNT */
  const loadCartCountFromApi = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        setCartCount(0);
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/Cart`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) return;

      const items = await response.json();

      setCartCount(
        Array.isArray(items) ? items.length : 0
      );
    } catch (error) {
      console.log("CART COUNT ERROR:", error);
    }
  }, []);

  /* SCREEN FOCUS */
  useFocusEffect(
    useCallback(() => {
      if (shopId) {
        fetchProducts(String(shopId));
      }

      loadCartCountFromApi();
    }, [shopId, fetchProducts, loadCartCountFromApi])
  );

  /* ANDROID BACK BUTTON */
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          router.replace("/customerhome/customerhome");
          return true;
        }
      );

      return () => subscription.remove();
    }, [router])
  );

  /* REFRESH */
  const onRefresh = useCallback(() => {
    if (shopId) {
      fetchProducts(String(shopId), true);
    }

    loadCartCountFromApi();
  }, [shopId, fetchProducts, loadCartCountFromApi]);

  /* QUANTITY CHANGE */
  const changeQty = (
    id: string,
    type: "plus" | "minus",
    unitValue: string,
    keyFeatures?: string
  ) => {
    const normalizedUnit = String(
      unitValue || ""
    ).toLowerCase();

    let step = 1;

    if (normalizedUnit === "kg") {
      step = keyFeatures
        ? Number(keyFeatures) / 1000
        : 0;
    } else if (
      normalizedUnit === "gram" ||
      normalizedUnit === "g"
    ) {
      step = keyFeatures ? Number(keyFeatures) : 1;
    } else if (
      ["pcs", "piece", "nos"].includes(normalizedUnit)
    ) {
      step = keyFeatures ? Number(keyFeatures) : 1;
    }

    if (!Number.isFinite(step) || step <= 0) return;

    setQuantities((previous) => {
      const current = previous[id] || 0;

      let next =
        type === "plus"
          ? current + step
          : current - step;

      if (next < 0) next = 0;

      return {
        ...previous,
        [id]:
          normalizedUnit === "kg"
            ? Number(next.toFixed(3))
            : next,
      };
    });
  };

  /* ADD TO CART */
  const addToCart = async (item: any) => {
    const productId = String(item.id);
    const qty = quantities[productId] || 0;

    if (qty <= 0) {
      Alert.alert(
        "Invalid Quantity",
        "Please select a quantity."
      );
      return;
    }

    try {
      const token = await AsyncStorage.getItem("token");
      const userId = await AsyncStorage.getItem("loginuserId");

      if (!token || !userId) {
        Alert.alert(
          "Login Required",
          "Please login to continue."
        );
        return;
      }

      const unit = String(
        item.unit || ""
      ).toLowerCase();

      const price = Number(item.productPrice);
      const baseQty =
        Number(item.productQuantity) || 1;

      if (!Number.isFinite(price) || price < 0) {
        Alert.alert(
          "Invalid Price",
          "Product price is not valid."
        );
        return;
      }

      let finalQty = 0;
      let finalPrice = 0;

      if (unit === "kg") {
        finalQty = Math.round(qty * 1000);
        finalPrice = (finalQty / 1000) * price;
      } else if (unit === "gram" || unit === "g") {
        finalQty = Math.round(qty);
        finalPrice = (finalQty / baseQty) * price;
      } else {
        finalQty = Math.round(qty);
        finalPrice = finalQty * price;
      }

      finalPrice = Number(finalPrice.toFixed(2));

      const cartResponse = await fetch(
        `${API_BASE_URL}/api/Cart`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!cartResponse.ok) {
        throw new Error("Unable to fetch cart");
      }

      const cartItems = await cartResponse.json();

      const existingItem = Array.isArray(cartItems)
        ? cartItems.find(
            (cartItem: any) =>
              String(cartItem.productId) === productId
          )
        : null;

      if (existingItem) {
        const updateResponse = await fetch(
          `${API_BASE_URL}/api/Cart/${existingItem.id}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              ...existingItem,
              quantity:
                Number(existingItem.quantity || 0) +
                finalQty,
              price: Number(
                (
                  Number(existingItem.price || 0) +
                  finalPrice
                ).toFixed(2)
              ),
            }),
          }
        );

        if (!updateResponse.ok) {
          throw new Error("Unable to update cart");
        }

        showMessage("Cart updated");
      } else {
        const addResponse = await fetch(
          `${API_BASE_URL}/api/Cart`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              productId: item.id,
              productName: item.productName,
              quantity: finalQty,
              price: finalPrice,
              discount: Number(item.discount) || 0,
              description: item.keyFeatures,
              rating: item.unit,
              userId,
            }),
          }
        );

        if (!addResponse.ok) {
          throw new Error("Unable to add product to cart");
        }

        showMessage("Item added to cart");
      }

      setQuantities((previous) => ({
        ...previous,
        [productId]: 0,
      }));

      await loadCartCountFromApi();
    } catch (error) {
      console.log("ADD TO CART ERROR:", error);

      Alert.alert(
        "Error",
        "Failed to update cart. Please try again."
      );
    }
  };

  /* QUANTITY LABEL */
  const getQuantityLabel = (
    item: any,
    qty: number
  ) => {
    const unit = String(
      item.unit || ""
    ).toLowerCase();

    if (unit === "kg") {
      return qty >= 1
        ? `${qty.toFixed(2)} kg`
        : `${Math.round(qty * 1000)} g`;
    }

    if (unit === "gram" || unit === "g") {
      return qty >= 1000
        ? `${(qty / 1000).toFixed(2)} kg`
        : `${Math.round(qty)} g`;
    }

    if (["pcs", "piece", "nos"].includes(unit)) {
      return `${Math.round(qty)} ${unit}`;
    }

    return `${qty} ${unit}`;
  };

  /* PRODUCT IMAGE */
  const renderProductImage = (item: any) => {
    const id = String(item.id);
    const imageUrl = getProductImageUrl(item);

    if (!imageUrl || brokenImages[id]) {
      return (
        <View
          style={[
            styles.image,
            styles.imagePlaceholder,
          ]}
        >
          <MaterialCommunityIcons
            name="image-off-outline"
            size={38}
            color={COLORS.textMuted}
          />

          <Text style={styles.imagePlaceholderText}>
            Image unavailable
          </Text>
        </View>
      );
    }

    return (
      <Image
        source={{ uri: imageUrl }}
        style={styles.image}
        resizeMode="cover"
        onError={(error) => {
          console.log("PRODUCT IMAGE LOAD ERROR:", {
            productName: item.productName,
            imageUrl,
            error: error.nativeEvent,
          });

          setBrokenImages((previous) => ({
            ...previous,
            [id]: true,
          }));
        }}
      />
    );
  };

  /* LOADING */
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading products...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top,
            height: 56 + insets.top,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.headerIcon}
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={25}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Products
        </Text>

        <TouchableOpacity
          style={styles.headerIcon}
          onPress={() =>
            router.push("/customerhome/cart")
          }
        >
          <MaterialCommunityIcons
            name="cart-outline"
            size={26}
            color="#FFFFFF"
          />

          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>
                {cartCount > 99 ? "99+" : cartCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* SEARCH BAR */}
      <View style={styles.searchContainer}>
        <MaterialCommunityIcons
          name="magnify"
          size={23}
          color={COLORS.textMuted}
        />

        <TextInput
          style={styles.searchInput}
          placeholder="Search products..."
          placeholderTextColor={COLORS.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
        />

        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery("");
              Keyboard.dismiss();
            }}
          >
            <MaterialCommunityIcons
              name="close-circle"
              size={21}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* CATEGORY FILTER */}
      <View style={styles.categoryContainer}>
        <FlatList
          horizontal
          data={categories}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.categoryList}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const active = selectedCategory === item;

            return (
              <TouchableOpacity
                style={[
                  styles.categoryChip,
                  active && styles.categoryChipActive,
                ]}
                onPress={() => {
                  setSelectedCategory(item);
                  Keyboard.dismiss();
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryText,
                    active && styles.categoryTextActive,
                  ]}
                >
                  {item}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* RESULT COUNT */}
      <View style={styles.resultHeader}>
        <Text style={styles.resultText}>
          {filteredProducts.length} products found
        </Text>

        {(searchQuery.length > 0 ||
          selectedCategory !== "All") && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery("");
              setSelectedCategory("All");
              Keyboard.dismiss();
            }}
          >
            <Text style={styles.clearFilters}>
              Clear filters
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* PRODUCT LIST */}
      <FlatList
        data={filteredProducts}
        keyExtractor={(item, index) =>
          String(item.id || index)
        }
        numColumns={2}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.productRow}
        contentContainerStyle={styles.productList}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons
              name={
                searchQuery
                  ? "magnify-close"
                  : "package-variant-closed"
              }
              size={55}
              color="#A6BDB0"
            />

            <Text style={styles.emptyTitle}>
              {searchQuery
                ? "No matching products"
                : "No products available"}
            </Text>

            <Text style={styles.emptySubtitle}>
              {searchQuery
                ? "Try another product name or category."
                : "There are no products in this category right now."}
            </Text>

            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={styles.resetSearchButton}
                onPress={() => setSearchQuery("")}
              >
                <Text style={styles.resetSearchText}>
                  Clear search
                </Text>
              </TouchableOpacity>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const id = String(item.id);
          const qty = quantities[id] || 0;
          const unit = String(item.unit || "");
          const price = Number(item.productPrice || 0);

          return (
            <View style={styles.productCard}>
              {/* IMAGE */}
              <View style={styles.imageContainer}>
                {renderProductImage(item)}
              </View>

              {/* DETAILS */}
              <View style={styles.info}>
                <Text
                  style={styles.name}
                  numberOfLines={2}
                >
                  {item.productName || "Product"}
                </Text>

                {!!item.productCategoryName && (
                  <Text
                    style={styles.productCategory}
                    numberOfLines={1}
                  >
                    {item.productCategoryName}
                  </Text>
                )}

                <Text style={styles.price}>
                  ₹{price.toFixed(2)}

                  <Text style={styles.priceUnit}>
                    {" "}
                    /{" "}
                    {unit.toLowerCase() === "kg"
                      ? "1 kg"
                      : `${item.productQuantity || 1} ${unit}`}
                  </Text>
                </Text>

                {/* QUANTITY */}
                <View style={styles.qtyRow}>
                  <TouchableOpacity
                    style={styles.qtyButton}
                    onPress={() =>
                      changeQty(
                        id,
                        "minus",
                        unit,
                        item.keyFeatures
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name="minus"
                      size={17}
                      color={COLORS.primary}
                    />
                  </TouchableOpacity>

                  <Text style={styles.qtyText}>
                    {getQuantityLabel(item, qty)}
                  </Text>

                  <TouchableOpacity
                    style={styles.qtyButton}
                    onPress={() =>
                      changeQty(
                        id,
                        "plus",
                        unit,
                        item.keyFeatures
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name="plus"
                      size={17}
                      color={COLORS.primary}
                    />
                  </TouchableOpacity>
                </View>

                {/* ADD TO CART */}
                <TouchableOpacity
                  style={styles.cartBtn}
                  onPress={() => addToCart(item)}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons
                    name="cart-plus"
                    size={17}
                    color="#FFFFFF"
                  />

                  <Text style={styles.cartText}>
                    ADD TO CART
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

/* STYLES */
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.bg,
  },

  loadingText: {
    marginTop: 12,
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: "600",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    backgroundColor: COLORS.primary,
  },

  headerIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
  },

  cartBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
  },

  cartBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
  },

  /* SEARCH */
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 5,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
  },

  searchInput: {
    flex: 1,
    height: 48,
    marginLeft: 10,
    fontSize: 14,
    color: COLORS.textDark,
    paddingVertical: 0,
  },

  /* CATEGORIES */
  categoryContainer: {
    backgroundColor: COLORS.bg,
    paddingVertical: 10,
  },

  categoryList: {
    paddingHorizontal: 14,
  },

  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    backgroundColor: "#E5F1E9",
    marginRight: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  categoryChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  categoryText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textDark,
  },

  categoryTextActive: {
    color: "#FFFFFF",
  },

  /* RESULTS */
  resultHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },

  resultText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },

  clearFilters: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  /* PRODUCTS */
  productList: {
    paddingHorizontal: 12,
    paddingTop: 5,
    paddingBottom: 30,
    flexGrow: 1,
  },

  productRow: {
    justifyContent: "space-between",
  },

  productCard: {
    width: "48.5%",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    marginBottom: 15,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E4EFE8",
    elevation: 3,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.07,
    shadowRadius: 5,
  },

  imageContainer: {
    width: "100%",
    height: 135,
    backgroundColor: COLORS.placeholder,
  },

  image: {
    width: "100%",
    height: 135,
  },

  imagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.placeholder,
  },

  imagePlaceholderText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 5,
    fontWeight: "600",
  },

  info: {
    padding: 11,
  },

  name: {
    minHeight: 38,
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.textDark,
    lineHeight: 19,
  },

  productCategory: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 3,
  },

  price: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.primary,
    marginTop: 8,
    marginBottom: 10,
  },

  priceUnit: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.textMuted,
  },

  /* QUANTITY */
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F2F8F4",
    borderRadius: 9,
    paddingHorizontal: 5,
    paddingVertical: 5,
  },

  qtyButton: {
    width: 29,
    height: 29,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  qtyText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.textDark,
    textAlign: "center",
  },

  /* CART */
  cartBtn: {
    marginTop: 10,
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  cartText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },

  /* EMPTY STATE */
  emptyContainer: {
    flex: 1,
    minHeight: 300,
    alignItems: "center",
    justifyContent: "center",
    padding: 25,
  },

  emptyTitle: {
    marginTop: 14,
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  emptySubtitle: {
    marginTop: 6,
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },

  resetSearchButton: {
    marginTop: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },

  resetSearchText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
