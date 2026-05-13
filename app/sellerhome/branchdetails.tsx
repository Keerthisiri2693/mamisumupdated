import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Switch,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import axios from "axios";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";


const API_BASE_URL = "https://api.mamisum.com";

/* ================= COLORS ================= */

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  card: "#FFF",
};


/* ================= TYPES ================= */

type Shop = {
  id: string;
  shopName: string;
  ownerName: string;
  shopCategory: string;
  shopAddress: string;
  mobileNo: string;
  emailId: string;
  shopOpenTime: string;
  shopCloseTime: string;
  subscriptionPlan: string;
  shopImage?: string;
  shopOpenClose: boolean;
  shopCity: string,
};

/* ================= SCREEN ================= */

export default function ShopBranchDetailsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationText, setLocationText] = useState<string>("Fetching location…");
  const [userId, setUserId] = useState<string | null>(null);
const [shopId, setShopId] = useState<string | null>(null);
const [fcmtoken, setFcmToken] = useState<string | null>(null);


  /* ================= INIT ================= */

  useFocusEffect(
  React.useCallback(() => {
    if (token) {
      fetchShopProfile(token);
    }
  }, [token])
);

 useEffect(() => {
  (async () => {
    const t = await AsyncStorage.getItem("token");
    const u = await AsyncStorage.getItem("loginuserId");
    const s = await AsyncStorage.getItem("shopId");
    const f = await AsyncStorage.getItem("fcmtoken");

    if (!t) {
      Alert.alert("Session expired");
      return;
    }

    setToken(t);
    setUserId(u);
    setShopId(s);
    setFcmToken(f);

    fetchShopProfile(t);
    fetchLocation();
  })();
}, []);


  const onAddBranchPress = () => {
  router.push({
    pathname: "/sellerhome/shopprofile",
    params: {
      ActivityName: "AddBranchShopBranchDetailsActivity",
    },
  });
};

  /* ================= LOCATION ================= */

  const fetchLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      setLocationText("Location permission denied");
      return;
    }

    const loc = await Location.getCurrentPositionAsync({});
    const geo = await Location.reverseGeocodeAsync({
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
    });

    if (geo.length > 0) {
      setLocationText(
        `${geo[0].city || ""} ${geo[0].district || ""}, ${geo[0].region || ""}`
      );
    }
  };

  /* ================= API ================= */

  const fetchShopProfile = async (token: string) => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShops(res.data || []);
    } catch {
      Alert.alert("Failed to load shops");
    } finally {
      setLoading(false);
    }
  };

const updateShopStatus = async (shopId: string, isOpen: boolean) => {
  try {
    const res = await axios.patch(
      `${API_BASE_URL}/api/ShopProfile/${shopId}/open-close`,
      isOpen, // ✅ boolean body
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      }
    );

    console.log(res.data.message); // "Shop marked as Closed"
  } catch (error) {
    console.error(error);
    Alert.alert("Failed to update shop status");
  }
};


  /* ================= CONFIRM CLOSE ================= */

  const confirmToggle = (shop: Shop, value: boolean) => {
    if (!value) {
      Alert.alert(
        "Close Shop?",
        "Are you sure you want to close this branch?",
        [
          { text: "Cancel" },
          {
            text: "Yes, Close",
            style: "destructive",
            onPress: () => applyToggle(shop, value),
          },
        ]
      );
    } else {
      applyToggle(shop, value);
    }
  };

  const applyToggle = (shop: Shop, value: boolean) => {
    setShops(prev =>
      prev.map(s => (s.id === shop.id ? { ...s, shopOpenClose: value } : s))
    );
    updateShopStatus(shop.id, value);
  };

  const confirmDelete = (shop: Shop) => {
  Alert.alert(
    "Delete Shop",
    "This action cannot be undone. Are you sure?",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteShopProfile(shop.id),
      },
    ]
  );
};
const deleteShopProfile = async (shopId: string) => {
  try {
    await axios.delete(
      `${API_BASE_URL}/api/ShopProfile/${shopId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    Alert.alert("Deleted", "Shop profile deleted successfully");
    fetchShopProfile(token!); // refresh list
  } catch (error) {
    console.error(error);
    Alert.alert("Error", "Failed to delete shop profile");
  }
};

  /* ================= ANALYTICS ================= */

  const totalBranches = shops.length;
  const openBranches = shops.filter(s => s.shopOpenClose).length;
  const closedBranches = totalBranches - openBranches;

  /* ================= RENDER BRANCH ================= */



const renderBranch = ({ item }: { item: Shop }) => {
  return (
    <View style={styles.branchCard}>
      <Image
        source={
          item.shopImage
            ? { uri: item.shopImage }
            : require("../../assets/images/account_icon.jpg")
        }
        style={styles.branchImage}
      />

      <View style={{ flex: 1 }}>
        <Text style={styles.branchName}>{item.shopName}</Text>
        <Text style={styles.branchText}>{item.shopAddress}</Text>
        <Text style={styles.branchText}>{item.mobileNo}</Text>
      </View>

      <View style={styles.switchWrap}>
        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: item.shopOpenClose
                ? "#DCFCE7"
                : "#FEE2E2",
            },
          ]}
        >
          <Text
            style={{
              color: item.shopOpenClose ? "#166534" : "#991B1B",
              fontWeight: "700",
              fontSize: 11,
            }}
          >
            {item.shopOpenClose ? "OPEN" : "CLOSED"}
          </Text>
        </View>

        <Switch
          value={item.shopOpenClose}
          onValueChange={val => confirmToggle(item, val)}
        />

         {/* 🗑️ DELETE */}
        <TouchableOpacity
          onPress={() => confirmDelete(item)}
          style={{ marginTop: 6 }}
        >
          <MaterialCommunityIcons
            name="delete-outline"
            size={22}
            color="#DC2626"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};
const formatCategory = (category: any) => {
  if (!category) return "";

  // If backend sends stringified array
  if (typeof category === "string") {
    try {
      const parsed = JSON.parse(category);
      return Array.isArray(parsed) ? parsed.join(", ") : category;
    } catch {
      return category;
    }
  }

  // If backend sends array
  if (Array.isArray(category)) {
    return category.join(", ");
  }

  return category;
};


  /* ================= UI ================= */

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  }

  const mainShop = shops[0];

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
     <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
  <TouchableOpacity onPress={() => navigation.goBack()}>
    <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
  </TouchableOpacity>

  <Text style={styles.headerTitle}>Branch Details</Text>

 <TouchableOpacity style={styles.addBtn} onPress={onAddBranchPress}>
  <MaterialCommunityIcons name="plus" size={18} color={COLORS.primary} />
</TouchableOpacity>
</View>

           {/* Location*/}
    <View style={styles.locationCard}>
  <MaterialCommunityIcons
    name="map-marker-radius"
    size={18}
    color={COLORS.primary}
  />
  <Text style={styles.locationText}>{locationText}</Text>
</View>


      {/* ANALYTICS */}
     <View style={styles.analyticsRow}>
  <View style={styles.analyticsCard}>
    <Text style={styles.analyticsValue}>{totalBranches}</Text>
    <Text style={styles.analyticsLabel}>Branches</Text>
  </View>

  <View style={styles.analyticsCard}>
    <Text style={[styles.analyticsValue, { color: "green" }]}>
      {openBranches}
    </Text>
    <Text style={styles.analyticsLabel}>Open</Text>
  </View>

  <View style={styles.analyticsCard}>
    <Text style={[styles.analyticsValue, { color: "red" }]}>
      {closedBranches}
    </Text>
    <Text style={styles.analyticsLabel}>Closed</Text>
  </View>
</View>


      {/* SHOP DETAILS */}
      <View style={styles.shopCard}>
      <View style={styles.shopHeader}>
      <MaterialCommunityIcons
      name="storefront"
      size={26}
      color={COLORS.primary}
      />
     <Text style={styles.shopName}>{mainShop.shopName}</Text>
     </View>

<Text style={styles.shopText}>
  Owner: {mainShop.ownerName}
</Text>

<Text style={styles.shopText}>
  Category: {formatCategory(mainShop.shopCategory)}
</Text>
<Text style={styles.shopText}>
  Address: {mainShop.shopAddress},{mainShop.shopCity}
</Text>

<Text style={styles.shopText}>
  Timings: {mainShop.shopOpenTime} – {mainShop.shopCloseTime}
</Text>


  <View style={styles.planChip}>
    <Text style={styles.planText}>Current Plan: {mainShop.subscriptionPlan}</Text>
  </View>
      </View>

      {/* BRANCH LIST */}
 <FlatList data={shops} keyExtractor={item => item.id} renderItem={renderBranch} contentContainerStyle={{ paddingBottom: 24 }} />
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

 header: {
  backgroundColor: COLORS.primary,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingHorizontal: 16,
  paddingBottom: 12,      // 👈 spacing below icons
},


  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  location: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    color: COLORS.textMuted,
    fontSize: 12,
  },

  analyticsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 8,
    backgroundColor: "#EAF7F0",
  },

  shopCard: {
    backgroundColor: COLORS.card,
    margin: 16,
    padding: 16,
    borderRadius: 16,
  },

  shopName: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  shopText: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  plan: {
    marginTop: 8,
    fontWeight: "700",
    color: COLORS.primary,
  },

  branchCard: {
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  branchImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: 12,
  },

  branchName: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  branchText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },

  switchWrap: {
    alignItems: "center",
  },

  addBtn: {
  backgroundColor: "#FFF",
  width: 32,
  height: 32,
  borderRadius: 16,
  alignItems: "center",
  justifyContent: "center",
},

locationCard: {
  flexDirection: "row",
  alignItems: "center",
  backgroundColor: "#FFF",
  marginHorizontal: 16,
  marginTop: 8,
  padding: 10,
  borderRadius: 12,
  gap: 6,
},

locationText: {
  fontSize: 12,
  color: COLORS.textMuted,
  flex: 1,
},

analyticsCard: {
  backgroundColor: "#FFF",
  padding: 12,
  borderRadius: 14,
  alignItems: "center",
  width: "30%",
},

analyticsValue: {
  fontSize: 18,
  fontWeight: "800",
  color: COLORS.primary,
},

analyticsLabel: {
  fontSize: 11,
  color: COLORS.textMuted,
  marginTop: 2,
},

shopHeader: {
  flexDirection: "row",
  alignItems: "center",
  gap: 8,
  marginBottom: 6,
},

planChip: {
  alignSelf: "flex-start",
  backgroundColor: "#EAF7F0",
  paddingHorizontal: 12,
  paddingVertical: 4,
  borderRadius: 20,
  marginTop: 8,
},

planText: {
  color: COLORS.primary,
  fontWeight: "700",
  fontSize: 12,
},

statusBadge: {
  paddingHorizontal: 8,
  paddingVertical: 2,
  borderRadius: 10,
  marginBottom: 4,
},

});
