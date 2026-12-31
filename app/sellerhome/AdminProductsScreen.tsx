 import React, { useEffect, useState,useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Image,
  Switch,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter,useFocusEffect,useLocalSearchParams } from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";



const API_BASE_URL = "https://api.mamisum.com";

/* ================= TYPES ================= */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  warning: "#F59E0B",
  success: "#22C55E",
  danger: "#DC2626",
  border: "#E5E7EB",
};
type Shop = {
  id: string;
  shopName: string;
};

type Product = {
  id: string;
  productName: string;
  productPrice: string;
  productQuantity: string;
  unit: "kg" | "piece" |"gram";
  productAvailability: "In Stock" | "Out of Stock";
  imageUrl?: string;
  favourite: boolean;
  // Support image fields returned by different API response versions.
  image?: string;
  productImage?: string;
  imageURL?: string;
  imagePath?: string;
  images?: string[];
  [key: string]: any;
};

type ProductResponse = {
  product: Product;
  averageRating: number;
  isFavorite: boolean;
};

/* ================= SCREEN ================= */

export default function AdminProductsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets(); // ✅ notch fix

  const [token, setToken] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
 const [products, setProducts] = useState<ProductResponse[]>([]);
const [failedImageIds, setFailedImageIds] = useState<string[]>([]);
const [search, setSearch] = useState("");
  
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [loading, setLoading] = useState(false);

 const [userId, setUserId] = useState<string | null>(null);
 //const [hasSelectedShop, setHasSelectedShop] = useState(false);
const { refresh } = useLocalSearchParams();

 const [refreshing, setRefreshing] = useState(false);




  /* ================= SESSION ================= */


  useFocusEffect(
  useCallback(() => {
    if (selectedShop?.id && token) {
      fetchProducts(selectedShop.id,token);
    }
  }, [selectedShop?.id, token])
);


  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
       const userId = await AsyncStorage.getItem("loginuserId");
      setUserId(userId);
      if (!t) {
        router.replace("/common/selectionpage");
        return;
      }
      setToken(t);
      fetchShops(t);
    })();
  }, [refresh]);

  /* ================= FETCH SHOPS ================= */
const fetchShops = async (authToken: string) => {
  try {
    setLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/my-profile`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );

    const list: Shop[] = await res.json();
    setShops(list);

    if (list.length === 1) {
      // Auto-select single shop
      selectShop(list[0], authToken);
    } else {
      // 🔥 Always show popup if multiple shops
      setShowBranchModal(true);
    }
  } finally {
    setLoading(false);
  }
};



const selectShop = async (shop: Shop, authToken: string | null = token) => {
  setSelectedShop(shop);
  setShowBranchModal(false);

  // 🔐 Save last selected shop
  await AsyncStorage.setItem("lastShopId", shop.id);

  if (authToken) fetchProducts(shop.id, authToken);
};

/* ================= FETCH PRODUCTS ================= */
const fetchProducts = async (shopId: string, authToken: string) => {
  try {
    setLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/Product/shop-products/${shopId}`,
      {
        headers: { Authorization: `Bearer ${authToken}` },
      }
    );

    const data = await res.json();
    const list: ProductResponse[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.products)
        ? data.products
        : Array.isArray(data?.data)
          ? data.data
          : [];

    // Normalize API variations without changing the existing product model.
    const normalized = list.map((entry: any) => {
      const product = entry?.product ?? entry;
      // Support the common image field names returned by different API versions.
      const rawImage =
        product?.imageUrl ??
        product?.imageURL ??
        product?.productImageUrl ??
        product?.productImageURL ??
        product?.image_url ??
        product?.image ??
        product?.productImage ??
        product?.imagePath ??
        product?.photoUrl ??
        product?.photo ??
        product?.thumbnail ??
        product?.images?.[0] ??
        product?.productImages?.[0] ??
        product?.media?.[0];

      const extractImageValue = (value: any): string => {
        if (typeof value === "string") return value.trim();
        if (Array.isArray(value)) return extractImageValue(value[0]);
        if (value && typeof value === "object") {
          return extractImageValue(
            value.url ??
            value.uri ??
            value.path ??
            value.imageUrl ??
            value.image ??
            value.filePath ??
            value.fileUrl
          );
        }
        return "";
      };

      const imageValue = extractImageValue(rawImage);
      let imageUrl = "";

      if (imageValue) {
        if (/^(https?:|file:|content:|data:)/i.test(imageValue)) {
          imageUrl = imageValue;
        } else {
          imageUrl = `${API_BASE_URL}/${imageValue.replace(/^\/+/, "")}`;
        }
      }

      return {
        ...entry,
        product: { ...product, imageUrl: imageUrl || undefined },
        isFavorite: entry?.isFavorite ?? product?.isFavorite ?? product?.favourite ?? false,
      };
    });

    setProducts(normalized);
    setFailedImageIds([]);
  } catch (e) {
    console.log("Fetch products error", e);
  } finally {
    setLoading(false);
  }
};


  /* ================= SEARCH ================= */

 const onSearch = (text: string) => {
  setSearch(text);
 
};


  /* ================= PRICE DISPLAY ================= */
const getDisplayPrice = (p: Product) => {
  const qty = Number(p.productQuantity || 0);
  const price = Number(p.productPrice || 0);

  if (!qty || !price) {
    return {
      priceText: "₹0",
      qtyText: "",
      unitText: p.unit,
    };
  }

  /* ================= GRAM ================= */
  // No conversion
  if (p.unit === "gram") {
    return {
      priceText: `₹${price}`,     // no decimals
      qtyText: qty.toString(),
      unitText: "gram",
    };
  }

  /* ================= KG ================= */
  // Backend: 0.001 → UI: 1 kg
  if (p.unit === "kg") {
    return {
      priceText: `₹${price}`,     // exact price (500)
      qtyText: "1",
      unitText: "kg",
    };
  }

  /* ================= PIECE ================= */
  return {
    priceText: `₹${price}`,       // exact price
    qtyText: "1",
    unitText: "piece",
  };
};



  /* ================= TOGGLE STOCK ================= */

  const toggleAvailability = async (product: Product) => {
    if (!token) return;

    const newStatus =
      product.productAvailability === "In Stock"
        ? "Out of Stock"
        : "In Stock";

    try {
      await fetch(
        `${API_BASE_URL}/api/Product/update-availability/${product.id}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ availability: newStatus }),
        }
      );

      setProducts(prev =>
        prev.map(p =>
          p.product.id === product.id
            ? { ...p, product: { ...p.product, productAvailability: newStatus } }
            : p
        )
      );

      
    } catch {
      Alert.alert("Error", "Failed to update availability");
    }
  };
  
const toggleFavourite = async (product: Product) => {
  if (!token || !userId || !selectedShop?.id) return;

  const newFav = !product.favourite;

  try {
    // 🔥 Optimistic UI update
    setProducts(prev =>
      prev.map(p =>
        p.product.id === product.id
          ? {
              ...p,
              product: {
                ...p.product,
                favourite: newFav,
              },
            }
          : p
      )
    );

    const res = await fetch(`${API_BASE_URL}/api/Favorites/toggle`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: userId,
        productId: product.id,
        shopId: selectedShop.id,
        type: "product",
      }),
    });

    if (!res.ok) {
      throw new Error("Toggle failed");
    }

    /* 🔄 REFRESH PRODUCTS FROM BACKEND */
    setRefreshing(true);
    await fetchProducts(selectedShop.id, token);
    setRefreshing(false);

  } catch (err) {
    // 🔁 Rollback on failure
    setProducts(prev =>
      prev.map(p =>
        p.product.id === product.id
          ? {
              ...p,
              product: {
                ...p.product,
                favourite: product.favourite,
              },
            }
          : p
      )
    );

    Alert.alert("Failed to update favourite");
    setRefreshing(false);
  }
};

 
const filteredProducts = search.trim()
  ? products.filter(p =>
      (p.product.productName || "")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  : products;
const deleteProduct = async (productId: string) => {
  if (!token) return;

  Alert.alert(
    "Delete Product",
    "Are you sure you want to delete this product?",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            setLoading(true);

            const res = await fetch(
              `${API_BASE_URL}/api/Product/${productId}`,
              {
                method: "DELETE",
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              }
            );

            if (!res.ok) {
              throw new Error("Delete failed");
            }

            // ✅ Remove from UI instantly
            setProducts(prev =>
              prev.filter(p => p.product.id !== productId)
            );

            Alert.alert("Success", "Product deleted successfully");
          } catch (e) {
            Alert.alert("Error", "Failed to delete product");
          } finally {
            setLoading(false);
          }
        },
      },
    ]
  );
};

  /* ================= UI ================= */

  const inStockCount = products.filter(
    item => item.product.productAvailability === "In Stock"
  ).length;
  const outOfStockCount = products.length - inStockCount;

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* Only the top status-bar + toolbar area is green. Bottom safe area
          and the parent tab/navigation bar keep their existing theme. */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.headerIcon} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={23} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerEyebrow}>PRODUCT MANAGEMENT</Text>
          <Text style={styles.title} numberOfLines={1}>
            {selectedShop?.shopName || "My Products"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.headerIcon}
          onPress={() => setShowBranchModal(true)}
        >
          <MaterialCommunityIcons name="storefront-outline" size={23} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.searchWrap}>
          <MaterialCommunityIcons name="magnify" size={21} color="#789184" />
          <TextInput
            placeholder="Search products by name..."
            placeholderTextColor="#91A59A"
            value={search}
            onChangeText={onSearch}
            style={styles.search}
            returnKeyType="search"
            autoCorrect={false}
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <MaterialCommunityIcons name="close-circle" size={19} color="#91A59A" />
            </TouchableOpacity>
          )}
        </View>

        {selectedShop ? (
          <>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, styles.summaryTotal]}>
                <View style={styles.summaryIcon}>
                  <MaterialCommunityIcons name="package-variant" size={20} color={COLORS.primary} />
                </View>
                <Text style={styles.summaryValue}>{products.length}</Text>
                <Text style={styles.summaryLabel}>Total products</Text>
              </View>
              <View style={styles.summaryCard}>
                <View style={[styles.summaryIcon, { backgroundColor: "#E8F7EE" }]}>
                  <MaterialCommunityIcons name="check-circle-outline" size={20} color="#16834A" />
                </View>
                <Text style={styles.summaryValue}>{inStockCount}</Text>
                <Text style={styles.summaryLabel}>In stock</Text>
              </View>
              <View style={styles.summaryCard}>
                <View style={[styles.summaryIcon, { backgroundColor: "#FFF3E5" }]}>
                  <MaterialCommunityIcons name="alert-circle-outline" size={20} color="#D97706" />
                </View>
                <Text style={styles.summaryValue}>{outOfStockCount}</Text>
                <Text style={styles.summaryLabel}>Out of stock</Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Product catalogue</Text>
                <Text style={styles.sectionSub}>
                  {filteredProducts.length} {filteredProducts.length === 1 ? "product" : "products"} listed
                </Text>
              </View>
              <TouchableOpacity
                style={styles.addButton}
                onPress={() =>
                  router.push({
                    pathname: "/sellerhome/addNewProduct",
                    params: { shopId: selectedShop.id, refresh: "1" },
                  })
                }
              >
                <MaterialCommunityIcons name="plus" size={19} color="#FFFFFF" />
                <Text style={styles.addButtonText}>Add product</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Product catalogue</Text>
              <Text style={styles.sectionSub}>Select a branch to view its products</Text>
            </View>
          </View>
        )}

        {loading && products.length === 0 ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading products...</Text>
          </View>
        ) : !selectedShop ? (
          <View style={styles.emptyWrap}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="storefront-outline" size={38} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>Select a shop branch</Text>
            <Text style={styles.emptySub}>Choose a branch to manage its product catalogue.</Text>
            <TouchableOpacity style={styles.addButton} onPress={() => setShowBranchModal(true)}>
              <MaterialCommunityIcons name="store-search-outline" size={19} color="#FFFFFF" />
              <Text style={styles.addButtonText}>Choose branch</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={filteredProducts}
            keyExtractor={item => item.product.id}
            numColumns={2}
            columnWrapperStyle={styles.gridRow}
            contentContainerStyle={[
              styles.listContent,
              filteredProducts.length === 0 && styles.listEmptyContent,
            ]}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={async () => {
              if (selectedShop?.id && token) {
                setRefreshing(true);
                await fetchProducts(selectedShop.id, token);
                setRefreshing(false);
              }
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <View style={styles.emptyIcon}>
                  <MaterialCommunityIcons
                    name={search ? "text-search" : "package-variant-closed"}
                    size={38}
                    color={COLORS.primary}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {search ? "No matching products" : "No products yet"}
                </Text>
                <Text style={styles.emptySub}>
                  {search
                    ? "Try another product name."
                    : "Add your first product to start building this catalogue."}
                </Text>
                {!search && (
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() =>
                      router.push({
                        pathname: "/sellerhome/addNewProduct",
                        params: { shopId: selectedShop.id, refresh: "1" },
                      })
                    }
                  >
                    <MaterialCommunityIcons name="plus" size={19} color="#FFFFFF" />
                    <Text style={styles.addButtonText}>Add product</Text>
                  </TouchableOpacity>
                )}
              </View>
            }
            renderItem={({ item }) => {
              const p = item.product;
              const inStock = p.productAvailability === "In Stock";
              const { priceText, qtyText, unitText } = getDisplayPrice(p);

              return (
                <View style={styles.gridCard}>
                  <View style={styles.imageWrap}>
                    {p.imageUrl && !failedImageIds.includes(p.id) ? (
                      <Image
                        key={`${p.id}-${p.imageUrl}`}
                        source={{
                          uri: p.imageUrl,
                          // Include auth when the server protects uploaded images.
                          headers: token
                            ? { Authorization: `Bearer ${token}` }
                            : undefined,
                        }}
                        style={styles.gridImage}
                        resizeMode="cover"
                        onError={(error) => {
                          console.log("Product image load failed:", {
                            productId: p.id,
                            imageUrl: p.imageUrl,
                            error: error.nativeEvent,
                          });
                          setFailedImageIds(prev => prev.includes(p.id) ? prev : [...prev, p.id]);
                        }}
                      />
                    ) : (
                      <View style={styles.imagePlaceholder}>
                        <MaterialCommunityIcons name="image-off-outline" size={34} color="#A8B9AE" />
                        <Text style={styles.imagePlaceholderText}>Image unavailable</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.favBtn}
                      onPress={() => toggleFavourite(p)}
                      activeOpacity={0.75}
                    >
                      <MaterialCommunityIcons
                        name={item.isFavorite ? "heart" : "heart-outline"}
                        size={20}
                        color={item.isFavorite ? "#E5484D" : "#52665A"}
                      />
                    </TouchableOpacity>
                    <View style={[styles.stockBadge, inStock ? styles.inStockBadge : styles.outStockBadge]}>
                      <View style={[styles.stockDot, { backgroundColor: inStock ? "#16834A" : "#D97706" }]} />
                      <Text style={[styles.stockText, { color: inStock ? "#167545" : "#B45309" }]}>
                        {inStock ? "In stock" : "Out of stock"}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.productInfo}>
                    <Text style={styles.name} numberOfLines={2}>{p.productName}</Text>
                    <Text style={styles.price}>
                      {priceText}
                      <Text style={styles.priceUnit}> / {qtyText} {unitText}</Text>
                    </Text>

                    <View style={styles.availabilityRow}>
                      <Text style={styles.availabilityLabel}>Availability</Text>
                      <Switch
                        value={inStock}
                        onValueChange={() => toggleAvailability(p)}
                        trackColor={{ false: "#D7E0DA", true: "#A9DDBB" }}
                        thumbColor={inStock ? COLORS.primary : "#F7F9F7"}
                        ios_backgroundColor="#D7E0DA"
                        style={{ transform: [{ scaleX: 0.82 }, { scaleY: 0.82 }] }}
                      />
                    </View>

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() => {
                          if (!selectedShop?.id) {
                            Alert.alert("Select branch", "Please select a branch first.");
                            return;
                          }
                          router.push({
                            pathname: "/sellerhome/addNewProduct",
                            params: { productId: p.id, shopId: selectedShop.id, mode: "edit" },
                          });
                        }}
                      >
                        <MaterialCommunityIcons name="pencil-outline" size={16} color={COLORS.primary} />
                        <Text style={styles.editText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => deleteProduct(p.id)}
                      >
                        <MaterialCommunityIcons name="trash-can-outline" size={16} color="#D14343" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>

      <Modal
        visible={showBranchModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBranchModal(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeadingIcon}>
                <MaterialCommunityIcons name="storefront-outline" size={22} color={COLORS.primary} />
              </View>
              <View style={styles.modalHeadingText}>
                <Text style={styles.popupTitle}>Choose a branch</Text>
                <Text style={styles.modalSubtitle}>Select the shop whose products you want to manage.</Text>
              </View>
              <TouchableOpacity onPress={() => setShowBranchModal(false)} style={styles.closeButton}>
                <MaterialCommunityIcons name="close" size={21} color="#53665A" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={shops}
              keyExtractor={item => item.id}
              style={styles.branchList}
              ListEmptyComponent={
                <Text style={styles.noBranchText}>No shop branches found.</Text>
              }
              renderItem={({ item }) => {
                const active = selectedShop?.id === item.id;
                return (
                  <TouchableOpacity
                    style={[styles.branchItem, active && styles.branchItemActive]}
                    onPress={() => selectShop(item)}
                  >
                    <View style={styles.branchIcon}>
                      <MaterialCommunityIcons name="store" size={20} color={COLORS.primary} />
                    </View>
                    <Text style={styles.branchText}>{item.shopName}</Text>
                    {active && <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  // Keep the screen and bottom safe-area neutral; only header is green.
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    backgroundColor: COLORS.primary,
    minHeight: 68,
    paddingHorizontal: 16,
    paddingBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, minWidth: 0 },
  headerEyebrow: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  title: { color: "#FFFFFF", fontWeight: "800", fontSize: 18 },
  content: { flex: 1, paddingHorizontal: 12 },
  searchWrap: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    paddingHorizontal: 14,
    marginTop: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5EEE8",
    elevation: 1,
  },
  search: { flex: 1, paddingVertical: 8, color: COLORS.textDark, fontSize: 13 },
  summaryRow: { flexDirection: "row", gap: 7, marginBottom: 13 },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E8F0EA",
  },
  summaryTotal: { backgroundColor: "#F0F8F2" },
  summaryIcon: {
    width: 27,
    height: 27,
    borderRadius: 8,
    backgroundColor: "#E8F2EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },
  summaryValue: { color: COLORS.textDark, fontSize: 18, fontWeight: "800" },
  summaryLabel: { color: COLORS.textMuted, fontSize: 9, fontWeight: "600", marginTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  sectionTitle: { color: COLORS.textDark, fontSize: 15, fontWeight: "800" },
  sectionSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  listContent: { paddingBottom: 18 },
  listEmptyContent: { flexGrow: 1 },
  gridRow: { gap: 8 },
  gridCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    marginBottom: 9,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E7EFE9",
    elevation: 2,
  },
  imageWrap: { height: 96, backgroundColor: "#EEF4EF", position: "relative" },
  gridImage: { width: "100%", height: "100%" },
  imagePlaceholder: { flex: 1, alignItems: "center", justifyContent: "center", gap: 5, backgroundColor: "#F0F5F1" },
  imagePlaceholderText: { color: "#91A59A", fontSize: 10, fontWeight: "600" },
  favBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 29,
    height: 29,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },
  stockBadge: {
    position: "absolute",
    left: 6,
    bottom: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 20,
  },
  inStockBadge: { backgroundColor: "#E8F7EE" },
  outStockBadge: { backgroundColor: "#FFF3E5" },
  stockDot: { width: 6, height: 6, borderRadius: 3 },
  stockText: { fontSize: 8, fontWeight: "800" },
  productInfo: { padding: 8 },
  name: { color: COLORS.textDark, fontWeight: "800", fontSize: 12, minHeight: 30, lineHeight: 15 },
  price: { color: COLORS.primary, fontSize: 13, fontWeight: "800", marginTop: 4 },
  priceUnit: { color: COLORS.textMuted, fontSize: 9, fontWeight: "600" },
  availabilityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#EEF2EF",
    marginTop: 6,
    paddingTop: 4,
  },
  availabilityLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "600" },
  actionRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  editBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EAF5ED",
    borderRadius: 8,
    paddingVertical: 6,
  },
  editText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  deleteBtn: {
    width: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0F0",
    borderRadius: 9,
  },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  loadingText: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingBottom: 35 },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: "#E8F4EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: "800", textAlign: "center" },
  emptySub: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 7, marginBottom: 17 },
  overlay: { flex: 1, backgroundColor: "rgba(10,30,18,0.48)", justifyContent: "center", alignItems: "center", padding: 20 },
  popup: { width: "100%", maxHeight: "75%", backgroundColor: "#FFFFFF", borderRadius: 22, padding: 17 },
  modalHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 10 },
  modalHeadingIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#EAF5ED", alignItems: "center", justifyContent: "center" },
  modalHeadingText: { flex: 1 },
  popupTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: "800" },
  modalSubtitle: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  closeButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#F1F5F2", alignItems: "center", justifyContent: "center" },
  branchList: { flexGrow: 0 },
  branchItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E9F0EB",
    marginBottom: 8,
  },
  branchItemActive: { backgroundColor: "#F0F8F2", borderColor: "#A9D7B5" },
  branchIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: "#EAF5ED", alignItems: "center", justifyContent: "center" },
  branchText: { flex: 1, color: COLORS.textDark, fontWeight: "700", fontSize: 13 },
  noBranchText: { color: COLORS.textMuted, textAlign: "center", padding: 20 },
});
