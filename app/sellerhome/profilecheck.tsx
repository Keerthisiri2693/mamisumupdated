import { useEffect } from "react";
import { View, ActivityIndicator, Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";

const API_BASE_URL = "https://api.mamisum.com";

export default function ProfileCheck() {
  const router = useRouter();

  useEffect(() => {
    checkProfile();
  }, []);

  const checkProfile = async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert("Session expired", "Please login again");
        router.replace("/common/login"); // ✅ IMPORTANT
        return;
      }

      const res = await fetch(
        `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      // 🔎 ALWAYS READ AS TEXT FIRST
      const text = await res.text();
      console.log("👤 checkProfile:", res.status, text);

      let profile: any = null;

      // ✅ SAFE JSON PARSE
      if (text && text.trim().startsWith("{")) {
        try {
          profile = JSON.parse(text);
        } catch {
          console.log("⚠️ JSON parse skipped");
        }
      }

      // ❌ NO PROFILE → CREATE PROFILE
      if (!res.ok || !profile?.name || profile.name.trim() === "") {
        router.replace("/customerhome/customerprofile");
        return;
      }

      // ✅ PROFILE EXISTS → HOME
      router.replace("/customerhome/customerhome");

    } catch (err) {
      console.log("❌ checkProfile error:", err);
      router.replace("/customerhome/customerprofile");
    }
  };

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
