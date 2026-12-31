import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Image,
  Modal,
  Switch,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import type { ComponentProps } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useRouter, useFocusEffect } from "expo-router";
import type { Href } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const API_BASE_URL = "https://api.mamisum.com";

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#E5E7EB",
  danger: "#DC2626",
};

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

type DashboardItem = {
  title: string;
  icon: IconName;
  route: Href;
};

const DASHBOARD_ITEMS: DashboardItem[] = [
  { title: "Add New Products", icon: "plus-box", route: "/sellerhome/addNewProduct" },
  { title: "List of Products", icon: "format-list-bulleted", route: "/sellerhome/AdminProductsScreen" },
  { title: "Active Orders", icon: "clipboard-check", route: "/sellerhome/selleroder" },
  { title: "Total Orders", icon: "clipboard-list", route: "/sellerhome/sellertotalorders" },
  { title: "Deals", icon: "sale", route: "/sellerhome/Deals" },
  { title: "Sales Report", icon: "chart-line", route: "/sellerhome/salesreport" },
  { title: "Reviews", icon: "star-outline", route: "/sellerhome/reviews" },
];

type ShopProfile = {
  shopName?: string;
  shopImage?: string;
  shopState?: string;
  isShopOpen?: boolean;
  subscriptionPlan?: string;
  freeTrialExpired?: boolean;
};

type Summary = {
  orders: number;
  earnings: number;
  pending: number;
};

const EMPTY_SUMMARY: Summary = {
  orders: 0,
  earnings: 0,
  pending: 0,
};

export default function SellerHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shopName, setShopName] = useState("My Shop");
  const [locationText, setLocationText] = useState("Fetching location...");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [isShopOpen, setIsShopOpen] = useState(true);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [subscriptionText, setSubscriptionText] = useState("Free Trial");
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);

  const getCurrentLocation = useCallback(async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        setLocationText("Location permission denied");
        return;
      }

      let location = await Location.getLastKnownPositionAsync({});

      if (!location) {
        location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }

      const addresses = await Location.reverseGeocodeAsync(location.coords);
      const address = addresses[0];

      if (address) {
        const city = address.city || address.subregion || "";
        const region = address.region || "";
        const formatted = [city, region].filter(Boolean).join(", ");
        setLocationText(formatted || "Location available");
      } else {
        setLocationText("Location available");
      }
    } catch (error) {
      console.warn("Unable to get current location:", error);
      setLocationText("Location unavailable");
    }
  }, []);

  const fetchShopProfile = useCallback(
    async (authToken: string) => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/ShopProfile/current-shopprofile`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${authToken}`,
              Accept: "application/json",
            },
          }
        );

        if (response.status === 404) {
          router.replace("/sellerhome/shopprofile");
          return;
        }

        if (!response.ok) {
          throw new Error(`Shop profile request failed (${response.status})`);
        }

        const data: unknown = await response.json();
        const shop = Array.isArray(data)
          ? (data[0] as ShopProfile | undefined)
          : (data as ShopProfile | null);

        if (!shop) {
          setShopName("My Shop");
          setProfileIncomplete(true);
          router.replace("/sellerhome/shopprofile");
          return;
        }

        setShopName(shop.shopName?.trim() || "My Shop");
        setIsShopOpen(shop.isShopOpen ?? true);

        setProfileIncomplete(
          !shop.shopName?.trim() || !shop.shopImage || !shop.shopState
        );

        if (shop.subscriptionPlan === "Free" || !shop.subscriptionPlan) {
          setSubscriptionText("Free Trial");
          setShowUpgrade(Boolean(shop.freeTrialExpired));
        } else {
          setSubscriptionText(shop.subscriptionPlan);
          setShowUpgrade(false);
        }
      } catch (error) {
        console.warn("Unable to load shop profile:", error);
      }
    },
    [router]
  );

  const loadDashboardSummary = useCallback(async () => {
    // No summary endpoint was included in the supplied code.
    // Keep neutral values rather than displaying fabricated order/earning totals.
    setSummary(EMPTY_SUMMARY);
  }, []);

  // Load the saved session once.
  useEffect(() => {
    let isMounted = true;

    const loadSession = async () => {
      try {
        const savedToken = await AsyncStorage.getItem("token");

        if (!isMounted) return;

        if (!savedToken) {
          router.replace("/common/selectionpage");
          return;
        }

        setToken(savedToken);
        void getCurrentLocation();
      } catch (error) {
        console.warn("Unable to load session:", error);
        if (isMounted) {
          router.replace("/common/selectionpage");
        }
      }
    };

    void loadSession();

    return () => {
      isMounted = false;
    };
  }, [getCurrentLocation, router]);

  // Refresh shop details whenever the seller dashboard becomes active.
  useFocusEffect(
    useCallback(() => {
      if (!token) return;

      let active = true;
      setLoading(true);

      const loadDashboard = async () => {
        try {
          await Promise.all([
            fetchShopProfile(token),
            loadDashboardSummary(),
          ]);
        } finally {
          if (active) setLoading(false);
        }
      };

      void loadDashboard();

      return () => {
        active = false;
      };
    }, [token, fetchShopProfile, loadDashboardSummary])
  );

  const handleShopStatusChange = (value: boolean) => {
    // This only updates the screen state. Connect this to the backend's
    // shop open/close API when its endpoint and request format are available.
    setIsShopOpen(value);
  };

  const renderDashboardItem = ({
    item,
  }: {
    item: DashboardItem;
  }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => router.push(item.route)}
    >
      <MaterialCommunityIcons
        name={item.icon}
        size={36}
        color={COLORS.primary}
      />
      <Text style={styles.cardText}>{item.title}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerLeft}>
          <Image
            source={require("../../assets/images/mamisumlogo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <View style={styles.shopInfo}>
            <Text style={styles.shopName} numberOfLines={1}>
              {shopName}
            </Text>
            <Text style={styles.location} numberOfLines={1}>
              {locationText}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <Text style={styles.openText}>
            {isShopOpen ? "OPEN" : "CLOSED"}
          </Text>
          <Switch
            value={isShopOpen}
            onValueChange={handleShopStatusChange}
            thumbColor="#FFFFFF"
            trackColor={{ true: "#22C55E", false: "#EF4444" }}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingBottom: insets.bottom + 100,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.subscription}>
          <MaterialCommunityIcons
            name="crown"
            size={18}
            color={COLORS.primary}
          />
          <Text style={styles.subscriptionText}>{subscriptionText}</Text>
          {loading ? (
            <ActivityIndicator
              size="small"
              color={COLORS.primary}
              style={styles.subscriptionLoader}
            />
          ) : null}
        </View>

        {profileIncomplete ? (
          <TouchableOpacity
            style={styles.warning}
            activeOpacity={0.85}
            onPress={() => router.push("/sellerhome/shopprofile")}
          >
            <MaterialCommunityIcons
              name="alert-circle"
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.warningText}>
              Complete your shop profile
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        ) : null}

        <View style={styles.summaryRow}>
          <SummaryCard label="Orders" value={summary.orders} />
          <SummaryCard
            label="Earnings"
            value={`₹${summary.earnings.toLocaleString("en-IN")}`}
          />
          <SummaryCard label="Pending" value={summary.pending} />
        </View>

        <View style={styles.banner}>
          <View style={styles.bannerContent}>
            <Text style={styles.bannerTitle}>Welcome to Mamisum</Text>
            <Text style={styles.bannerSubtitle}>
              Manage your shop and grow your business
            </Text>
          </View>
          <MaterialCommunityIcons
            name="storefront-outline"
            size={54}
            color="#FFFFFF"
          />
        </View>

        <TouchableOpacity
          style={styles.branchBtn}
          activeOpacity={0.85}
          onPress={() => router.push("/sellerhome/branchdetails")}
        >
          <MaterialCommunityIcons
            name="storefront"
            size={22}
            color="#FFFFFF"
          />
          <Text style={styles.branchText}>Check Shop Branch Details</Text>
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <FlatList
          data={DASHBOARD_ITEMS}
          numColumns={2}
          scrollEnabled={false}
          keyExtractor={(item) => item.title}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.gridContent}
          renderItem={renderDashboardItem}
        />
      </ScrollView>

      <View
        style={[
          styles.bottomNav,
          { paddingBottom: Math.max(insets.bottom, 8) },
        ]}
      >
        <NavItem icon="home" active onPress={() => router.replace("/sellerhome/sellerhome")} />
        <NavItem
          icon="clipboard-list"
          onPress={() => router.push("/sellerhome/sellertotalorders")}
        />
        <NavItem
          icon="account"
          onPress={() => router.push("/sellerhome/shopsetting")}
        />
      </View>

      <Modal
        visible={showUpgrade}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUpgrade(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.upgradeCard}>
            <MaterialCommunityIcons
              name="crown-outline"
              size={56}
              color={COLORS.primary}
            />
            <Text style={styles.upgradeTitle}>Free Trial Expired</Text>
            <Text style={styles.upgradeText}>
              Upgrade your plan to continue using seller features.
            </Text>

            <TouchableOpacity
              style={styles.upgradeBtn}
              activeOpacity={0.85}
              onPress={() => {
                setShowUpgrade(false);
                router.push("/sellerhome/subscription");
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={() => setShowUpgrade(false)}
            >
              <Text style={styles.closeModalText}>Maybe later</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

type SummaryCardProps = {
  label: string;
  value: string | number;
};

const SummaryCard = ({ label, value }: SummaryCardProps) => (
  <View style={styles.summaryCard}>
    <Text style={styles.summaryValue} numberOfLines={1}>
      {value}
    </Text>
    <Text style={styles.summaryLabel}>{label}</Text>
  </View>
);

type NavItemProps = {
  icon: IconName;
  active?: boolean;
  onPress: () => void;
};

const NavItem = ({ icon, active = false, onPress }: NavItemProps) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.7}
    style={styles.navItem}
    accessibilityRole="button"
  >
    <MaterialCommunityIcons
      name={icon}
      size={26}
      color={active ? COLORS.primary : COLORS.textMuted}
    />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginRight: 8,
  },
  shopInfo: {
    flex: 1,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  logo: {
    width: 42,
    height: 42,
  },
  shopName: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  location: {
    color: "#E6F4EA",
    fontSize: 12,
    marginTop: 2,
  },
  openText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
  },
  subscription: {
    margin: 16,
    padding: 12,
    backgroundColor: "#E6F4EA",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  subscriptionText: {
    fontWeight: "700",
    color: COLORS.textDark,
  },
  subscriptionLoader: {
    marginLeft: "auto",
  },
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
  warningText: {
    color: "#FFFFFF",
    fontWeight: "700",
    flex: 1,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000000",
    shadowOpacity: 0.05,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textDark,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  banner: {
    marginHorizontal: 16,
    minHeight: 132,
    padding: 18,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  bannerContent: {
    flex: 1,
    paddingRight: 12,
  },
  bannerTitle: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
  },
  bannerSubtitle: {
    color: "#E6F4EA",
    fontSize: 12,
    marginTop: 6,
    lineHeight: 18,
  },
  branchBtn: {
    margin: 16,
    marginBottom: 12,
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  branchText: {
    color: "#FFFFFF",
    fontWeight: "700",
    flex: 1,
    textAlign: "center",
  },
  gridContent: {
    paddingHorizontal: 16,
  },
  gridRow: {
    justifyContent: "space-between",
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.card,
    paddingVertical: 24,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 14,
    elevation: 2,
    shadowColor: "#000000",
    shadowOpacity: 0.04,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  cardText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textDark,
    textAlign: "center",
  },
  bottomNav: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: 64,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingTop: 8,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 40,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  upgradeCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#FFFFFF",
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
    lineHeight: 21,
  },
  upgradeBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 14,
    minWidth: 140,
    alignItems: "center",
  },
  upgradeBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  closeModalBtn: {
    padding: 12,
    marginTop: 4,
  },
  closeModalText: {
    color: COLORS.textMuted,
    fontWeight: "600",
  },
});
