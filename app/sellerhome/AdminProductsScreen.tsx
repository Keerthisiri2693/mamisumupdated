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
      selectShop(list[0]);
    } else {
      // 🔥 Always show popup if multiple shops
      setShowBranchModal(true);
    }
  } finally {
    setLoading(false);
  }
};



const selectShop = async (shop: Shop) => {
  setSelectedShop(shop);
  setShowBranchModal(false);

  // 🔐 Save last selected shop
  await AsyncStorage.setItem("lastShopId", shop.id);

  fetchProducts(shop.id,token);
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

    const list: ProductResponse[] = await res.json();
    setProducts(list);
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

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <StatusBar style="light" backgroundColor={COLORS.primary} />
      {/* HEADER */}
      <View
        style={[
          styles.header, // ✅ notch fix
           {
      paddingTop: insets.top,       // ✅ notch handled
      height: insets.top + 56,      // ✅ proper toolbar height
    },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>

        <Text style={styles.title}>
          {selectedShop ? selectedShop.shopName : "Select Shop"}
        </Text>

        <TouchableOpacity onPress={() => setShowBranchModal(true)}>
          <MaterialCommunityIcons name="storefront" size={22} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* SEARCH */}
      <TextInput
        placeholder="Search product..."
        value={search}
        onChangeText={onSearch}
        style={styles.search}
      />

      {loading && <ActivityIndicator style={{ marginTop: 20 }} />}

      {/* GRID */}
     {!selectedShop ? (
  <View style={styles.emptyWrap}>
    <MaterialCommunityIcons
      name="storefront"
      size={64}
      color="#9CA3AF"
    />
    <Text style={styles.emptyTitle}>Select a shop</Text>
    <Text style={styles.emptySub}>
      Choose a branch to view products
    </Text>
  </View>
) : (<FlatList
  data={filteredProducts}
  keyExtractor={(i) => i.product.id}
  numColumns={2}
  columnWrapperStyle={{ gap: 12 }}
  contentContainerStyle={{
    padding: 12,
    flexGrow: filteredProducts.length === 0 ? 1 : undefined, // ✅ center empty view
  }}
  ListEmptyComponent={
    !loading ? (
      <View style={styles.emptyWrap}>
        <MaterialCommunityIcons
          name="package-variant-closed"
          size={64}
          color="#9CA3AF"
        />
        <Text style={styles.emptyTitle}>No products found</Text>
        <Text style={styles.emptySub}>
          Add products to start selling
        </Text>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() =>
            router.push({
              pathname: "/sellerhome/addNewProduct",
              params: { shopId: selectedShop?.id , refresh: "1", },
            })
          }
        >
          <MaterialCommunityIcons name="plus" size={18} color="#FFF" />
          <Text style={styles.addBtnText}>Add Product</Text>
        </TouchableOpacity>
      </View>
    ) : null
  }
  renderItem={({ item }) => {
    const p = item.product;
    const fav = products;
    const inStock = p.productAvailability === "In Stock";
    const { priceText, qtyText, unitText } = getDisplayPrice(p);

    return (
      <View style={styles.gridCard}>
       
       <TouchableOpacity
    style={styles.favBtn}
    onPress={() => toggleFavourite(p)}
  >
    <MaterialCommunityIcons
      name={item.isFavorite? "heart" : "heart-outline"}
      size={20}
      color={item.isFavorite ? "#DC2626" : "#6B7280"}
    />
  </TouchableOpacity>

        {p.imageUrl ? (
          <Image source={{ uri: p.imageUrl }} style={styles.gridImage} />
        ) : (
          <View style={[styles.gridImage, { backgroundColor: "#EEE" }]} />
        )}

        <Text style={styles.name} numberOfLines={2}>
          {p.productName}
        </Text>

        <Text style={styles.price}>
          {priceText} / {qtyText} {unitText}
        </Text>

        <View style={styles.row}>
          <Text
            style={{
              fontSize: 12,
              color: inStock ? "#22C55E" : "#DC2626",
            }}
          >
            {p.productAvailability}
          </Text>

          <Switch
            value={inStock}
            onValueChange={() => toggleAvailability(p)}
          />
        </View>

    {/* ACTION BUTTONS */}
<View style={styles.actionRow}>
  <TouchableOpacity
    style={styles.editBtn}
    onPress={() => {
      if (!selectedShop?.id) {
        Alert.alert("Please select a branch first");
        return;
      }

      router.push({
        pathname: "/sellerhome/addNewProduct",
        params: {
          productId: p.id,
          shopId: selectedShop.id,
          mode: "edit",
        },
      });
    }}
  >
    <MaterialCommunityIcons name="pencil" size={16} color="#FFF" />
    <Text style={styles.editText}>Edit</Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.deleteBtn}
    onPress={() => deleteProduct(p.id)}
  >
    <MaterialCommunityIcons
      name="trash-can-outline"
      size={16}
      color="#FFF"
    />
    <Text style={styles.deleteText}>Delete</Text>
  </TouchableOpacity>
</View>


      </View>
    );
  }}
/>
)}

      {/* BRANCH MODAL */}
    <Modal visible={showBranchModal} transparent animationType="fade">
  <View style={styles.overlay}>
    <View style={styles.popup}>
      <Text style={styles.popupTitle}>Select Shop</Text>

      <FlatList
        data={shops}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.branchItem}
            onPress={() => selectShop(item)}
          >
            <Text style={styles.branchText}>{item.shopName}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  </View>
</Modal>

    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3FAF6" },

  

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  title: { color: "#FFF", fontWeight: "800", fontSize: 18 },

  search: {
    margin: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#FFF",
  },

  gridCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },

  gridImage: {
    width: "100%",
    height: 120,
    borderRadius: 10,
  },

  name: { fontWeight: "700", marginTop: 6 },

  price: { color: "#6B8F7A", marginTop: 4 },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },



  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },

  popup: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
  },

  popupTitle: { fontWeight: "800", marginBottom: 12 },

  branchItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
  },

  branchText: { fontWeight: "700" },

  emptyWrap: {
  flex: 1,
  justifyContent: "center",
  alignItems: "center",
  paddingBottom: 80,
},

emptyTitle: {
  fontSize: 18,
  fontWeight: "800",
  marginTop: 12,
  color: "#374151",
},

emptySub: {
  fontSize: 14,
  color: "#6B7280",
  marginTop: 6,
  marginBottom: 20,
},

addBtn: {
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
  backgroundColor: COLORS.primary,
  paddingHorizontal: 18,
  paddingVertical: 10,
  borderRadius: 24,
},

addBtnText: {
  color: "#FFF",
  fontWeight: "700",
},
favBtn: {
  position: "absolute",
  top: 8,
  right: 8,
  zIndex: 10,
  backgroundColor: "#FFF",
  borderRadius: 16,
  padding: 6,
  elevation: 3,
},
actionRow: {
  flexDirection: "row",
  gap: 8,
  marginTop: 8,
},

editBtn: {
  flex: 1,
  backgroundColor: "#128321",
  borderRadius: 6,
  paddingVertical: 6,
  flexDirection: "row",
  justifyContent: "center",
  alignItems: "center",
  gap: 6,
},

editText: {
  color: "#FFF",
  fontSize: 12,
  fontWeight: "700",
},

deleteBtn: {
  flex: 1,
  backgroundColor: "#DC2626",
  borderRadius: 6,
  paddingVertical: 6,
  flexDirection: "row",
  justifyContent: "center",
  alignItems: "center",
  gap: 6,
},

deleteText: {
  color: "#FFF",
  fontSize: 12,
  fontWeight: "700",
},


});