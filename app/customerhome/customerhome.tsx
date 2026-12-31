import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Platform,
  BackHandler,
  StatusBar,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Dimensions } from "react-native";
import * as Location from "expo-location";
import { useTranslation } from "react-i18next";

const { width } = Dimensions.get("window");
const API_BASE_URL = "https://api.mamisum.com";

export const COLORS = {
  primary: "#16833A",
  primaryDark: "#105C2B",
  primarySoft: "#EAF6ED",
  background: "#F6F8F5",
  card: "#FFFFFF",
  text: "#17231B",
  muted: "#718078",
  border: "#E5ECE6",
  orange: "#E58A27",
  danger: "#D94B4B",
};

const DEFAULT_DEAL_BANNER = require("../../assets/images/newofferbanner.png");

// Supports absolute URLs and relative image paths returned by the shop API.
const getShopImageUri = (shop: any): string | null => {
  if (!shop) return null;

  const possibleValues = [
    shop.shopImage,
    shop.shopImageUrl,
    shop.ShopImage,
    shop.ShopImageUrl,
    shop.imageUrl,
    shop.ImageUrl,
    shop.logo,
    shop.logoUrl,
    shop.profileImage,
    shop.profileImageUrl,
    shop.shop?.shopImage,
    shop.shop?.shopImageUrl,
  ];

  const rawValue = possibleValues.find(
    (value) => typeof value === "string" && value.trim().length > 0
  );

  if (!rawValue) return null;

  const value = rawValue.trim();
  if (/^(https?:|data:image\/)/i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;

  const normalizedPath = value.replace(/\\/g, "/").replace(/^\.\//, "");
  return `${API_BASE_URL.replace(/\/$/, "")}/${normalizedPath.replace(/^\/+/, "")}`;
};

const getShopImageKey = (shop: any) =>
  String(shop?.id ?? shop?.shopId ?? shop?.shopName ?? getShopImageUri(shop) ?? "shop");

const CATEGORIES = [
  { name: "Chicken", image: require("../../assets/images/chicken.jpeg") },
  { name: "Mutton", image: require("../../assets/images/mutton.jpeg") },
  { name: "Fish", image: require("../../assets/images/fish.jpeg") },
  { name: "Beef", image: require("../../assets/images/beef.jpeg") },
  { name: "Pork", image: require("../../assets/images/pork.jpeg") },
];

type NavItemProps = {
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  label: string;
  active?: boolean;
  count?: number;
  onPress: () => void;
};

const NavItem = ({ icon, label, active, count = 0, onPress }: NavItemProps) => (
  <TouchableOpacity
    accessibilityRole="button"
    activeOpacity={0.75}
    style={styles.navItem}
    onPress={onPress}
  >
    <View style={[styles.navIconWrap, active && styles.navIconWrapActive]}>
      <MaterialCommunityIcons
        name={icon}
        size={21}
        color={active ? COLORS.primary : "#849087"}
      />
      {count > 0 && (
        <View style={styles.cartBadge}>
          <Text style={styles.cartBadgeText}>{count > 99 ? "99+" : count}</Text>
        </View>
      )}
    </View>
    <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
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
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deals, setDeals] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [failedShopImages, setFailedShopImages] = useState<Set<string>>(new Set());

  const fetchShopsByCity = useCallback(async (cityName: string) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/api/ShopProfile/by-city?city=${encodeURIComponent(cityName)}`
      );
      if (!response.ok) throw new Error(`Shop API error: ${response.status}`);
      const json = await response.json();
      setShops(Array.isArray(json) ? json.map((item: any) => item.shop ?? item) : []);
    } catch (error) {
      console.log("fetchShopsByCity error:", error);
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load the signed-in customer's cart count whenever this screen is focused.
  const fetchCartCount = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setCartCount(0);
        return;
      }

      const response = await fetch(`${API_BASE_URL}/api/Cart`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Cart count request failed: ${response.status}`);
      }

      const json = await response.json();
      const cartRows = Array.isArray(json)
        ? json
        : Array.isArray(json?.items)
        ? json.items
        : Array.isArray(json?.data)
        ? json.data
        : [];

      // Count cart lines (products), not grams/pieces stored in quantity.
      setCartCount(cartRows.length);
    } catch (error) {
      console.log("fetchCartCount error:", error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchCartCount();
    }, [fetchCartCount])
  );

  const fetchMyDeals = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setDeals([]);
        return;
      }
      const response = await fetch(`${API_BASE_URL}/api/Deal/get-deals-bycity`, {
        method: "GET",
        headers: {
          Accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        setDeals([]);
        return;
      }
      const json = await response.json();
      setDeals(Array.isArray(json) ? json : []);
    } catch (error) {
      console.log("fetchMyDeals error:", error);
      setDeals([]);
    }
  }, []);

  const getCityFromLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLoading(false);
        return;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Low,
      });
      const geo = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });
      if (!geo.length) {
        setLoading(false);
        return;
      }
      const detectedCity =
        geo[0].city || geo[0].subregion || geo[0].region || null;
      if (!detectedCity) {
        setLoading(false);
        return;
      }
      await AsyncStorage.setItem("city", detectedCity);
      setCity(detectedCity);
    } catch (error) {
      console.log("getCityFromLocation error:", error);
      setLoading(false);
    }
  }, []);

  const loadInitial = useCallback(async () => {
    try {
      const [addressLine, selectedCity, legacyCity] = await Promise.all([
        AsyncStorage.getItem("selectedAddressLine"),
        AsyncStorage.getItem("selectedAddressCity"),
        AsyncStorage.getItem("city"),
      ]);
      if (addressLine) setAddress(addressLine);
      const savedCity = selectedCity || legacyCity;
      if (savedCity) {
        setCity(savedCity);
      } else {
        await getCityFromLocation();
      }
    } catch (error) {
      console.log("loadInitial error:", error);
      setLoading(false);
    }
  }, [getCityFromLocation]);

  useEffect(() => {
    loadInitial();
    fetchMyDeals();
  }, [loadInitial, fetchMyDeals]);

  useEffect(() => {
    if (city) fetchShopsByCity(city);
  }, [city, fetchShopsByCity]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      BackHandler.exitApp();
      return true;
    });
    return () => backHandler.remove();
  }, []);

  const parseShopTime = (timeString?: string) => {
    if (!timeString || typeof timeString !== "string") return null;
    const parts = timeString.trim().split(" ");
    if (parts.length !== 2) return null;
    const [time, meridian] = parts;
    let [hours, minutes] = time.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    if (meridian.toUpperCase() === "PM" && hours !== 12) hours += 12;
    if (meridian.toUpperCase() === "AM" && hours === 12) hours = 0;
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return date;
  };

  const isShopOpenNow = (
    openTime?: string,
    closeTime?: string,
    manualStatus?: boolean
  ) => {
    if (manualStatus === false || !openTime || !closeTime) return false;
    const open = parseShopTime(openTime);
    const close = parseShopTime(closeTime);
    if (!open || !close) return false;
    const now = new Date();
    // Supports shops whose closing time is after midnight.
    if (close < open) close.setDate(close.getDate() + 1);
    const adjustedNow = now < open && close.getDate() !== open.getDate()
      ? new Date(now.getTime() + 24 * 60 * 60 * 1000)
      : now;
    return adjustedNow >= open && adjustedNow <= close;
  };

  const isClosingSoon = (closeTime?: string, minutes = 30) => {
    const close = parseShopTime(closeTime);
    if (!close) return false;
    const now = new Date();
    if (close < now) close.setDate(close.getDate() + 1);
    const difference = (close.getTime() - now.getTime()) / 60000;
    return difference > 0 && difference <= minutes;
  };

  const filteredShops = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return shops;
    return shops.filter((shop) =>
      String(shop.shopName || "").toLowerCase().includes(query)
    );
  }, [shops, search]);

  const preorderShops = useMemo(
    () => shops.filter((shop) => shop.acceptsPreOrders),
    [shops]
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      city ? fetchShopsByCity(city) : Promise.resolve(),
      fetchMyDeals(),
      fetchCartCount(),
    ]);
    setRefreshing(false);
  };

  const openShop = (shop: any) => {
    const isOpen = isShopOpenNow(
      shop.shopOpenTime,
      shop.shopCloseTime,
      shop.shopOpenClose
    );
    if (!isOpen) return;
    router.push({
      pathname: "/customerhome/shopproductlist",
      params: { shopId: shop.id },
    });
  };

  const renderShop = ({ item }: { item: any }) => {
    const isOpen = isShopOpenNow(
      item.shopOpenTime,
      item.shopCloseTime,
      item.shopOpenClose
    );
    const closingSoon = isOpen && isClosingSoon(item.shopCloseTime);
    const shopImageUri = getShopImageUri(item);
    const shopImageKey = getShopImageKey(item);
    const shopImageFailed = failedShopImages.has(shopImageKey);

    return (
      <TouchableOpacity
        activeOpacity={isOpen ? 0.88 : 1}
        disabled={!isOpen}
        onPress={() => openShop(item)}
        style={styles.shopCard}
      >
        <View style={styles.shopImageWrap}>
          {shopImageUri && !shopImageFailed ? (
            <Image
              source={{ uri: shopImageUri }}
              style={styles.shopImage}
              resizeMode="cover"
              onError={(event) => {
                console.log("Shop image failed:", {
                  shop: item.shopName,
                  image: shopImageUri,
                  error: event.nativeEvent?.error,
                });
                setFailedShopImages((previous) => {
                  const next = new Set(previous);
                  next.add(shopImageKey);
                  return next;
                });
              }}
            />
          ) : (
            <View style={styles.shopImageFallback}>
              <MaterialCommunityIcons name="storefront-outline" size={38} color="#A8B5AA" />
              <Text style={styles.shopImageFallbackText}>Shop image unavailable</Text>
            </View>
          )}
          <View
            style={[
              styles.statusPill,
              isOpen ? styles.statusOpen : styles.statusClosed,
            ]}
          >
            <View style={[styles.statusDot, { backgroundColor: isOpen ? "#20A35A" : "#D94B4B" }]} />
            <Text style={[styles.statusText, { color: isOpen ? "#176B38" : "#B63838" }]}>
              {isOpen ? (closingSoon ? "Closing soon" : t("open")) : t("shopclosed")}
            </Text>
          </View>
          {item.isApproved && (
            <View style={styles.verifiedBadge}>
              <MaterialCommunityIcons name="check-decagram" size={17} color="#1683D8" />
              <Text style={styles.verifiedText}>Verified</Text>
            </View>
          )}
        </View>
        <View style={styles.shopInfo}>
          <View style={styles.shopTitleRow}>
            <Text numberOfLines={1} style={styles.shopName}>
              {item.shopName || "Shop"}
            </Text>
            <MaterialCommunityIcons name="chevron-right" size={22} color="#9AA69D" />
          </View>
          <View style={styles.shopMetaRow}>
            <MaterialCommunityIcons
              name="clock-time-four-outline"
              size={14}
              color={closingSoon ? COLORS.orange : COLORS.muted}
            />
            <Text style={[styles.shopHours, closingSoon && { color: COLORS.orange }]}>
              {item.shopOpenTime && item.shopCloseTime
                ? `${item.shopOpenTime} – ${item.shopCloseTime}`
                : "Opening hours unavailable"}
            </Text>
          </View>
          {!isOpen && (
            <Text style={styles.closedHint}>This shop is currently unavailable</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const bannerImage =
    deals.length > 0 && deals[0]?.imageUrl
      ? { uri: deals[0].imageUrl }
      : DEFAULT_DEAL_BANNER;

  return (
    <View style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.card} />

      <View style={[styles.header, { paddingTop: insets.top + 7 }]}>
        <Image
          source={require("../../assets/images/mamisumlogo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.locationButton}
          onPress={() => router.replace("/customerhome/deliveryaddresslist")}
        >
          <View style={styles.locationIcon}>
            <MaterialCommunityIcons name="map-marker" size={18} color={COLORS.primary} />
          </View>
          <View style={styles.locationTextWrap}>
            <Text style={styles.deliverTo}>DELIVER TO</Text>
            <Text numberOfLines={1} style={styles.locationText}>
              {address || city || t("selectlocation")}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-down" size={20} color={COLORS.text} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredShops}
        keyExtractor={(item, index) => String(item.id ?? index)}
        renderItem={renderShop}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 118 + insets.bottom },
        ]}
        ListHeaderComponent={
          <>
            <View style={styles.searchBox}>
              <MaterialCommunityIcons name="magnify" size={22} color={COLORS.muted} />
              <TextInput
                placeholder={t("Search Shops")}
                placeholderTextColor="#98A39B"
                style={styles.searchInput}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
              />
              {!!search && (
                <TouchableOpacity onPress={() => setSearch("")} hitSlop={10}>
                  <MaterialCommunityIcons name="close-circle" size={19} color="#9AA69D" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.heroCard}>
              <Image source={bannerImage} style={styles.heroImage} resizeMode="cover" />
              <View style={styles.heroShade} />
              <View style={styles.heroContent}>
                <View style={styles.offerTag}>
                  <MaterialCommunityIcons name="tag-outline" size={13} color="#FFFFFF" />
                  <Text style={styles.offerTagText}>FRESH PICKS</Text>
                </View>
                <Text style={styles.heroTitle}>Freshness delivered{'\n'}to your doorstep</Text>
                <Text style={styles.heroSubtitle}>Explore fresh meat and seafood near you</Text>
              </View>
            </View>

            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>{t("categories")}</Text>
                <Text style={styles.sectionSubtitle}>Shop by your favourites</Text>
              </View>
            </View>
            <FlatList
              horizontal
              data={CATEGORIES}
              keyExtractor={(item) => item.name}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalContent}
              renderItem={({ item }) => {
                const active = selectedCategory === item.name;
                return (
                  <TouchableOpacity
                    activeOpacity={0.82}
                    style={styles.categoryItem}
                    onPress={() => {
                      setSelectedCategory(item.name);
                      router.push({
                        pathname: "/customerhome/category",
                        params: { category: item.name, city },
                      });
                    }}
                  >
                    <View style={[styles.categoryImageRing, active && styles.categoryImageRingActive]}>
                      <Image source={item.image} style={styles.categoryImage} />
                    </View>
                    <Text style={[styles.categoryLabel, active && styles.categoryLabelActive]}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            {preorderShops.length > 0 && (
              <>
                <View style={styles.sectionHeading}>
                  <View>
                    <Text style={styles.sectionTitle}>{t("preordershops")}</Text>
                    <Text style={styles.sectionSubtitle}>Plan ahead, order in advance</Text>
                  </View>
                  <View style={styles.preorderTag}>
                    <MaterialCommunityIcons name="calendar-clock" size={13} color={COLORS.primary} />
                    <Text style={styles.preorderTagText}>PRE-ORDER</Text>
                  </View>
                </View>
                <FlatList
                  horizontal
                  data={preorderShops}
                  keyExtractor={(item, index) => String(item.id ?? index)}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalContent}
                  renderItem={({ item }) => {
                    const preorderImageUri = getShopImageUri(item);
                    const preorderImageKey = getShopImageKey(item);
                    const preorderImageFailed = failedShopImages.has(preorderImageKey);

                    return (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      style={styles.preorderCard}
                      onPress={() =>
                        router.push({
                          pathname: "/customerhome/shopproductlist",
                          params: { shopId: item.id, isPreOrder: "true" },
                        })
                      }
                    >
                      {preorderImageUri && !preorderImageFailed ? (
                        <Image
                          source={{ uri: preorderImageUri }}
                          style={styles.preorderImage}
                          resizeMode="cover"
                          onError={() => {
                            console.log("Pre-order shop image failed:", preorderImageUri);
                            setFailedShopImages((previous) => {
                              const next = new Set(previous);
                              next.add(preorderImageKey);
                              return next;
                            });
                          }}
                        />
                      ) : (
                        <View style={[styles.preorderImage, styles.shopImageFallback]}>
                          <MaterialCommunityIcons name="storefront-outline" size={28} color="#A8B5AA" />
                        </View>
                      )}
                      <Text numberOfLines={1} style={styles.preorderName}>{item.shopName}</Text>
                      <Text style={styles.preorderCaption}>Schedule your order</Text>
                    </TouchableOpacity>
                    );
                  }}
                />
              </>
            )}

            <View style={styles.recommendedHeading}>
              <View>
                <Text style={styles.sectionTitle}>{t("recommendedforyou")}</Text>
                <Text style={styles.sectionSubtitle}>
                  {city ? `Shops around ${city}` : "Discover nearby shops"}
                </Text>
              </View>
              <View style={styles.shopCountPill}>
                <Text style={styles.shopCountText}>{filteredShops.length} shops</Text>
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {loading ? (
              <>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.emptyTitle}>Finding shops near you...</Text>
                <Text style={styles.emptySubtitle}>Please wait while we load available shops.</Text>
              </>
            ) : (
              <>
                <View style={styles.emptyIcon}>
                  <MaterialCommunityIcons name="store-search-outline" size={38} color={COLORS.primary} />
                </View>
                <Text style={styles.emptyTitle}>
                  {search ? "No shops found" : "No shops available"}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {search
                    ? "Try another shop name or clear your search."
                    : city
                    ? `We couldn't find shops in ${city} right now. Please check again later.`
                    : "Select a delivery location to discover shops near you."}
                </Text>
                {!!search && (
                  <TouchableOpacity style={styles.clearSearchButton} onPress={() => setSearch("")}>
                    <Text style={styles.clearSearchText}>Clear search</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        }
      />

      <View style={[styles.bottomNavWrapper, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View style={styles.bottomNav}>
          <NavItem
            icon="home-variant"
            label={t("home")}
            active
            onPress={() => router.replace("/customerhome/customerhome")}
          />
          <NavItem
            icon="clipboard-list-outline"
            label={t("order")}
            onPress={() => router.replace("/customerhome/customerorder")}
          />
          <NavItem
            icon="cart-outline"
            label={t("cart")}
            count={cartCount}
            onPress={() => router.push("/customerhome/cart")}
          />
          <NavItem
            icon="account-outline"
            label={t("profile")}
            onPress={() => router.push("/customerhome/customersettings")}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 13,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: "#EEF2EE",
  },
  logo: {
    width: 43,
    height: 43,
  },
  locationButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 13,
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: "#F5F9F5",
  },
  locationIcon: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  locationTextWrap: {
    flex: 1,
    marginHorizontal: 8,
  },
  deliverTo: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  locationText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  listContent: {
    paddingTop: 3,
    paddingHorizontal: 16,
  },
  searchBox: {
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    marginTop: 13,
    marginBottom: 16,
    borderRadius: 15,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#173D24",
    shadowOpacity: 0.045,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    marginLeft: 9,
    paddingVertical: 0,
    color: COLORS.text,
    fontSize: 14,
  },
  heroCard: {
    height: 190,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#DDEBDD",
    marginBottom: 23,
  },
  heroImage: {
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  heroShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9, 35, 17, 0.43)",
  },
  heroContent: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  offerTag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 10,
  },
  offerTagText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
    marginLeft: 5,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "900",
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.92)",
    fontSize: 11,
    marginTop: 7,
    fontWeight: "500",
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.35,
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 3,
    fontWeight: "500",
  },
  horizontalContent: {
    paddingBottom: 7,
    paddingRight: 4,
  },
  categoryItem: {
    width: 75,
    alignItems: "center",
    marginRight: 12,
  },
  categoryImageRing: {
    width: 67,
    height: 67,
    padding: 3,
    borderRadius: 34,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 7,
  },
  categoryImageRingActive: {
    borderWidth: 2,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  categoryImage: {
    width: "100%",
    height: "100%",
    borderRadius: 30,
  },
  categoryLabel: {
    color: "#59665D",
    fontSize: 11,
    fontWeight: "700",
  },
  categoryLabelActive: {
    color: COLORS.primary,
    fontWeight: "900",
  },
  preorderTag: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primarySoft,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  preorderTagText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "900",
    marginLeft: 4,
    letterSpacing: 0.5,
  },
  preorderCard: {
    width: 124,
    padding: 8,
    marginRight: 10,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  preorderImage: {
    width: "100%",
    height: 76,
    borderRadius: 11,
    backgroundColor: "#F0F4F0",
  },
  shopImageFallback: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  shopImageFallbackText: {
    color: "#8A978D",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 5,
  },
  preorderName: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
  preorderCaption: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 3,
  },
  recommendedHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 19,
    marginBottom: 13,
  },
  shopCountPill: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  shopCountText: {
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: "800",
  },
  shopCard: {
    backgroundColor: COLORS.card,
    borderRadius: 19,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#173D24",
    shadowOpacity: 0.055,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  shopImageWrap: {
    height: 153,
    backgroundColor: "#EEF3EE",
  },
  shopImage: {
    width: "100%",
    height: "100%",
  },
  statusPill: {
    position: "absolute",
    top: 11,
    left: 11,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusOpen: {
    backgroundColor: "rgba(235, 250, 239, 0.96)",
  },
  statusClosed: {
    backgroundColor: "rgba(255, 239, 239, 0.96)",
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "900",
  },
  verifiedBadge: {
    position: "absolute",
    top: 11,
    right: 11,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  verifiedText: {
    color: "#356B91",
    fontSize: 9,
    fontWeight: "800",
    marginLeft: 4,
  },
  shopInfo: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 13,
  },
  shopTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  shopName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "900",
    marginRight: 8,
  },
  shopMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7,
  },
  shopHours: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: 5,
  },
  closedHint: {
    color: COLORS.danger,
    fontSize: 10,
    marginTop: 6,
    fontWeight: "600",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingTop: 34,
    paddingBottom: 30,
  },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 12,
    textAlign: "center",
  },
  emptySubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 7,
  },
  clearSearchButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 14,
  },
  clearSearchText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  bottomNavWrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 0,
  },
  bottomNav: {
    minHeight: 65,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 5,
    paddingTop: 7,
    borderWidth: 1,
    borderColor: "#E9EFEA",
    shadowColor: "#173D24",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 9,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 3,
  },
  navIconWrap: {
    width: 34,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    position: "relative",
  },
  cartBadge: {
    position: "absolute",
    top: -5,
    right: -9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: COLORS.card,
    zIndex: 2,
  },
  cartBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900",
    lineHeight: 12,
  },
  navIconWrapActive: {
    backgroundColor: COLORS.primarySoft,
  },
  navText: {
    color: "#87928A",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 2,
  },
  navTextActive: {
    color: COLORS.primary,
    fontWeight: "900",
  },
});
