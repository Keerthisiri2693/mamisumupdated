import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  RefreshControl,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useRouter, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHandler } from "react-native";
import { useTranslation } from "react-i18next";

const API_BASE_URL = "https://api.mamisum.com";

/** Normalize full URLs, relative upload paths and object-shaped image values. */
const getShopImageUrl = (shop: any): string | null => {
  if (!shop) return null;

  const rawImage =
    shop.shopImage ??
    shop.shopImageUrl ??
    shop.profileImage ??
    shop.shopLogo ??
    shop.logo ??
    shop.image ??
    null;

  const imageValue =
    typeof rawImage === "string"
      ? rawImage.trim()
      : rawImage?.url ?? rawImage?.uri ?? rawImage?.path ?? rawImage?.imageUrl ?? "";

  if (typeof imageValue !== "string" || !imageValue.trim()) return null;

  const value = imageValue.trim();
  if (/^(https?:|file:|content:|data:)/i.test(value)) return value;

  return `${API_BASE_URL}/${value.replace(/^\/+/, "")}`;
};

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  primaryDark: "#0B5D20",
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
  },
  {
    key: "listofproducts",
    icon: "package-variant-closed",
  },
  {
    key: "activeorders",
    icon: "clipboard-check-outline",
  },
  {
    key: "totalorders",
    icon: "receipt-text-outline",
  },
  {
    key: "deals",
    icon: "tag-multiple-outline",
  },
  {
    key: "salesreport",
    icon: "chart-box-outline",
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
  const [refreshing, setRefreshing] = useState(false);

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

    // Primary shop is the oldest shop. Keep the previously selected shop active.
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

    const savedShopId = await AsyncStorage.getItem("shopId");
    const activeShop =
      shops.find((shop: any) =>
        String(shop.id || shop._id || "") === String(savedShopId || "")
      ) || primaryShop;

    setPrimaryShop(primaryShop);
    setAllShops(shops);

    const activeShopId = String(activeShop.id || activeShop._id || "");
    setShopId(activeShopId);
    setShopName(activeShop.shopName || "");
    setLocationText(activeShop.shopCity || "");
    const imageUrl = getShopImageUrl(activeShop);
    console.log("Seller profile image value:", activeShop.shopImage);
    console.log("Seller profile image URL:", imageUrl);
    setProfileImage(imageUrl);

    await AsyncStorage.multiSet([
      ["shopId", activeShopId],
      ["shopName", activeShop.shopName || ""],
      ["profileImage", imageUrl ?? ""],
    ]);

    if (
      activeShop.subscriptionPlan === "Free" &&
      activeShop.freeTrialExpired === true
    ) {
      setShowUpgrade(true);
    } else {
      setShowUpgrade(false);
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

  const handleRefresh = async () => {
    if (!token || !shopId || refreshing) return;
    setRefreshing(true);
    try {
      await loadDashboardSummary();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />

      {/* PREMIUM HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <View style={styles.logoWrap}>
              <Image
                source={require("../../assets/images/mamisumlogo.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowBranchModal(true)}
              style={styles.shopInfo}
            >
              <View style={styles.shopNameRow}>
                <Text style={styles.shopName} numberOfLines={1}>
                  {shopName || "My Shop"}
                </Text>
                {primaryShop?.isApproved && (
                  <MaterialCommunityIcons
                    name="check-decagram"
                    size={17}
                    color="#D8F3DC"
                    style={{ marginLeft: 5 }}
                  />
                )}
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={18}
                  color="#E8F5E9"
                  style={{ marginLeft: 2 }}
                />
              </View>
              <View style={styles.locationRow}>
                <MaterialCommunityIcons name="map-marker-outline" size={13} color="#D8F3DC" />
                <Text style={styles.location} numberOfLines={1}>{locationText}</Text>
              </View>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.profileBtn}
            onPress={() => router.push("/sellerhome/shopsetting")}
            activeOpacity={0.8}
          >
            {profileImage ? (
              <Image
                key={profileImage}
                source={{ uri: profileImage }}
                style={styles.profileImage}
                resizeMode="cover"
                onLoad={() => console.log("Seller profile image loaded")}
                onError={(error) => {
                  console.log("Seller profile image failed:", profileImage, error.nativeEvent);
                  setProfileImage(null);
                }}
              />
            ) : (
              <MaterialCommunityIcons name="account-circle" size={34} color="#FFFFFF" />
            )}
            <View style={styles.profileOnlineDot} />
          </TouchableOpacity>
        </View>

        <View style={styles.headerIntro}>
          <Text style={styles.headerEyebrow}>SELLER workspace</Text>
          <Text style={styles.headerTitle}>Dashboard</Text>
          <Text style={styles.headerSubtitle}>Here’s what’s happening with your shop today.</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + 112 }}
      >
        {/* TODAY SUMMARY */}
        <View style={styles.sectionHeadingRow}>
          <View>
            <Text style={styles.sectionTitle}>Today at a glance</Text>
            <Text style={styles.sectionSubtitle}>Your shop performance</Text>
          </View>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        </View>

        <View style={styles.summaryRow}>
          <SummaryCard
            label={t("totalorders")}
            value={summary.todayOrders}
            icon="package-variant-closed"
            tone="green"
          />
          <SummaryCard
            label={t("todaysearnings")}
            value={`₹${summary.todayEarnings.toLocaleString("en-IN")}`}
            icon="currency-inr"
            tone="mint"
          />
          <SummaryCard
            label={t("pending")}
            value={summary.pending}
            icon="clock-outline"
            tone="amber"
          />
        </View>

        {/* ORDER ATTENTION PANEL: show only when action is needed */}
        {summary.pending > 0 && (
        <TouchableOpacity
          style={[styles.attentionCard, summary.pending > 0 && styles.attentionCardActive]}
          activeOpacity={0.86}
          onPress={() =>
            router.push({ pathname: "/sellerhome/selleroder", params: { status: "Pending" } })
          }
        >
          <View style={[styles.attentionIcon, summary.pending > 0 && styles.attentionIconActive]}>
            <MaterialCommunityIcons
              name={summary.pending > 0 ? "bell-ring-outline" : "check-decagram-outline"}
              size={22}
              color={summary.pending > 0 ? "#A16207" : COLORS.primary}
            />
          </View>
          <View style={styles.attentionCopy}>
            <Text style={styles.attentionTitle}>
              {summary.pending > 0 ? "Orders need your attention" : "You're all caught up"}
            </Text>
            <Text style={styles.attentionSubtitle}>
              {summary.pending > 0
                ? `${summary.pending} pending ${summary.pending === 1 ? "order" : "orders"} waiting for action`
                : "No pending orders right now. Keep your shop moving!"}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.textMuted} />
        </TouchableOpacity>
        )}

        {/* BRANCH DETAILS CTA */}
        <TouchableOpacity
          style={styles.branchBtn}
          onPress={() => router.push("/sellerhome/branchdetails")}
          activeOpacity={0.85}
        >
          <View style={styles.branchIconWrap}>
            <MaterialCommunityIcons name="storefront-outline" size={23} color={COLORS.primary} />
          </View>
          <View style={styles.branchCopy}>
            <Text style={styles.branchButtonTitle}>Shop & branch details</Text>
            <Text style={styles.branchSubtitle}>{t("checkshopBranchDetails")}</Text>
          </View>
          <MaterialCommunityIcons name="arrow-right" size={21} color={COLORS.primary} />
        </TouchableOpacity>

        {/* SHOP MANAGEMENT - REDESIGNED ACTIONS */}
        <View style={styles.manageHeadingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Manage your shop</Text>
            <Text style={styles.sectionSubtitle}>Everything you need, in one place</Text>
          </View>
          <View style={styles.toolsCountPill}>
            <MaterialCommunityIcons name="view-grid-outline" size={13} color={COLORS.primary} />
            <Text style={styles.toolsCountText}>6 TOOLS</Text>
          </View>
        </View>

        {/* FEATURED: ADD PRODUCT */}
        <TouchableOpacity
          style={styles.addProductCard}
          activeOpacity={0.88}
          onPress={() => router.push({ pathname: "/sellerhome/ProductLibraryScreen" as any, params: { shopId } })}
        >
          <View style={styles.addProductIconOuter}>
            <MaterialCommunityIcons name="tag-plus-outline" size={29} color="#FFFFFF" />
          </View>
          <View style={styles.addProductCopy}>
            <Text style={styles.addProductEyebrow}>GROW YOUR CATALOG</Text>
            <Text style={styles.addProductTitle}>{t("addproduct")}</Text>
            <Text style={styles.addProductSubtitle}>Add photos, prices and product details</Text>
          </View>
          <View style={styles.addProductArrow}>
            <MaterialCommunityIcons name="arrow-up-right" size={21} color={COLORS.primaryDark} />
          </View>
          <View style={styles.addProductDecor} />
        </TouchableOpacity>

        {/* OTHER SHOP TOOLS */}
        <View style={styles.actionGrid}>
          {DASHBOARD_ITEMS.filter((item) => item.key !== "addproduct").map((item, index) => {
            const description = item.key === "listofproducts"
              ? "Update and organize your items"
              : item.key === "activeorders"
                ? "Review orders that need attention"
                : item.key === "totalorders"
                  ? "Track all customer orders"
                  : item.key === "deals"
                    ? "Create offers for your customers"
                    : "Track revenue and shop performance";

            const iconBackground = index % 3 === 0
              ? styles.actionIconGreen
              : index % 3 === 1
                ? styles.actionIconMint
                : styles.actionIconSoft;

            return (
              <TouchableOpacity
                key={item.key}
                style={styles.actionCard}
                activeOpacity={0.84}
                onPress={() => {
                  switch (item.key) {
                    case "activeorders":
                      router.push({ pathname: "/sellerhome/selleroder", params: { status: "Pending" } });
                      break;
                    case "totalorders":
                      router.push({ pathname: "/sellerhome/sellertotalorders", params: { status: "All" } });
                      break;
                    case "listofproducts":
                      router.push({ pathname: "/sellerhome/AdminProductsScreen", params: { status: "All" } });
                      break;
                    case "deals":
                      router.push({ pathname: "/sellerhome/dealspage", params: { status: "All" } });
                      break;
                    case "salesreport":
                      router.push({ pathname: "/sellerhome/salesreport", params: { status: "All" } });
                      break;
                    default:
                      break;
                  }
                }}
              >
                <View style={styles.actionCardTop}>
                  <View style={[styles.actionIcon, iconBackground]}>
                    <MaterialCommunityIcons name={item.icon as IconName} size={23} color={COLORS.primary} />
                  </View>
                  {item.key === "activeorders" && summary.pending > 0 ? (
                    <View style={styles.pendingCountPill}>
                      <View style={styles.pendingCountDot} />
                      <Text style={styles.pendingCountText}>{summary.pending} pending</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.actionCardTitle} numberOfLines={1}>{t(item.key)}</Text>
                <Text style={styles.actionCardDescription} numberOfLines={2}>{description}</Text>
                <View style={styles.actionCardDivider} />
                <View style={styles.actionCardFooter}>
                  <Text style={styles.actionCardLink}>View details</Text>
                  <MaterialCommunityIcons name="arrow-right" size={16} color={COLORS.primary} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* FLOATING BOTTOM NAV */}
      <View style={[styles.bottomNav, { bottom: insets.bottom + 10 }]}>
        <NavItem icon="home-variant" label="Home" active />
        <NavItem
          icon="clipboard-list-outline"
          label="Orders"
          onPress={() => router.push({ pathname: "/sellerhome/selleroder", params: { status: "Pending" } })}
        />
        <NavItem
          icon="account-outline"
          label="Profile"
          onPress={() => router.push({ pathname: "/sellerhome/shopsetting", params: { shopId: shopId } })}
        />
      </View>

      {/* UPGRADE MODAL */}
      <Modal visible={showUpgrade} transparent animationType="fade" onRequestClose={() => setShowUpgrade(false)}>
        <View style={styles.overlay}>
          <View style={styles.upgradeCard}>
            <View style={styles.upgradeIconWrap}>
              <MaterialCommunityIcons name="crown-outline" size={38} color={COLORS.primary} />
            </View>
            <Text style={styles.upgradeTitle}>Free Trial Expired</Text>
            <Text style={styles.upgradeText}>Upgrade your plan to continue using all seller features.</Text>
            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={() => {
                setShowUpgrade(false);
                router.push("/sellerhome/subscription" as any);
              }}
            >
              <Text style={styles.upgradeBtnText}>Upgrade plan</Text>
              <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* BRANCH SELECTOR */}
      <Modal visible={showBranchModal} transparent animationType="slide" onRequestClose={() => setShowBranchModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.branchModal}>
            <View style={styles.modalHandle} />
            <View style={styles.branchModalHeader}>
              <View>
                <Text style={styles.branchTitle}>Select shop</Text>
                <Text style={styles.branchModalSubtitle}>Choose which shop you want to manage</Text>
              </View>
              <TouchableOpacity style={styles.modalCloseIcon} onPress={() => setShowBranchModal(false)}>
                <MaterialCommunityIcons name="close" size={20} color={COLORS.textDark} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {allShops.map((shop: any, index: number) => {
                const currentShopId = String(shop.id || shop._id || "");
                const isPrimary = String(primaryShop?.id || primaryShop?._id || "") === currentShopId;
                const isActive = String(shopId || "") === currentShopId;

                return (
                  <TouchableOpacity
                    key={currentShopId || index}
                    style={[styles.branchItem, isActive && styles.branchItemActive]}
                    onPress={async () => {
                      setShopId(currentShopId);
                      setShopName(shop.shopName || "");
                      setLocationText(shop.shopCity || "");
                      const imageUrl = getShopImageUrl(shop);
                      setProfileImage(imageUrl);
                      console.log("Selected shop profile image URL:", imageUrl);

                      await AsyncStorage.multiSet([
                        ["shopId", currentShopId],
                        ["shopName", shop.shopName || ""],
                        ["profileImage", imageUrl ?? ""],
                      ]);
                      setShowBranchModal(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <View style={styles.branchItemIcon}>
                      <MaterialCommunityIcons name="storefront-outline" size={22} color={COLORS.primary} />
                    </View>
                    <View style={styles.branchItemCopy}>
                      <Text style={styles.branchName} numberOfLines={1}>{shop.shopName || "My Shop"}</Text>
                      <Text style={styles.branchCity} numberOfLines={1}>{shop.shopCity || "Location not added"}</Text>
                      {isPrimary && <Text style={styles.primaryShopLabel}>PRIMARY SHOP</Text>}
                    </View>
                    {isActive && <MaterialCommunityIcons name="check-circle" size={23} color={COLORS.primary} />}
                  </TouchableOpacity>
                );
              })}
              {allShops.length === 0 && (
                <Text style={styles.emptyBranchText}>No shops available.</Text>
              )}
            </ScrollView>
            <TouchableOpacity style={styles.branchClose} onPress={() => setShowBranchModal(false)}>
              <Text style={styles.branchCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* COMPONENTS */
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

type SummaryCardProps = {
  label: string;
  value: string | number;
  icon: IconName;
  tone: "green" | "mint" | "amber";
};

const SummaryCard = ({ label, value, icon, tone }: SummaryCardProps) => {
  const toneStyle = tone === "amber"
    ? styles.summaryIconAmber
    : tone === "mint"
      ? styles.summaryIconMint
      : styles.summaryIconGreen;

  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, toneStyle]}>
        <MaterialCommunityIcons name={icon} size={18} color={tone === "amber" ? "#A16207" : COLORS.primary} />
      </View>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.summaryLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
};

type NavItemProps = {
  icon: IconName;
  label: string;
  active?: boolean;
  onPress?: () => void;
};

const NavItem = ({ icon, label, active = false, onPress }: NavItemProps) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress} activeOpacity={0.75}>
    <MaterialCommunityIcons
      name={icon}
      size={23}
      color={active ? COLORS.primary : COLORS.textMuted}
    />
    <Text style={[styles.navLabel, active && styles.navLabelActive]}>{label}</Text>
  </TouchableOpacity>
);

/* STYLES */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 18,
    paddingBottom: 25,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  headerTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerLeft: { flexDirection: "row", alignItems: "center", flex: 1, marginRight: 12 },
  logoWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start",
    marginRight: 12,
    minWidth: 58,
  },
  logo: { width: 58, height: 58 },
  shopInfo: { flex: 1 },
  shopNameRow: { flexDirection: "row", alignItems: "center" },
  shopName: { color: "#FFFFFF", fontSize: 16, fontWeight: "800", maxWidth: 190 },
  locationRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  location: { color: "#D8F3DC", fontSize: 12, marginLeft: 3, flexShrink: 1 },
  profileBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#D8F3DC",
    overflow: "hidden",
  },
  profileImage: { width: 44, height: 44, borderRadius: 22 },
  profileOnlineDot: {
    position: "absolute", right: 0, bottom: 0, width: 10, height: 10, borderRadius: 5,
    backgroundColor: "#86EFAC", borderWidth: 1.5, borderColor: COLORS.primaryDark,
  },
  headerIntro: { marginTop: 25 },
  headerEyebrow: { color: "#B7E4C7", fontSize: 10, fontWeight: "800", letterSpacing: 1.5 },
  headerTitle: { color: "#FFFFFF", fontSize: 27, fontWeight: "900", marginTop: 3 },
  headerSubtitle: { color: "#D8F3DC", fontSize: 12, marginTop: 4 },

  sectionHeadingRow: {
    marginHorizontal: 18, marginTop: 22, marginBottom: 12,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
  },
  sectionTitle: { color: COLORS.textDark, fontSize: 17, fontWeight: "800" },
  sectionSubtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  livePill: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 6,
    backgroundColor: "#E7F6EC", borderRadius: 20,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#16A34A", marginRight: 5 },
  liveText: { color: COLORS.primary, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },

  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginHorizontal: 16 },
  summaryCard: {
    width: "31.5%", minHeight: 128, backgroundColor: COLORS.card, borderRadius: 18,
    paddingHorizontal: 10, paddingVertical: 13, alignItems: "flex-start",
    borderWidth: 1, borderColor: "#EAF1EC", elevation: 2,
    shadowColor: "#173B27", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 7,
  },
  summaryIcon: { width: 32, height: 32, borderRadius: 11, justifyContent: "center", alignItems: "center", marginBottom: 10 },
  summaryIconGreen: { backgroundColor: "#E4F5E9" },
  summaryIconMint: { backgroundColor: "#DDF7EF" },
  summaryIconAmber: { backgroundColor: "#FEF3C7" },
  summaryValue: { color: COLORS.textDark, fontSize: 17, fontWeight: "900", maxWidth: "100%" },
  summaryLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "600", marginTop: 4, lineHeight: 14 },

  attentionCard: {
    marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: 18,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCEDE1",
    flexDirection: "row", alignItems: "center",
  },
  attentionCardActive: { backgroundColor: "#FFFBEB", borderColor: "#F5D78E" },
  attentionIcon: {
    width: 42, height: 42, borderRadius: 14, backgroundColor: "#E8F5E9",
    justifyContent: "center", alignItems: "center",
  },
  attentionIconActive: { backgroundColor: "#FEF3C7" },
  attentionCopy: { flex: 1, marginLeft: 11, marginRight: 7 },
  attentionTitle: { color: COLORS.textDark, fontSize: 12, fontWeight: "900" },
  attentionSubtitle: { color: COLORS.textMuted, fontSize: 10, lineHeight: 15, marginTop: 4 },

  branchBtn: {
    marginHorizontal: 16, marginTop: 18, padding: 13, borderRadius: 17,
    backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#DCEDE1",
    flexDirection: "row", alignItems: "center", elevation: 1,
  },
  branchIconWrap: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#E8F5E9", justifyContent: "center", alignItems: "center" },
  branchCopy: { flex: 1, marginLeft: 12 },
  branchButtonTitle: { color: COLORS.textDark, fontSize: 13, fontWeight: "800" },
  branchSubtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },

  manageHeadingRow: {
    marginHorizontal: 18, marginTop: 25, marginBottom: 13,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  toolsCountPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "#E7F3EA", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7,
  },
  toolsCountText: { color: COLORS.primary, fontSize: 9, fontWeight: "900", letterSpacing: 0.6 },
  addProductCard: {
    marginHorizontal: 16, marginBottom: 13, minHeight: 132, borderRadius: 21,
    padding: 17, backgroundColor: COLORS.primaryDark, flexDirection: "row", alignItems: "center",
    overflow: "hidden", elevation: 4, shadowColor: "#0B5D20",
    shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.16, shadowRadius: 9,
  },
  addProductIconOuter: {
    width: 55, height: 55, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center",
  },
  addProductCopy: { flex: 1, marginLeft: 13, marginRight: 7, zIndex: 1 },
  addProductEyebrow: { color: "#BFE8C9", fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  addProductTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "900", marginTop: 5 },
  addProductSubtitle: { color: "#D8EBDD", fontSize: 10, lineHeight: 15, marginTop: 4 },
  addProductArrow: {
    width: 35, height: 35, borderRadius: 12, backgroundColor: "#E4F3E8",
    alignItems: "center", justifyContent: "center", zIndex: 1,
  },
  addProductDecor: {
    position: "absolute", width: 145, height: 145, borderRadius: 73,
    right: -45, top: -78, borderWidth: 1, borderColor: "rgba(255,255,255,0.10)",
  },
  actionGrid: {
    paddingHorizontal: 16, paddingBottom: 7, flexDirection: "row", flexWrap: "wrap",
    justifyContent: "space-between",
  },
  actionCard: {
    width: "48.4%",
    minHeight: 164,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E4EEE7",
    elevation: 2,
    shadowColor: "#173B27",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.055,
    shadowRadius: 7,
  },
  actionCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    minHeight: 43,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E8F5EC",
  },
  actionIconGreen: { backgroundColor: "#E7F4E9" },
  actionIconMint: { backgroundColor: "#E1F4EF" },
  actionIconSoft: { backgroundColor: "#EFF5F0" },
  actionCardTitle: { color: COLORS.textDark, fontSize: 13, fontWeight: "900", marginBottom: 5 },
  actionCardDescription: { color: COLORS.textMuted, fontSize: 10, lineHeight: 15, minHeight: 30 },
  actionCardDivider: { height: 1, backgroundColor: "#EDF2EE", marginTop: 10, marginBottom: 8 },
  actionCardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  actionCardLink: { color: COLORS.primary, fontSize: 10, fontWeight: "800" },
  pendingCountPill: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFF4E5", borderRadius: 12, paddingHorizontal: 7, paddingVertical: 5 },
  pendingCountDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#D97706", marginRight: 4 },
  pendingCountText: { color: "#9A5B0A", fontSize: 8, fontWeight: "900" },
  badge: {
    position: "absolute", top: 12, right: 12, minWidth: 23, height: 23, borderRadius: 12,
    backgroundColor: COLORS.danger, justifyContent: "center", alignItems: "center", paddingHorizontal: 6,
    borderWidth: 2, borderColor: "#FFFFFF",
  },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" },

  bottomNav: {
    position: "absolute", left: 22, right: 22, height: 66, backgroundColor: "#FFFFFF",
    borderRadius: 22, flexDirection: "row", justifyContent: "space-around", alignItems: "center",
    elevation: 12, shadowColor: "#123B24", shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.13, shadowRadius: 12, borderWidth: 1, borderColor: "#EDF3EF",
  },
  navItem: { flex: 1, height: "100%", justifyContent: "center", alignItems: "center" },
  navLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: "600", marginTop: 3 },
  navLabelActive: { color: COLORS.primary, fontWeight: "800" },

  overlay: { flex: 1, backgroundColor: "rgba(8, 24, 14, 0.52)", justifyContent: "center", alignItems: "center", padding: 20 },
  upgradeCard: { width: "100%", maxWidth: 360, backgroundColor: "#FFFFFF", borderRadius: 25, padding: 25, alignItems: "center" },
  upgradeIconWrap: { width: 74, height: 74, borderRadius: 24, backgroundColor: "#E8F5E9", justifyContent: "center", alignItems: "center", marginBottom: 16 },
  upgradeTitle: { fontSize: 20, fontWeight: "900", color: COLORS.textDark },
  upgradeText: { fontSize: 13, color: COLORS.textMuted, textAlign: "center", marginVertical: 12, lineHeight: 20 },
  upgradeBtn: { width: "100%", backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 5 },
  upgradeBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },

  branchModal: { width: "100%", maxWidth: 430, backgroundColor: "#FFFFFF", borderRadius: 25, padding: 18, maxHeight: "75%" },
  modalHandle: { width: 38, height: 4, borderRadius: 3, backgroundColor: "#DCE5DE", alignSelf: "center", marginBottom: 17 },
  branchModalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  branchTitle: { fontSize: 19, fontWeight: "900", color: COLORS.textDark },
  branchModalSubtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
  modalCloseIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: "#F1F6F2", justifyContent: "center", alignItems: "center" },
  branchItem: { padding: 12, borderRadius: 16, borderWidth: 1, borderColor: "#E7EEE9", marginBottom: 10, flexDirection: "row", alignItems: "center" },
  branchItemActive: { borderColor: COLORS.primary, backgroundColor: "#F0F8F2" },
  branchItemIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#E8F5E9", justifyContent: "center", alignItems: "center" },
  branchItemCopy: { flex: 1, marginLeft: 11, marginRight: 8 },
  branchName: { fontSize: 14, fontWeight: "800", color: COLORS.textDark },
  branchCity: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  primaryShopLabel: { color: COLORS.primary, fontSize: 9, fontWeight: "900", letterSpacing: 0.7, marginTop: 5 },
  emptyBranchText: { textAlign: "center", color: COLORS.textMuted, paddingVertical: 24, fontSize: 13 },
  branchClose: { marginTop: 10, alignItems: "center", backgroundColor: "#EFF7F1", paddingVertical: 13, borderRadius: 13 },
  branchCloseText: { color: COLORS.primary, fontWeight: "800", fontSize: 13 },
});
