import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Switch,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ImageManipulator from "expo-image-manipulator";

const API_BASE_URL = "https://api.mamisum.com";

/* ================= COLORS ================= */

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  danger: "#DC2626",
};

/* ================= CONSTANTS ================= */

const CATEGORIES = [
  { id: "1", name: "Chicken" },
  { id: "2", name: "Mutton" },
  { id: "3", name: "Beef" },
  { id: "4", name: "Fish" },
  { id: "5", name: "Pork" },
];

const UNITS = ["kg", "gram", "piece"];

/* ================= TYPES ================= */

type Branch = {
  id: string;
  shopName: string;
};

/* ================= SCREEN ================= */

export default function AddNewProduct() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const mode = (params.mode as string) || "add";
  const productId = params.productId as string | undefined;

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);

  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchModal, setBranchModal] = useState(false);
  const [shopName, setShopName] = useState<string>("");

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(false);

  /* ================= FORM ================= */


  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [discount, setDiscount] = useState("0");
  const [minQty, setMinQty] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("");
  const [inStock, setInStock] = useState(true); 
  const [image, setImage] = useState<string | null>(null);

const [oldImageUrl, setOldImageUrl] = useState<string>(""); // from API


  const categoryName = useMemo(
    () => CATEGORIES.find(c => c.id === category)?.name ?? "",
    [category]
  );

  /* ================= LOAD SESSION ================= */

const loadProduct = async (authToken: string) => {
  if (!productId) return;

  try {
    setInitialLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/Product/${productId}`,
      {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      }
    );

    if (!res.ok) {
      throw new Error("Failed to fetch product");
    }

    const data = await res.json();
    const p = data.product ?? data;

    /* ---------------- SHOP ---------------- */
    if (p.shopId) {
      setShopId(p.shopId);
      await AsyncStorage.setItem("shopId", p.shopId);
    }

    /* ---------------- BASIC FIELDS ---------------- */
    setName(p.productName ?? "");
    setDesc(p.productDescription ?? "");
    setCategory(p.productCategoryId ?? "");
    setDiscount(p.discount ?? "0");
    setInStock(p.productAvailability === "In Stock");

    /* ---------------- IMAGE ---------------- */
    if (typeof p.imageUrl === "string" && p.imageUrl.startsWith("http")) {
      setOldImageUrl(p.imageUrl);
      setImage(p.imageUrl);
    } else {
      setImage(null);
    }

    /* ---------------- BACKEND VALUES ---------------- */
    const backendQty = Number(p.productQuantity || 0);
    const backendPrice = Number(p.productPrice || 0);
    const backendMinQty = Number(p.keyFeatures || 0);

    /* ---------------- DISPLAY CONVERSION (EDIT MODE) ---------------- */

    if (p.unit === "kg") {
      // Backend: 0.001 → UI: 1
      setQuantity((backendQty * 1000).toString());

      // Price stored as integer → show directly
      setPrice(backendPrice.toString());

      // Min qty always grams → show directly
      setMinQty(backendMinQty.toString());

      setUnit("kg");
    }
    else if (p.unit === "gram") {
      setQuantity(backendQty.toString());
      setPrice(backendPrice.toString());
      setMinQty(backendMinQty.toString());
      setUnit("gram");
    }
    else {
      // piece
      setQuantity(backendQty.toString());
      setPrice(backendPrice.toString());
      setMinQty(backendMinQty.toString());
      setUnit("piece");
    }

  } catch (error) {
    console.error("LOAD PRODUCT ERROR:", error);
    Alert.alert("Failed to load product");
  } finally {
    setInitialLoading(false);
  }
};
useEffect(() => {
  let isMounted = true;

  const init = async () => {
    try {
      const t = await AsyncStorage.getItem("token");
      const storedShopName = await AsyncStorage.getItem("shopName");

      if (!t) {
        Alert.alert("Session expired");
        router.replace("/common/selectionpage"); // ✅ SAFE
        return;
      }

      if (!isMounted) return;
      setToken(t);

      if (storedShopName && isMounted) {
        setShopName(storedShopName);
      }

      /* ================= EDIT MODE ================= */
      if (params.mode === "edit" && params.productId) {
        const editShopId = params.shopId as string | undefined;

        if (!editShopId) {
          Alert.alert("Branch info missing");
          router.replace("/common/register"); // ✅ SAFE
          return;
        }

        if (!isMounted) return;
        setShopId(editShopId);
        await AsyncStorage.setItem("shopId", editShopId);

        await loadProduct(t);
        return;
      }

      /* ================= ADD MODE ================= */
      // Require an explicit branch selection every time Add Product opens.
      // Do not reuse a previously stored shopId or route parameter.
      if (!isMounted) return;
      setShopId(null);
      setShopName("");

      const branchRes = await fetch(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${t}` } }
      );

      if (!branchRes.ok) {
        Alert.alert("Unable to load branches", "Please try again.");
        return;
      }

      const branchData = await branchRes.json();
      const branchList: Branch[] = Array.isArray(branchData)
        ? branchData
        : Array.isArray(branchData?.branches)
          ? branchData.branches
          : Array.isArray(branchData?.data)
            ? branchData.data
            : [];

      if (!isMounted) return;
      setBranches(branchList);

      if (branchList.length > 0) {
        setBranchModal(true);
      } else {
        Alert.alert("No branches found", "Please create or register a shop branch first.");
      }

    } catch (e) {
      console.log("INIT ERROR:", e);
      router.replace("/common/selectionpage");
    }
  };

  init();

  return () => {
    isMounted = false; // ✅ prevents setState after unmount
  };
}, []);






  /* ================= IMAGE PICKER ================= */

  const pickImage = async (camera = false) => {
  const res = camera
    ? await ImagePicker.launchCameraAsync({
        quality: 0.7,
      })
    : await ImagePicker.launchImageLibraryAsync({
        quality: 0.7,
      });

  if (res.canceled) return;

  const asset = res.assets[0];

  // 🔥 COMPRESS IMAGE
  const manipulated = await ImageManipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: 900 } }], // reduce resolution
    {
      compress: 0.6,              // 60% quality
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );

  setImage(manipulated.uri);
};


  /* ================= LOAD BRANCHES ================= */

  const selectbranch = async () => {
    if (!token) return;

    try {
      setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) {
        Alert.alert("Failed to load branches");
        return;
      }

      const data = await res.json();
      setBranches(data || []);
      setBranchModal(true);
    } finally {
      setLoading(false);
    }
  };

 const onBranchSelect = async (branch: Branch) => {
  setShopId(branch.id);
  setShopName(branch.shopName); // ✅ UPDATE HEADER NAME
  await AsyncStorage.setItem("shopId", branch.id);
  await AsyncStorage.setItem("shopName", branch.shopName); // ✅ PERSIST

  setBranchModal(false);

  Alert.alert(
    "Branch Selected",
    `Product will be added to "${branch.shopName}"`
  );
};

  /* ================= VALIDATION ================= */

  const validate = () => {
    if (!shopId) {
      Alert.alert("Please select a branch");
      return false;
    }
    if (!category || !unit || !name || !desc || !quantity || !price || !minQty) {
      Alert.alert("All fields are required");
      return false;
    }
    if (mode === "add" && !image) {
      Alert.alert("Product image required");
      return false;
    }
    return true;
  };

  /* ================= SUBMIT ================= */
const submit = async () => {
  if (!validate() || !token || !shopId) return;

  const qtyVal = Number(quantity);
  const priceVal = Number(price);
  const minVal = Number(minQty);

  if (isNaN(qtyVal) || qtyVal <= 0) {
    Alert.alert("Invalid quantity");
    return;
  }
  if (isNaN(priceVal) || priceVal <= 0) {
    Alert.alert("Invalid price");
    return;
  }
  if (isNaN(minVal) || minVal <= 0) {
    Alert.alert("Invalid minimum quantity");
    return;
  }

  try {
    setLoading(true);

    /* ================= EDIT MODE ================= */
 if (mode === "edit") {
  let backendQty = qtyVal; // already in KG

  const payload: any = {
    id: productId,
    productName: name.trim(),
    productCategoryId: category,
    productCategoryName: categoryName,
    productDescription: desc.trim(),

    productQuantity: backendQty.toString(),
    productPrice: Math.round(priceVal).toString(),
    keyFeatures: minVal.toString(),

    discount,
    productAvailability: inStock ? "In Stock" : "Out of Stock",
    unit,
    favourite: true,
    shopId,

    // ✅ KEEP EXISTING IMAGE URL
    imageUrl: image && image.startsWith("http")
      ? image
      : oldImageUrl,
  };

  const res = await fetch(
    `${API_BASE_URL}/api/Product/${productId}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const err = await res.text();
    console.log("UPDATE ERROR:", err);
    Alert.alert("Update failed");
    return;
  }
}

    /* ================= ADD MODE ================= */
    else {
      let backendQty = qtyVal;

      // ✅ UI 1 kg → backend 0.001
      if (unit === "kg") {
        backendQty = qtyVal / 1000;
      }

      const form = new FormData();

      form.append("ProductCategoryId", category);
      form.append("ProductCategoryName", categoryName);
      form.append("ProductName", name.trim());
      form.append("ProductDescription", desc.trim());
      form.append("ProductQuantity", backendQty.toString());
      form.append("ProductPrice", Math.round(priceVal).toString());
      form.append("Discount", discount);
      form.append("Unit", unit);
      form.append("KeyFeatures", minVal.toString()); // grams
      form.append(
        "ProductAvailability",
        inStock ? "In Stock" : "Out of Stock"
      );
      form.append("ShopId", shopId);
      form.append("Favourite", "true");

      // ✅ image only if new file
      if (image && image.startsWith("file")) {
        form.append("ImageFile", {
          uri: image,
          name: "product.jpg",
          type: "image/jpeg",
        } as any);
      }

      const res = await fetch(
        `${API_BASE_URL}/api/Product/add-product`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );

     if (!res.ok) {
  const err = await res.text();
  console.log("ADD PRODUCT ERROR:", err);

  let errorMessage = "Something went wrong. Please try again.";

  try {
    const errorData = JSON.parse(err);
    errorMessage =
      errorData.message ||
      errorData.title ||
      errorData.error ||
      errorMessage;
  } catch {
    if (err.trim()) {
      errorMessage = err;
    }
  }

  Alert.alert("Add Product Failed", errorMessage);
  return;
}
    }

    router.back();
  } finally {
    setLoading(false);
  }
};





  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>
            {mode === "edit" ? "Edit Product" : "Add New Product"}
          </Text>
          {(mode !== "edit" || !!shopName) && (
            <TouchableOpacity
              style={styles.shopRow}
              onPress={mode === "edit" ? undefined : selectbranch}
              activeOpacity={0.75}
            >
              <MaterialCommunityIcons name="storefront-outline" size={14} color="#DDF4E2" />
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {shopName || "Select shop branch"}
              </Text>
              {mode !== "edit" && (
                <MaterialCommunityIcons name="chevron-down" size={16} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.headerSaveButton, loading && styles.headerSaveButtonDisabled]}
          onPress={submit}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.primary} size="small" />
          ) : (
            <>
              <MaterialCommunityIcons name="content-save-outline" size={17} color={COLORS.primary} />
              <Text style={styles.headerSaveText}>{mode === "edit" ? "Update" : "Save"}</Text>
            </>
          )}
        </TouchableOpacity>
        
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
      <ScrollView
        style={styles.formScroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.introBlock}>
          <Text style={styles.pageTitle}>
            {mode === "edit" ? "Update your product" : "Let’s add a product"}
          </Text>
          <Text style={styles.pageSubtitle}>
            Add clear details so customers can find and order your product.
          </Text>
        </View>

        {/* PRODUCT IMAGE */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadingRow}>
            <View style={styles.sectionIcon}>
              <MaterialCommunityIcons name="image-outline" size={19} color={COLORS.primary} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Product photo</Text>
              <Text style={styles.sectionHint}>A clear photo helps customers choose</Text>
            </View>
            <Text style={styles.requiredText}>Required</Text>
          </View>

          <TouchableOpacity
            onPress={() => pickImage(false)}
            style={[styles.imagePicker, image ? styles.imagePickerFilled : null]}
            activeOpacity={0.85}
          >
            {image ? (
              <>
                <Image source={{ uri: image }} style={styles.productImage} />
                <View style={styles.changePhotoBadge}>
                  <MaterialCommunityIcons name="camera-outline" size={14} color="#FFFFFF" />
                  <Text style={styles.changePhotoText}>Change photo</Text>
                </View>
              </>
            ) : (
              <View style={styles.imagePlaceholder}>
                <View style={styles.uploadIconCircle}>
                  <MaterialCommunityIcons name="cloud-upload-outline" size={28} color={COLORS.primary} />
                </View>
                <Text style={styles.uploadTitle}>Upload product photo</Text>
                <Text style={styles.uploadHint}>Choose an image from your gallery</Text>
                <Text style={styles.uploadFormat}>JPG or PNG · Clear product image recommended</Text>
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.imageActions}>
            <TouchableOpacity style={styles.secondaryAction} onPress={() => pickImage(false)} activeOpacity={0.8}>
              <MaterialCommunityIcons name="image-multiple-outline" size={18} color={COLORS.primary} />
              <Text style={styles.secondaryActionText}>Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryAction} onPress={() => pickImage(true)} activeOpacity={0.8}>
              <MaterialCommunityIcons name="camera-outline" size={18} color={COLORS.primary} />
              <Text style={styles.secondaryActionText}>Camera</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* BASIC DETAILS */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadingRow}>
            <View style={styles.sectionIcon}>
              <MaterialCommunityIcons name="text-box-outline" size={19} color={COLORS.primary} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Basic information</Text>
              <Text style={styles.sectionHint}>Tell customers about your product</Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Product name <Text style={styles.requiredMark}>*</Text></Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Fresh chicken breast"
            placeholderTextColor="#9AA99F"
            value={name}
            onChangeText={setName}
            returnKeyType="next"
          />

          <Text style={styles.fieldLabel}>Description <Text style={styles.requiredMark}>*</Text></Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Describe the product, quality and details..."
            placeholderTextColor="#9AA99F"
            value={desc}
            onChangeText={setDesc}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* CATEGORY & UNIT */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadingRow}>
            <View style={styles.sectionIcon}>
              <MaterialCommunityIcons name="shape-outline" size={19} color={COLORS.primary} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Category & unit</Text>
              <Text style={styles.sectionHint}>Choose the product type and how it is sold</Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Category <Text style={styles.requiredMark}>*</Text></Text>
          <View style={styles.pickerContainer}>
            <MaterialCommunityIcons name="format-list-bulleted" size={18} color={COLORS.textMuted} />
            <Picker
              selectedValue={category}
              onValueChange={setCategory}
              style={styles.picker}
              dropdownIconColor={COLORS.textMuted}
            >
              <Picker.Item label="Select category" value="" />
              {CATEGORIES.map(c => (
                <Picker.Item key={c.id} label={c.name} value={c.id} />
              ))}
            </Picker>
          </View>

          <Text style={styles.fieldLabel}>Unit <Text style={styles.requiredMark}>*</Text></Text>
          <View style={styles.unitOptions}>
            {UNITS.map(u => {
              const selected = unit === u;
              return (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitOption, selected && styles.unitOptionSelected]}
                  onPress={() => setUnit(u)}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name={u === "kg" ? "weight-kilogram" : u === "gram" ? "weight-gram" : "numeric"}
                    size={18}
                    color={selected ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text style={[styles.unitOptionText, selected && styles.unitOptionTextSelected]}>
                    {u === "piece" ? "Piece" : u.toUpperCase()}
                  </Text>
                  {selected && <MaterialCommunityIcons name="check-circle" size={16} color={COLORS.primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* STOCK QUANTITY */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadingRow}>
            <View style={styles.sectionIcon}>
              <MaterialCommunityIcons name="scale-balance" size={19} color={COLORS.primary} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Stock quantity</Text>
              <Text style={styles.sectionHint}>Set available stock and minimum order amount</Text>
            </View>
          </View>

          <View style={styles.twoColumnRow}>
            <View style={styles.columnField}>
              <Text style={styles.fieldLabel}>Quantity <Text style={styles.requiredMark}>*</Text></Text>
              <View style={styles.inputWithIcon}>
                <MaterialCommunityIcons name="package-variant-closed" size={17} color={COLORS.textMuted} />
                <TextInput
                  style={styles.inlineInput}
                  placeholder="e.g. 10"
                  placeholderTextColor="#9AA99F"
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View style={styles.columnField}>
              <Text style={styles.fieldLabel}>Minimum order <Text style={styles.requiredMark}>*</Text></Text>
              <View style={styles.inputWithIcon}>
                <MaterialCommunityIcons name="cart-plus" size={17} color={COLORS.textMuted} />
                <TextInput
                  style={styles.inlineInput}
                  placeholder="e.g. 250"
                  placeholderTextColor="#9AA99F"
                  value={minQty}
                  onChangeText={setMinQty}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </View>
          <Text style={styles.helperText}>
            Quantity uses the selected unit. Minimum order is entered in {unit === "piece" ? "pieces" : "grams"}.
          </Text>
        </View>

        {/* PRICING */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeadingRow}>
            <View style={styles.sectionIcon}>
              <MaterialCommunityIcons name="tag-multiple-outline" size={19} color={COLORS.primary} />
            </View>
            <View style={styles.sectionHeadingText}>
              <Text style={styles.sectionTitle}>Pricing</Text>
              <Text style={styles.sectionHint}>Set the selling price and optional discount</Text>
            </View>
          </View>

          <View style={styles.twoColumnRow}>
            <View style={styles.columnField}>
              <Text style={styles.fieldLabel}>Price (₹) <Text style={styles.requiredMark}>*</Text></Text>
              <View style={styles.inputWithIcon}>
                <MaterialCommunityIcons name="currency-inr" size={17} color={COLORS.textMuted} />
                <TextInput
                  style={styles.inlineInput}
                  placeholder="0.00"
                  placeholderTextColor="#9AA99F"
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View style={styles.columnField}>
              <Text style={styles.fieldLabel}>Discount (%)</Text>
              <View style={styles.inputWithIcon}>
                <MaterialCommunityIcons name="percent-outline" size={17} color={COLORS.textMuted} />
                <TextInput
                  style={styles.inlineInput}
                  placeholder="0"
                  placeholderTextColor="#9AA99F"
                  value={discount}
                  onChangeText={setDiscount}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </View>
        </View>

        {/* AVAILABILITY */}
        <View style={styles.stockCard}>
          <View style={styles.stockLeft}>
            <View style={[styles.stockIcon, inStock ? styles.stockIconOn : styles.stockIconOff]}>
              <MaterialCommunityIcons
                name={inStock ? "check-circle-outline" : "pause-circle-outline"}
                size={21}
                color={inStock ? COLORS.primary : COLORS.textMuted}
              />
            </View>
            <View style={styles.stockTextWrap}>
              <Text style={styles.stockTitle}>Product availability</Text>
              <Text style={styles.stockSubtitle}>
                {inStock ? "Customers can order this product" : "This product is currently unavailable"}
              </Text>
            </View>
          </View>
          <Switch
            value={inStock}
            onValueChange={setInStock}
            trackColor={{ false: "#D7E1DA", true: "#A9DDB4" }}
            thumbColor={inStock ? COLORS.primary : "#F4F4F4"}
          />
        </View>

        <View style={styles.bottomNote}>
          <MaterialCommunityIcons name="shield-check-outline" size={16} color={COLORS.textMuted} />
          <Text style={styles.bottomNoteText}>Please review the product details before saving.</Text>
        </View>

      </ScrollView>
      </KeyboardAvoidingView>

      {/* BRANCH MODAL */}
     {branchModal && (
  <View style={modal.overlay}>
    <View style={modal.modal}>
      <View style={modal.header}>
        <View style={modal.iconCircle}>
          <MaterialCommunityIcons
            name="storefront-outline"
            size={24}
            color={COLORS.primary}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={modal.title}>Select Branch</Text>
          <Text style={modal.subtitle}>
            Choose a branch to continue
          </Text>
        </View>

        <TouchableOpacity onPress={() => setBranchModal(false)}>
          <MaterialCommunityIcons
            name="close"
            size={22}
            color="#64748B"
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 350 }}
      >
        {branches.map(b => (
          <TouchableOpacity
            key={b.id}
            style={modal.item}
            activeOpacity={0.75}
            onPress={() => onBranchSelect(b)}
          >
            <MaterialCommunityIcons
              name="storefront-outline"
              size={21}
              color={COLORS.primary}
            />

            <Text style={modal.branchName}>
              {b.shopName}
            </Text>

            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color="#94A3B8"
            />
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={modal.cancelButton}
        onPress={() => setBranchModal(false)}
      >
        <Text style={modal.cancelText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  </View>
)}
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },

  keyboardContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  formScroll: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  header: {
    minHeight: 64,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#063D13",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
  },

  headerSaveButton: {
    minWidth: 72,
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  headerSaveButtonDisabled: {
    opacity: 0.75,
  },

  headerSaveText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "900",
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
  },

  headerSubtitle: {
    fontSize: 11,
    color: "#E5F5E8",
    fontWeight: "600",
    maxWidth: 190,
  },

  shopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },

  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 34,
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
  },

  introBlock: {
    marginBottom: 16,
    marginTop: 2,
  },

  pageTitle: {
    color: COLORS.textDark,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.4,
  },

  pageSubtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },

  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 19,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E6F0E9",
    shadowColor: "#174D2B",
    shadowOpacity: 0.045,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  sectionHeadingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 17,
  },

  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#EAF7ED",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },

  sectionHeadingText: {
    flex: 1,
  },

  sectionTitle: {
    color: COLORS.textDark,
    fontSize: 15,
    fontWeight: "800",
  },

  sectionHint: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 3,
  },

  requiredText: {
    color: COLORS.danger,
    fontSize: 10,
    fontWeight: "800",
  },

  requiredMark: {
    color: COLORS.danger,
    fontWeight: "800",
  },

  imagePicker: {
    minHeight: 180,
    borderRadius: 15,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#B9D9C1",
    backgroundColor: "#F7FCF8",
    overflow: "hidden",
  },

  imagePickerFilled: {
    borderStyle: "solid",
    borderColor: "#D9E9DD",
    minHeight: 210,
  },

  imagePlaceholder: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },

  uploadIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: "#E5F5E9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },

  uploadTitle: {
    color: COLORS.textDark,
    fontSize: 14,
    fontWeight: "800",
  },

  uploadHint: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 5,
  },

  uploadFormat: {
    color: "#91A498",
    fontSize: 10,
    marginTop: 7,
  },

  productImage: {
    width: "100%",
    height: 210,
    resizeMode: "cover",
  },

  changePhotoBadge: {
    position: "absolute",
    right: 10,
    bottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "rgba(15,42,29,0.78)",
  },

  changePhotoText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },

  imageActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },

  secondaryAction: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: "#EFF8F1",
    borderWidth: 1,
    borderColor: "#DDEEE1",
  },

  secondaryActionText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },

  fieldLabel: {
    color: "#294536",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 7,
    marginTop: 2,
  },

  input: {
    minHeight: 48,
    backgroundColor: "#F8FBF9",
    borderWidth: 1,
    borderColor: "#E2ECE5",
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: COLORS.textDark,
    fontSize: 14,
    marginBottom: 15,
  },

  descriptionInput: {
    minHeight: 104,
    paddingTop: 12,
  },

  twoColumnRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },

  columnField: {
    flex: 1,
    minWidth: 0,
  },

  inputWithIcon: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: "#E2ECE5",
    borderRadius: 12,
    backgroundColor: "#F8FBF9",
    marginBottom: 14,
  },

  inlineInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    color: COLORS.textDark,
    fontSize: 14,
  },

  helperText: {
    color: "#829589",
    fontSize: 10,
    lineHeight: 15,
    marginTop: -3,
  },

  pickerContainer: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    borderWidth: 1,
    borderColor: "#E2ECE5",
    borderRadius: 12,
    backgroundColor: "#F8FBF9",
    marginBottom: 15,
  },

  picker: {
    flex: 1,
    color: COLORS.textDark,
    height: 52,
  },

  unitOptions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },

  unitOption: {
    flex: 1,
    minHeight: 47,
    paddingHorizontal: 7,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#E2ECE5",
    backgroundColor: "#F8FBF9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  unitOptionSelected: {
    backgroundColor: "#EAF7ED",
    borderColor: "#86C796",
  },

  unitOptionText: {
    color: "#64796C",
    fontSize: 11,
    fontWeight: "700",
  },

  unitOptionTextSelected: {
    color: COLORS.primary,
    fontWeight: "900",
  },

  stockCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E2ECE5",
    padding: 14,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  stockLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 10,
  },

  stockIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },

  stockIconOn: {
    backgroundColor: "#EAF7ED",
  },

  stockIconOff: {
    backgroundColor: "#F0F3F1",
  },

  stockTextWrap: {
    flex: 1,
  },

  stockTitle: {
    color: COLORS.textDark,
    fontSize: 13,
    fontWeight: "800",
  },

  stockSubtitle: {
    color: COLORS.textMuted,
    fontSize: 10,
    marginTop: 4,
    lineHeight: 14,
  },

  bottomNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginVertical: 5,
  },

  bottomNoteText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },

  submitButton: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 13,
    marginBottom: 10,
    elevation: 3,
    shadowColor: "#0C5B1B",
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },

  submitButtonDisabled: {
    opacity: 0.65,
  },

  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
});

const modal = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8,30,17,0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },

  modal: {
    width: "100%",
    maxWidth: 420,
    maxHeight: "75%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 20,
    elevation: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 12,
  },

  iconCircle: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#E8F5EE",
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#173D2B",
  },

  subtitle: {
    fontSize: 12,
    color: "#718078",
    marginTop: 3,
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 15,
    paddingHorizontal: 14,
    backgroundColor: "#F7FAF8",
    borderWidth: 1,
    borderColor: "#E5EDE8",
    borderRadius: 12,
    marginBottom: 10,
  },

  branchName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: "#263B30",
  },

  cancelButton: {
    marginTop: 10,
    backgroundColor: "#F1F5F3",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },

  cancelText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#64748B",
  },
});