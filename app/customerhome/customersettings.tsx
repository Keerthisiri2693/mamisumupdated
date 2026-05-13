import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Share,
  ScrollView,   // ✅ ADD THIS
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Picker } from "@react-native-picker/picker";
import { useTranslation } from "react-i18next";


import { setI18nLanguage } from "@/src/i18n";
import { BackHandler, Platform } from "react-native";


const API_BASE_URL = "https://api.mamisum.com";

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D1E7DD",
  danger: "#DC2626",
};

const LANGUAGES = [
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Malayalam",
  "Kannada",
  "Marathi",
  "Gujarati",
  "Punjabi",
  "Odia",
  "Urdu",
  "Bengali",
   "Assamese",
];


const LANGUAGE_MAP: Record<string, string> = {
  English: "en",
  Hindi: "hi",
  Tamil: "ta",
  Telugu: "te",
  Malayalam: "ml",
  Kannada: "kn",
  Marathi: "mr",
  Gujarati: "gu",
  Punjabi: "pa",
  Odia: "or",
  Urdu: "ur",
  Bengali: "bn",
  Assamese:"as",
  
};

export default function CustomerSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [language, setLanguage] = useState("English");
  const [token, setToken] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [profileImage, setProfileImage] = useState<string | null>(null);
 

  /* ================= INIT ================= */

 
 
useEffect(() => {
  const init = async () => {
    const storedToken = await AsyncStorage.getItem("token");

    if (!storedToken) {
      router.replace("/common/selectionpage");
      return;
    }

    setToken(storedToken);
    await checkProfile(storedToken);

    const savedLangCode = await AsyncStorage.getItem("selected_language");
    if (savedLangCode) {
      const label =
        Object.keys(LANGUAGE_MAP).find(
          key => LANGUAGE_MAP[key] === savedLangCode
        ) || "English";

      setLanguage(label);
    }
  };

  init();
}, []);


  /* 🔙 ANDROID BACK → GO TO HOME */
useFocusEffect(
  useCallback(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      router.replace("/customerhome/customerhome"); // ✅ Go Home
      return true; // ⛔ block default back behavior
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);


  /* 🔁 Android onResume equivalent */
  useFocusEffect(
    useCallback(() => {
      updateProfileUI();
      if (token) getProfile(token);
    }, [token])
  );


const checkProfile = async (authToken: string) => {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
      {
        headers: { Authorization: `Bearer ${authToken}` },
      }
    );

    const text = await res.text();
    console.log("👤 checkProfile:", res.status, text);

    let profile: any = null;

    // ✅ SAFE JSON PARSE
    if (text && text.trim().startsWith("{")) {
      try {
        profile = JSON.parse(text);
      } catch (e) {
        console.log("⚠️ checkProfile JSON parse skipped");
      }
    }

    // ❌ API failed or empty profile
    if (!res.ok || !profile?.name || profile.name.trim() === "") {
      router.replace("/customerhome/customerprofile");
      return;
    }

    // ✅ profile exists → load data
    await getProfile(authToken);

  } catch (err) {
    console.log("❌ checkProfile error:", err);
    router.replace("/customerhome/customerprofile");
  }
};



  /* ================= LANGUAGE ================= */
  const changeLanguage = async (label: string) => {
    try {
      const langCode = LANGUAGE_MAP[label];
      if (!langCode) return;

      await setI18nLanguage(langCode);
      setLanguage(label);
    } catch (e) {
      console.log("LANGUAGE CHANGE ERROR", e);
    }
  };

  /* ================= SESSION ================= */
  const loadSession = async () => {
    const storedToken = await AsyncStorage.getItem("token");
    if (!storedToken) {
      router.push("/common/selectionpage");
      return;
    }
    setToken(storedToken);
  };

  /* ================= PROFILE CACHE ================= */
  const updateProfileUI = async () => {
    setName((await AsyncStorage.getItem("name")) || "");
    setEmail((await AsyncStorage.getItem("email")) || "");
    setMobile((await AsyncStorage.getItem("mobile")) || "");
    setProfileImage(await AsyncStorage.getItem("profile_image"));
  };

  /* ================= PROFILE API ================= */
 const getProfile = async (authToken: string) => {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
      {
        headers: { Authorization: `Bearer ${authToken}` },
      }
    );

    const text = await res.text();
    console.log("👤 getProfile:", res.status, text);

    let user: any = null;

    // ✅ SAFE JSON PARSE
    if (text && text.trim().startsWith("{")) {
      try {
        user = JSON.parse(text);
      } catch (e) {
        console.log("⚠️ getProfile JSON parse skipped");
      }
    }

    // ❌ No profile / invalid response
    if (!res.ok || !user?.name) {
      router.push("/customerhome/customerprofile");
      return;
    }

    // ✅ UPDATE UI
    setName(user.name);
    setEmail(user.emailId);
    setMobile(user.mobileNo);
    setProfileImage(user.profileImage || null);

    await AsyncStorage.multiSet([
      ["name", user.name],
      ["email", user.emailId ?? ""],
      ["mobile", user.mobileNo ?? ""],
      ["profile_image", user.profileImage ?? ""],
    ]);

  } catch (e) {
    console.log("❌ getProfile error:", e);
  }
};

  /* ================= LOGOUT ================= */
  const logout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel" },
      {
        text: "Yes",
        onPress: async () => {
          await AsyncStorage.multiRemove([
            "token",
            "loginuserId",
            "USER_ROLE",
            "name",
            "email",
            "mobile",
            "profile_image",
          ]);
          router.push("/common/selectionpage");
        },
      },
    ]);
  };

  /* ================= SHARE ================= */
  const shareApp = async () => {
    await Share.share({
      message:
        "Download our app: https://play.google.com/store/apps/details?id=com.example.meat",
    });
  };

  /* ================= IMAGE ================= */
  const getProfileImageSource = () => {
    if (!profileImage) {
      return require("../../assets/images/account_icon.jpg");
    }
    if (profileImage.startsWith("http")) {
      return { uri: profileImage };
    }
    return { uri: API_BASE_URL + profileImage };
  };

  /* ================= UI ================= */
  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
       <TouchableOpacity
  onPress={() => router.replace("/customerhome/customerhome")}
>
  <MaterialCommunityIcons name="arrow-left" size={26} color="#FFF" />
</TouchableOpacity>
          
        <Text style={styles.headerTitle}>{t("settings")}</Text>
        <View style={{ width: 26 }} />
      </View>

       <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 80 }}
        showsVerticalScrollIndicator={false}
      >

      {/* PROFILE */}
      <View style={styles.profileCard}>
        <Image source={getProfileImageSource()} style={styles.avatar} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.sub}>{email}</Text>
          <Text style={styles.sub}>{mobile}</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push("/customerhome/customerprofile")}
        >
          <MaterialCommunityIcons
            name="pencil-outline"
            size={22}
            color={COLORS.primary}
          />
        </TouchableOpacity>
      </View>

      {/* PAST ORDERS */}
      <SettingItem
        icon="clipboard-list-outline"
        label={t("pastorder")}
        onPress={() => router.push("/customerhome/customerorder")}
      />
     <SettingItem
  icon="receipt-outline"
  label={t("myreview")}
  onPress={() => router.push("/customerhome/customerreviewscreen")}
/>

      {/* LANGUAGE */}
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={styles.row}>
            <MaterialCommunityIcons
              name="translate"
              size={22}
              color={COLORS.primary}
            />
            <Text style={styles.settingLabel}>{t("language")}</Text>
          </View>
          <Picker selectedValue={language} onValueChange={changeLanguage}>
            {LANGUAGES.map(l => (
              <Picker.Item key={l} label={l} value={l} />
            ))}
          </Picker>
        </View>
      </View>

      {/* PASSWORD */}
 <SettingItem
  icon="lock-reset"
  label={t("changepassword")}
  onPress={() => router.push("/customerhome/changepassword")}
/>




      <SettingItem icon="share-variant" label={t("shareapp")} onPress={shareApp} />
      <SettingItem
        icon="information-outline"
        label={t("aboutus")}
        onPress={() => router.push("/common/settingcommon/aboutus")}
      />
      <SettingItem
        icon="shield-check-outline"
        label={t("privacypolicy")}
        onPress={() => router.push("/common/settingcommon/privacypolicy")}
      />
      <SettingItem
        icon="file-document-outline"
        label={t("termsofuse")}
        onPress={() => router.push("/common/settingcommon/termsofuse")}
      />
      <SettingItem
        icon="logout"
        label={t("logout")}
        danger
        onPress={logout}
      />

      </ScrollView>
    </View>
    
  );
}

/* ================= ITEM ================= */
const SettingItem = ({ icon, label, onPress, danger = false }: any) => (
  <TouchableOpacity style={styles.item} onPress={onPress}>
    <MaterialCommunityIcons
      name={icon}
      size={22}
      color={danger ? COLORS.danger : COLORS.primary}
    />
    <Text style={[styles.itemText, danger && { color: COLORS.danger }]}>
      {label}
    </Text>
    <MaterialCommunityIcons
      name="chevron-right"
      size={22}
      color={COLORS.textMuted}
    />
  </TouchableOpacity>
);

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { color: "#FFF", fontSize: 18, fontWeight: "800" },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    margin: 16,
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  name: { fontSize: 16, fontWeight: "800", color: COLORS.textDark },
  sub: { fontSize: 13, color: COLORS.textMuted },
  item: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 14,
  },
  itemText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textDark,
  },
  settingRow: { marginBottom: 8 },
  settingLabel: { fontWeight: "600", color: COLORS.textDark },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 16,
  },
});
