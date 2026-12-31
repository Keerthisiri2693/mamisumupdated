
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Share,
  ScrollView,
  BackHandler,
  Platform,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Picker } from "@react-native-picker/picker";
import { useTranslation } from "react-i18next";

import { setI18nLanguage } from "@/src/i18n";

const API_BASE_URL = "https://api.mamisum.com";

const PROFILE_API =
  `${API_BASE_URL}/api/CustomerProfile/current-userprofile`;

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
  Assamese: "as",
};

type ProfileResponse = {
  id?: string;
  name?: string;
  emailId?: string;
  mobileNo?: string;
  profileImage?: string | null;
  userId?: string;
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
  const [imageError, setImageError] = useState(false);

  /* ================= PROFILE IMAGE URL ================= */

  const getProfileImageUrl = useCallback(() => {
    const imagePath = profileImage?.trim();

    if (!imagePath) {
      return null;
    }

    // Already a complete URL
    if (/^https?:\/\//i.test(imagePath)) {
      return imagePath;
    }

    // Remove starting slash
    const cleanPath = imagePath.replace(/^\/+/, "");

    // Avoid duplicate API base URL
    const imageUrl = `${API_BASE_URL}/${cleanPath}`;

    console.log("PROFILE IMAGE PATH:", imagePath);
    console.log("PROFILE IMAGE URL:", imageUrl);

    return imageUrl;
  }, [profileImage]);

  const profileImageUrl = getProfileImageUrl();

  const getProfileImageSource = () => {
    if (!profileImageUrl || imageError) {
      return require("../../assets/images/account_icon.jpg");
    }

    return { uri: profileImageUrl };
  };

  /* ================= INIT ================= */

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");

        if (!storedToken) {
          router.replace("/common/selectionpage");
          return;
        }

        if (!mounted) return;

        setToken(storedToken);

        await checkProfile(storedToken);

        const savedLangCode =
          await AsyncStorage.getItem("selected_language");

        if (savedLangCode && mounted) {
          const label =
            Object.keys(LANGUAGE_MAP).find(
              key => LANGUAGE_MAP[key] === savedLangCode
            ) || "English";

          setLanguage(label);
        }
      } catch (error) {
        console.log("SETTINGS INIT ERROR:", error);
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, []);

  /* ================= ANDROID BACK ================= */

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") {
        return;
      }

      const onBackPress = () => {
        router.replace("/customerhome/customerhome");
        return true;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => subscription.remove();
    }, [router])
  );

  /* ================= REFRESH PROFILE ON FOCUS ================= */

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const refreshProfile = async () => {
        await updateProfileUI();

        const storedToken = token || await AsyncStorage.getItem("token");

        if (storedToken && active) {
          if (!token) {
            setToken(storedToken);
          }

          await getProfile(storedToken);
        }
      };

      refreshProfile();

      return () => {
        active = false;
      };
    }, [token])
  );

  /* ================= CHECK PROFILE ================= */

  const checkProfile = async (authToken: string) => {
    try {
      const res = await fetch(PROFILE_API, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: "application/json",
        },
      });

      const responseText = await res.text();

      console.log("CHECK PROFILE STATUS:", res.status);
      console.log("CHECK PROFILE RESPONSE:", responseText);

      let profile: ProfileResponse | null = null;

      try {
        profile = responseText ? JSON.parse(responseText) : null;
      } catch {
        console.log("CHECK PROFILE JSON PARSE ERROR");
      }

      if (!res.ok || !profile?.name?.trim()) {
        router.replace("/customerhome/customerprofile");
        return;
      }

      await getProfile(authToken);
    } catch (error) {
      console.log("CHECK PROFILE ERROR:", error);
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

      await AsyncStorage.setItem("selected_language", langCode);
    } catch (error) {
      console.log("LANGUAGE CHANGE ERROR:", error);
    }
  };

  /* ================= PROFILE CACHE ================= */

  const updateProfileUI = async () => {
    try {
      const cachedName = await AsyncStorage.getItem("name");
      const cachedEmail = await AsyncStorage.getItem("email");
      const cachedMobile = await AsyncStorage.getItem("mobile");
      const cachedImage = await AsyncStorage.getItem("profile_image");

      setName(cachedName || "");
      setEmail(cachedEmail || "");
      setMobile(cachedMobile || "");
      setProfileImage(cachedImage || null);
      setImageError(false);
    } catch (error) {
      console.log("PROFILE CACHE ERROR:", error);
    }
  };

  /* ================= GET PROFILE API ================= */

  const getProfile = async (authToken: string) => {
    try {
      const res = await fetch(PROFILE_API, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: "application/json",
        },
      });

      const responseText = await res.text();

      console.log("GET PROFILE STATUS:", res.status);
      console.log("GET PROFILE RESPONSE:", responseText);

      let user: ProfileResponse | null = null;

      try {
        user = responseText ? JSON.parse(responseText) : null;
      } catch {
        console.log("GET PROFILE JSON PARSE ERROR");
      }

      if (!res.ok || !user?.name) {
        console.log("PROFILE API FAILED");
        router.push("/customerhome/customerprofile");
        return;
      }

      const newImage = user.profileImage?.trim() || null;

      setName(user.name || "");
      setEmail(user.emailId || "");
      setMobile(user.mobileNo || "");

      // Reset image error when profile image changes
      setImageError(false);
      setProfileImage(newImage);

      await AsyncStorage.multiSet([
        ["name", user.name || ""],
        ["email", user.emailId || ""],
        ["mobile", user.mobileNo || ""],
        ["profile_image", newImage || ""],
      ]);

      console.log("PROFILE IMAGE FROM API:", newImage);
    } catch (error) {
      console.log("GET PROFILE ERROR:", error);
    }
  };

  /* ================= LOGOUT ================= */

  const logout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to logout?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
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

            router.replace("/common/selectionpage");
          },
        },
      ]
    );
  };

  /* ================= SHARE ================= */

  const shareApp = async () => {
    try {
      await Share.share({
        message:
          "Download our app: https://play.google.com/store/apps/details?id=com.example.meat",
      });
    } catch (error) {
      console.log("SHARE ERROR:", error);
    }
  };

  /* ================= UI ================= */

  return (
    <View style={styles.container}>
      <StatusBar
        style="light"
        backgroundColor={COLORS.primary}
      />

      {/* HEADER */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 14 },
        ]}
      >
        <TouchableOpacity
          onPress={() =>
            router.replace("/customerhome/customerhome")
          }
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={26}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {t("settings")}
        </Text>

        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingBottom: 80,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* PROFILE CARD */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <Image
              key={profileImageUrl || "default-profile"}
              source={getProfileImageSource()}
              style={styles.avatar}
              resizeMode="cover"
              onLoad={() => {
                console.log("PROFILE IMAGE LOADED:", profileImageUrl);
              }}
              onError={(error) => {
                console.log(
                  "PROFILE IMAGE LOAD ERROR:",
                  error.nativeEvent.error
                );

                setImageError(true);
              }}
            />
          </View>

          <View style={styles.profileDetails}>
            <Text style={styles.name}>
              {name || "Customer"}
            </Text>

            <Text style={styles.sub}>
              {email}
            </Text>

            <Text style={styles.sub}>
              {mobile}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() =>
              router.push("/customerhome/customerprofile")
            }
            activeOpacity={0.7}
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
          onPress={() =>
            router.push("/customerhome/customerorder")
          }
        />

        {/* MY REVIEWS */}
        <SettingItem
          icon="receipt-outline"
          label={t("myreview")}
          onPress={() =>
            router.push("/customerhome/customerreviewscreen")
          }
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

              <Text style={styles.settingLabel}>
                {t("language")}
              </Text>
            </View>

            <Picker
              selectedValue={language}
              onValueChange={changeLanguage}
              style={styles.picker}
              dropdownIconColor={COLORS.primary}
            >
              {LANGUAGES.map(item => (
                <Picker.Item
                  key={item}
                  label={item}
                  value={item}
                />
              ))}
            </Picker>
          </View>
        </View>

        {/* CHANGE PASSWORD */}
        <SettingItem
          icon="lock-reset"
          label={t("changepassword")}
          onPress={() =>
            router.push("/customerhome/changepassword")
          }
        />

        {/* SHARE APP */}
        <SettingItem
          icon="share-variant"
          label={t("shareapp")}
          onPress={shareApp}
        />

        {/* ABOUT US */}
        <SettingItem
          icon="information-outline"
          label={t("aboutus")}
          onPress={() =>
            router.push("/common/settingcommon/aboutus")
          }
        />

        {/* PRIVACY POLICY */}
        <SettingItem
          icon="shield-check-outline"
          label={t("privacypolicy")}
          onPress={() =>
            router.push("/common/settingcommon/privacypolicy")
          }
        />

        {/* TERMS OF USE */}
        <SettingItem
          icon="file-document-outline"
          label={t("termsofuse")}
          onPress={() =>
            router.push("/common/settingcommon/termsofuse")
          }
        />

        {/* LOGOUT */}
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

/* ================= SETTING ITEM ================= */

type SettingItemProps = {
  icon: string;
  label: string;
  onPress: () => void;
  danger?: boolean;
};

const SettingItem = ({
  icon,
  label,
  onPress,
  danger = false,
}: SettingItemProps) => (
  <TouchableOpacity
    style={styles.item}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <MaterialCommunityIcons
      name={icon as any}
      size={22}
      color={danger ? COLORS.danger : COLORS.primary}
    />

    <Text
      style={[
        styles.itemText,
        danger && { color: COLORS.danger },
      ]}
    >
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
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },

  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    margin: 16,
    padding: 16,
    borderRadius: 16,
    gap: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },

  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: "hidden",
    backgroundColor: "#E5F2E9",
  },

  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#E5F2E9",
  },

  profileDetails: {
    flex: 1,
    gap: 3,
  },

  name: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  sub: {
    fontSize: 13,
    color: COLORS.textMuted,
  },

  item: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.card,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 14,
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },

  itemText: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textDark,
  },

  settingRow: {
    marginBottom: 8,
  },

  settingLabel: {
    fontWeight: "600",
    color: COLORS.textDark,
    fontSize: 15,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 16,
  },

  picker: {
    width: "100%",
    marginTop: 6,
  },
});
