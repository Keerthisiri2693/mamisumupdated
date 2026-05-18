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
const { ActivityName } = useLocalSearchParams();


const API_BASE_URL = "https://api.mamisum.com";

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

  setShopImage(s.ShopImage || s.shopImage || null);
  setDocImage(s.DocumentImage || s.documentImage || null);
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
    setShopImage(s.ShopImage || null);
    setDocImage(s.DocumentImage || null);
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

 <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
  <TouchableOpacity onPress={handleBack}>
    <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
  </TouchableOpacity>

  <View style={styles.headerCenter}>
    <Text style={styles.headerTitle}>Profile</Text>
  </View>

  {/* Right spacer (NO TEXT INSIDE) */}
  <View style={{ width: 24 }} />
</View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView contentContainerStyle={styles.container}>
           
{/* SHOP IMAGE */}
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


            <FloatingInput label="Shop Name" value={shopName} onChange={setShopName} error={errors.shopName} />
            <FloatingInput label="Owner Name" value={ownerName} onChange={setOwnerName} error={errors.ownerName} />
            <FloatingInput label="Mobile" value={mobile} onChange={setMobile} error={errors.mobile} />
            <FloatingInput label="Email"  value={email}  onChange={setEmail}  error={errors.email} />

            <FloatingInput label="Address" value={address} onChange={setAddress} error={errors.address} />
            <FloatingInput label="City" value={city} onChange={setCity} error={errors.city} />
            <Pressable onPress={() => setShowStateModal(true)}>
  <View pointerEvents="none">
    <FloatingInput label="State" value={state} />
  </View>
</Pressable>


             
                    {/* OPEN TIME */}

        <View style={{ position: "relative" }}>
          <FloatingInput label="Opening Time" value={openTime} editable={false} />
          <Pressable  style={StyleSheet.absoluteFill} onPress={() => openTimePicker("open")} />
        </View>

                     {/* CLOSE TIME */}
       <Pressable onPress={() => openTimePicker("close")}>
        <View pointerEvents="none">
        <FloatingInput  label="Closing Time"  value={closeTime} editable={false} />
        </View>
       </Pressable>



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
               {/* SAVE */}
          <Pressable  android_ripple={{ color: "#0E6B2A" }}  style={styles.saveBtn}  onPress={isEditMode ? updateShop : saveProfile} >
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
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.textDark, marginBottom: 16 },

  avatarWrap: { alignSelf: "center", marginBottom: 20 },
  avatar: { width: 120, height: 120, borderRadius: 60 },
  removeBtn: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    padding: 4,
  },

  field: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingTop: 18,
  },
  headerCenter: {
  flex: 1,
  alignItems: "center",
},

  floatingLabel: {
    position: "absolute",
    left: 14,
    backgroundColor: COLORS.card,
    paddingHorizontal: 4,
    color: COLORS.textMuted,
  },

  input: { height: 44, color: COLORS.textDark },
  error: { color: COLORS.danger, fontSize: 11, marginTop: 4 },

  sectionTitle: { fontWeight: "700", marginVertical: 10 },

  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#E8F3EE",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textDark },
  chipTextActive: { color: "#FFF", fontWeight: "700" },
documentPreview: {
  width: 48,
  height: 48,
  borderRadius: 6,
  marginRight: 12,
},

documentSub: {
  fontSize: 12,
  color: COLORS.textMuted,
  marginTop: 2,
},

documentText: {
  fontSize: 14,
  fontWeight: "600",
  color: COLORS.textDark,
},


header: {
  backgroundColor: COLORS.primary,
  paddingHorizontal: 16,
  paddingBottom: 14,
  flexDirection: "row",
  alignItems: "center",
},

headerTitle: {
  color: "#FFFFFF",
  fontSize: 18,
  fontWeight: "800",
},




 toolbar: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  toolbarIcon: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  toolbarTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textDark,
  },



  documentBox: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    backgroundColor: COLORS.card,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 20,
  },

  saveBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 20,
  },

  saveText: { color: "#FFF", fontWeight: "800", fontSize: 16 },

  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },

  sheet: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },

  sheetBtn: { alignItems: "center", paddingVertical: 10 },


  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
  },
  dateContainer: {
    marginTop: 10,
  },
  dateBox: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    marginTop: 6,
  },
  dateText: {
    fontSize: 15,
    color: "#333",
  },

  branchOverlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.5)",
  justifyContent: "center",
  alignItems: "center",
},

branchModal: {
  width: "85%",
  maxHeight: "70%",
  backgroundColor: COLORS.card,
  borderRadius: 16,
  padding: 16,
},

branchTitle: {
 color:"#000",
  fontSize: 18,
  fontWeight: "800",
  marginBottom: 12,
},

branchItem: {
  padding: 14,
  borderBottomWidth: 1,
  borderBottomColor: COLORS.border,
},

branchName: {
  color:"#000",
  fontSize: 16,
  fontWeight: "600",
},

branchCity: {
  fontSize: 13,
  color: COLORS.textMuted,
},

branchCancel: {
  alignItems: "center",
  paddingVertical: 12,
},

 
});
