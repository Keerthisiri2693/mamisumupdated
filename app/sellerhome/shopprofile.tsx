import React, { useEffect, useRef, useState,useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Switch,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  Modal,
  Animated,
  TextInput,
  Pressable,BackHandler
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaView,useSafeAreaInsets} from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams,useFocusEffect } from "expo-router";
import * as ImageManipulator from "expo-image-manipulator";
import { StatusBar } from "expo-status-bar";



/* ================= COLORS ================= */
const compressImage = async (uri: string) => {
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [
      { resize: { width: 1024 } }, // 👈 resize (key compression)
    ],
    {
      compress: 0.6,               // 👈 JPEG quality (0–1)
      format: ImageManipulator.SaveFormat.JPEG,
    }
  );

  return result.uri;
};
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  warning: "#F59E0B",
  success: "#22C55E",
  danger: "#DC2626",
  border: "#D1E7DD",
};



const INDIA_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];
const API_BASE_URL = "https://api.mamisum.com";

// Convert backend-relative image paths (for example: images/shop_images/abc.webp)
// into absolute URLs while leaving local picker URIs and full URLs unchanged.
const resolveImageUri = (value?: string | null): string | null => {
  if (!value || typeof value !== "string") return null;
  const uri = value.trim();
  if (!uri) return null;
  if (/^(https?:|file:|content:|data:|blob:)/i.test(uri)) return uri;
  return `${API_BASE_URL}/${uri.replace(/^\/+/, "")}`;
};

/* ================= FLOATING INPUT ================= */

const FloatingInput = ({
  label,
  value,
  onChange,
  editable = true,
  error,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  editable?: boolean;
  error?: string;
}) => {
  const animated = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animated, {
      toValue: value ? 1 : 0,
      duration: 150,
      useNativeDriver: false,
    }).start();
  }, [value]);

 

  return (
    <View style={{ marginBottom: 14 }}>
      <View style={[styles.field, error && { borderColor: COLORS.danger }]}>
        <Animated.Text
          style={[
            styles.floatingLabel,
            {
              top: animated.interpolate({
                inputRange: [0, 1],
                outputRange: [18, -6],
              }),
              fontSize: animated.interpolate({
                inputRange: [0, 1],
                outputRange: [14, 11],
              }),
            },
          ]}
        >
          {label}
        </Animated.Text>

        <TextInput
          value={value}
          editable={editable}
          onChangeText={onChange}
          style={styles.input}
        />
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
};

/* ================= SCREEN ================= */

export default function ShopProfile() {
  const router = useRouter();
  const { shopId } = useLocalSearchParams(); // 🔥 EDIT MODE
  const insets = useSafeAreaInsets();
  const isDirty = false; // 🔐 prevents crash (can improve later)
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  /* ---------- FORM ---------- */
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");

  const [address, setAddress] = useState("");
  const [showStateModal, setShowStateModal] = useState(false);

  const [city, setCity] = useState("");
  const [state, setState] = useState("");
 
  const [shopOpen, setShopOpen] = useState(true);
  const [categories, setCategories] = useState<string[]>([]);
  const [shopImage, setShopImage] = useState<string | null>(null);
  const [docImage, setDocImage] = useState<string | null>(null);
  const [paidSubscription, setPaidSubscription] = useState(false);
  const [acceptsPreOrders, setAcceptsPreOrders] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [subscriptionDate, setSubscriptionDate] = useState<Date | null>(null);
  const [openTime, setOpenTime] = useState("");
  const [closeTime, setCloseTime] = useState("");
  const [timeType, setTimeType] = useState<"open" | "close">("open");
  const [showTimeSheet, setShowTimeSheet] = useState(false);
  const [timePickerOpen, setTimePickerOpen] = useState(false);

  const openTimePicker = (type: "open" | "close") => {
    if (timePickerOpen) return;
    setTimePickerOpen(true);
    setTimeType(type);
    setShowTimeSheet(true);
  };
  const [errors, setErrors] = useState<any>({});
  const { editMode } = useLocalSearchParams();
  const isEditMode = editMode === "true";
  const [branches, setBranches] = useState<any[]>([]);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);



  /* ---------- TIME ---------- */
 

  const CATEGORY_LIST = ["Chicken", "Mutton", "Beef", "Fish", "Pork"];

  /* ---------- SESSION ---------- */
useEffect(() => {
  if (token && isEditMode) {
    checkShopAndBranches(token);
  }
}, [token, isEditMode]);

 useFocusEffect(
  useCallback(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      router.replace("/sellerhome/shopsetting");
      return true; // block default behavior
    };

    const sub = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => sub.remove();
  }, [router])
);

useEffect(() => {
  (async () => {
    const t = await AsyncStorage.getItem("token");
    if (!t) return router.replace("/common/selectionpage");
    setToken(t);
  })();
}, []);

useEffect(() => {
  if (!city || state) return;

  const map: Record<string, string> = {
    chennai: "Tamil Nadu",
    madurai: "Tamil Nadu",
    coimbatore: "Tamil Nadu",
    trichy: "Tamil Nadu",
    salem: "Tamil Nadu",
    bengaluru: "Karnataka",
    bangalore: "Karnataka",
    kochi: "Kerala",
    trivandrum: "Kerala",
    hyderabad: "Telangana",
    mumbai: "Maharashtra",
    pune: "Maharashtra",
    delhi: "Delhi",
    kolkata: "West Bengal",
  };

  const c = city.toLowerCase();

  Object.keys(map).forEach(key => {
    if (c.includes(key)) {
      setState(map[key]);
    }
  });
}, [city]);


const checkShopAndBranches = async (t: string) => {
  try {
    setLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/my-profile`,
      { headers: { Authorization: `Bearer ${t}` } }
    );

    if (!res.ok) {
      throw new Error("Failed to fetch profile");
    }

    const data = await res.json();

    // ✅ CASE 1: Backend returns branch list
    if (Array.isArray(data) && data.length > 0) {
      const normalized = data.map((b: any, index: number) => ({
        id: b.id || b._id || `branch-${index}`,
        name: b.ShopName || b.shopName || "Unnamed Branch",
        city: b.ShopCity || b.shopCity || "",
      }));

      setBranches(normalized);
      setShowBranchModal(true);
      return;
    }

    // ✅ CASE 2: Backend returns single shop
    populateShop(data);
  } catch (error) {
    Alert.alert("Error", "Failed to load shop profile");
  } finally {
    setLoading(false);
  }
};





const loadBranchShop = async (t: string, branchId: string) => {
  try {
    setLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/${branchId}`,
      { headers: { Authorization: `Bearer ${t}` } }
    );

    if (!res.ok) {
      throw new Error("Failed to load branch");
    }

    const response = await res.json();

    // ✅ HANDLE ALL BACKEND SHAPES
    let shopData = response;

    if (Array.isArray(response)) {
      shopData = response[0];
    } else if (response?.data) {
      shopData = response.data;
    }

    if (!shopData) {
      Alert.alert("Error", "Invalid branch data");
      return;
    }

    populateShop(shopData);
  } catch (err) {
    Alert.alert("Error", "Failed to load branch");
  } finally {
    setLoading(false);
  }
};
const normalizeCategories = (raw: any): string[] => {
  if (!raw) return [];

  // already array
  if (Array.isArray(raw)) {
    return raw.map(c => c.toLowerCase());
  }

  // JSON string
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(c => c.toLowerCase());
      }
    } catch {}
  }

  return [];
};


const populateShop = (raw: any) => {
  // 🔐 unwrap response safely
  let s = raw;

  if (Array.isArray(raw)) {
    s = raw[0];
  } else if (raw?.data) {
    s = raw.data;
  }

  if (!s) return;

  setShopName(s.ShopName || s.shopName || "");
  setOwnerName(s.OwnerName || s.ownerName || "");
  setMobile(s.MobileNo || s.mobileNo || s.mobile || "");
  setEmail(s.EmailId || s.emailId || s.email || "");

  setAddress(s.ShopAddress || s.shopAddress || "");
  setCity(s.ShopCity || s.shopCity || "");
  setState(s.ShopState || s.shopState || "");

  setOpenTime(s.ShopOpenTime || s.shopOpenTime || "");
  setCloseTime(s.ShopCloseTime || s.shopCloseTime || "");
  setShopOpen(Boolean(s.ShopOpenClose ?? s.shopOpenClose));
  setAcceptsPreOrders(Boolean(s.AcceptsPreOrders ?? s.acceptsPreOrders));

  /* ✅ CATEGORY NORMALIZATION (FIXED) */
  let rawCategories: any[] = [];
  const categorySource = s.ShopCategory ?? s.shopCategory;

  if (Array.isArray(categorySource)) {
    rawCategories = categorySource;
  } else if (typeof categorySource === "string") {
    try {
      rawCategories = JSON.parse(categorySource);
    } catch {
      rawCategories = [];
    }
  }

  setCategories(normalizeCategories(rawCategories));

  setShopImage(resolveImageUri(s.ShopImage || s.shopImage));
  setDocImage(resolveImageUri(s.DocumentImage || s.documentImage));
};




  /* ---------- LOAD SHOP (EDIT MODE) ---------- */
 const loadShop = async (t: string, id: string) => {
  try {
    setLoading(true);
    const res = await fetch(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
      headers: { Authorization: `Bearer ${t}` },
    });
    const s = await res.json();

    setShopName(s.ShopName ?? "");
    setOwnerName(s.OwnerName ?? "");
    setMobile(s.MobileNo ?? "");
    setEmail(s.EmailId ?? "");
    setAddress(s.ShopAddress ?? "");
    setCity(s.ShopCity ?? "");
    setState(s.ShopState ?? "");
    setOpenTime(s.ShopOpenTime ?? "");
    setCloseTime(s.ShopCloseTime ?? "");
    setShopOpen(Boolean(s.ShopOpenClose));
    setAcceptsPreOrders(Boolean(s.AcceptsPreOrders));
    setCategories(JSON.parse(s.ShopCategory || "[]"));
    setShopImage(resolveImageUri(s.ShopImage));
    setDocImage(resolveImageUri(s.DocumentImage));
  } catch {
    Alert.alert("Error", "Failed to load shop");
  } finally {
    setLoading(false);
  }
};


  /* ---------- IMAGE PICKERS ---------- */
const pickImage = async () => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== "granted") {
    Alert.alert("Permission required", "Please allow gallery access");
    return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: true,
  });

  if (!result.canceled && result.assets?.length) {
    const compressedUri = await compressImage(result.assets[0].uri);
    setShopImage(compressedUri); // ✅ COMPRESSED
  }
};

const pickDocument = async () => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== "granted") {
    Alert.alert("Permission required", "Allow gallery access");
    return;
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    allowsEditing: true,
  });

  if (!result.canceled && result.assets?.length) {
    const compressedUri = await compressImage(result.assets[0].uri);
    setDocImage(compressedUri); // ✅ COMPRESSED
  }
};



  const removeImage = (type: "shop" | "doc") => {
    type === "shop" ? setShopImage(null) : setDocImage(null);
  };

  /* ---------- VALIDATION ---------- */
  const validate = () => {
    const e: any = {};
    if (!shopName) e.shopName = "Shop name required";
    if (!ownerName) e.ownerName = "Owner name required";
    if (!mobile) e.mobile = "Mobile required";
    if (!email) e.email = "Email required";

    if (!address) e.address = "Address required";
    if (!city) e.city = "City required";
    if (!openTime) e.openTime = "Opening time required";
    if (!closeTime) e.closeTime = "Closing time required";
    if (!categories.length) e.categories = "Select at least one category";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  /* ---------- SAVE ---------- */
  const saveProfile = async () => {
    if (!validate() || !token) return;

    try {
      setLoading(true);
      const geo = await Location.geocodeAsync(`${address}, ${city}`);
      if (!geo.length) throw new Error("Invalid address");

      
const getCurrentDateAndTime = () => {
  return new Date().toISOString(); 
};


      const form = new FormData();
      form.append("ShopName", shopName);
      form.append("OwnerName", ownerName);
      form.append("MobileNo", mobile);
      form.append("EmailId", email);
      form.append("ShopAddress", address);
      form.append("ShopCity", city);
      form.append("ShopState", state);
      form.append("ShopDate", getCurrentDateAndTime());

      form.append("ShopOpenTime", openTime);
      form.append("ShopCloseTime", closeTime);
      form.append("ShopOpenClose", String(shopOpen));
      form.append("Latitude", String(geo[0].latitude));
      form.append("Longitude", String(geo[0].longitude));
      form.append("ShopCategory", JSON.stringify(categories));

      if (paidSubscription && subscriptionDate) {
  form.append(
    "SubscriptionStartDate",
    subscriptionDate.toISOString()
  );
}

      form.append("PaidSubscription", String(paidSubscription));
      form.append("AcceptsPreOrders", String(acceptsPreOrders));

     
      form.append("SubscriptionPlan", "Free");

      if (shopImage)
        form.append("ShopImage", {
          uri: shopImage,
          name: "shop.jpg",
          type: "image/jpeg",
        } as any);

      if (docImage)
        form.append("DocumentImage", {
          uri: docImage,
          name: "document.jpg",
          type: "image/jpeg",
        } as any);

      const url = shopId
        ? `${API_BASE_URL}/api/Shop/update/${shopId}`
        : `${API_BASE_URL}/api/ShopProfile`;

      const res = await fetch(url, {
        method: shopId ? "PUT" : "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      if (!res.ok) {
        const err = await res.text();
        throw new Error(err);
      }

   Alert.alert(
  "Success",
  shopId ? "Shop updated" : "Shop created",
  [
    {
      text: "OK",
      onPress: async () => {
       const role = await AsyncStorage.getItem("role");




          const activityName = await AsyncStorage.getItem("ActivityName");

          /* ✅ ACTIVITY-BASED REDIRECTION (TOP PRIORITY) */
          if (activityName === "AddBranchShopBranchDetailsActivity") {
            // clear activity after use (VERY IMPORTANT)
            await AsyncStorage.removeItem("ActivityName");

            router.replace("/sellerhome/branchdetails"); // ✅ branch details page
            return;
          }
if (role?.toLowerCase().includes("seller")) {
  router.replace("/sellerhome/sellerhome");
} else {
  router.replace("/sellerhome/shopsetting");
}
      },
    },
  ]
);

    } catch (e: any) {
      Alert.alert("Error", e.message || "Save failed");
      console.log(e.message);
    } finally {
      setLoading(false);
    }
  };
const updateShop = async () => {
  if (!validate() || !token || !selectedBranchId) {
    Alert.alert("Error", "Branch not selected");
    return;
  }

  try {
    setLoading(true);

    const geo = await Location.geocodeAsync(`${address}, ${city}`);
    if (!geo.length) throw new Error("Invalid address");

    const form = new FormData();
    form.append("ShopName", shopName);
    form.append("OwnerName", ownerName);
    form.append("MobileNo", mobile);
    form.append("EmailId", email);
    form.append("ShopAddress", address);
    form.append("ShopCity", city);
    form.append("ShopState", state);
    form.append("ShopOpenTime", openTime);
    form.append("ShopCloseTime", closeTime);
    form.append("ShopOpenClose", String(shopOpen));
    form.append("Latitude", String(geo[0].latitude));
    form.append("Longitude", String(geo[0].longitude));
    form.append("ShopCategory", JSON.stringify(categories));
    form.append("PaidSubscription", String(paidSubscription));
    form.append("AcceptsPreOrders", String(acceptsPreOrders));

    if (shopImage)
      form.append("ShopImage", {
        uri: shopImage,
        name: "shop.jpg",
        type: "image/jpeg",
      } as any);

    if (docImage)
      form.append("DocumentImage", {
        uri: docImage,
        name: "document.jpg",
        type: "image/jpeg",
      } as any);

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/${selectedBranchId}`,
      {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      }
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error(err);
    }

    Alert.alert("Success", "Shop updated successfully");
    router.back();
  } catch (e: any) {
    Alert.alert("Error", e.message || "Update failed");
  } finally {
    setLoading(false);
  }
};
 const handleBack = () => {
    if (!isDirty) {
      router.back();
      return;
    }

    Alert.alert(
      "Discard changes?",
      "You have unsaved changes.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: () => router.back(),
        },
      ]
    );
  };

  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
    
      <StatusBar style="light" backgroundColor={COLORS.primary} />

 <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
  <TouchableOpacity onPress={handleBack} style={styles.headerBack} activeOpacity={0.8}>
    <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
  </TouchableOpacity>
  <View style={styles.headerCenter}>
    <Text style={styles.headerEyebrow}>MAMISUM • SHOP MANAGEMENT</Text>
    <Text style={styles.headerTitle}>{isEditMode ? "Edit Shop Profile" : "Create Shop Profile"}</Text>
    <Text style={styles.headerSubtitle}>Manage your store information</Text>
  </View>
  <View style={styles.headerRight}>
    <MaterialCommunityIcons name="storefront-outline" size={21} color="#D8F3DF" />
  </View>
</View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.container}
          >
            <View style={styles.introCard}>
              <View style={styles.introIcon}>
                <MaterialCommunityIcons name="store-edit-outline" size={22} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.introTitle}>Your business profile</Text>
                <Text style={styles.introSubtitle}>Keep your shop details and customer-facing information up to date.</Text>
              </View>
            </View>
           
{/* SHOP IMAGE */}
<View style={styles.imageCard}>
<Pressable
  android_ripple={{ color: "#E5E7EB" }}
  onPress={pickImage}
  style={styles.avatarWrap}
>
  <Image
    source={
      shopImage
        ? { uri: shopImage }
        : require("../../assets/images/account_icon.jpg")
    }
    style={styles.avatar}
  />
  <View style={styles.cameraBadge}>
    <MaterialCommunityIcons name="camera" size={17} color="#FFFFFF" />
  </View>

  {shopImage && (
    <TouchableOpacity
      style={styles.removeBtn}
      onPress={() => removeImage("shop")}
      activeOpacity={0.7}
    >
      <MaterialCommunityIcons name="close" color="#FFF" size={14} />
    </TouchableOpacity>
  )}
</Pressable>
<Text style={styles.imageTitle}>Shop Profile Photo</Text>
<Text style={styles.imageHint}>Tap the photo to upload or change your shop image</Text>
</View>


{/* DOCUMENT */}
<Pressable
  android_ripple={{ color: "#E5E7EB" }}
  style={styles.documentBox}
  onPress={pickDocument}
>
  {docImage ? (
    <>
      <Image
        source={{ uri: docImage }}
        style={styles.documentPreview}
      />

      <View style={{ flex: 1 }}>
        <Text style={styles.documentText}>Document selected</Text>
        <Text style={styles.documentSub}>Tap to replace</Text>
      </View>

      <TouchableOpacity
        style={styles.removeBtn}
        onPress={() => setDocImage(null)}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons name="close" color="#FFF" size={14} />
      </TouchableOpacity>
    </>
  ) : (
    <>
      <MaterialCommunityIcons
        name="file-document-outline"
        size={26}
        color={COLORS.primary}
      />
      <Text style={styles.documentText}>Upload Shop Document</Text>
    </>
  )}
</Pressable>


            <View style={styles.formSection}>
              <View style={styles.sectionHeadingRow}>
                <View style={styles.sectionIcon}>
                  <MaterialCommunityIcons name="storefront-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Basic Information</Text>
                  <Text style={styles.sectionHint}>Shop name and contact details</Text>
                </View>
              </View>
              <FloatingInput label="Shop Name" value={shopName} onChange={setShopName} error={errors.shopName} />
              <FloatingInput label="Owner Name" value={ownerName} onChange={setOwnerName} error={errors.ownerName} />
              <FloatingInput label="Mobile" value={mobile} onChange={setMobile} error={errors.mobile} />
              <FloatingInput label="Email" value={email} onChange={setEmail} error={errors.email} />
            </View>

            <View style={styles.formSection}>
              <View style={styles.sectionHeadingRow}>
                <View style={styles.sectionIcon}>
                  <MaterialCommunityIcons name="map-marker-radius-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Shop Location</Text>
                  <Text style={styles.sectionHint}>Where customers can find your shop</Text>
                </View>
              </View>
              <FloatingInput label="Address" value={address} onChange={setAddress} error={errors.address} />
              <FloatingInput label="City" value={city} onChange={setCity} error={errors.city} />
              <Pressable onPress={() => setShowStateModal(true)}>
                <View pointerEvents="none">
                  <FloatingInput label="State" value={state} />
                </View>
              </Pressable>
            </View>

            <View style={styles.formSection}>
              <View style={styles.sectionHeadingRow}>
                <View style={styles.sectionIcon}>
                  <MaterialCommunityIcons name="clock-time-four-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Business Hours</Text>
                  <Text style={styles.sectionHint}>Set your daily opening and closing time</Text>
                </View>
              </View>
              <View style={styles.timeFieldsRow}>
                <View style={{ flex: 1, position: "relative" }}>
                  <FloatingInput label="Opening Time" value={openTime} editable={false} />
                  <Pressable style={StyleSheet.absoluteFill} onPress={() => openTimePicker("open")} />
                </View>
                <View style={{ flex: 1 }}>
                  <Pressable onPress={() => openTimePicker("close")}>
                    <View pointerEvents="none">
                      <FloatingInput label="Closing Time" value={closeTime} editable={false} />
                    </View>
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.formSection}>
              <View style={styles.sectionHeadingRow}>
                <View style={styles.sectionIcon}>
                  <MaterialCommunityIcons name="shape-outline" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Shop Categories</Text>
                  <Text style={styles.sectionHint}>Choose the products your shop offers</Text>
                </View>
              </View>
        {/* CATEGORIES */}
<Text style={styles.sectionTitle}>Categories</Text>

<View style={styles.chips}>
  {CATEGORY_LIST.map(c => {
    const key = c.toLowerCase(); // ✅ normalize
    const active = categories.includes(key);

    return (
      <Pressable
        key={c}
        android_ripple={{ color: "#C7EBDD" }}
        style={[styles.chip, active && styles.chipActive]}
        onPress={() =>
          setCategories(prev =>
            active
              ? prev.filter(x => x !== key)
              : [...prev, key]
          )
        }
      >
        <Text style={[styles.chipText, active && styles.chipTextActive]}>
          {c}
        </Text>
      </Pressable>
    );
  })}
</View>

{errors.categories && (
  <Text style={styles.error}>{errors.categories}</Text>
)}
            </View>

            <View style={styles.formSection}>
              <View style={styles.sectionHeadingRow}>
                <View style={styles.sectionIcon}>
                  <MaterialCommunityIcons name="tune-variant" size={18} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Shop Preferences</Text>
                  <Text style={styles.sectionHint}>Manage subscription and order options</Text>
                </View>
              </View>


            {/* subscription*/}
           

      {/* Paid Subscription Switch */}

      <View style={styles.row}>
        <Text style={styles.label}>Paid Subscription</Text>
        <Switch
          value={paidSubscription}
          onValueChange={(value) => {
            setPaidSubscription(value);
            if (!value) {
              setSubscriptionDate(null); // reset when off
            }
          }}
        />
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Accept Pre-Orders</Text>
        <Switch
          value={acceptsPreOrders}
          onValueChange={(value) => setAcceptsPreOrders(value)}
        />
      </View>

      {/* Subscription Date (ONLY IF SWITCH ON) */}
      {paidSubscription && (
        <View style={styles.dateContainer}>
          <Text style={styles.label}>Subscription Start Date</Text>

          <TouchableOpacity
            style={styles.dateBox}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.dateText}>
              {subscriptionDate
                ? subscriptionDate.toDateString()
                : "Select date"}
            </Text>
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={subscriptionDate || new Date()}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) {
                  setSubscriptionDate(selectedDate);
                }
              }}
            />
          )}
        </View>
      )}
            </View>
               {/* SAVE */}
          <Pressable android_ripple={{ color: "#0E6B2A" }} style={styles.saveBtn} onPress={isEditMode ? updateShop : saveProfile} disabled={loading}>
                 {loading ? ( <ActivityIndicator color="#FFF" />  ) : (
            <Text style={styles.saveText}> {isEditMode ? "Update Shop" : "Save Shop"} </Text> )}
          </Pressable>


          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* TIME PICKER */}
   {Platform.OS === "ios" && (
  <Modal visible={showTimeSheet} transparent animationType="slide">
    <View style={styles.sheetOverlay}>
      <View style={styles.sheet}>
        <DateTimePicker
          value={new Date()}
          mode="time"
          display="spinner"
          onChange={(event, date) => {
            if (!date) return;

            const h = date.getHours() % 12 || 12;
            const m = String(date.getMinutes()).padStart(2, "0");
            const t = `${h}:${m} ${date.getHours() >= 12 ? "PM" : "AM"}`;

            timeType === "open"
              ? setOpenTime(t)
              : setCloseTime(t);
          }}
        />

        {/* ✅ ONE DONE BUTTON */}
        <Pressable
          style={styles.sheetBtn}
          onPress={() => {
            setShowTimeSheet(false);
            setTimePickerOpen(false);
          }}
        >
          <Text style={{ color: COLORS.primary, fontWeight: "700" }}>
            Done
          </Text>
        </Pressable>
      </View>
    </View>
  </Modal>
)}


{Platform.OS === "android" && showTimeSheet && (
  <DateTimePicker
    value={new Date()}
    mode="time"
    display="default"
    onChange={(event, date) => {
      setShowTimeSheet(false);
      setTimePickerOpen(false);

      if (event.type === "dismissed" || !date) return;

      const h = date.getHours() % 12 || 12;
      const m = String(date.getMinutes()).padStart(2, "0");
      const t = `${h}:${m} ${date.getHours() >= 12 ? "PM" : "AM"}`;

      timeType === "open"
        ? setOpenTime(t)
        : setCloseTime(t);
    }}
  />
)}




 <Modal
  visible={showBranchModal}
  transparent
  animationType="fade"
>
  <View style={styles.branchOverlay}>
    <View style={styles.branchModal}>
      <Text style={styles.branchTitle}>Select Branch</Text>
<ScrollView>
  {branches.map((branch) => (
    <Pressable
      key={branch.id}
      style={styles.branchItem}
      onPress={() => {
        setSelectedBranchId(branch.id);
        setShowBranchModal(false);

        if (token) {
          console.log(branch.id);
          loadBranchShop(token, branch.id);
        }
      }}
    >
      <Text style={styles.branchName}>{branch.name}</Text>
      <Text style={styles.branchCity}>{branch.city}</Text>
    </Pressable>
  ))}
</ScrollView>


      <Pressable
        style={styles.branchCancel}
        onPress={() => {
          setShowBranchModal(false);
          router.back();
        }}
      >
        <Text style={{ color: COLORS.danger }}>Cancel</Text>
      </Pressable>
    </View>
  </View>
</Modal>
<Modal visible={showStateModal} transparent animationType="slide">
  <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)" }}>
    <View style={{
      backgroundColor: "#fff",
      marginTop: "auto",
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: "60%",
      padding: 16,
    }}>
      <Text style={{ fontSize: 18, fontWeight: "800", marginBottom: 12 }}>
        Select State
      </Text>

      <ScrollView>
        {INDIA_STATES.map(s => (
          <Pressable
            key={s}
            style={{ paddingVertical: 12 }}
            onPress={() => {
              setState(s);
              setShowStateModal(false);
            }}
          >
            <Text
              style={{
                fontSize: 15,
                fontWeight: state === s ? "700" : "400",
                color: state === s ? COLORS.primary : "#000",
              }}
            >
              {s}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  </View>
</Modal>

    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3F8F4" },
  container: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 42 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.textDark, marginBottom: 16 },

  header: {
    backgroundColor: "#0B5D20", paddingHorizontal: 17, paddingBottom: 18,
    flexDirection: "row", alignItems: "center", gap: 12,
    borderBottomLeftRadius: 22, borderBottomRightRadius: 22,
  },
  headerBack: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center", justifyContent: "center",
  },
  headerCenter: { flex: 1, alignItems: "flex-start" },
  headerEyebrow: { color: "#BCE4C5", fontSize: 9, fontWeight: "800", letterSpacing: 1.15 },
  headerTitle: { color: "#FFFFFF", fontSize: 20, fontWeight: "900", marginTop: 3 },
  headerSubtitle: { color: "#D7EBDD", fontSize: 11, marginTop: 2 },
  headerRight: {
    width: 40, height: 40, borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center", justifyContent: "center",
  },

  introCard: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: "#E8F4EA", borderRadius: 17, padding: 14,
    marginBottom: 15, borderWidth: 1, borderColor: "#D7EBDD",
  },
  introIcon: {
    width: 42, height: 42, borderRadius: 13, backgroundColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
  },
  introTitle: { color: "#123B22", fontSize: 14, fontWeight: "900" },
  introSubtitle: { color: "#63806C", fontSize: 11, lineHeight: 16, marginTop: 3 },

  imageCard: {
    alignItems: "center", backgroundColor: "#FFFFFF", borderRadius: 19,
    paddingVertical: 18, paddingHorizontal: 14, marginBottom: 15,
    borderWidth: 1, borderColor: "#E2EDE5",
  },
  avatarWrap: { alignSelf: "center", marginBottom: 9, position: "relative" },
  avatar: {
    width: 108, height: 108, borderRadius: 34,
    borderWidth: 3, borderColor: "#E0F0E4", backgroundColor: "#EDF4EF",
  },
  cameraBadge: {
    position: "absolute", right: -3, bottom: -3, width: 34, height: 34,
    borderRadius: 12, backgroundColor: COLORS.primary, borderWidth: 3,
    borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center",
  },
  imageTitle: { color: COLORS.textDark, fontSize: 14, fontWeight: "800", marginTop: 2 },
  imageHint: { color: COLORS.textMuted, fontSize: 11, textAlign: "center", marginTop: 4 },
  removeBtn: {
    position: "absolute", top: -5, right: -5, backgroundColor: COLORS.danger,
    borderRadius: 12, padding: 5, zIndex: 2,
  },

  formSection: {
    backgroundColor: "#FFFFFF", borderRadius: 19, padding: 15,
    marginBottom: 14, borderWidth: 1, borderColor: "#E4EDE6",
  },
  sectionHeadingRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  sectionIcon: {
    width: 38, height: 38, borderRadius: 12, backgroundColor: "#EAF5EC",
    alignItems: "center", justifyContent: "center",
  },
  sectionTitle: { color: "#173B25", fontSize: 14, fontWeight: "900", marginBottom: 2 },
  sectionHint: { color: "#829589", fontSize: 10, fontWeight: "500" },
  timeFieldsRow: { flexDirection: "row", gap: 10 },

  field: {
    backgroundColor: "#FBFDFC", borderRadius: 13, borderWidth: 1,
    borderColor: "#DCE9DF", paddingHorizontal: 14, paddingTop: 18,
  },
  floatingLabel: {
    position: "absolute", left: 14, backgroundColor: "#FBFDFC",
    paddingHorizontal: 4, color: "#789080",
  },
  input: { height: 44, color: COLORS.textDark, fontSize: 14 },
  error: { color: COLORS.danger, fontSize: 11, marginTop: 4, fontWeight: "600" },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: 9 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 13,
    backgroundColor: "#F4F8F5", borderWidth: 1, borderColor: "#DCE9DF",
  },
  chipActive: { backgroundColor: "#128321", borderColor: "#128321" },
  chipText: { color: "#355442", fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#FFFFFF", fontWeight: "800" },

  documentPreview: { width: 50, height: 50, borderRadius: 10, marginRight: 12 },
  documentSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  documentText: { fontSize: 13, fontWeight: "800", color: COLORS.textDark },
  documentBox: {
    flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: "#FFFFFF",
    padding: 15, borderRadius: 16, borderWidth: 1, borderColor: "#DCE9DF", marginBottom: 15,
  },

  saveBtn: {
    backgroundColor: "#128321", paddingVertical: 16, paddingHorizontal: 18,
    borderRadius: 15, alignItems: "center", justifyContent: "center",
    marginTop: 3, marginBottom: 10, shadowColor: "#0B5D20",
    shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.16,
    shadowRadius: 9, elevation: 3,
  },
  saveText: { color: "#FFFFFF", fontWeight: "900", fontSize: 15, letterSpacing: 0.2 },

  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.42)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: "#FFFFFF", padding: 18,
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
  },
  sheetBtn: {
    alignItems: "center", paddingVertical: 13, backgroundColor: "#EAF5EC",
    borderRadius: 12, marginTop: 8,
  },

  row: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: "#EDF2EE",
  },
  label: { fontSize: 13, fontWeight: "800", color: "#244431" },
  dateContainer: { marginTop: 12 },
  dateBox: {
    borderWidth: 1, borderColor: "#DCE9DF", borderRadius: 13,
    padding: 14, marginTop: 8, backgroundColor: "#FBFDFC",
  },
  dateText: { fontSize: 13, color: "#244431", fontWeight: "600" },

  branchOverlay: {
    flex: 1, backgroundColor: "rgba(5,25,12,0.55)",
    justifyContent: "center", alignItems: "center", padding: 22,
  },
  branchModal: {
    width: "100%", maxHeight: "70%", backgroundColor: "#FFFFFF",
    borderRadius: 22, padding: 18,
  },
  branchTitle: { color: "#153B23", fontSize: 18, fontWeight: "900", marginBottom: 12 },
  branchItem: {
    padding: 15, borderRadius: 13, marginBottom: 8,
    backgroundColor: "#F5F9F6", borderWidth: 1, borderColor: "#E5EEE7",
  },
  branchName: { color: "#173B25", fontSize: 14, fontWeight: "800" },
  branchCity: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  branchCancel: {
    alignItems: "center", paddingVertical: 12, marginTop: 5,
    backgroundColor: "#FFF1F0", borderRadius: 12,
  },
});
