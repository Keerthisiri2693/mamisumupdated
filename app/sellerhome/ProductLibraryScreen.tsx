import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

const API_BASE_URL = "https://api.mamisum.com";

const COLORS = {
  primary: "#16833B",
  primaryDark: "#0D5429",
  background: "#F2F8F3",
  card: "#FFFFFF",
  text: "#102B1D",
  muted: "#718678",
  border: "#E1EBE3",
  danger: "#DC2626",
};

type Category = { id: string; name: string };
type Branch = { id: string; shopName: string };
type LibraryProduct = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  imageUrl: string;
  defaultUnit: string;
};

const CATEGORIES: Category[] = [
  { id: "1", name: "Chicken" },
  { id: "2", name: "Mutton" },
  { id: "3", name: "Beef" },
  { id: "4", name: "Fish" },
  { id: "5", name: "Pork" },
];

const UNITS = ["kg", "gram", "piece"];

// Starter catalogue. Replace/add entries here, or later load this catalogue from a Master Product API.
const PRODUCT_LIBRARY: LibraryProduct[] = [
  { id: "chicken-curry-cut", name: "Chicken Curry Cut", description: "Fresh chicken cut into curry-size pieces.", categoryId: "1", categoryName: "Chicken", imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=900", defaultUnit: "kg" },
  { id: "chicken-boneless", name: "Chicken Boneless", description: "Fresh, tender boneless chicken pieces.", categoryId: "1", categoryName: "Chicken", imageUrl: "https://images.unsplash.com/photo-1587593810167-a84920ea0781?w=900", defaultUnit: "kg" },
  { id: "chicken-breast", name: "Chicken Breast", description: "Fresh chicken breast portions.", categoryId: "1", categoryName: "Chicken", imageUrl: "https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=900", defaultUnit: "kg" },
  { id: "chicken-drumstick", name: "Chicken Drumstick", description: "Fresh chicken drumsticks, cleaned and ready to cook.", categoryId: "1", categoryName: "Chicken", imageUrl: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=900", defaultUnit: "kg" },
  { id: "chicken-wings", name: "Chicken Wings", description: "Fresh chicken wings, cleaned and ready to cook.", categoryId: "1", categoryName: "Chicken", imageUrl: "https://images.unsplash.com/photo-1608039829572-78524f79c4c7?w=900", defaultUnit: "kg" },
  { id: "mutton-curry-cut", name: "Mutton Curry Cut", description: "Fresh mutton cut into curry-size pieces.", categoryId: "2", categoryName: "Mutton", imageUrl: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=900", defaultUnit: "kg" },
  { id: "mutton-boneless", name: "Mutton Boneless", description: "Fresh boneless mutton pieces.", categoryId: "2", categoryName: "Mutton", imageUrl: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=900", defaultUnit: "kg" },
  { id: "mutton-keema", name: "Mutton Keema", description: "Fresh minced mutton.", categoryId: "2", categoryName: "Mutton", imageUrl: "https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=900", defaultUnit: "kg" },
  { id: "beef-curry-cut", name: "Beef Curry Cut", description: "Fresh beef cut into curry-size pieces.", categoryId: "3", categoryName: "Beef", imageUrl: "https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=900", defaultUnit: "kg" },
  { id: "beef-boneless", name: "Beef Boneless", description: "Fresh boneless beef pieces.", categoryId: "3", categoryName: "Beef", imageUrl: "https://images.unsplash.com/photo-1603048297172-c92544798d5a?w=900", defaultUnit: "kg" },
  { id: "fish-seer", name: "Seer Fish", description: "Fresh seer fish, cleaned on request.", categoryId: "4", categoryName: "Fish", imageUrl: "https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=900", defaultUnit: "kg" },
  { id: "fish-rohu", name: "Rohu Fish", description: "Fresh rohu fish, cleaned on request.", categoryId: "4", categoryName: "Fish", imageUrl: "https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=900", defaultUnit: "kg" },
  { id: "fish-pomfret", name: "Pomfret", description: "Fresh pomfret fish, cleaned on request.", categoryId: "4", categoryName: "Fish", imageUrl: "https://images.unsplash.com/photo-1510130387422-82bed34b37e9?w=900", defaultUnit: "kg" },
  { id: "prawns", name: "Prawns", description: "Fresh prawns, cleaned on request.", categoryId: "4", categoryName: "Fish", imageUrl: "https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=900", defaultUnit: "kg" },
  { id: "pork-curry-cut", name: "Pork Curry Cut", description: "Fresh pork cut into curry-size pieces.", categoryId: "5", categoryName: "Pork", imageUrl: "https://images.unsplash.com/photo-1602470520998-f4a52199a3d6?w=900", defaultUnit: "kg" },
];

const getErrorMessage = async (response: Response) => {
  const raw = await response.text();
  try {
    const parsed = JSON.parse(raw);
    return parsed.message || parsed.title || parsed.error || raw || "Request failed.";
  } catch {
    return raw || "Request failed.";
  }
};

// Convert the remote Product Library image URL into a local file URI.
// The add-product API expects ImageFile as multipart binary, not ImageUrl text.
const downloadProductImage = async (imageUrl: string): Promise<string> => {
  if (!imageUrl?.trim()) {
    throw new Error("Product image URL is missing.");
  }

  if (/^(file|content):\/\//i.test(imageUrl)) {
    return imageUrl;
  }

  const match = imageUrl.match(/\.([a-zA-Z0-9]{3,4})(?:[?#]|$)/);
  const extension = (match?.[1] || "jpg").toLowerCase();
  const safeExtension = ["jpg", "jpeg", "png", "webp"].includes(extension)
    ? extension
    : "jpg";

  const cacheDirectory = FileSystem.cacheDirectory;
  if (!cacheDirectory) {
    throw new Error("Unable to access the device cache directory.");
  }

  const localUri = `${cacheDirectory}product-library-${Date.now()}.${safeExtension}`;
  const result = await FileSystem.downloadAsync(imageUrl, localUri);

  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Unable to download product image (HTTP ${result.status}).`);
  }

  return result.uri;
};

export default function AddNewProduct() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const mode = (params.mode as string) || "add";
  const productId = params.productId as string | undefined;
  const isEdit = mode === "edit";

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchModal, setBranchModal] = useState(false);
  const [branchLoading, setBranchLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);

  const [libraryVisible, setLibraryVisible] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<LibraryProduct | null>(null);

  // Only these six shop-level fields are editable.
  const [unit, setUnit] = useState("kg");
  const [quantity, setQuantity] = useState("");
  const [minQty, setMinQty] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("0");
  const [inStock, setInStock] = useState(true);

  const [editImageUrl, setEditImageUrl] = useState("");
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editCategoryName, setEditCategoryName] = useState("");

  const categoryName = selectedProduct?.categoryName || editCategoryName;
  const productName = selectedProduct?.name || editName;
  const productDescription = selectedProduct?.description || editDescription;
  const productImage = selectedProduct?.imageUrl || editImageUrl;
  const productCategoryId = selectedProduct?.categoryId || editCategoryId;

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return PRODUCT_LIBRARY.filter((item) => {
      const matchesCategory = selectedCategory === "all" || item.categoryId === selectedCategory;
      const matchesSearch = !term || item.name.toLowerCase().includes(term) || item.categoryName.toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [search, selectedCategory]);

  const fetchBranches = async (authToken: string) => {
    const response = await fetch(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!response.ok) throw new Error(await getErrorMessage(response));
    const data = await response.json();
    const list = Array.isArray(data) ? data : data?.branches || data?.data || [];
    return list.map((item: any) => ({
      id: String(item.id ?? item.shopId ?? item._id ?? ""),
      shopName: String(item.shopName ?? item.name ?? "Shop branch"),
    })).filter((item: Branch) => item.id);
  };

  const loadExistingProduct = async (authToken: string) => {
    if (!productId) return;
    setInitialLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/Product/${productId}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!response.ok) throw new Error(await getErrorMessage(response));
      const data = await response.json();
      const p = data.product ?? data;

      setEditName(p.productName ?? "");
      setEditDescription(p.productDescription ?? "");
      setEditCategoryId(String(p.productCategoryId ?? ""));
      setEditCategoryName(p.productCategoryName ?? CATEGORIES.find(c => c.id === String(p.productCategoryId))?.name ?? "");
      setEditImageUrl(p.imageUrl ?? "");
      setDiscount(String(p.discount ?? "0"));
      setInStock(p.productAvailability === "In Stock");

      const existingUnit = String(p.unit ?? "kg").toLowerCase();
      setUnit(UNITS.includes(existingUnit) ? existingUnit : "kg");
      const backendQty = Number(p.productQuantity || 0);
      setQuantity((existingUnit === "kg" ? backendQty * 1000 : backendQty).toString());
      setPrice(String(p.productPrice ?? ""));
      setMinQty(String(p.keyFeatures ?? ""));

      const currentShopId = String(p.shopId ?? (params.shopId as string) ?? "");
      if (currentShopId) setShopId(currentShopId);
      const storedName = await AsyncStorage.getItem("shopName");
      if (storedName) setShopName(storedName);
    } catch (error: any) {
      console.error("LOAD PRODUCT ERROR", error);
      Alert.alert("Unable to load product", error?.message || "Please try again.");
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      try {
        const authToken = await AsyncStorage.getItem("token");
        if (!authToken) {
          Alert.alert("Session expired", "Please log in again.");
          router.replace("/common/selectionpage");
          return;
        }
        if (!mounted) return;
        setToken(authToken);

        if (isEdit) {
          const branchId = String(params.shopId ?? "");
          if (branchId) setShopId(branchId);
          await loadExistingProduct(authToken);
          return;
        }

        const list = await fetchBranches(authToken);
        if (!mounted) return;
        setBranches(list);
        if (list.length === 1) {
          setShopId(list[0].id);
          setShopName(list[0].shopName);
          await AsyncStorage.setItem("shopId", list[0].id);
          await AsyncStorage.setItem("shopName", list[0].shopName);
        } else if (list.length > 1) {
          setBranchModal(true);
        } else {
          Alert.alert("No branches found", "Please create a shop branch first.");
        }
      } catch (error: any) {
        console.error("INITIALIZATION ERROR", error);
        Alert.alert("Unable to initialize", error?.message || "Please try again.");
      }
    };
    initialize();
    return () => { mounted = false; };
  }, []);

  const openBranchSelector = async () => {
    if (!token) return;
    try {
      setBranchLoading(true);
      const list = await fetchBranches(token);
      setBranches(list);
      setBranchModal(true);
    } catch (error: any) {
      Alert.alert("Branch loading failed", error?.message || "Please try again.");
    } finally {
      setBranchLoading(false);
    }
  };

  const chooseBranch = async (branch: Branch) => {
    setShopId(branch.id);
    setShopName(branch.shopName);
    await AsyncStorage.setItem("shopId", branch.id);
    await AsyncStorage.setItem("shopName", branch.shopName);
    setBranchModal(false);
  };

  const chooseLibraryProduct = (item: LibraryProduct) => {
    setSelectedProduct(item);
    setUnit(item.defaultUnit);
    setQuantity("");
    setMinQty("");
    setPrice("");
    setDiscount("0");
    setInStock(true);
    setLibraryVisible(false);
  };

  const validate = () => {
    if (!shopId) {
      Alert.alert("Select shop branch", "Please select a branch before saving.");
      return false;
    }
    if (!isEdit && !selectedProduct) {
      Alert.alert("Select a product", "Choose a product from the Product Library.");
      return false;
    }
    if (!unit || !quantity.trim() || !minQty.trim() || !price.trim()) {
      Alert.alert("Required fields", "Enter unit, stock quantity, minimum order and price.");
      return false;
    }
    const q = Number(quantity);
    const p = Number(price);
    const m = Number(minQty);
    const d = Number(discount || 0);
    if (!Number.isFinite(q) || q <= 0) { Alert.alert("Invalid quantity", "Enter a quantity greater than zero."); return false; }
    if (!Number.isFinite(p) || p <= 0) { Alert.alert("Invalid price", "Enter a price greater than zero."); return false; }
    if (!Number.isFinite(m) || m <= 0) { Alert.alert("Invalid minimum order", "Enter a minimum order greater than zero."); return false; }
    if (!Number.isFinite(d) || d < 0 || d > 100) { Alert.alert("Invalid discount", "Discount must be between 0 and 100."); return false; }
    return true;
  };

  const submit = async () => {
    if (!validate() || !token || !shopId) return;
    try {
      setLoading(true);
      let backendQty = Number(quantity);
      if (unit === "kg") backendQty = backendQty / 1000;

      if (isEdit) {
        const payload = {
          id: productId,
          productName: productName.trim(),
          productCategoryId,
          productCategoryName: categoryName,
          productDescription: productDescription.trim(),
          productQuantity: backendQty.toString(),
          productPrice: Math.round(Number(price)).toString(),
          keyFeatures: Number(minQty).toString(),
          discount: String(discount || "0"),
          productAvailability: inStock ? "In Stock" : "Out of Stock",
          unit,
          favourite: true,
          shopId,
          imageUrl: productImage,
        };
        const response = await fetch(`${API_BASE_URL}/api/Product/${productId}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(await getErrorMessage(response));
      } else {
        const form = new FormData();
        form.append("ProductCategoryId", productCategoryId);
        form.append("ProductCategoryName", categoryName);
        form.append("ProductName", productName.trim());
        form.append("ProductDescription", productDescription.trim());
        form.append("ProductQuantity", backendQty.toString());
        form.append("ProductPrice", Math.round(Number(price)).toString());
        form.append("Discount", String(discount || "0"));
        form.append("Unit", unit);
        form.append("KeyFeatures", Number(minQty).toString());
        form.append("ProductAvailability", inStock ? "In Stock" : "Out of Stock");
        form.append("ShopId", shopId);
        form.append("Favourite", "true");
        // Swagger defines ImageFile as binary. Download the selected library image
        // and attach it as a React Native multipart file object.
        const localImageUri = await downloadProductImage(productImage);
        const imageExtension =
          localImageUri.match(/\.([a-zA-Z0-9]+)(?:[?#]|$)/)?.[1]?.toLowerCase() || "jpg";
        const imageMimeType =
          imageExtension === "png" ? "image/png" :
          imageExtension === "webp" ? "image/webp" :
          "image/jpeg";

        form.append(
          "ImageFile",
          {
            uri: localImageUri,
            name: `product-image.${imageExtension}`,
            type: imageMimeType,
          } as any
        );

        const response = await fetch(`${API_BASE_URL}/api/Product/add-product`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        if (!response.ok) throw new Error(await getErrorMessage(response));
      }

      Alert.alert("Success", isEdit ? "Product updated successfully." : "Product added to your shop.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      console.error("SAVE PRODUCT ERROR", error);
      Alert.alert(isEdit ? "Update failed" : "Add product failed", error?.message || "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const SectionTitle = ({ icon, title, subtitle }: { icon: any; title: string; subtitle: string }) => (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionIcon}><MaterialCommunityIcons name={icon} size={20} color={COLORS.primary} /></View>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionHint}>{subtitle}</Text>
      </View>
    </View>
  );

  const renderEditableInput = (label: string, value: string, onChangeText: (v: string) => void, placeholder: string, icon: any) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <MaterialCommunityIcons name={icon} size={18} color={COLORS.muted} />
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9AA99F"
          keyboardType="decimal-pad"
        />
      </View>
    </View>
  );

  if (initialLoading) {
    return (
      <SafeAreaView style={styles.loadingScreen} edges={["top"]}>
        <StatusBar style="light" backgroundColor={COLORS.primary} />
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading product...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={23} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{isEdit ? "Edit Product" : "Product Library"}</Text>
          <TouchableOpacity style={styles.shopRow} onPress={isEdit ? undefined : openBranchSelector} disabled={isEdit || branchLoading}>
            <MaterialCommunityIcons name="storefront-outline" size={14} color="#E5F5E8" />
            <Text style={styles.headerSubtitle} numberOfLines={1}>{shopName || (shopId ? "Selected branch" : "Select shop branch")}</Text>
            {!isEdit && <MaterialCommunityIcons name="chevron-down" size={16} color="#FFF" />}
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={[styles.saveButton, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color={COLORS.primary} size="small" /> : <><MaterialCommunityIcons name="content-save-outline" color={COLORS.primary} size={17} /><Text style={styles.saveText}>{isEdit ? "Update" : "Save"}</Text></>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.intro}>
            <Text style={styles.pageTitle}>{isEdit ? "Update shop product" : "Choose from Product Library"}</Text>
            <Text style={styles.pageSubtitle}>{isEdit ? "Product details are fixed. Update your shop-specific settings below." : "Select a ready-made product. Only shop price, stock and selling settings need to be entered."}</Text>
          </View>

          {!isEdit && !selectedProduct && (
            <TouchableOpacity style={styles.openLibraryCard} onPress={() => setLibraryVisible(true)} activeOpacity={0.85}>
              <View style={styles.libraryIcon}><MaterialCommunityIcons name="view-grid-plus-outline" size={27} color={COLORS.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.openLibraryTitle}>Browse Product Library</Text>
                <Text style={styles.openLibrarySubtitle}>{PRODUCT_LIBRARY.length} ready-made products · Images and details included</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={23} color={COLORS.primary} />
            </TouchableOpacity>
          )}

          {!!productName && (
            <View style={styles.card}>
              <SectionTitle icon="package-variant-closed" title="Selected product" subtitle="Default library information · Read only" />
              <View style={styles.productPreview}>
                {!!productImage && <Image source={{ uri: productImage }} style={styles.productImage} />}
                <View style={{ flex: 1 }}>
                  <Text style={styles.productName}>{productName}</Text>
                  <Text style={styles.categoryPill}>{categoryName}</Text>
                  {!isEdit && <TouchableOpacity onPress={() => setLibraryVisible(true)} style={styles.changeProduct}><MaterialCommunityIcons name="swap-horizontal" size={15} color={COLORS.primary} /><Text style={styles.changeProductText}>Change product</Text></TouchableOpacity>}
                </View>
              </View>
              <Text style={styles.label}>Product description</Text>
              <Text style={styles.readOnlyText}>{productDescription}</Text>
              <View style={styles.readOnlyNote}><MaterialCommunityIcons name="lock-outline" size={14} color={COLORS.muted} /><Text style={styles.readOnlyNoteText}>Image, name, description and category are managed by the Product Library.</Text></View>
            </View>
          )}

          {!!productName && (
            <>
              <View style={styles.card}>
                <SectionTitle icon="tune-variant" title="Shop settings" subtitle="These values belong to the selected branch" />
                <Text style={styles.label}>Unit</Text>
                <View style={styles.unitRow}>
                  {UNITS.map((item) => {
                    const active = unit === item;
                    return <TouchableOpacity key={item} style={[styles.unitButton, active && styles.unitButtonActive]} onPress={() => setUnit(item)}>
                      <MaterialCommunityIcons name={item === "kg" ? "weight-kilogram" : item === "gram" ? "weight-gram" : "numeric"} size={17} color={active ? COLORS.primary : COLORS.muted} />
                      <Text style={[styles.unitText, active && styles.unitTextActive]}>{item === "piece" ? "Piece" : item.toUpperCase()}</Text>
                      {active && <MaterialCommunityIcons name="check-circle" size={15} color={COLORS.primary} />}
                    </TouchableOpacity>;
                  })}
                </View>
                <View style={styles.twoColumns}>
                  {renderEditableInput("Stock quantity *", quantity, setQuantity, "e.g. 10", "package-variant-closed")}
                  {renderEditableInput("Minimum order *", minQty, setMinQty, unit === "piece" ? "e.g. 1" : "e.g. 250", "cart-plus")}
                </View>
                <Text style={styles.helper}>Stock quantity uses {unit}. Minimum order uses {unit === "piece" ? "pieces" : "grams"}, matching the existing API field.</Text>
              </View>

              <View style={styles.card}>
                <SectionTitle icon="tag-multiple-outline" title="Pricing" subtitle="Set your branch selling price and discount" />
                <View style={styles.twoColumns}>
                  {renderEditableInput("Selling price (₹) *", price, setPrice, "0.00", "currency-inr")}
                  {renderEditableInput("Discount (%)", discount, setDiscount, "0", "percent-outline")}
                </View>
              </View>

              <View style={styles.availabilityCard}>
                <View style={styles.availabilityIcon}><MaterialCommunityIcons name={inStock ? "check-circle-outline" : "pause-circle-outline"} size={22} color={COLORS.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.availabilityTitle}>Product availability</Text>
                  <Text style={styles.availabilitySubtitle}>{inStock ? "Customers can order this product" : "This product is currently unavailable"}</Text>
                </View>
                <Switch value={inStock} onValueChange={setInStock} trackColor={{ false: "#D7E1DA", true: "#A9DDB4" }} thumbColor={inStock ? COLORS.primary : "#F4F4F4"} />
              </View>
            </>
          )}

          <View style={styles.bottomNote}><MaterialCommunityIcons name="shield-check-outline" size={16} color={COLORS.muted} /><Text style={styles.bottomNoteText}>Review shop settings before saving.</Text></View>
          <TouchableOpacity style={[styles.bottomSave, (!productName || loading) && { opacity: 0.55 }]} onPress={submit} disabled={!productName || loading}>
            {loading ? <ActivityIndicator color="#FFF" /> : <><MaterialCommunityIcons name="content-save-outline" size={19} color="#FFF" /><Text style={styles.bottomSaveText}>{isEdit ? "Update Product" : "Add Product to Shop"}</Text></>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* PRODUCT LIBRARY MODAL */}
      <Modal visible={libraryVisible} animationType="slide" onRequestClose={() => setLibraryVisible(false)}>
        <SafeAreaView style={styles.libraryScreen}>
          <View style={styles.libraryHeader}>
            <TouchableOpacity onPress={() => setLibraryVisible(false)} style={styles.libraryBack}><MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.text} /></TouchableOpacity>
            <View style={{ flex: 1 }}><Text style={styles.libraryTitle}>Product Library</Text><Text style={styles.librarySubtitle}>Select a product to continue</Text></View>
            <Text style={styles.libraryCount}>{filteredProducts.length}</Text>
          </View>
          <View style={styles.searchBox}><MaterialCommunityIcons name="magnify" size={20} color={COLORS.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Search products..." placeholderTextColor="#91A498" style={styles.searchInput} /></View>
          <View style={styles.categorySection}>
            <View style={styles.categoryHeadingRow}>
              <Text style={styles.categoryHeading}>Browse categories</Text>
              <Text style={styles.categoryHint}>Choose one</Text>
            </View>
            <View style={styles.categoryFilters}>
              <TouchableOpacity
                onPress={() => setSelectedCategory("all")}
                style={[styles.filterChip, selectedCategory === "all" && styles.filterChipActive]}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="view-grid-outline"
                  size={15}
                  color={selectedCategory === "all" ? "#FFFFFF" : COLORS.muted}
                />
                <Text style={[styles.filterText, selectedCategory === "all" && styles.filterTextActive]}>All</Text>
              </TouchableOpacity>
              {CATEGORIES.map((c) => {
                const active = selectedCategory === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setSelectedCategory(c.id)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]} numberOfLines={1}>
                      {c.name}
                    </Text>
                    {active && <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          <ScrollView contentContainerStyle={styles.libraryGrid} showsVerticalScrollIndicator={false}>
            {filteredProducts.map(item => (
              <TouchableOpacity key={item.id} style={styles.libraryProductCard} onPress={() => chooseLibraryProduct(item)} activeOpacity={0.85}>
                <Image source={{ uri: item.imageUrl }} style={styles.libraryProductImage} />
                <View style={styles.libraryProductInfo}><Text style={styles.libraryProductName} numberOfLines={2}>{item.name}</Text><Text style={styles.libraryProductCategory}>{item.categoryName}</Text><View style={styles.selectProductRow}><Text style={styles.selectProductText}>Select product</Text><MaterialCommunityIcons name="arrow-right-circle" size={18} color={COLORS.primary} /></View></View>
              </TouchableOpacity>
            ))}
            {filteredProducts.length === 0 && <View style={styles.emptyState}><MaterialCommunityIcons name="package-variant" size={38} color="#9AB7A2" /><Text style={styles.emptyTitle}>No products found</Text><Text style={styles.emptySubtitle}>Try another product name or category.</Text></View>}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* BRANCH SELECTOR */}
      <Modal visible={branchModal} transparent animationType="fade" onRequestClose={() => setBranchModal(false)}>
        <View style={styles.modalOverlay}><View style={styles.branchModalCard}>
          <View style={styles.branchModalHeader}><View style={styles.branchModalIcon}><MaterialCommunityIcons name="storefront-outline" size={23} color={COLORS.primary} /></View><View style={{ flex: 1 }}><Text style={styles.branchModalTitle}>Select Branch</Text><Text style={styles.branchModalSubtitle}>Choose where to add this product</Text></View><TouchableOpacity onPress={() => setBranchModal(false)}><MaterialCommunityIcons name="close" size={22} color="#64748B" /></TouchableOpacity></View>
          <ScrollView style={{ maxHeight: 340 }}>
            {branches.map(branch => <TouchableOpacity key={branch.id} style={styles.branchItem} onPress={() => chooseBranch(branch)}><MaterialCommunityIcons name="storefront-outline" size={21} color={COLORS.primary} /><Text style={styles.branchName}>{branch.shopName}</Text><MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" /></TouchableOpacity>)}
          </ScrollView>
          <TouchableOpacity style={styles.cancelButton} onPress={() => setBranchModal(false)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
        </View></View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  loadingScreen: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.background },
  loadingText: { marginTop: 12, color: COLORS.muted, fontSize: 13, fontWeight: "600" },

  header: {
    minHeight: 72, backgroundColor: COLORS.primaryDark, paddingHorizontal: 16,
    paddingVertical: 12, flexDirection: "row", alignItems: "center",
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22,
    elevation: 5, shadowColor: "#0D5429", shadowOpacity: 0.16,
    shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
  },
  backButton: { width: 42, height: 42, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.12)" },
  headerCenter: { flex: 1, alignItems: "center", paddingHorizontal: 8 },
  headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "900", letterSpacing: 0.2 },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.11)" },
  headerSubtitle: { color: "#E1F4E7", fontSize: 10, fontWeight: "700", maxWidth: 160 },
  saveButton: { minWidth: 76, height: 40, borderRadius: 13, backgroundColor: "#FFFFFF", paddingHorizontal: 11, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, elevation: 2 },
  saveText: { color: COLORS.primaryDark, fontSize: 12, fontWeight: "900" },

  content: { paddingHorizontal: 16, paddingTop: 19, paddingBottom: 42, backgroundColor: COLORS.background },
  intro: { marginBottom: 18, paddingHorizontal: 2 },
  pageTitle: { color: COLORS.text, fontSize: 23, fontWeight: "900", letterSpacing: -0.4 },
  pageSubtitle: { color: COLORS.muted, fontSize: 12, lineHeight: 19, marginTop: 6 },
  openLibraryCard: {
    flexDirection: "row", alignItems: "center", gap: 13, borderWidth: 1,
    borderColor: "#C8E3D0", borderRadius: 20, padding: 16,
    backgroundColor: "#EAF6ED", marginBottom: 16,
    elevation: 2, shadowColor: "#155B2D", shadowOpacity: 0.06,
    shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
  },
  libraryIcon: { width: 52, height: 52, borderRadius: 17, backgroundColor: "#D5EEDC", alignItems: "center", justifyContent: "center" },
  openLibraryTitle: { color: COLORS.text, fontSize: 14, fontWeight: "900" },
  openLibrarySubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 5, lineHeight: 15 },

  card: {
    backgroundColor: COLORS.card, borderRadius: 20, padding: 16, marginBottom: 14,
    borderWidth: 1, borderColor: COLORS.border, elevation: 2,
    shadowColor: "#173B27", shadowOpacity: 0.045, shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
  },
  sectionHeading: { flexDirection: "row", alignItems: "center", marginBottom: 17 },
  sectionIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center", marginRight: 11 },
  sectionTitle: { color: COLORS.text, fontSize: 14, fontWeight: "900" },
  sectionHint: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  productPreview: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 16 },
  productImage: { width: 116, height: 108, borderRadius: 16, backgroundColor: "#EEF4EF", resizeMode: "cover" },
  productName: { color: COLORS.text, fontSize: 17, fontWeight: "900", lineHeight: 22 },
  categoryPill: { alignSelf: "flex-start", overflow: "hidden", backgroundColor: "#E8F5EB", color: COLORS.primaryDark, fontSize: 10, fontWeight: "900", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, marginTop: 8 },
  changeProduct: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 12 },
  changeProductText: { color: COLORS.primary, fontSize: 11, fontWeight: "900" },
  label: { color: "#294536", fontSize: 11, fontWeight: "900", marginBottom: 8, marginTop: 4, letterSpacing: 0.1 },
  readOnlyText: { color: "#51685A", fontSize: 12, lineHeight: 19, padding: 13, borderRadius: 13, backgroundColor: "#F6FAF7", borderWidth: 1, borderColor: "#E6EFE8" },
  readOnlyNote: { flexDirection: "row", alignItems: "flex-start", gap: 7, marginTop: 11 },
  readOnlyNoteText: { flex: 1, color: COLORS.muted, fontSize: 10, lineHeight: 15 },

  unitRow: { flexDirection: "row", gap: 8, marginBottom: 15 },
  unitButton: { flex: 1, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: COLORS.border, backgroundColor: "#F8FBF9", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 4 },
  unitButtonActive: { backgroundColor: "#E7F5EA", borderColor: "#77BD8A", borderWidth: 1.4 },
  unitText: { color: COLORS.muted, fontSize: 10, fontWeight: "900" },
  unitTextActive: { color: COLORS.primaryDark },
  twoColumns: { flexDirection: "row", gap: 10 },
  field: { flex: 1, minWidth: 0, marginBottom: 9 },
  inputWrap: { minHeight: 50, borderWidth: 1, borderColor: "#DDE9E0", borderRadius: 13, backgroundColor: "#F8FBF9", flexDirection: "row", alignItems: "center", paddingHorizontal: 11, gap: 8 },
  input: { flex: 1, minWidth: 0, color: COLORS.text, fontSize: 14, fontWeight: "700", paddingVertical: 10 },
  helper: { color: "#829589", fontSize: 10, lineHeight: 16, marginTop: 4 },
  availabilityCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, borderRadius: 18, padding: 15, marginBottom: 13, elevation: 1 },
  availabilityIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#E8F5EB", alignItems: "center", justifyContent: "center" },
  availabilityTitle: { color: COLORS.text, fontSize: 13, fontWeight: "900" },
  availabilitySubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  bottomNote: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginVertical: 10 },
  bottomNoteText: { color: COLORS.muted, fontSize: 10, fontWeight: "600" },
  bottomSave: { minHeight: 54, borderRadius: 16, backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 5, elevation: 3, shadowColor: COLORS.primaryDark, shadowOpacity: 0.18, shadowRadius: 7, shadowOffset: { width: 0, height: 3 } },
  bottomSaveText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900" },

  libraryScreen: { flex: 1, backgroundColor: COLORS.background },
  libraryHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#FFFFFF", borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 11 },
  libraryBack: { width: 42, height: 42, borderRadius: 14, backgroundColor: "#EAF5ED", alignItems: "center", justifyContent: "center" },
  libraryTitle: { color: COLORS.text, fontSize: 18, fontWeight: "900" },
  librarySubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 4 },
  libraryCount: { color: COLORS.primaryDark, fontSize: 12, fontWeight: "900", backgroundColor: "#E7F5EA", paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 9, marginHorizontal: 15, marginTop: 15, paddingHorizontal: 13, minHeight: 49, borderRadius: 15, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border, elevation: 1 },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 13, paddingVertical: 9 },
  categorySection: { marginTop: 2, marginBottom: 5, paddingHorizontal: 14 },
  categoryHeadingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  categoryHeading: { color: COLORS.text, fontSize: 12, fontWeight: "900" },
  categoryHint: { color: COLORS.muted, fontSize: 10, fontWeight: "600" },
  categoryFilters: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 10 },
  filterChip: {
    minHeight: 37, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: COLORS.border,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
    maxWidth: "100%",
  },
  filterChipActive: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  filterText: { color: COLORS.muted, fontSize: 11, fontWeight: "800", flexShrink: 1 },
  filterTextActive: { color: "#FFFFFF" },
  libraryGrid: { paddingHorizontal: 13, paddingBottom: 28, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  libraryProductCard: { width: "48.5%", backgroundColor: "#FFFFFF", borderRadius: 17, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border, marginBottom: 13, elevation: 2, shadowColor: "#173B27", shadowOpacity: 0.06, shadowRadius: 7, shadowOffset: { width: 0, height: 3 } },
  libraryProductImage: { width: "100%", height: 137, backgroundColor: "#EAF0EB", resizeMode: "cover" },
  libraryProductInfo: { padding: 11 },
  libraryProductName: { color: COLORS.text, fontSize: 12, fontWeight: "900", minHeight: 34, lineHeight: 17 },
  libraryProductCategory: { color: COLORS.muted, fontSize: 10, marginTop: 4, fontWeight: "600" },
  selectProductRow: { borderTopWidth: 1, borderTopColor: "#EDF2EE", marginTop: 10, paddingTop: 9, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  selectProductText: { color: COLORS.primary, fontSize: 10, fontWeight: "900" },
  emptyState: { width: "100%", alignItems: "center", paddingTop: 70 },
  emptyTitle: { color: COLORS.text, fontSize: 14, fontWeight: "900", marginTop: 10 },
  emptySubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 5 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(8,30,17,0.58)", justifyContent: "center", paddingHorizontal: 20 },
  branchModalCard: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 19, maxHeight: "75%", elevation: 10 },
  branchModalHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 18 },
  branchModalIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: "#E8F5EE", alignItems: "center", justifyContent: "center" },
  branchModalTitle: { color: COLORS.text, fontSize: 18, fontWeight: "900" },
  branchModalSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 4 },
  branchItem: { flexDirection: "row", alignItems: "center", gap: 11, padding: 14, borderRadius: 14, backgroundColor: "#F7FAF8", borderWidth: 1, borderColor: "#E5EDE8", marginBottom: 9 },
  branchName: { flex: 1, color: "#263B30", fontSize: 13, fontWeight: "800" },
  cancelButton: { marginTop: 9, backgroundColor: "#EDF5EF", borderRadius: 13, paddingVertical: 13, alignItems: "center" },
  cancelText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: "900" },
});
