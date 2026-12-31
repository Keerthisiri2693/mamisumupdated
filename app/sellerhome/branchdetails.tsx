import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ImageStyle,
  Switch,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import axios from "axios";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";

const API_BASE_URL = "https://api.mamisum.com";
const FALLBACK_SHOP_IMAGE = require("../../assets/images/account_icon.jpg");

type Shop = {
  id: string;
  shopName: string;
  ownerName: string;
  shopCategory: string[] | string;
  shopAddress: string;
  mobileNo: string;
  emailId: string;
  shopOpenTime: string;
  shopCloseTime: string;
  subscriptionPlan: string;
  shopImage?: string;
  shopOpenClose: boolean;
  shopCity: string;
};

/**
 * The API stores ShopImage as a relative path, for example:
 * images/shop_images/<filename>.webp
 * Convert it to an absolute URL before passing it to React Native Image.
 */
const getShopImageUrl = (imagePath?: string | null): string | undefined => {
  if (!imagePath || typeof imagePath !== "string") return undefined;

  const trimmedPath = imagePath.trim().replace(/\\/g, "/");
  if (!trimmedPath) return undefined;

  if (/^https?:\/\//i.test(trimmedPath)) return trimmedPath;
  if (trimmedPath.startsWith("data:")) return trimmedPath;

  return `${API_BASE_URL}/${trimmedPath.replace(/^\/+/, "")}`;
};

/** Image with a local fallback if the path is empty or the server image fails. */
function ShopProfileImage({
  imagePath,
  style,
}: {
  imagePath?: string;
  style: ImageStyle;
}) {
  const [failed, setFailed] = useState(false);
  const imageUrl = getShopImageUrl(imagePath);

  useEffect(() => {
    setFailed(false);
  }, [imagePath]);

  if (!imageUrl || failed) {
    return <Image source={FALLBACK_SHOP_IMAGE} style={style} resizeMode="cover" />;
  }

  return (
    <Image
      source={{ uri: imageUrl }}
      style={style}
      resizeMode="cover"
      onError={(error) => {
        console.warn("Shop profile image failed to load:", imageUrl, error.nativeEvent?.error);
        setFailed(true);
      }}
    />
  );
}

const normalizeBoolean = (value: unknown): boolean => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    return ["true", "1", "yes", "open"].includes(value.trim().toLowerCase());
  }
  return false;
};

const normalizeShop = (shop: any): Shop => ({
  id: String(shop?._id ?? shop?.id ?? shop?.shopId ?? ""),
  shopName: String(shop?.ShopName ?? shop?.shopName ?? ""),
  ownerName: String(shop?.OwnerName ?? shop?.ownerName ?? ""),
  shopCategory: shop?.ShopCategory ?? shop?.shopCategory ?? [],
  shopAddress: String(shop?.ShopAddress ?? shop?.shopAddress ?? ""),
  mobileNo: String(shop?.MobileNo ?? shop?.mobileNo ?? ""),
  emailId: String(shop?.EmailId ?? shop?.emailId ?? ""),
  shopOpenTime: String(shop?.ShopOpenTime ?? shop?.shopOpenTime ?? ""),
  shopCloseTime: String(shop?.ShopCloseTime ?? shop?.shopCloseTime ?? ""),
  subscriptionPlan: String(shop?.SubscriptionPlan ?? shop?.subscriptionPlan ?? "Free"),
  // Important: Mongo/API response uses ShopImage (capital S and I).
  shopImage: String(shop?.ShopImage ?? shop?.shopImage ?? ""),
  shopOpenClose: normalizeBoolean(shop?.ShopOpenClose ?? shop?.shopOpenClose),
  shopCity: String(shop?.ShopCity ?? shop?.shopCity ?? ""),
});

const extractShopList = (responseData: any): any[] => {
  let payload = responseData;
  // Support common API envelopes such as { data: [...] } or { data: { shops: [...] } }.
  if (payload && !Array.isArray(payload) && payload.data !== undefined) {
    payload = payload.data;
  }

  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.shops)) return payload.shops;
  if (Array.isArray(payload?.Shops)) return payload.Shops;
  if (payload?.shop) return Array.isArray(payload.shop) ? payload.shop : [payload.shop];
  if (payload?.Shop) return Array.isArray(payload.Shop) ? payload.Shop : [payload.Shop];
  if (payload && (payload._id || payload.id || payload.ShopName || payload.shopName)) return [payload];
  return [];
};

export default function ShopBranchDetailsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locationText, setLocationText] = useState("Fetching location…");

  const fetchShopProfile = useCallback(async (authToken: string, isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      const res = await axios.get(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      const rawShops = extractShopList(res.data);
      const normalizedShops = rawShops
        .map(normalizeShop)
        .filter((shop) => shop.id.length > 0);

      setShops(normalizedShops);
      console.log("Loaded shop profiles:", normalizedShops.map((shop) => ({
        id: shop.id,
        name: shop.shopName,
        image: getShopImageUrl(shop.shopImage),
      })));
    } catch (error: any) {
      console.error("Failed to load shop profiles:", error?.response?.data || error?.message || error);
      Alert.alert("Failed to load shops", "Please check your internet connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (token) fetchShopProfile(token);
    }, [token, fetchShopProfile])
  );

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        if (!mounted) return;

        if (!storedToken) {
          setLoading(false);
          Alert.alert("Session expired", "Please log in again.");
          return;
        }

        setToken(storedToken);
        await fetchShopProfile(storedToken);
        fetchLocation();
      } catch (error) {
        console.error("Shop screen initialization failed:", error);
        if (mounted) setLoading(false);
      }
    };

    initialize();
    return () => {
      mounted = false;
    };
  }, [fetchShopProfile]);

  const fetchLocation = async () => {
    try {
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
        const place = geo[0];
        setLocationText(
          [place.city || place.district, place.region].filter(Boolean).join(", ") || "Location available"
        );
      } else {
        setLocationText("Location available");
      }
    } catch (error) {
      console.warn("Unable to fetch current location:", error);
      setLocationText("Location unavailable");
    }
  };

  const onAddBranchPress = () => {
    router.push({
      pathname: "/sellerhome/shopprofile",
      params: { ActivityName: "AddBranchShopBranchDetailsActivity" },
    });
  };

  // The shop profile form must support this ActivityName and read shopId/id for edit mode.
  const onEditBranchPress = (shop: Shop) => {
    router.push({
      pathname: "/sellerhome/shopprofile",
      params: {
        ActivityName: "EditBranchShopBranchDetailsActivity",
        shopId: shop.id,
        id: shop.id,
      },
    });
  };

  const updateShopStatus = async (selectedShopId: string, isOpen: boolean) => {
    if (!token) return;
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/api/ShopProfile/${selectedShopId}/open-close`,
        isOpen,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      console.log(res.data?.message || "Shop status updated");
    } catch (error: any) {
      console.error("Shop status update failed:", error?.response?.data || error);
      Alert.alert("Failed to update shop status");
      if (token) fetchShopProfile(token);
    }
  };

  const applyToggle = (shop: Shop, value: boolean) => {
    setShops((previous) =>
      previous.map((item) => item.id === shop.id ? { ...item, shopOpenClose: value } : item)
    );
    updateShopStatus(shop.id, value);
  };

  const confirmToggle = (shop: Shop, value: boolean) => {
    if (!value) {
      Alert.alert("Close Shop?", "Are you sure you want to close this branch?", [
        { text: "Cancel", style: "cancel" },
        { text: "Yes, Close", style: "destructive", onPress: () => applyToggle(shop, value) },
      ]);
    } else {
      applyToggle(shop, value);
    }
  };

  const deleteShopProfile = async (selectedShopId: string) => {
    if (!token) return;
    try {
      await axios.delete(`${API_BASE_URL}/api/ShopProfile/${selectedShopId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      Alert.alert("Deleted", "Shop profile deleted successfully");
      fetchShopProfile(token, true);
    } catch (error: any) {
      console.error("Delete shop failed:", error?.response?.data || error);
      Alert.alert("Error", "Failed to delete shop profile");
    }
  };

  const confirmDelete = (shop: Shop) => {
    Alert.alert("Delete Shop", "This action cannot be undone. Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteShopProfile(shop.id),
      },
    ]);
  };

  const totalBranches = shops.length;
  const openBranches = shops.filter((shop) => shop.shopOpenClose).length;
  const closedBranches = totalBranches - openBranches;
  const mainShop = shops[0];

  const renderBranch = (item: Shop, index: number) => {
    const isPrimary = index === 0;
    return (
      <View key={item.id || String(index)} style={styles.branchCard}>
        <View style={styles.branchTopRow}>
          <ShopProfileImage imagePath={item.shopImage} style={styles.branchImage} />
          <View style={styles.branchInfo}>
            <View style={styles.branchTitleRow}>
              <Text style={styles.branchName} numberOfLines={1}>{item.shopName || "Unnamed Branch"}</Text>
              {isPrimary && <View style={styles.primaryPill}><Text style={styles.primaryPillText}>MAIN</Text></View>}
            </View>
            <Text style={styles.branchText} numberOfLines={2}>
              {item.shopAddress || "Address not added"}{item.shopCity ? `, ${item.shopCity}` : ""}
            </Text>
            <Text style={styles.branchPhone}>{item.mobileNo || "Mobile number not added"}</Text>
          </View>
          <View style={styles.statusColumn}>
            <View style={[styles.statusBadge, { backgroundColor: item.shopOpenClose ? "#DCFCE7" : "#FEE2E2" }]}>
              <View style={[styles.statusDot, { backgroundColor: item.shopOpenClose ? "#16A34A" : "#DC2626" }]} />
              <Text style={[styles.statusText, { color: item.shopOpenClose ? "#166534" : "#991B1B" }]}>
                {item.shopOpenClose ? "OPEN" : "CLOSED"}
              </Text>
            </View>
            <Switch
              value={item.shopOpenClose}
              onValueChange={(value) => confirmToggle(item, value)}
              trackColor={{ false: "#D7E2DA", true: "#A7DDB2" }}
              thumbColor={item.shopOpenClose ? COLORS.primary : "#F8FAF9"}
            />
          </View>
        </View>
        <View style={styles.branchDivider} />
        <View style={styles.branchActions}>
          <TouchableOpacity style={styles.editButton} activeOpacity={0.8} onPress={() => onEditBranchPress(item)}>
            <MaterialCommunityIcons name="pencil-outline" size={17} color={COLORS.primary} />
            <Text style={styles.editButtonText}>Edit Branch</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.deleteButton} activeOpacity={0.8} onPress={() => confirmDelete(item)}>
            <MaterialCommunityIcons name="delete-outline" size={18} color="#DC2626" />
            <Text style={styles.deleteButtonText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading branch details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primaryDark} />
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={23} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerEyebrow}>SHOP MANAGEMENT</Text>
          <Text style={styles.headerTitle}>Branch Details</Text>
        </View>
       
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => token && fetchShopProfile(token, true)}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
      >
        <View style={styles.locationCard}>
          <View style={styles.locationIcon}>
            <MaterialCommunityIcons name="map-marker-radius" size={19} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.locationLabel}>YOUR CURRENT LOCATION</Text>
            <Text style={styles.locationText}>{locationText}</Text>
          </View>
          <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#8AA995" />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#E8F3FF" }]}>
              <MaterialCommunityIcons name="storefront-outline" size={19} color="#2874B8" />
            </View>
            <Text style={styles.statValue}>{totalBranches}</Text>
            <Text style={styles.statLabel}>Branches</Text>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#E5F7EA" }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={19} color="#16833A" />
            </View>
            <Text style={[styles.statValue, { color: "#16833A" }]}>{openBranches}</Text>
            <Text style={styles.statLabel}>Open now</Text>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: "#FFF0ED" }]}>
              <MaterialCommunityIcons name="store-off-outline" size={19} color="#D45A43" />
            </View>
            <Text style={[styles.statValue, { color: "#D45A43" }]}>{closedBranches}</Text>
            <Text style={styles.statLabel}>Closed</Text>
          </View>
        </View>

        {mainShop ? (
          <View style={styles.mainShopCard}>
            <View style={styles.mainShopTop}>
              <ShopProfileImage imagePath={mainShop.shopImage} style={styles.mainShopImage} />
              <View style={{ flex: 1 }}>
                <Text style={styles.mainShopEyebrow}>PRIMARY STORE</Text>
                <Text style={styles.mainShopName}>{mainShop.shopName || "My Shop"}</Text>
              </View>
              <TouchableOpacity style={styles.mainEditButton} onPress={() => onEditBranchPress(mainShop)}>
                <MaterialCommunityIcons name="pencil" size={17} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <View style={styles.mainShopDetails}>
              <View style={styles.detailLine}>
                <MaterialCommunityIcons name="account-outline" size={16} color="#D2E8D7" />
                <Text style={styles.mainShopText}>{mainShop.ownerName || "Owner not added"}</Text>
              </View>
              <View style={styles.detailLine}>
                <MaterialCommunityIcons name="map-marker-outline" size={16} color="#D2E8D7" />
                <Text style={styles.mainShopText} numberOfLines={2}>
                  {mainShop.shopAddress || "Address not added"}{mainShop.shopCity ? `, ${mainShop.shopCity}` : ""}
                </Text>
              </View>
              <View style={styles.detailLine}>
                <MaterialCommunityIcons name="clock-outline" size={16} color="#D2E8D7" />
                <Text style={styles.mainShopText}>{mainShop.shopOpenTime || "--"} – {mainShop.shopCloseTime || "--"}</Text>
              </View>
            </View>
            <View style={styles.mainShopFooter}>
              <Text style={styles.planLabel}>CURRENT PLAN</Text>
              <View style={styles.planChip}>
                <Text style={styles.planText}>{mainShop.subscriptionPlan || "Free"} PLAN</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="store-plus-outline" size={34} color={COLORS.primary} />
            <Text style={styles.emptyTitle}>No shop branches yet</Text>
            <Text style={styles.emptyText}>Add your first branch to start managing your shop.</Text>
            <TouchableOpacity style={styles.emptyAddButton} onPress={onAddBranchPress}>
              <Text style={styles.emptyAddText}>Add first branch</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>All Branches</Text>
            <Text style={styles.sectionSubtitle}>Manage your locations and opening status</Text>
          </View>
          <View style={styles.countPill}><Text style={styles.countText}>{totalBranches}</Text></View>
        </View>

        {shops.map((shop, index) => renderBranch(shop, index))}

        <TouchableOpacity style={styles.addBranchCard} onPress={onAddBranchPress} activeOpacity={0.85}>
          <View style={styles.addBranchIcon}>
            <MaterialCommunityIcons name="plus" size={22} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.addBranchTitle}>Add another branch</Text>
            <Text style={styles.addBranchSubtitle}>Expand your business to a new location</Text>
          </View>
          <MaterialCommunityIcons name="arrow-right" size={20} color={COLORS.primary} />
        </TouchableOpacity>
        <View style={{ height: 28 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const COLORS = {
  primary: "#128321",
  primaryDark: "#0B5D20",
  bg: "#F3F8F4",
  textDark: "#102A1B",
  textMuted: "#718779",
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 13, fontWeight: "600" },
  header: { backgroundColor: COLORS.primaryDark, flexDirection: "row", alignItems: "center", paddingHorizontal: 17, paddingBottom: 18, gap: 13 },
  backButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" },
  headerCopy: { flex: 1 },
  headerEyebrow: { color: "#B9DCC1", fontSize: 9, fontWeight: "800", letterSpacing: 1.4 },
  headerTitle: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", marginTop: 2 },
  headerAddButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24 },
  locationCard: { backgroundColor: "#FFFFFF", borderRadius: 15, padding: 12, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: "#E7EFE9", marginBottom: 14 },
  locationIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#EAF5EC", alignItems: "center", justifyContent: "center" },
  locationLabel: { color: "#91A497", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  locationText: { color: COLORS.textDark, fontSize: 12, fontWeight: "600", marginTop: 3 },
  statsRow: { flexDirection: "row", gap: 9, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 16, paddingVertical: 13, paddingHorizontal: 10, borderWidth: 1, borderColor: "#E7EFE9" },
  statIcon: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 9 },
  statValue: { color: COLORS.textDark, fontSize: 22, fontWeight: "900" },
  statLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600", marginTop: 2 },
  mainShopCard: { backgroundColor: COLORS.primaryDark, borderRadius: 20, padding: 16, marginBottom: 22, overflow: "hidden" },
  mainShopTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  mainShopImage: { width: 54, height: 54, borderRadius: 16, backgroundColor: "#DCEBDD", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  mainShopEyebrow: { color: "#B9DCC1", fontSize: 9, fontWeight: "800", letterSpacing: 1.2 },
  mainShopName: { color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginTop: 3 },
  mainEditButton: { width: 36, height: 36, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.17)", alignItems: "center", justifyContent: "center" },
  mainShopDetails: { marginTop: 15, gap: 9 },
  detailLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  mainShopText: { color: "#E0F0E4", fontSize: 12, flex: 1, lineHeight: 17 },
  mainShopFooter: { marginTop: 15, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.17)", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  planLabel: { color: "#B9DCC1", fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  planChip: { backgroundColor: "#DDF4E2", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 20 },
  planText: { color: COLORS.primaryDark, fontSize: 10, fontWeight: "900" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { color: COLORS.textDark, fontSize: 18, fontWeight: "900" },
  sectionSubtitle: { color: COLORS.textMuted, fontSize: 11, marginTop: 3 },
  countPill: { minWidth: 30, height: 30, paddingHorizontal: 8, borderRadius: 10, backgroundColor: "#E4F2E7", alignItems: "center", justifyContent: "center" },
  countText: { color: COLORS.primary, fontSize: 12, fontWeight: "900" },
  branchCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 14, marginBottom: 11, borderWidth: 1, borderColor: "#E5EEE7" },
  branchTopRow: { flexDirection: "row", alignItems: "center" },
  branchImage: { width: 54, height: 54, borderRadius: 16, marginRight: 11, backgroundColor: "#EDF4EF" },
  branchInfo: { flex: 1, paddingRight: 6 },
  branchTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  branchName: { color: COLORS.textDark, fontSize: 14, fontWeight: "800", flexShrink: 1 },
  primaryPill: { backgroundColor: "#E5F4E8", paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  primaryPillText: { color: COLORS.primary, fontSize: 8, fontWeight: "900" },
  branchText: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16, marginTop: 4 },
  branchPhone: { color: "#496A55", fontSize: 11, fontWeight: "700", marginTop: 4 },
  statusColumn: { alignItems: "center", justifyContent: "center" },
  statusBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 7, paddingVertical: 5, borderRadius: 20 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 9, fontWeight: "900" },
  branchDivider: { height: 1, backgroundColor: "#EDF2EE", marginTop: 13, marginBottom: 10 },
  branchActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  editButton: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#EAF5EC", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  editButtonText: { color: COLORS.primaryDark, fontSize: 11, fontWeight: "800" },
  deleteButton: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 8 },
  deleteButtonText: { color: "#DC2626", fontSize: 11, fontWeight: "700" },
  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 22, alignItems: "center", marginBottom: 20 },
  emptyTitle: { color: COLORS.textDark, fontSize: 16, fontWeight: "800", marginTop: 10 },
  emptyText: { color: COLORS.textMuted, fontSize: 12, textAlign: "center", marginTop: 5, lineHeight: 18 },
  emptyAddButton: { backgroundColor: COLORS.primary, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 11, marginTop: 14 },
  emptyAddText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  addBranchCard: { flexDirection: "row", alignItems: "center", gap: 11, padding: 14, backgroundColor: "#F0F8F1", borderRadius: 16, borderWidth: 1, borderColor: "#CFE5D3", borderStyle: "dashed", marginTop: 2 },
  addBranchIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#DFF0E2", alignItems: "center", justifyContent: "center" },
  addBranchTitle: { color: COLORS.primaryDark, fontSize: 13, fontWeight: "800" },
  addBranchSubtitle: { color: COLORS.textMuted, fontSize: 10, marginTop: 3 },
});
