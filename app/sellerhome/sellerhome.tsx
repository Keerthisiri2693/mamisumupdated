import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Modal,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHandler, Alert } from "react-native";
import { useTranslation } from "react-i18next";

const API_BASE_URL = "https://api.mamisum.com";

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#E5E7EB",
  danger: "#DC2626",
};

/* GRID ITEMS */
const DASHBOARD_ITEMS = [
  {
    key: "addproduct",
    icon: "plus-box",
    route: "/seller/addproduct",
  },
  {
    key: "listofproducts",
    icon: "format-list-bulleted",
    route: "/seller/products",
  },
  {
    key: "activeorders",
    icon: "clipboard-check",
    route: "/sellerhome/sellerhome",
  },
  {
    key: "totalorders",
    icon: "clipboard-list",
    route: "/seller/orders",
  },
  {
    key: "deals",
    icon: "sale",
    route: "/seller/deals",
  },
  {
    key: "salesreport",
    icon: "chart-line",
    route: "/seller/salesreport",
  },
  
];

type Order = {
  id: string;
  orderStatus: string;
  totalBillAmount: string;
  createdAt: string;
};

export default function SellerHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [locationText, setLocationText] = useState("Fetching location...");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(null);

const [allShops, setAllShops] = useState<any[]>([]);
const [primaryShop, setPrimaryShop] = useState<any>(null);
const [showBranchModal, setShowBranchModal] = useState(false);

  const [summary, setSummary] = useState({
    todayOrders: 0,
    todayEarnings: 0,
    pending: 0,
  });

useFocusEffect(
  useCallback(() => {
    const onBackPress = () => {
     BackHandler.exitApp()
      return true; // ⛔ prevent default behavior
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove(); // ✅ CORRECT
  }, [])
);


  /* 🔐 LOAD SESSION (SHOP LOGIN STORAGE) */
  useEffect(() => {
    (async () => {
      const storedToken = await AsyncStorage.getItem("token");
      const storedShopId = await AsyncStorage.getItem("shopId");

      if (!storedToken) {
        router.replace("/common/selectionpage");
        return;
      }

      setToken(storedToken);
      if (storedShopId) setShopId(storedShopId);

      getCurrentLocation();
    })();
  }, []);

  /* 🔁 ANDROID onResume */
  useFocusEffect(
    useCallback(() => {
      if (token) {
        getProfile(token);
      }
    }, [token])
  );

  /* 🔄 AUTO REFRESH EVERY 30s */
  useEffect(() => {
    if (!token || !shopId) return;

    loadDashboardSummary();
    const interval = setInterval(loadDashboardSummary, 30000);
    return () => clearInterval(interval);
  }, [token, shopId]);

  /* 📍 LOCATION */
  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;

      const loc = await Location.getLastKnownPositionAsync({});
      if (!loc) return;

      const geo = await Location.reverseGeocodeAsync(loc.coords);
      if (geo.length) {
        setLocationText(`${geo[0].city ?? ""}, ${geo[0].region ?? ""}`);
      }
    } catch {}
  };

/* ✅ ANDROID getProfile() → REACT NATIVE */
const getProfile = async (authToken: string) => {
  try {
    setProfileLoading(true);

    const res = await fetch(
      `${API_BASE_URL}/api/ShopProfile/my-profile`,
      { headers: { Authorization: `Bearer ${authToken}` } }
    );

    if (!res.ok) return;

    const profiles = await res.json();

    if (!Array.isArray(profiles) || profiles.length === 0) {
      console.log("No profiles returned");
      router.replace("/sellerhome/shopprofile");
      return;
    }

    /* ✅ NORMALIZE SHOPS (handles BOTH shapes) */
    const shops = profiles
      .map((item: any) => {
        // case 1 → { shop: {...} }
        if (item?.shop) return item.shop;

        // case 2 → {...shopFields}
        if (item?.shopName) return item;

        return null;
      })
      .filter(Boolean);

    if (shops.length === 0) {
      console.log("No valid shops found", profiles);
      return;
    }

    /* ✅ PRIMARY SHOP = FIRST CREATED */
    const primaryShop = shops.reduce((oldest: any, current: any) => {
      if (!oldest) return current;

      const oldDate = new Date(oldest.createdAt || 0).getTime();
      const curDate = new Date(current.createdAt || 0).getTime();

      return curDate < oldDate ? current : oldest;
    }, null);

    if (!primaryShop) {
      console.log("Primary shop undefined");
      return;
    }

    /* ✅ STATE */
    setPrimaryShop(primaryShop);
    setAllShops(shops);

    setShopId(primaryShop.id || primaryShop._id);
    setShopName(primaryShop.shopName || "");
    setLocationText(primaryShop.shopCity || "");
    setProfileImage(primaryShop.shopImage || null);

    /* ✅ STORE LOCALLY */
    await AsyncStorage.multiSet([
      ["shopId", String(primaryShop.id || primaryShop._id)],
      ["shopName", primaryShop.shopName || ""],
      ["profileImage", primaryShop.shopImage ?? ""],
    ]);

    /* ✅ SUBSCRIPTION CHECK */
    if (
      primaryShop.subscriptionPlan === "Free" &&
      primaryShop.freeTrialExpired === true
    ) {
      setShowUpgrade(true);
    }
  } catch (e) {
    console.log("Profile error", e);
  } finally {
    setProfileLoading(false);
  }
};




  /* 📊 DASHBOARD SUMMARY */
  const loadDashboardSummary = async () => {
    if (!token || !shopId) return;

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/Order/shop-orders/${shopId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) return;

      const orders: Order[] = await res.json();
      const today = new Date().toDateString();

      let todayOrders = 0;
      let todayEarnings = 0;
      let pending = 0;

      orders.forEach((o) => {
        const d = new Date(o.createdAt).toDateString();
        if (o.orderStatus === "Pending") pending++;
        if (d === today) {
          todayOrders++;
          todayEarnings += Number(o.totalBillAmount || 0);
        }
      });

      setSummary({ todayOrders, todayEarnings, pending });
    } catch {}
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
  {/* HEADER */}
<View style={[styles.header, { paddingTop: insets.top + 12 }]}>
  {/* LEFT : LOGO + SHOP INFO */}
  <View style={styles.headerLeft}>
    <Image
      source={require("../../assets/images/mamisumlogo.png")}
      style={styles.logo}
    />

    <TouchableOpacity onPress={() => setShowBranchModal(true)}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={styles.shopName}>{shopName || "My Shop"}</Text>
        {primaryShop?.isApproved && (
          <MaterialCommunityIcons
            name="check-decagram"
            size={16}
            color="#FFF"
            style={{ marginLeft: 4 }}
          />
        )}
      </View>
      <Text style={styles.location}>{locationText}</Text>
    </TouchableOpacity>
  </View>
{/* RIGHT : PROFILE */}
<TouchableOpacity
  style={styles.profileBtn}
  onPress={() => router.push("/sellerhome/shopsetting")}
  activeOpacity={0.7}
>
  {profileImage && typeof profileImage === "string" ? (
    <Image
      source={{ uri: profileImage }}
      style={styles.profileImage}
      onError={() => {
        // fallback if image fails to load
        console.log("Profile image failed to load");
      }}
    />
  ) : (
    <MaterialCommunityIcons
      name="account-circle"
      size={32}
      color="#FFF"
    />
  )}
</TouchableOpacity>

</View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 140 }}>

        {/* SUMMARY */}
        <View style={styles.summaryRow}>
          <SummaryCard label= {t("totalorders")} value={summary.todayOrders} />
          <SummaryCard label= {t("todaysearnings")} value={`₹${summary.todayEarnings}`} />
          <SummaryCard label= {t("pending")} value={summary.pending} />
        </View>

        {/* BRANCH */}
        <TouchableOpacity
          style={styles.branchBtn}
          onPress={() => router.push("/sellerhome/branchdetails")}
        >
          <MaterialCommunityIcons name="storefront" size={22} color="#FFF" />
          <Text style={styles.branchText}>{t("checkshopBranchDetails")}</Text>
        </TouchableOpacity>

        {/* GRID */}
      {/* GRID */}
<FlatList
  data={DASHBOARD_ITEMS}
  numColumns={2}
  scrollEnabled={false}
  keyExtractor={(item) => item.key}
  columnWrapperStyle={{ justifyContent: "space-between" }}
  renderItem={({ item }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => {
        switch (item.key) {
          case "activeorders":
            router.push({
              pathname: "/sellerhome/selleroder",
              params: { status: "Pending" },
            });
            break;

          case "totalorders":
            router.push({
              pathname: "/sellerhome/sellertotalorders",
              params: { status: "All" },
            });
            break;

          case "listofproducts":
            router.push({
              pathname: "/sellerhome/AdminProductsScreen",
              params: { status: "All" },
            });
            break;

          case "addproduct":
            router.push({
              pathname: "/sellerhome/addNewProduct",
              params: { shopId: shopId }, // 👈 REQUIRED
            });
            break;

          case "deals":
            router.push({
              pathname: "/sellerhome/dealspage",
              params: { status: "All" },
            });
            break;

          case "salesreport":
            router.push({
              pathname: "/sellerhome/salesreport",
              params: { status: "All" },
            });
            break;

        

          default:
            router.push(item.route as any);
        }
      }}
    >
      <MaterialCommunityIcons
        name={item.icon as any}
        size={36}
        color={COLORS.primary}
      />

      {/* 🔴 Pending Badge */}
      {item.key === "activeorders" && summary.pending > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{summary.pending}</Text>
        </View>
      )}

      {/* ✅ TRANSLATED TITLE */}
      <Text style={styles.cardText}>{t(item.key)}</Text>
    </TouchableOpacity>
  )}
/>


      </ScrollView>

      {/* 🔥 FLOATING BOTTOM NAV */}
     <View style={[styles.bottomNav, { bottom: insets.bottom + 12 }]}>
  <NavItem icon="home" active />

  <NavItem
    icon="clipboard-list"
    onPress={() => {
      router.push({
        pathname: "/sellerhome/selleroder",
        params: { status: "Pending" },
      });
    }}
  />

  <NavItem
    icon="account-outline"
    onPress={() => {
      router.push({
        pathname: "/sellerhome/shopsetting",
        params: { shopId: shopId },
      });
    }}
  />
</View>


      {/* UPGRADE MODAL */}
      <Modal visible={showUpgrade} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.upgradeCard}>
            <MaterialCommunityIcons name="crown-outline" size={56} color={COLORS.primary} />
            <Text style={styles.upgradeTitle}>Free Trial Expired</Text>
            <Text style={styles.upgradeText}>
              Upgrade your plan to continue seller features.
            </Text>
            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={() => {
                setShowUpgrade(false);
                router.push("/sellerhome/subscription" as any);
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showBranchModal} transparent animationType="slide">
  <View style={styles.overlay}>
    <View style={styles.branchModal}>

      <Text style={styles.branchTitle}>Select Shop</Text>

      <ScrollView>
        {allShops.map((shop: any) => {
          const isPrimary = primaryShop?.id === shop.id;
          const isActive = shopId === shop.id;

          return (
            <TouchableOpacity
              key={shop.id}
              style={[
                styles.branchItem,
                isActive && { borderColor: COLORS.primary }
              ]}
              onPress={async () => {
                setShopId(shop.id);
                setShopName(shop.shopName);
                setLocationText(shop.shopCity || "");
                setProfileImage(shop.shopImage || null);

                await AsyncStorage.multiSet([
                  ["shopId", shop.id],
                  ["shopName", shop.shopName],
                  ["profileImage", shop.shopImage ?? ""],
                ]);

                setShowBranchModal(false);
                loadDashboardSummary(); // 🔄 reload data
              }}
            >
              <View>
                <Text style={styles.branchName}>
                  {shop.shopName}
                  {isPrimary && " ⭐"}
                </Text>
                <Text style={styles.branchCity}>{shop.shopCity}</Text>
              </View>

              {isActive && (
                <MaterialCommunityIcons
                  name="check-circle"
                  size={22}
                  color={COLORS.primary}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <TouchableOpacity
        style={styles.branchClose}
        onPress={() => setShowBranchModal(false)}
      >
        <Text style={{ color: COLORS.primary, fontWeight: "700" }}>Close</Text>
      </TouchableOpacity>
    </View>
  </View>
</Modal>

    </View>
  );
}

/* COMPONENTS */
const SummaryCard = ({ label, value }: any) => (
  <View style={styles.summaryCard}>
    <Text style={styles.summaryValue}>{value}</Text>
    <Text style={styles.summaryLabel}>{label}</Text>
  </View>
);

const NavItem = ({ icon, active, onPress }: any) => (
  <TouchableOpacity onPress={onPress}>
    <MaterialCommunityIcons
      name={icon}
      size={28}
      color={active ? COLORS.primary : COLORS.textMuted}
    />
  </TouchableOpacity>
);

/* STYLES */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 42, height: 42, resizeMode: "contain" },
  shopName: { color: "#FFF", fontSize: 16, fontWeight: "800" },
  location: { color: "#E6F4EA", fontSize: 13 },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    margin: 16,
  },

  summaryCard: {
    width: "31%",
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
  },

  summaryValue: { fontSize: 16, fontWeight: "800", color: COLORS.textDark,textAlign:"center" },
  summaryLabel: { fontSize: 12, color: COLORS.textMuted,textAlign:"center" },

  branchBtn: {
    margin: 16,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  branchText: { color: "#FFF", fontWeight: "700" },

  card: {
    width: "48%",
    backgroundColor: COLORS.card,
    paddingVertical: 24,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 16,
  },

  cardText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textDark,
    textAlign:"center",
  },

  badge: {
    position: "absolute",
    top: 10,
    right: 12,
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },

  badgeText: { color: "#FFF", fontSize: 12, fontWeight: "800" },

  bottomNav: {
    position: "absolute",
    left: 16,
    right: 16,
    height: 64,
    backgroundColor: "#FFF",
    borderRadius: 20,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },

  upgradeCard: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
  },

  upgradeTitle: { fontSize: 18, fontWeight: "800", color: COLORS.textDark },
  upgradeText: {
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
    marginVertical: 12,
  },

  upgradeBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 14,
  },

  upgradeBtnText: { color: "#FFF", fontWeight: "700" },

  profileBtn: {
  width: 40,
  height: 40,
  borderRadius: 20,
  justifyContent: "center",
  alignItems: "center",
},

profileImage: {
  width: 36,
  height: 36,
  borderRadius: 18,
  resizeMode: "cover",
},

branchModal: {
  width: "90%",
  backgroundColor: "#FFF",
  borderRadius: 18,
  padding: 16,
  maxHeight: "70%",
},

branchTitle: {
  fontSize: 18,
  fontWeight: "800",
  marginBottom: 12,
},

branchItem: {
  padding: 14,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: "#eee",
  marginBottom: 10,
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
},

branchName: {
  fontSize: 15,
  fontWeight: "700",
  color: COLORS.textDark,
},

branchCity: {
  fontSize: 12,
  color: COLORS.textMuted,
},

branchClose: {
  marginTop: 12,
  alignItems: "center",
},


});
