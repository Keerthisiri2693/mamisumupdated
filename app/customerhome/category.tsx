import React, { useEffect, useState,useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Image,
  TouchableOpacity,Platform,BackHandler
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter,useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const API_BASE_URL = "https://api.mamisum.com";

/* 🌿 THEME */
const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
};

export default function CategoryShops() {
  const { category, city: paramCity } = useLocalSearchParams<{
    category?: string;
    city?: string;
  }>();

  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [shops, setShops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState<string>("");

  useEffect(() => {
    if (category) init();
  }, [category, paramCity]);

  useFocusEffect(
  useCallback(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      router.replace("/customerhome/customerhome"); // ✅ always go Home
      return true; // ⛔ block default back behavior
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);


  /* 🔥 INIT */
  const init = async () => {
    let cityToUse = paramCity;

    // ⚠️ fallback ONLY if param missing
    if (!cityToUse) {
      cityToUse = (await AsyncStorage.getItem("selectedAddressCity")) ?? undefined;
    }

    if (!cityToUse) {
      cityToUse = (await AsyncStorage.getItem("city")) ?? undefined;
    }

    setCity(cityToUse ?? "");
    loadCategoryShops(category!, cityToUse);
  };

  const isShopOpenNow = (
  openTime?: string,
  closeTime?: string,
  manualStatus?: boolean
) => {
  // manual backend override
  if (manualStatus === false) return false;

  // missing times → closed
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


  /* 🔥 LOAD CATEGORY → FILTER BY CITY */
  const loadCategoryShops = async (cat: string, cityName?: string | null) => {
    try {
      setLoading(true);

      const normalizedCity = cityName?.trim().toLowerCase();

      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/category/${cat.toLowerCase()}`,
        { headers: { Accept: "application/json" } }
      );

      const json = await res.json();

      const allShops = Array.isArray(json)
        ? json.map(item => item.shop).filter(Boolean)
        : [];

      const cityFiltered = normalizedCity
        ? allShops.filter(
            shop =>
              shop.shopCity &&
              shop.shopCity.trim().toLowerCase() === normalizedCity
          )
        : allShops;

      setShops(cityFiltered);
    } catch (e) {
      console.log("CATEGORY_CITY_FILTER_ERROR", e);
      setShops([]);
    } finally {
      setLoading(false);
    }
  };

  /* 🧠 LOADING */
  if (loading) {
    return (
      <ActivityIndicator
        size="large"
        color={COLORS.primary}
        style={{ marginTop: 60 }}
      />
    );
  }

  return (
    <View style={styles.safe}>
      {/* 🔝 TOOLBAR */}
      <View
        style={[
          styles.header,
          { height: 56 + insets.top, paddingTop: insets.top },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={26}
            color={COLORS.card}
          />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{category}</Text>
          {city ? <Text style={styles.headerSub}>{city}</Text> : null}
        </View>

        <View style={{ width: 26 }} />
      </View>

      {/* 🏪 SHOPS */}
      <FlatList
        data={shops}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16 }}
        showsVerticalScrollIndicator={false}
       renderItem={({ item }) => {
  const isOpen = isShopOpenNow(
    item.shopOpenTime,
    item.shopCloseTime,
    item.shopOpenClose
  );

  return (
    <TouchableOpacity
      style={styles.shopCard}
      activeOpacity={0.9}
      disabled={!isOpen}
     onPress={() =>
  router.push({
    pathname: "/customerhome/shopproductlist",
    params: {
      shopId: item._id || item.id,
      category: item.shopCategory,   // ✅ pass category
    },
  })
}

    >
      <Image
        source={{
          uri:
            item.shopImage ||
            "https://via.placeholder.com/400x250",
        }}
        style={[
          styles.image,
          !isOpen && { opacity: 0.5 },
        ]}
      />

      <View style={styles.info}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={styles.name}>{item.shopName}</Text>
          {item.isApproved && (
            <MaterialCommunityIcons
              name="check-decagram"
              size={16}
              color="#1D9BF0"
              style={{ marginLeft: 4 }}
            />
          )}
        </View>

        <View style={styles.row}>
          <MaterialCommunityIcons
            name="map-marker"
            size={14}
            color={COLORS.primary}
          />
          <Text style={styles.meta}>{item.shopCity}</Text>
        </View>

        {/* 🟢 OPEN / 🔴 CLOSED */}
        {isOpen ? (
          <Text style={styles.openText}>
            Open · {item.shopOpenTime} – {item.shopCloseTime}
          </Text>
        ) : (
          <Text style={styles.closedText}>🚫 Shop Closed</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}}

        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No {category} shops found in {city}
          </Text>
        }
      />
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    elevation: 4,
  },

  headerCenter: {
    flex: 1,
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.card,
  },

  headerSub: {
    fontSize: 12,
    color: "#E6F4EA",
    marginTop: 2,
  },
openText: {
  marginTop: 6,
  fontSize: 12,
  fontWeight: "600",
  color: "#16A34A",
},

closedText: {
  marginTop: 6,
  fontSize: 12,
  fontWeight: "700",
  color: "#DC2626",
},

  shopCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    marginBottom: 18,
    overflow: "hidden",
    elevation: 4,
  },

  image: {
    width: "100%",
    height: 160,
    backgroundColor: "#E5E7EB",
  },

  info: {
    padding: 12,
  },

  name: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textDark,
    marginBottom: 6,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
  },

  meta: {
    marginLeft: 6,
    fontSize: 12,
    color: COLORS.textMuted,
  },

  emptyText: {
    textAlign: "center",
    marginTop: 60,
    color: COLORS.textMuted,
    fontSize: 14,
  },
});
