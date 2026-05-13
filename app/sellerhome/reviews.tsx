import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import StarRating from "react-native-star-rating-widget";

const API_BASE_URL = "https://api.mamisum.com";

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#E5E7EB",
};

/* ================= TYPES ================= */

type Shop = {
  id: string;
  shopName: string;
};

type Review = {
  id: string;
  userName: string;
  rating: number;
  reviewDescription?: string;
  reviewImage?: string;
};

/* ================= SCREEN ================= */

export default function ReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);

  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [showBranchModal, setShowBranchModal] = useState(false);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  /* ================= LOAD SESSION ================= */

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
      if (!t) {
        Alert.alert("Session expired", "Please login again");
        router.replace("/common/selectionpage");
        return;
      }

      setToken(t);
      fetchBranches(t);
    })();
  }, []);

  /* ================= FETCH BRANCHES ================= */

  const fetchBranches = async (authToken: string) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/ShopProfile/my-profile`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      const list: Shop[] = await res.json();
      setShops(list);

      if (list.length === 0) {
        Alert.alert("No Shop", "No branches found");
        return;
      }

      // 🔁 Restore last selected shop
      const lastShopId = await AsyncStorage.getItem("lastReviewShopId");
      const lastShop = list.find(s => s.id === lastShopId);

      if (lastShop) {
        selectShop(lastShop);
        return;
      }

      // ✅ Auto select if only one
      if (list.length === 1) {
        selectShop(list[0]);
      } else {
        setShowBranchModal(true);
      }
    } catch (e) {
      Alert.alert("Error", "Failed to load branches");
    }
  };

  /* ================= SELECT SHOP ================= */

  const selectShop = async (shop: Shop) => {
    setSelectedShop(shop);
    setShowBranchModal(false);
    await AsyncStorage.setItem("lastReviewShopId", shop.id);
    fetchReviews();
  };

  /* ================= FETCH REVIEWS ================= */

const fetchReviews = async () => {
  if (!token) {
    console.log("❌ No token found");
    return;
  }

  try {
    setLoading(true);

    console.log("📡 Fetching reviews...");

    const res = await fetch(`${API_BASE_URL}/api/Review`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    console.log("📥 Response Status:", res.status);

    if (!res.ok) {
      throw new Error("Failed to fetch reviews");
    }

    const data = await res.json();

    console.log("📦 API Raw Data:", data);
    console.log("📦 Is Array:", Array.isArray(data));
    console.log("📦 Length:", data?.length);

    setReviews(Array.isArray(data) ? data : []);

  } catch (err) {
    console.log("❌ Fetch Error:", err);
    Alert.alert("Error", "Unable to load reviews");
  } finally {
    setLoading(false);
  }
};



  /* ================= RENDER ITEM ================= */

  const renderItem = ({ item }: { item: Review }) => (
    <View style={styles.card}>
      <Text style={styles.userName}>{item.userName}</Text>

      <StarRating
        rating={item.rating}
        onChange={() => {}}
        starSize={20}
        enableSwiping={false}
      />

      {item.reviewDescription ? (
        <Text style={styles.desc}>{item.reviewDescription}</Text>
      ) : null}

      {item.reviewImage ? (
        <Image source={{ uri: item.reviewImage }} style={styles.image} />
      ) : null}
    </View>
  );

  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {selectedShop ? selectedShop.shopName : "Customer Reviews"}
        </Text>

        <TouchableOpacity onPress={() => setShowBranchModal(true)}>
          <MaterialCommunityIcons name="storefront-outline" size={22} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* CONTENT */}
      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 40 }} />
      ) : reviews.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="star-outline"
            size={64}
            color="#9CA3AF"
          />
          <Text style={styles.emptyTitle}>No reviews yet</Text>
          <Text style={styles.emptySub}>
            Customers haven’t reviewed this branch
          </Text>
        </View>
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}

      {/* BRANCH MODAL */}
      <Modal visible={showBranchModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.popup}>
            <Text style={styles.popupTitle}>Select Branch</Text>

            <FlatList
              data={shops}
              keyExtractor={(i) => i.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.branchItem}
                  onPress={() => selectShop(item)}
                >
                  <Text style={styles.branchText}>{item.shopName}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  card: {
    backgroundColor: "#FFF",
    marginHorizontal: 16,
    marginVertical: 10,
    padding: 14,
    borderRadius: 12,
    elevation: 3,
  },

  userName: { fontWeight: "800", fontSize: 15 },

  desc: { marginTop: 6, color: "#374151" },

  image: {
    width: "100%",
    height: 160,
    borderRadius: 10,
    marginTop: 10,
  },

  emptyWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: 80,
  },

  emptyTitle: {
    marginTop: 14,
    fontSize: 18,
    fontWeight: "800",
    color: "#374151",
  },

  emptySub: {
    marginTop: 6,
    fontSize: 14,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingHorizontal: 24,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },

  popup: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
  },

  popupTitle: {
    fontWeight: "800",
    fontSize: 16,
    marginBottom: 12,
  },

  branchItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },

  branchText: {
    fontWeight: "700",
    color: COLORS.textDark,
  },
});
