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
      const paramShopId = params.shopId as string | undefined;
      const storedShopId = await AsyncStorage.getItem("shopId");
      const finalShopId = paramShopId || storedShopId;

      if (!finalShopId) {
        Alert.alert("Please select a branch");
        router.replace("/common/selectionpage"); // ✅ SAFE
        return;
      }

      if (!isMounted) return;
      setShopId(finalShopId);

      if (paramShopId) {
        await AsyncStorage.setItem("shopId", paramShopId);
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
        Alert.alert("Add failed");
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
    <SafeAreaView style={{ flex: 1 }} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />


{/* HEADER */}
<View
  style={[
    styles.header,
    { paddingTop: insets.top, height: insets.top + 56 },
  ]}
>
  {/* BACK */}
  <TouchableOpacity onPress={() => router.back()}>
    <MaterialCommunityIcons name="arrow-left" size={22} color="#FFF" />
  </TouchableOpacity>
{/* CENTER TITLE */}
{/* HEADER */}
<View style={styles.header}>
  {/* LEFT (optional back button) */}
  <View style={styles.headerLeft} />

  {/* CENTER TITLE */}
  <View style={styles.headerCenter}>
    <Text style={styles.headerTitle}>
      {params.mode === "edit" ? "Edit Product" : "Add Product"} 
    </Text>

    {shopName ? (
      <TouchableOpacity
        style={styles.shopRow}
        onPress={selectbranch}
        activeOpacity={0.7}
      >
        <Text style={styles.headerSubtitle} numberOfLines={1}>
          {shopName}
        </Text>

        {params.mode !== "edit" && (
          <MaterialCommunityIcons
            name="chevron-down"
            size={18}
            color={COLORS.bg}
            style={{ marginLeft: 4 }}
          />
        )}
      </TouchableOpacity>
    ) : null}
  </View>

  {/* ACTIONS (SAVE / UPDATE) */}
  <View style={styles.headerActions}>
    <TouchableOpacity onPress={submit} disabled={loading}>
      {loading ? (
        <ActivityIndicator color={COLORS.bg} />
      ) : (
        <Text style={styles.headerSave}>
          {params.mode === "edit" ? "UPDATE" : "SAVE"}
        </Text>
      )}
    </TouchableOpacity>
  </View>
</View>


</View>


      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* IMAGE */}
        <View style={styles.imageCard}>
          <TouchableOpacity onPress={() => pickImage(false)} style={styles.imageBox}>
            {image ? (
  <Image source={{ uri: image }} style={styles.image} />
) : (
  <Text>Add product image</Text>
)}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => pickImage(true)}>
            <Text style={styles.camera}>📷 Use Camera</Text>
          </TouchableOpacity>
        </View>

        {/* FORM */}
        <View style={styles.card}>
          <TextInput style={styles.input} placeholder="Name" value={name} onChangeText={setName} />
          <TextInput style={styles.input} placeholder="Description" value={desc} onChangeText={setDesc} />

          <View style={styles.row}>
            <TextInput style={[styles.input, styles.half]} placeholder="Qty" value={quantity} onChangeText={setQuantity} />
            <TextInput style={[styles.input, styles.half]} placeholder="Price" value={price} onChangeText={setPrice} />
          </View>

          <View style={styles.row}>
            <TextInput style={[styles.input, styles.half]} placeholder="Discount %" value={discount} onChangeText={setDiscount} />
            <TextInput style={[styles.input, styles.half]} placeholder="Min Qty(in gms/pcs)" value={minQty} onChangeText={setMinQty} />
          </View>
        </View>

        <View style={styles.card}>
          <Picker selectedValue={category} onValueChange={setCategory}>
            <Picker.Item label="Select Category" value="" />
            {CATEGORIES.map(c => (
              <Picker.Item key={c.id} label={c.name} value={c.id} />
            ))}
          </Picker>

          <Picker selectedValue={unit} onValueChange={setUnit}>
            <Picker.Item label="Select Unit" value="" />
            {UNITS.map(u => (
              <Picker.Item key={u} label={u.toUpperCase()} value={u} />
            ))}
          </Picker>
        </View>

        <View style={styles.stockCard}>
          <Text>Available</Text>
          <Switch value={inStock} onValueChange={setInStock} />
        </View>
      </ScrollView>

      {/* BRANCH MODAL */}
      {branchModal && (
        <View style={modal.overlay}>
          <View style={modal.modal}>
            <Text style={modal.title}>Select Branch</Text>

            <ScrollView>
              {branches.map(b => (
                <TouchableOpacity
                  key={b.id}
                  style={modal.item}
                  onPress={() => onBranchSelect(b)}
                >
                  <MaterialCommunityIcons name="storefront" size={18} color={COLORS.primary} />
                  <Text>{b.shopName}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={() => setBranchModal(false)}>
              <Text style={{ color: COLORS.danger, marginTop: 10 }}>CANCEL</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
 header: {
  backgroundColor: COLORS.primary,
  paddingHorizontal: 16,
  flexDirection: "row",
  alignItems: "center",
},

headerCenter: {
  flex: 1,
  alignItems: "center",
},

headerActions: {
  flexDirection: "row",
  alignItems: "center",
  gap: 12,
},

headerTitle: {
  color: "#FFF",
  fontSize: 16,
  fontWeight: "800",
},

headerSubtitle: {
  fontSize: 12,
  color: "#E5E7EB",
  fontWeight: "600",
  marginTop: 2,
},

headerSave: {
  color: "#FFF",
  fontWeight: "800",
},

  addBranchBtn: {
    backgroundColor: "#FFF",
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  container: {
    padding: 16,
    paddingBottom: 160,
    flexGrow: 1,
  },
  imageCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  imageBox: { height: 120, justifyContent: "center", alignItems: "center" },
  image: { width: "100%", height: "100%", borderRadius: 14 },
  camera: { textAlign: "center", color: COLORS.primary, marginTop: 8 },
  card: { backgroundColor: "#FFF", borderRadius: 14, padding: 14, marginBottom: 16 },
  input: { backgroundColor: "#F9FAFB", padding: 12, borderRadius: 10, marginBottom: 10 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  stockCard: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 10,
    alignItems:"center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  shopRow: {
  flexDirection: "row",
  alignItems: "center",
  marginTop: 2,
},



});

const modal = StyleSheet.create({
  overlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modal: {
    width: "85%",
    maxHeight: "70%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: "800", marginBottom: 10 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
  },
 

});
