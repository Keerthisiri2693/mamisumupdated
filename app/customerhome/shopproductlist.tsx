import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  ToastAndroid,
  Platform,
  BackHandler,
} from "react-native";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "https://api.mamisum.com";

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

const DEFAULT_CATEGORIES = [
  "All",
  "Chicken",
  "Mutton",
  "Beef",
  "Pork",
  "Fish",
];


export default function ShopProductsScreen() {
  const { shopId, category, isPreOrder } = useLocalSearchParams<{
  shopId?: string;
  category?: string;
  isPreOrder?: string;
}>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [products, setProducts] = useState<any[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  /* 🔄 AUTO REFRESH */
  useFocusEffect(
    useCallback(() => {
      if (shopId) fetchProducts(shopId);
      loadCartCountFromApi();
    }, [shopId])
  );

  /* 🔙 ANDROID BACK */
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        router.replace("/customerhome/customerhome");
        return true;
      });
      return () => sub.remove();
    }, [])
  );


useEffect(() => {
  if (isPreOrder === "true") {
    AsyncStorage.setItem("isPreOrderFlow", "true");
  } else {
    AsyncStorage.removeItem("isPreOrderFlow");
  }
}, [isPreOrder]);

useEffect(() => {
  if (selectedCategory === "All") {
    setFilteredProducts(products);
  } else {
    setFilteredProducts(
      products.filter(
        (p) => p.productCategoryName === selectedCategory
      )
    );
  }
}, [selectedCategory, products]); 





  /* 🛒 CART COUNT */
  const loadCartCountFromApi = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/api/Cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const items = await res.json();
      setCartCount(Array.isArray(items) ? items.length : 0);
    } catch {}
  };

  /* 🔥 FETCH PRODUCTS */
const fetchProducts = async (id: string) => {
  try {
    setLoading(true);
    const res = await fetch(`${API_BASE_URL}/api/Product/shop-products/${id}`);
    const json = await res.json();

    const extracted = Array.isArray(json)
      ? json.map((i) => i.product).filter(Boolean)
      : [];

    // ✅ ADD THIS (category extraction)
    const uniqueCategories = [
      "All",
      ...Array.from(
        new Set(extracted.map((p) => p.productCategoryName))
      ),
    ];

    const qtyInit: Record<string, number> = {};
    extracted.forEach((p) => (qtyInit[p.id] = 0));

    setProducts(extracted);
    setFilteredProducts(extracted);
    setCategories(uniqueCategories); // ✅ ADD
    setQuantities(qtyInit);
  } catch {
    setProducts([]);
    setFilteredProducts([]);
  } finally {
    setLoading(false);
  }
};


  /* ➕➖ QTY (UNCHANGED LOGIC) */
  const changeQty = (
    id: string,
    type: "plus" | "minus",
    unit: string,
    keyFeatures?: string
  ) => {
    const normalizedUnit = unit.toLowerCase();
    let step = 1;

    if (normalizedUnit === "kg") {
      step = keyFeatures ? Number(keyFeatures) / 1000 : 0;
    } else if (normalizedUnit === "gram") {
      step = keyFeatures ? Number(keyFeatures) : 1;
    } else if (["pcs", "piece", "nos"].includes(normalizedUnit)) {
      step = keyFeatures ? Number(keyFeatures) : 1;
    }

    if (step <= 0) return;

    setQuantities((prev) => {
      const current = prev[id] || 0;
      let next = type === "plus" ? current + step : current - step;
      if (next < 0) next = 0;
      return {
        ...prev,
        [id]: normalizedUnit === "kg" ? Number(next.toFixed(3)) : next,
      };
    });
  };

/* 🛒 ADD TO CART (UNIT-CORRECT LOGIC) */
const addToCart = async (item: any) => {
  const qty = quantities[item.id] || 0;
  if (qty <= 0) return Alert.alert("Invalid Quantity");

  try {
    const token = await AsyncStorage.getItem("token");
    const userId = await AsyncStorage.getItem("loginuserId");
    if (!token || !userId) return;

    const unit = item.unit.toLowerCase();
    const price = Number(item.productPrice);
    const baseQty = Number(item.productQuantity) || 1; // 🔑 IMPORTANT FOR GRAM

    let finalQty = 0;    // 🔒 ALWAYS GRAMS
    let finalPrice = 0;

    /* ✅ UNIT-AWARE PRICE CALCULATION */
    if (unit === "kg") {
      // price per 1 kg
      finalQty = Math.round(qty * 1000);        // kg → g
      finalPrice = (finalQty / 1000) * price;
    } 
    else if (unit === "gram" || unit === "g") {
      // price per ProductQuantity grams (e.g. 500 g)
      finalQty = Math.round(qty);               // already g
      finalPrice = (finalQty / baseQty) * price;
    } 
    else {
      // pcs / nos / piece
      finalQty = Math.round(qty);
      finalPrice = finalQty * price;
    }

    finalPrice = Number(finalPrice.toFixed(2));

    /* 🔍 FETCH CART */
    const cartRes = await fetch(`${API_BASE_URL}/api/Cart`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const cartItems = await cartRes.json();

    const existingItem = Array.isArray(cartItems)
      ? cartItems.find((c) => c.productId === item.id)
      : null;

    /* 🔁 UPDATE CART */
    if (existingItem) {
      await fetch(`${API_BASE_URL}/api/Cart/${existingItem.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...existingItem,
          quantity: existingItem.quantity + finalQty, // ✅ grams
          price: Number((existingItem.price + finalPrice).toFixed(2)),
        }),
      });

      ToastAndroid.show("Cart updated", ToastAndroid.SHORT);
    }
    /* ➕ ADD TO CART */
    else {
      await fetch(`${API_BASE_URL}/api/Cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: item.id,
          productName: item.productName,
          quantity: finalQty, // ✅ grams
          price: finalPrice,
          discount: Number(item.discount) || 0,
          description: item.keyFeatures, // step size (e.g. 100g / 250g)
          rating: item.unit,              // original unit
          userId,
        }),
      });

      ToastAndroid.show("Item added to cart", ToastAndroid.SHORT);
    }

    setQuantities((p) => ({ ...p, [item.id]: 0 }));
    loadCartCountFromApi();
  } catch (e) {
    console.log("CART ERROR", e);
    Alert.alert("Error", "Failed to update cart");
  }
};


  if (loading) {
    return <ActivityIndicator size="large" color={COLORS.primary} />;
  }

  return (
    <View style={styles.safe}>
    {/* 🔝 HEADER / TOOLBAR */}
<View
  style={[
    styles.header,
    { paddingTop: insets.top, height: 56 + insets.top },
  ]}
>
  {/* BACK */}
  <TouchableOpacity onPress={() => router.back()}>
    <MaterialCommunityIcons name="arrow-left" size={26} color="#FFF" />
  </TouchableOpacity>

  {/* TITLE */}
  <Text style={styles.headerTitle}>Products</Text>

  {/* CART */}
  <TouchableOpacity onPress={() => router.push("/customerhome/cart")}>
    <MaterialCommunityIcons name="cart" size={26} color="#FFF" />
    {cartCount > 0 && (
      <View style={styles.cartBadge}>
        <Text style={styles.cartBadgeText}>{cartCount}</Text>
      </View>
    )}
  </TouchableOpacity>
</View>
{/* 🏷️ CATEGORY CHIPS */}
<View style={styles.categoryContainer}>
  <FlatList
    data={DEFAULT_CATEGORIES}
    horizontal
    showsHorizontalScrollIndicator={false}
    keyExtractor={(item) => item}
    contentContainerStyle={{ paddingHorizontal: 12 }}
    renderItem={({ item }) => {
      const active = selectedCategory === item;

      return (
        <TouchableOpacity
          style={[
            styles.categoryChip,
            active && styles.categoryChipActive,
          ]}
          onPress={() => setSelectedCategory(item)}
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


     <FlatList
  data={filteredProducts}
  keyExtractor={(i) => i.id}
  numColumns={2}
  contentContainerStyle={{
    padding: 12,
    flexGrow: filteredProducts.length === 0 ? 1 : undefined,
  }}
  ListEmptyComponent={
    <View style={styles.emptyContainer}>
      <MaterialCommunityIcons
        name="package-variant-closed"
        size={48}
        color="#9CA3AF"
      />
      <Text style={styles.emptyTitle}>
        No products available
      </Text>
      <Text style={styles.emptySubtitle}>
        This category has no products right now.
      </Text>
    </View>
  }
  renderItem={({ item }) => {
    const qty = quantities[item.id] || 0;

    return (
      <View style={styles.productCard}>
        <Image source={{ uri: item.imageUrl }} style={styles.image} />

        <View style={styles.info}>
          <Text style={styles.name}>{item.productName}</Text>

          <Text style={styles.price}>
            ₹{item.productPrice} /{" "}
            {item.unit.toLowerCase() === "kg"
              ? "1 kg"
              : `${item.productQuantity} ${item.unit}`}
          </Text>

          <View style={styles.qtyRow}>
            <TouchableOpacity
              onPress={() =>
                changeQty(item.id, "minus", item.unit, item.keyFeatures)
              }
            >
              <MaterialCommunityIcons name="minus" size={16} />
            </TouchableOpacity>

            <Text style={styles.qtyText}>
              {(() => {
                const unit = item.unit.toLowerCase();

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

                if (unit === "pcs" || unit === "piece" || unit === "nos") {
                  return `${Math.round(qty)} ${unit}`;
                }

                return `${qty} ${unit}`;
              })()}
            </Text>

            <TouchableOpacity
              onPress={() =>
                changeQty(item.id, "plus", item.unit, item.keyFeatures)
              }
            >
              <MaterialCommunityIcons name="plus" size={16} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.cartBtn}
            onPress={() => addToCart(item)}
          >
            <Text style={styles.cartText}>ADD TO CART</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }}
/>

    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
  flexDirection: "row",
  alignItems: "center",
  paddingHorizontal: 16,
  backgroundColor: COLORS.primary,
},

headerTitle: {
  flex: 1,
  textAlign: "center",
  color: "#FFF",
  fontSize: 18,
  fontWeight: "800",
},

cartBadge: {
  position: "absolute",
  top: -6,
  right: -6,
  backgroundColor: COLORS.danger,
  width: 18,
  height: 18,
  borderRadius: 9,
  alignItems: "center",
  justifyContent: "center",
},

cartBadgeText: {
  color: "#FFF",
  fontSize: 10,
  fontWeight: "900",
},

  productCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    width: "48%",
    marginBottom: 16,
  },
  image: { height: 120, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  info: { padding: 10 },
  name: { fontWeight: "800", color: COLORS.textDark },
  price: { fontWeight: "700", color: COLORS.primary, marginVertical: 6 },
  qtyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  qtyText: { fontWeight: "800" },
  cartBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    padding: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  cartText: { color: "#fff", fontWeight: "900" },
  categoryContainer: {
  backgroundColor: COLORS.bg,
  paddingVertical: 8,
},

categoryChip: {
  paddingHorizontal: 14,
  paddingVertical: 8,
  borderRadius: 20,
  backgroundColor: "#E5F4EC",
  marginRight: 8,
},

categoryChipActive: {
  backgroundColor: COLORS.primary,
},

categoryText: {
  fontSize: 13,
  fontWeight: "700",
  color: COLORS.textDark,
},

categoryTextActive: {
  color: "#FFF",
},
emptyContainer: {
  flex: 1,
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
},

emptyTitle: {
  marginTop: 12,
  fontSize: 16,
  fontWeight: "700",
  color: "#374151",
},

emptySubtitle: {
  marginTop: 4,
  fontSize: 13,
  color: "#9CA3AF",
  textAlign: "center",
},

});
