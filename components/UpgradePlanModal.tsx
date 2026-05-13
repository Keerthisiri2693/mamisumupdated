import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Alert,
  Modal,
  Switch,
  ScrollView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

const DASHBOARD_ITEMS = [
  { title: "Add New Products", icon: "plus-box", route: "/seller/addproduct" },
  { title: "List of Products", icon: "format-list-bulleted", route: "/seller/products" },
  { title: "Active Orders", icon: "clipboard-check", route: "/seller/activeorders" },
  { title: "Total Orders", icon: "clipboard-list", route: "/seller/orders" },
  { title: "Deals", icon: "sale", route: "/seller/deals" },
  { title: "Sales Report", icon: "chart-line", route: "/seller/salesreport" },
  { title: "Reviews", icon: "star-outline", route: "/seller/reviews" },
];

export default function SellerHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [locationText, setLocationText] = useState("Fetching location...");
  const [showUpgrade, setShowUpgrade] = useState(false);

  /* 🔥 NEW STATES */
  const [isShopOpen, setIsShopOpen] = useState(true);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [subscriptionText, setSubscriptionText] = useState("Free Trial");
  const [summary, setSummary] = useState({
    orders: 0,
    earnings: 0,
    pending: 0,
  });

  /* 🔐 LOAD SESSION */
  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
      if (!t) {
        router.replace("/common/selection");
        return;
      }
      setToken(t);
      getCurrentLocation();
    })();
  }, []);

  /* 🔁 ANDROID onResume */
  useFocusEffect(
    useCallback(() => {
      if (token) {
        fetchShopProfile(token);
        loadDashboardSummary();
      }
    }, [token])
  );

  /* 📍 LOCATION */
  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocationText("Location permission denied");
        return;
      }

      const loc = await Location.getLastKnownPositionAsync({});
      if (!loc) return;

      const geo = await Location.reverseGeocodeAsync(loc.coords);
      if (geo.length) {
        setLocationText(`${geo[0].city ?? ""}, ${geo[0].region ?? ""}`);
      }
    } catch {}
  };

  /* 👤 SHOP PROFILE */
  const fetchShopProfile = async (authToken: string) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/current-shopprofile`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      if (!res.ok) return;

      const data = await res.json();
      const shop = Array.isArray(data) ? data[0] : data;
      if (!shop) {
        router.replace("/seller/shopprofile");
        return;
      }

      setShopName(shop.shopName);
      setIsShopOpen(shop.isShopOpen ?? true);

      setProfileIncomplete(
        !shop.shopName || !shop.shopImage || !shop.shopState
      );

      if (shop.subscriptionPlan === "Free") {
        setSubscriptionText("Free Trial");
        if (shop.freeTrialExpired) setShowUpgrade(true);
      } else {
        setSubscriptionText(shop.subscriptionPlan);
      }
    } catch {}
  };

  /* 📊 DASHBOARD SUMMARY (UI SAFE) */
  const loadDashboardSummary = async () => {
    // 🔴 UI ONLY – replace with real API later
    setSummary({
      orders: 12,
      earnings: 3450,
      pending: 4,
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerLeft}>
          <Image
            source={require("../../assets/images/mamisumlogo.png")}
            style={styles.logo}
          />
          <View>
            <Text style={styles.shopName}>{shopName || "My Shop"}</Text>
            <Text style={styles.location}>{locationText}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Text style={styles.openText}>{isShopOpen ? "OPEN" : "CLOSED"}</Text>
          <Switch
            value={isShopOpen}
            onValueChange={setIsShopOpen}
            thumbColor="#FFF"
            trackColor={{ true: "#22C55E", false: "#EF4444" }}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      >
        {/* SUBSCRIPTION */}
        <View style={styles.subscription}>
          <MaterialCommunityIcons name="crown" size={18} color={COLORS.primary} />
          <Text style={styles.subscriptionText}>{subscriptionText}</Text>
        </View>

        {/* PROFILE WARNING */}
        {profileIncomplete && (
          <TouchableOpacity
            style={styles.warning}
            onPress={() => router.push("/seller/shopprofile")}
          >
            <MaterialCommunityIcons name="alert-circle" size={18} color="#FFF" />
            <Text style={styles.warningText}>Complete your shop profile</Text>
          </TouchableOpacity>
        )}

        {/* SUMMARY */}
        <View style={styles.summaryRow}>
          <SummaryCard label="Orders" value={summary.orders} />
          <SummaryCard label="Earnings" value={`₹${summary.earnings}`} />
          <SummaryCard label="Pending" value={summary.pending} />
        </View>

        {/* BANNER */}
        <Image
          source={{
            uri: "https://dummyimage.com/600x200/128321/ffffff&text=Mamisum+Seller",
          }}
          style={styles.banner}
        />

        {/* BRANCH */}
        <TouchableOpacity
          style={styles.branchBtn}
          onPress={() => router.push("/seller/branchdetails")}
        >
          <MaterialCommunityIcons name="storefront" size={22} color="#FFF" />
          <Text style={styles.branchText}>Check Shop Branch Details</Text>
        </TouchableOpacity>

        {/* GRID */}
        <FlatList
          data={DASHBOARD_ITEMS}
          numColumns={2}
          scrollEnabled={false}
          keyExtractor={(i) => i.title}
          columnWrapperStyle={{ justifyContent: "space-between" }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() => router.push(item.route)}
            >
              <MaterialCommunityIcons
                name={item.icon as any}
                size={36}
                color={COLORS.primary}
              />
              <Text style={styles.cardText}>{item.title}</Text>
            </TouchableOpacity>
          )}
        />
      </ScrollView>

      {/* BOTTOM NAV */}
      <View style={[styles.bottomNav, { paddingBottom: insets.bottom }]}>
        <NavItem icon="home" active />
        <NavItem icon="clipboard-list" onPress={() => router.push("/seller/orders")} />
        <NavItem icon="account" onPress={() => router.push("/seller/settings")} />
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
                router.push("/seller/subscription");
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade</Text>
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
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },

  logo: { width: 42, height: 42, resizeMode: "contain" },

  shopName: { color: "#FFF", fontSize: 16, fontWeight: "800" },
  location: { color: "#E6F4EA", fontSize: 13 },

  openText: { color: "#FFF", fontWeight: "700" },

  subscription: {
    margin: 16,
    padding: 12,
    backgroundColor: "#E6F4EA",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },

  subscriptionText: { fontWeight: "700", color: COLORS.textDark },

  warning: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    backgroundColor: COLORS.danger,
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },

  warningText: { color: "#FFF", fontWeight: "700" },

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

  summaryValue: { fontSize: 16, fontWeight: "800", color: COLORS.textDark },
  summaryLabel: { fontSize: 12, color: COLORS.textMuted },

  banner: { width: "100%", height: 140 },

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
    textAlign: "center",
  },

  bottomNav: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 64,
    backgroundColor: "#FFF",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: COLORS.border,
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

  upgradeTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textDark,
    marginTop: 12,
  },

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
});
