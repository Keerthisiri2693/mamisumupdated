import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import i18n from "../../src/i18n"; // ✅ correct import

/* ---------------- COLORS ---------------- */

const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
};

/* ---------------- SCREEN ---------------- */

export default function UserTypeSelection() {
  const router = useRouter();
  const { t,i18n } = useTranslation();
  const [showLangModal, setShowLangModal] = useState(false);

 const LANGUAGES = [
    { code: "en", label: "English" },
    { code: "ta", label: "தமிழ்" },
    { code: "hi", label: "हिन्दी" },
    { code: "te", label: "తెలుగు" },
    { code: "kn", label: "ಕನ್ನಡ" },
    { code: "ml", label: "മലയാളം" },
    { code: "mr", label: "मराठी" },
    { code: "bn", label: "বাংলা" },
    { code: "gu", label: "ગુજરાતી" },
    { code: "pa", label: "ਪੰਜਾਬੀ" },
    { code: "ur", label: "اردو" },
    { code: "or", label: "ଓଡ଼ିଆ" },
    { code: "as", label: "অসমীয়া" },
  ];

const currentLang = i18n.language;

const currentLangLabel =
  LANGUAGES.find((l) => l.code === currentLang)?.label || "English";

 
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        {/* 🌐 LANGUAGE BUTTON */}
        <TouchableOpacity
          style={styles.langBtn}
          onPress={() => setShowLangModal(true)}
        >
          <MaterialCommunityIcons
            name="translate"
            size={22}
            color={COLORS.primary}
          />
         <Text style={styles.langText}>{currentLangLabel}</Text>


        </TouchableOpacity>

        {/* HEADER */}
        <View style={styles.header}>
          <Image
            source={require("../../assets/images/mamisumlogo.png")}
            style={styles.logo}
          />
          <Text style={styles.title}>{t("welcomecontent")}</Text>
          <Text style={styles.subtitle}>{t("welcomsubcontent")}</Text>
        </View>

        {/* BUYER CARD */}
        <TouchableOpacity
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: "/common/login",
              params: { role: "I am a Customer" },
            })
          }
        >
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons
              name="cart-outline"
              size={34}
              color={COLORS.primary}
            />
          </View>
          <View style={styles.textWrap}>
            <Text style={styles.cardTitle}>{t("buyer")}</Text>
            <Text style={styles.cardDesc}>{t("buyersubcontent")}</Text>
          </View>
        </TouchableOpacity>

        {/* SELLER CARD */}
        <TouchableOpacity
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: "/common/login",
              params: { role: "I am a Shopper" },
            })
          }
        >
          <View style={styles.iconWrap}>
            <MaterialCommunityIcons
              name="storefront-outline"
              size={34}
              color={COLORS.primary}
            />
          </View>
          <View style={styles.textWrap}>
            <Text style={styles.cardTitle}>{t("seller")}</Text>
            <Text style={styles.cardDesc}>{t("sellersubcontent")}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* 🌐 LANGUAGE MODAL */}
      <Modal visible={showLangModal} transparent animationType="slide">
        <View style={styles.overlay}>
          <View style={styles.langModal}>
            <Text style={styles.langTitle}>{t("selectlanguage")}</Text>

            {LANGUAGES.map((lang) => (
              <TouchableOpacity
                key={lang.code}
                style={styles.langItem}
                onPress={() => {
                  i18n.changeLanguage(lang.code);
                  setShowLangModal(false);
                }}
              >
                <Text style={styles.langItemText}>{lang.label}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              onPress={() => setShowLangModal(false)}
              style={styles.langClose}
            >
              <Text style={{ color: COLORS.primary, fontWeight: "700" }}>
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },

  /* 🌐 Language */
  langBtn: {
    position: "absolute",
    top: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  langText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: "700",
  },

  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  logo: {
    width: 200,
    height: 200,
    resizeMode: "contain",
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.textDark,
    textAlign:"center",
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 6,
    textAlign: "center",
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E8F5EE",
    justifyContent: "center",
    alignItems: "center",
  },
  textWrap: {
    marginLeft: 16,
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textDark,
  },
  cardDesc: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
  },

  /* 🌐 Modal */
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  langModal: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "70%",
  },
  langTitle: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 12,
  },
  langItem: {
    paddingVertical: 14,
    alignItems: "center",
  },
  langItemText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textDark,
  },
  langClose: {
    marginTop: 10,
    alignItems: "center",
  },
});
