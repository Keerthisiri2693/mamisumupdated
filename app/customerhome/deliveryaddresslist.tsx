import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TouchableOpacity,
  Linking,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useFocusEffect } from "expo-router";
import { BackHandler, Platform } from "react-native";



/* ================= TYPES ================= */

type Address = {
  id: string;
  name: string;
  mobileNo: string;
  addressLine: string;
  city: string;
  state: string;
  location: number[];
  isPrimary: boolean;
};

type UserProfile = {
  id: string;
  name: string;
  mobileNo: string;
  emailId: string;
  profileImage: string;
  userId: string;
  addresses: Address[];
};

/* ================= API ================= */

const PROFILE_API =
  "https://api.mamisum.com/api/CustomerProfile/current-userprofile";

const DELETE_API =
  "https://api.mamisum.com/api/CustomerProfile/remove-address";

/* ================= SCREEN ================= */

export default function CustomerProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
  useCallback(() => {
    loadProfile();
  }, [])
);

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


  /* ================= LOAD PROFILE ================= */

  const loadProfile = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(PROFILE_API, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Failed to fetch profile");

      const data: UserProfile = await res.json();
      setProfile(data);
    } catch (e: any) {
      Alert.alert("Error", e.message || "Something went wrong");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadProfile();
  }, []);

  /* ================= SELECT ADDRESS ================= */

 const selectAddress = async (addr: Address) => {
  console.log("✅ Address clicked:", addr);

  try {
    await AsyncStorage.multiSet([
      ["selectedAddressLine", addr.addressLine],
      ["selectedAddressCity", addr.city],
      ["selectedAddressState", addr.state],
    ]);

    const testCity = await AsyncStorage.getItem("selectedAddressCity");
    console.log("🧪 Stored city:", testCity);

    router.replace("/customerhome/customerhome");
  } catch (e) {
    console.log("❌ Save error:", e);
  }
};

  /* ================= DELETE ================= */

  const confirmDelete = (addressId: string) => {
    Alert.alert(
      "Delete Address",
      "Are you sure you want to delete this address?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteAddress(addressId),
        },
      ]
    );
  };

  const deleteAddress = async (addressId: string) => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) return;

      const res = await fetch(`${DELETE_API}/${addressId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Failed to delete address");

      Alert.alert("Success", "Address deleted successfully");
      loadProfile();
    } catch (e: any) {
      Alert.alert("Error", e.message || "Something went wrong");
    }
  };

  /* ================= UI ================= */

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const handleBack = () => {
    router.replace("/customerhome/customerhome");
  };

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={["left", "right", "bottom"]}>
      <StatusBar translucent style="light" backgroundColor="transparent" />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={handleBack}>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>My Profile</Text>

        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: "/customerhome/addaddress",
              params: { mode: "add" },
            })
          }
        >
          <MaterialCommunityIcons name="plus" size={26} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* PROFILE */}
        <Image source={{ uri: profile.profileImage }} style={styles.avatar} />
        <Text style={styles.name}>{profile.name}</Text>
        <Text style={styles.text}>{profile.emailId}</Text>
        <Text style={styles.text}>{profile.mobileNo}</Text>

        {/* ADDRESSES */}
       <View style={styles.card}>
  <Text style={styles.section}>Saved Addresses</Text>

  {profile.addresses?.map((addr) => (
    <TouchableOpacity
      key={addr.id}
      style={styles.addressItem}
      onPress={() => selectAddress(addr)}
      activeOpacity={0.7}
    >
      <View style={{ flex: 1 }}>
        {/* 👤 NAME + MOBILE */}
        <Text style={styles.addrName}>
          {addr.name}
        </Text>

        {/* 📍 ADDRESS */}
        <Text style={styles.addrText}>{addr.addressLine}</Text>

        <Text style={styles.addrSub}>
          {addr.city}, {addr.state}
        </Text>

        <Text style={styles.addrSub}>
         Mobile No : {addr.mobileNo}
        </Text>

        {addr.isPrimary && (
          <Text style={styles.primary}>PRIMARY</Text>
        )}
      </View>

      <View style={styles.actions}>
        {/* EDIT */}
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: "/customerhome/addaddress",
              params: {
                mode: "edit",
                address: JSON.stringify(addr),
              },
            })
          }
        >
          <MaterialCommunityIcons name="pencil" size={20} color="#555" />
        </TouchableOpacity>

        {/* DELETE */}
        <TouchableOpacity onPress={() => confirmDelete(addr.id)}>
          <MaterialCommunityIcons
            name="delete"
            size={20}
            color="#D32F2F"
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  ))}
</View>

      </ScrollView>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3FAF6" },
  header: {
    backgroundColor: "#2E7D32",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  addrName: {
  fontSize: 14,
  fontWeight: "700",
  color: "#1C1C1C",
  marginBottom: 2,
},

  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "600" },
  container: { padding: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignSelf: "center",
    marginBottom: 12,
  },
  name: { fontSize: 18, fontWeight: "600", textAlign: "center" },
  text: { fontSize: 14, color: "#555", textAlign: "center", marginTop: 4 },
  card: {
    marginTop: 20,
    padding: 14,
    borderRadius: 10,
    backgroundColor: "#fff",
    elevation: 2,
  },
  section: { fontSize: 15, fontWeight: "600", marginBottom: 10 },
  addressItem: {
    flexDirection: "row",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  addrText: { fontSize: 14, fontWeight: "500" },
  addrSub: { fontSize: 13, color: "#666", marginTop: 2 },
  primary: {
    marginTop: 4,
    fontSize: 11,
    color: "#2E7D32",
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 14,
    marginLeft: 10,
    alignItems: "center",
  },
});
