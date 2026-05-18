import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Dimensions } from "react-native";
import * as Location from "expo-location";
import { BackHandler, Platform } from "react-native";
import { useTranslation } from "react-i18next";







const { width } = Dimensions.get("window");


// ✅ MUST BE HERE (GLOBAL SCOPE)
const CAROUSEL_WIDTH = width - 32;
/* 🌿 THEME */
export const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1C1C1C",
  textMuted: "#6B7280",
  border: "#D4E9DE",
};

const API_BASE_URL = "https://api.mamisum.com";

/* 🎁 DEFAULT BANNERS (FALLBACK) */
const DEFAULT_DEAL_BANNERS = [
  require("../../assets/images/newofferbanner.png"),
  require("../../assets/images/newofferbanner.png"),
];

/* 📦 CATEGORIES */
const CATEGORIES = [
  { name: "Chicken", image: require("../../assets/images/chicken.jpeg") },
  { name: "Mutton", image: require("../../assets/images/mutton.jpeg") },
  { name: "Fish", image: require("../../assets/images/fish.jpeg") },
  { name: "Beef", image: require("../../assets/images/beef.jpeg") },
  { name: "Pork", image: require("../../assets/images/pork.jpeg") },
];



/* 🔽 NAV ITEM */
const NavItem = ({ icon, label, active, onPress }: any) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <MaterialCommunityIcons
      name={icon}
      size={26}
      color={active ? COLORS.primary : "#9CA3AF"}
    />
    <Text style={active ? styles.navTextActive : styles.navText}>
      {label}
    </Text>
  </TouchableOpacity>
);

export default function CustomerHome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
   const { t } = useTranslation();

  const [city, setCity] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [search, setSearch] = useState("");
  const [shops, setShops] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  /* 🔥 DEALS STATE */
  const [deals, setDeals] = useState<any[]>([]);
  const [dealsLoading, setDealsLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);


  /* 🔙 ANDROID BACK → EXIT APP */
useEffect(() => {
  if (Platform.OS !== "android") return;

  const backAction = () => {
    // ✅ Exit app instead of going back
    BackHandler.exitApp();
    return true; // prevent default behavior
  };

  const backHandler = BackHandler.addEventListener(
    "hardwareBackPress",
    backAction
  );

  return () => backHandler.remove();
}, []);

 

  /* ================= LOAD INITIAL ================= */
  const loadInitial = async () => {
    try {
      const [addressLine, selectedCity] = await Promise.all([
        AsyncStorage.getItem("selectedAddressLine"),
        AsyncStorage.getItem("selectedAddressCity"),
      ]);

      if (addressLine) setAddress(addressLine);

      if (selectedCity) {
        setCity(selectedCity);
        fetchShopsByCity(selectedCity);
        return;
      }

      const legacyCity = await AsyncStorage.getItem("city");
      if (legacyCity) {
        setCity(legacyCity);
        fetchShopsByCity(legacyCity);
      }
      else{
          // 📍 No saved city → auto detect
  getCityFromLocation();
      }
    } catch (e) {
      console.log("loadInitial error:", e);
    }
  };

  /* 📍 GET CITY FROM DEVICE LOCATION */
const getCityFromLocation = async () => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      console.log("❌ Location permission denied");
      return;
    }

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Low,
    });

    const { latitude, longitude } = location.coords;

    const geo = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });

    if (!geo.length) return;

    const detectedCity =
      geo[0].city ||
      geo[0].subregion ||
      geo[0].region ||
      null;

    if (!detectedCity) return;

    console.log("📍 Detected city:", detectedCity);

    // ✅ SAVE FOR FUTURE
    await AsyncStorage.setItem("city", detectedCity);

    setCity(detectedCity);
    fetchShopsByCity(detectedCity);
  } catch (e) {
    console.log("❌ getCityFromLocation error:", e);
  }
};


/* ================= FETCH DEALS ================= */
const fetchMyDeals = async () => {
  try {
    setDealsLoading(true);

    const token = await AsyncStorage.getItem("token");
    if (!token) {
      console.log("❌ No token found");
      setDeals([]);
      return;
    }

    console.log("➡️ Fetching deals...");

    const res = await fetch(`${API_BASE_URL}/api/Deal/get-deals-bycity`, {
      method: "GET",
      headers: {
        Accept: "*/*",
        Authorization: `Bearer ${token}`,
      },
    });

    console.log("✅ Deals API status:", res.status);

    const text = await res.text(); // 👈 read raw response first
    console.log("📦 Deals RAW response:", text);

    if (!res.ok) {
      console.log("❌ Deals API failed");
      setDeals([]);
      return;
    }

    let json;
    try {
      json = JSON.parse(text);
    } catch (err) {
      console.log("❌ JSON parse error:", err);
      setDeals([]);
      return;
    }

    console.log("✅ Deals PARSED response:", json);

    setDeals(Array.isArray(json) ? json : []);
  } catch (e) {
    console.log("❌ fetchMyDeals error:", e);
    setDeals([]);
  } finally {
    setDealsLoading(false);
  }
};


  useEffect(() => {
    loadInitial();
    fetchMyDeals();
    
    
  }, []);

  useEffect(() => {
  if (city) {
    fetchShopsByCity(city);
  }
}, [city]);


  /* ================= FETCH SHOPS ================= */
  const fetchShopsByCity = async (cityName: string) => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/by-city?city=${encodeURIComponent(
          cityName
        )}`
      );
      const json = await res.json();
      setShops(Array.isArray(json) ? json.map(i => i.shop ?? i) : []);
    } catch {
      setShops([]);
    } finally {
      setLoading(false);
    }
  };
const isShopOpenNow = (
  openTime?: string,
  closeTime?: string,
  manualStatus?: boolean
) => {
  // 🔒 backend manual override
  if (manualStatus === false) return false;

  // ❌ missing time → closed
  if (!openTime || !closeTime) return false;

  const parseTime = (timeStr: string) => {
    if (typeof timeStr !== "string") return null;

    const parts = timeStr.trim().split(" ");
    if (parts.length !== 2) return null;

    const [time, meridian] = parts;
    let [h, m] = time.split(":").map(Number);

    if (isNaN(h) || isNaN(m)) return null;

    if (meridian === "PM" && h !== 12) h += 12;
    if (meridian === "AM" && h === 12) h = 0;

    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };

  const open = parseTime(openTime);
  const close = parseTime(closeTime);
  if (!open || !close) return false;

  const now = new Date();
  return now >= open && now <= close;
};



  /* ================= FILTER ================= */
  const filteredShops = useMemo(() => {
    if (!search.trim()) return shops;
    return shops.filter(s =>
      s.shopName?.toLowerCase().includes(search.toLowerCase())
    );
  }, [shops, search]);
const isClosingSoon = (closeTime?: string, minutes = 30) => {
  if (!closeTime) return false;

  const parseTime = (timeStr: string) => {
    const parts = timeStr.trim().split(" ");
    if (parts.length !== 2) return null;

    const [time, meridian] = parts;
    let [h, m] = time.split(":").map(Number);

    if (meridian === "PM" && h !== 12) h += 12;
    if (meridian === "AM" && h === 12) h = 0;

    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  };

  const close = parseTime(closeTime);
  if (!close) return false;

  const now = new Date();
  const diffMinutes = (close.getTime() - now.getTime()) / (1000 * 60);

  return diffMinutes > 0 && diffMinutes <= minutes;
};

  /* ================= UI ================= */
  return (
    <View style={styles.safe}>
      {/* HEADER */}
      <View style={[styles.toolbar, { paddingTop: insets.top + 8 }]}>
        <Image
          source={require("../../assets/images/mamisumlogo.png")}
          style={styles.logo}
        />

   

<TouchableOpacity
  activeOpacity={0.7}
  onPress={() => router.replace("/customerhome/deliveryaddresslist")}
>
  <View style={styles.addressBox}>
    <MaterialCommunityIcons
      name="map-marker"
      size={16}
      color={COLORS.primary}
    />

    <Text numberOfLines={1} style={styles.address}>
      {address || city || t("selectlocation")}

    </Text>

    <MaterialCommunityIcons
      name="chevron-down"
      size={20}
      color={COLORS.primary}
    />
  </View>
</TouchableOpacity>

      </View>

      {/* SEARCH */}
      <View style={styles.searchBox}>
        <MaterialCommunityIcons name="magnify" size={22} color={COLORS.textMuted} />
        <TextInput
         placeholder={t("Search Shops")}

          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
        />
      </View>

     {/* 🎉 DEALS / BANNERS CAROUSEL */}
 {loading ? (
  <ActivityIndicator
    size="large"
    color={COLORS.primary}
    style={{ marginTop: 40 }}
  />
) : (
  <FlatList
    data={filteredShops}
    keyExtractor={(item, index) => item.id ?? index.toString()}
    contentContainerStyle={{
      padding: 16,
      paddingBottom: 140 + insets.bottom,
    }}
    ListHeaderComponent={
      <>
      <View style={[styles.carouselCard, { marginHorizontal: 16 }]}>
  <Image
    source={
      deals.length > 0
        ? { uri: deals[0].imageUrl } // first deal image
        : DEFAULT_DEAL_BANNERS[0]    // fallback image
    }
    style={styles.carouselImage}
  />
</View>


        {/* 📦 CATEGORIES */}
        <Text style={styles.sectionTitle}>{t("categories")}</Text>

<FlatList
  horizontal
  showsHorizontalScrollIndicator={false}
  data={CATEGORIES}
  keyExtractor={(item, index) => `${item.name}-${index}`}
  contentContainerStyle={{ paddingHorizontal: 16 }}
  renderItem={({ item }) => {
    const isSelected = selectedCategory === item.name;

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          setSelectedCategory(item.name);
          router.push({
            pathname: "/customerhome/category",
            params: { category: item.name, city },
          });
        }}
        style={styles.categoryCard}
      >
        {/* 🔵 TRUE CIRCLE */}
        <View
          style={[
            styles.circleWrapper,
            isSelected && styles.circleWrapperActive,
          ]}
        >
          <Image
            source={item.image}
            style={styles.circleImage}
            resizeMode="cover"
          />
        </View>

        <Text
          style={[
            styles.categoryText,
            isSelected && styles.categoryTextActive,
          ]}
        >
          {item.name}
        </Text>
      </TouchableOpacity>
    );
  }}
/>




        {/* 📅 PRE-ORDER SHOPS */}
        {shops.filter(s => s.acceptsPreOrders).length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t("preordershops")}</Text>
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              data={shops.filter(s => s.acceptsPreOrders)}
              keyExtractor={(item, index) => `${item.id}-${index}`}
              contentContainerStyle={{ paddingHorizontal: 16 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    router.push({
                      pathname: "/customerhome/shopproductlist",
                      params: { shopId: item.id, isPreOrder: "true" },
                    });
                  }}
                  style={styles.categoryCard}
                >
                  <View style={styles.circleWrapper}>
                    <Image
                      source={{ uri: item.shopImage }}
                      style={styles.circleImage}
                      resizeMode="cover"
                    />
                  </View>
                  <Text style={styles.categoryText}>{item.shopName}</Text>
                </TouchableOpacity>
              )}
            />
          </>
        )}

        {/* ⭐ RECOMMENDED */}
        {filteredShops.length > 0 && (
          <Text style={styles.sectionTitle}>{t("recommendedforyou")}</Text>
        )}
      </>
    }
renderItem={({ item }) => {
  const isOpen = isShopOpenNow(
    item.shopOpenTime,
    item.shopCloseTime,
    item.shopOpenClose
  );

  const closingSoon = isOpen && isClosingSoon(item.shopCloseTime);

  return (
    <TouchableOpacity
      style={styles.recommendCard}
      disabled={!isOpen}
      onPress={() =>
        router.push({
          pathname: "/customerhome/shopproductlist",
          params: { shopId: item.id },
        })
      }
    >
      <Image
        source={{ uri: item.shopImage }}
        style={[
          styles.recommendImage,
          !isOpen && { opacity: 0.5 },
        ]}
      />

      <View style={styles.infoBox}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={styles.recommendText}>{item.shopName}</Text>
          {item.isApproved && (
            <MaterialCommunityIcons
              name="check-decagram"
              size={16}
              color="#1D9BF0"
              style={{ marginLeft: 4 }}
            />
          )}
        </View>

        {isOpen ? (
          closingSoon ? (
            <Text style={styles.closingSoonText}>
              ⏳ Closing soon · {item.shopCloseTime}
            </Text>
          ) : (
            <Text style={styles.openText}>
              {t("open")} · {item.shopOpenTime} – {item.shopCloseTime}
            </Text>
          )
        ) : (
          <Text style={styles.closedText}>🚫 {t("shopclosed")}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}}


  />
)}



      {/* 🔽 BOTTOM NAV */}
      <View style={[styles.bottomNavWrapper, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.bottomNav}>
          <NavItem icon="home" label={t("home")} active onPress={() => router.replace("/customerhome/customerhome")} />
          <NavItem icon="clipboard-list-outline" label={t("order")} onPress={() => router.replace("/customerhome/customerorder")} />
          <NavItem icon="cart" label={t("cart")} onPress={() => router.push("/customerhome/cart")} />
          <NavItem icon="account-outline" label={t("profile")} onPress={() => router.push("/customerhome/customersettings")} />
        </View>
      </View>
    </View>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  toolbar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, backgroundColor: COLORS.card },
  logo: { width: 38, height: 38, resizeMode: "contain" },
  addressBox: { flexDirection: "row", alignItems: "center", marginLeft: 12, flex: 1 },
  address: { marginHorizontal: 6, fontSize: 14, fontWeight: "700", color: COLORS.textDark },
 
  searchBox: {
  flexDirection: "row",
  alignItems: "center",
  backgroundColor: COLORS.card,

  marginHorizontal: 16,
  marginTop: 12,
  marginBottom: 8,

  borderRadius: 18,
  paddingHorizontal: 16,
  height: 52,

  // subtle border
  borderWidth: 1,
  borderColor: COLORS.border,

  // soft shadow
  elevation: 2,
  shadowColor: "#000",
  shadowOpacity: 0.06,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 3 },
},



  searchInput: { flex: 1, marginLeft: 8 },
  sectionTitle: { fontSize: 17, fontWeight: "800", marginVertical: 16, color: COLORS.darkGreen },
  bannerCard: { width: width - 32, height: 180, borderRadius: 10, overflow: "hidden", marginRight: 12 },
  bannerImage: { width: "100%", height: "100%" },
  dealCard: { width: 160, marginRight: 14, backgroundColor: COLORS.card, borderRadius: 14, overflow: "hidden" },
  dealImage: { width: "100%", height: 120, resizeMode: "cover" },
  dealTitle: { padding: 8, fontSize: 13, fontWeight: "700" },



  circleWrapper: {
  width: 62,
  height: 62,
  borderRadius: 31,        // 👈 perfect circle
  overflow: "hidden",     // 👈 CRITICAL
  backgroundColor: "#F3F4F6",
  justifyContent: "center",
  alignItems: "center",
  marginBottom: 6,
},

circleWrapperActive: {
  borderWidth: 2,
  borderColor: COLORS.primary,

  shadowColor: COLORS.primary,
  shadowOpacity: 0.25,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
},

circleImage: {
  width: "100%",
  height: "100%",
},

categoryCard: {
  alignItems: "center",
  marginRight: 18,
},

categoryText: {
  fontSize: 13,
  fontWeight: "600",
  color: "#4B5563",
},

categoryTextActive: {
  color: COLORS.primary,
  fontWeight: "800",
},



categoryCardActive: {
  transform: [{ scale: 1.06 }],
},

categoryIconBox: {
  width: 58,
  height: 58,
  borderRadius: 30,
  backgroundColor: "#F3F4F6",
  justifyContent: "center",
  alignItems: "center",
  marginBottom: 6,

  // depth
  borderWidth: 1,
  borderColor: "#E5E7EB",
},

categoryIconBoxActive: {
  backgroundColor: "#ECFDF5",
  borderColor: COLORS.primary,

  shadowColor: COLORS.primary,
  shadowOpacity: 0.25,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 6,
},

categoryIcon: {
  width: 32,
  height: 32,
},

categoryIconActive: {
  tintColor: COLORS.primary,
},










 
 





  recommendCard: {
  backgroundColor: COLORS.card,
  borderRadius: 18,
  marginBottom: 18,
  overflow: "hidden",

  // ✅ BORDER
  borderWidth: 1,
  borderColor: COLORS.border,

  // ✅ SHADOW (Android + iOS)
  elevation: 4, // Android
  shadowColor: "#000", // iOS
  shadowOpacity: 0.12,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
},

  recommendImage: { height: 140, width: "100%" },
  infoBox: { padding: 12 },
  recommendText: { fontSize: 15, fontWeight: "800" },
  timeText: { fontSize: 12 },
  bottomNavWrapper: { position: "absolute", left: 16, right: 16, bottom: 0 },
  bottomNav: { flexDirection: "row", justifyContent: "space-around", backgroundColor: "#fff", borderRadius: 28, paddingVertical: 12 },
  navItem: { alignItems: "center", flex: 1 },
  navText: { fontSize: 11, marginTop: 2 },
  navTextActive: { fontSize: 11, fontWeight: "700", marginTop: 2 },

carouselCard: {
  width: "100%",
  height: 210,              // adjust if needed
  borderRadius: 22,
  overflow: "hidden",
  backgroundColor: "#fff",

  elevation: 4,
  shadowColor: "#000",
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 6 },
  marginLeft:-0,
},

carouselImage: {
  width: "100%",
  height: "100%",
  resizeMode: "cover",      // 🔥 correct value
},



openText: {
  fontSize: 12,
  color: "#16A34A",
  fontWeight: "600",
},

closedText: {
  fontSize: 12,
  color: "#DC2626",
  fontWeight: "700",
},
closingSoonText: {
  fontSize: 12,
  color: "#EA580C",
  fontWeight: "700",
},




});
