import React, { useEffect, useState,useCallback} from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Switch,
  ScrollView,
  Modal,
  TextInput,
  Share,Pressable,Platform,BackHandler
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter,useFocusEffect } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Picker } from "@react-native-picker/picker";
  import { setI18nLanguage } from "@/src/i18n";
import { useTranslation } from "react-i18next";




const API_BASE_URL = "https://api.mamisum.com";

/* ================= CONSTANTS ================= */

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  text: "#0F2A1D",
  muted: "#6B7280",
  danger: "#DC2626",
  border: "#E5E7EB",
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
  "Assamese"
];

const RAISE_TICKET_OPTIONS = [
  "Select Reason",
  "New Ticket",
  "View Ticket",
  "Ticket History",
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



/** Converts API image values (absolute URL, relative path, or object) to a usable URI. */
const getProfileImageUri = (profile: any): string | null => {
  const rawImage =
    profile?.shopImage ??
    profile?.shopImageUrl ??
    profile?.profileImage ??
    profile?.imageUrl ??
    profile?.ownerImage;

  const imageValue =
    typeof rawImage === "string"
      ? rawImage
      : rawImage?.uri ?? rawImage?.url ?? rawImage?.path;

  if (typeof imageValue !== "string" || !imageValue.trim()) return null;

  const value = imageValue.trim().replace(/\\/g, "/").replace(/ /g, "%20");
  if (/^(https?:|data:)/i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `${API_BASE_URL}/${value.replace(/^\/+/, "")}`;
};

/* ================= REUSABLE ================= */

const Divider = () => <View style={styles.divider} />;

const ActionItem = ({ icon, label, onPress }: any) => (
  <TouchableOpacity style={styles.actionRow} onPress={onPress}>
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={22} color={COLORS.primary} />
      <Text style={styles.actionText}>{label}</Text>
    </View>
    <MaterialCommunityIcons name="chevron-right" size={22} color={COLORS.muted} />
  </TouchableOpacity>
);

const SettingRow = ({ icon, label, children }: any) => (
  <View style={styles.settingRow}>
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={22} color={COLORS.primary} />
      <Text style={styles.settingLabel}>{label}</Text>
    </View>
    {children}
  </View>
);

/* ================= SCREEN ================= */

export default function ShopperSettings() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [token, setToken] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const [shopClosed, setShopClosed] = useState(false);

  const [language, setLanguage] = useState("English");
  const [ticketOption, setTicketOption] = useState("Select Reason");

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  /* ================= INIT ================= */

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");
      const lang = await AsyncStorage.getItem("selected_language");

      if (!t) {
        router.replace("/common/selectionpage");
        return;
      }

      setToken(t);
      if (lang) setLanguage(lang);
      loadProfile(t);
    })();
  }, []);

   useFocusEffect(
        useCallback(() => {
          if (Platform.OS !== "android") return;
    
          const onBackPress = () => {
            router.replace("/sellerhome/sellerhome"); // ✅ Go Home
            return true; // ⛔ block default behavior
          };
    
          const subscription = BackHandler.addEventListener(
            "hardwareBackPress",
            onBackPress
          );
    
          return () => subscription.remove();
        }, [router])
      );
  

  /* ================= PROFILE ================= */

  const loadProfile = async (authToken: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/ShopProfile/my-profile`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      const data = await res.json();
      if (data?.length) {
        setProfile(data[0]);
        setProfileImageFailed(false);
        setShopId(data[0].id);
        setShopClosed(data[0].shopOpenClose);
        setEmail(data[0].emailId);
      }
    } catch {
      Alert.alert("Failed to load profile");
    }
  };

  /* ================= LANGUAGE ================= */



const changeLanguage = async (label: string) => {
  try {
    const langCode = LANGUAGE_MAP[label]; // English → en, Tamil → ta
    if (!langCode) return;

    await setI18nLanguage(langCode);
    setLanguage(label); // UI dropdown label
  } catch (e) {
    console.log("LANGUAGE CHANGE ERROR", e);
  }
};



  /* ================= SHOP OPEN/CLOSE ================= */

  const toggleShop = async (value: boolean) => {
    setShopClosed(value);
    if (!token || !shopId) return;

    await fetch(`${API_BASE_URL}/api/Shop/shop-open-close/${shopId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(value),
    });
  };

  /* ================= PASSWORD ================= */

  const submitPasswordChange = async () => {
    if (!email || !currentPassword || !newPassword) {
      Alert.alert("All fields required");
      return;
    }

    const res = await fetch(`${API_BASE_URL}/api/User/updatePassword`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, currentPassword, newPassword }),
    });

    if (res.ok) {
      setShowPasswordModal(false);
      router.push({
        pathname: "/common/verifyotp",
        params: { email, Activity: "ChangePassword" },
      });
    } else {
      Alert.alert("Password update failed");
    }
  };

  /* ================= LOGOUT ================= */

  const logout = () => {
  Alert.alert("Logout", "Are you sure you want to logout?", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Yes",
      style: "destructive",
      onPress: async () => {
        try {
          // ✅ Remove only auth/session data
          await AsyncStorage.multiRemove([
            "token",
            "loginuserId",
            "role",
            "isLoggedIn",
            "shopId",
            "shopName",
            "address",
            "latitude",
            "longitude",
            "city",
          ]);

          // ✅ Reset navigation stack
          router.replace("/common/selectionpage");
        } catch (e) {
          console.log("LOGOUT ERROR", e);
        }
      },
    },
  ]);
};

  const shareApp = () =>
    Share.share({
      message:
        "Download our app:\nhttps://play.google.com/store/apps/details?id=com.example.meat",
    });

  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* HEADER */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top, height: insets.top + 56 },
        ]}
      >
        <TouchableOpacity onPress={() => router.push("/sellerhome/sellerhome")}>
          <MaterialCommunityIcons name="arrow-left" size={22} color="#FFF" />
        </TouchableOpacity>
       <Text style={styles.headerTitle}>{t("settings")}</Text>

        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container}>

        {/* PROFILE */}
        {profile && (
          <View style={styles.profileCard}>
            <View style={styles.avatarWrap}>
              {getProfileImageUri(profile) && !profileImageFailed ? (
                <Image
                  source={{ uri: getProfileImageUri(profile)! }}
                  style={styles.avatar}
                  resizeMode="cover"
                  onError={(error) => {
                    console.warn(
                      "Shop profile image failed to load:",
                      getProfileImageUri(profile),
                      error.nativeEvent?.error
                    );
                    setProfileImageFailed(true);
                  }}
                />
              ) : (
                <View style={styles.avatarFallback}>
                  <MaterialCommunityIcons name="store" size={34} color={COLORS.primary} />
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{profile.ownerName}</Text>
              <Text style={styles.meta}>{profile.emailId}</Text>
              <Text style={styles.meta}>{profile.mobileNo}</Text>
            </View>
           <TouchableOpacity
  onPress={() =>
    router.push({
      pathname: "/sellerhome/shopprofile",
      params: { editMode: "true" },
    })
  }
>
  <MaterialCommunityIcons name="pencil" size={18} color={COLORS.primary} />
</TouchableOpacity>
          </View>
        )}

        {/* SHOP STATUS */
       /* <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.row}>
              <MaterialCommunityIcons name="store" size={22} color={COLORS.primary} />
              <Text style={styles.cardTitle}>Shop Open</Text>
            </View>
            <Switch value={shopClosed} onValueChange={toggleShop} />
          </View>
        </View>*/}

        {/* PREFERENCES */}
        <Text style={styles.section}>Preferences</Text>
        <View style={styles.card}>
          <SettingRow icon="translate" label="Language">
            <Picker selectedValue={language} onValueChange={changeLanguage}>
              {LANGUAGES.map(l => (
                <Picker.Item key={l} label={l} value={l} />
              ))}
            </Picker>
          </SettingRow>
          <Divider />
          <SettingRow icon="ticket" label={t("raiseticket")}>
            <Picker
              selectedValue={ticketOption}
              onValueChange={v => {
                setTicketOption(v);
                if (v === "New Ticket") router.push("/sellerhome/ticket/newticket");
                if (v === "View Ticket") router.push("/sellerhome/ticket/viewticket");
                if (v === "Ticket History") router.push("/sellerhome/ticket/tickethistory");
              }}
            >
              {RAISE_TICKET_OPTIONS.map(o => (
                <Picker.Item key={o} label={o} value={o} />
              ))}
            </Picker>
          </SettingRow>
        </View>

        {/* ACCOUNT */}
        <Text style={styles.section}>Account</Text>
        <View style={styles.card}>
       
          <ActionItem icon="lock-reset" label={t("changepassword")} onPress={() => router.push("/customerhome/changepassword")} />
          <Divider />
          <ActionItem icon="crown" label={t("subscription_plan")} onPress={() => router.push("/sellerhome/subscription")} />
          <Divider />
          <ActionItem icon="share-variant" label={t("shareapp")} onPress={shareApp} />
          <Divider />
          <ActionItem icon="information" label={t("aboutus")} onPress={() => router.push("/sellerhome/shopaboutus")} />
          <Divider />
          <ActionItem icon="shield-lock" label={t("privacypolicy")} onPress={() => router.push("/sellerhome/shopprivacypolicy")} />
          <Divider />
          <ActionItem icon="file-document-outline" label={t("termsofuse")} onPress={() => router.push("/sellerhome/shoptermsofuse")} />
        </View>

        {/* LOGOUT */}
        <TouchableOpacity style={styles.logout} onPress={logout}>
          <MaterialCommunityIcons name="logout" size={20} color={COLORS.danger} />
          <Text style={{ color: COLORS.danger, marginLeft: 8 }}>{t("logout")}</Text>
        </TouchableOpacity>
      </ScrollView>

    
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 3,
  },

  headerTitle: { color: "#FFF", fontSize: 18, fontWeight: "800", letterSpacing: 0.2 },

  container: { paddingHorizontal: 15, paddingTop: 16, paddingBottom: 100 },

  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 18,
    marginBottom: 22,
    gap: 13,
    borderWidth: 1,
    borderColor: "#E8F1EA",
    elevation: 2,
    shadowColor: "#163D22",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  avatarWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    overflow: "hidden",
    backgroundColor: "#EAF6EC",
    borderWidth: 1,
    borderColor: "#D7EBDD",
  },

  avatar: { width: "100%", height: "100%", borderRadius: 34 },

  avatarFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF6EC",
  },

  name: { fontWeight: "800", fontSize: 16, color: COLORS.text, marginBottom: 3 },

  meta: { color: COLORS.muted, fontSize: 12, marginTop: 2 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#E8F1EA",
    elevation: 1,
  },

  section: {
    fontWeight: "800",
    color: COLORS.text,
    fontSize: 15,
    marginBottom: 9,
    marginLeft: 2,
  },

  row: { flexDirection: "row", alignItems: "center", gap: 10 },

  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  cardTitle: { fontWeight: "700", color: COLORS.text },

  settingRow: { marginBottom: 8, paddingVertical: 4 },

  settingLabel: { fontWeight: "700", color: COLORS.text, fontSize: 14 },

  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
  },

  actionText: { fontWeight: "600", color: COLORS.text, fontSize: 14 },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 6,
  },

  logout: {
    marginTop: 10,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: "#F3DADA",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },

  modal: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: 18,
    padding: 16,
  },

  modalTitle: { fontWeight: "800", marginBottom: 12 },

  input: {
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },

  saveBtn: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
});
