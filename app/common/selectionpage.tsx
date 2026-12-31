import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  Pressable,
  StatusBar,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

const COLORS = {
  primary: "#128321",
  deep: "#0D5420",
  dark: "#173B27",
  background: "#F5F8F5",
  white: "#FFFFFF",
  muted: "#718078",
  border: "#E4EBE5",
  pale: "#EAF5EC",
  pale2: "#F1F7F2",
};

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

export default function UserTypeSelection() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { height } = useWindowDimensions();
  const [showLangModal, setShowLangModal] = useState(false);

  const currentLang = (i18n.language || "en").split("-")[0];
  const currentLangLabel =
    LANGUAGES.find((language) => language.code === currentLang)?.label || "English";

  const selectRole = (role: "I am a Customer" | "I am a Shopper") => {
    router.push({ pathname: "/common/login", params: { role } });
  };

  const changeLanguage = async (code: string) => {
    try {
      await i18n.changeLanguage(code);
      setShowLangModal(false);
    } catch (error) {
      console.warn("Language change failed:", error);
    }
  };

  const compact = height < 740;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.deep} />
      <View style={styles.screen}>
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.brand}>
              
            </View>
            <TouchableOpacity
              style={styles.languageButton}
              onPress={() => setShowLangModal(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Select language, current language ${currentLangLabel}`}
            >
              <MaterialCommunityIcons name="translate" size={17} color={COLORS.white} />
              <Text style={styles.languageButtonText}>{currentLangLabel}</Text>
              <MaterialCommunityIcons name="chevron-down" size={16} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          <View style={[styles.heroContent, compact && styles.heroContentCompact]}>
            <View style={styles.logoFrame}>
              <Image
                source={require("../../assets/images/mamisumlogo.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.welcome}>{t("welcomecontent")}</Text>
            <Text style={styles.welcomeSubtitle}>{t("welcomsubcontent")}</Text>
          </View>
          <View style={styles.heroCurve} />
        </View>

        <View style={[styles.main, compact && styles.mainCompact]}>
          <View style={styles.sectionHeading}>
            <Text style={styles.eyebrow}>GET STARTED</Text>
            <Text style={styles.sectionTitle}>How would you like to use Mamisum?</Text>
            <Text style={styles.sectionSubtitle}>Choose an account type to continue</Text>
          </View>

          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => selectRole("I am a Customer")}
            activeOpacity={0.86}
            accessibilityRole="button"
          >
            <View style={styles.customerIcon}>
              <MaterialCommunityIcons name="cart-outline" size={27} color={COLORS.primary} />
            </View>
            <View style={styles.roleCopy}>
              <Text style={styles.roleTitle}>{t("buyer")}</Text>
              <Text style={styles.roleDescription}>{t("buyersubcontent")}</Text>
              <View style={styles.cardHint}>
                <Text style={styles.cardHintText}>Explore and shop</Text>
              </View>
            </View>
            <View style={styles.arrow}>
              <MaterialCommunityIcons name="arrow-right" size={19} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.roleCard}
            onPress={() => selectRole("I am a Shopper")}
            activeOpacity={0.86}
            accessibilityRole="button"
          >
            <View style={styles.sellerIcon}>
              <MaterialCommunityIcons name="storefront-outline" size={28} color={COLORS.primary} />
            </View>
            <View style={styles.roleCopy}>
              <Text style={styles.roleTitle}>{t("seller")}</Text>
              <Text style={styles.roleDescription}>{t("sellersubcontent")}</Text>
              <View style={styles.cardHint}>
                <Text style={styles.cardHintText}>Manage your shop</Text>
              </View>
            </View>
            <View style={styles.arrow}>
              <MaterialCommunityIcons name="arrow-right" size={19} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          <View style={styles.bottomNote}>
            <View style={styles.noteLine} />
            <MaterialCommunityIcons name="shield-check-outline" size={15} color={COLORS.muted} />
            <Text style={styles.footerText}>Simple shopping. Better connections.</Text>
            <View style={styles.noteLine} />
          </View>
        </View>
      </View>

      <Modal
        visible={showLangModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLangModal(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setShowLangModal(false)}>
          <Pressable style={styles.langModal} onPress={() => {}}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>{t("selectlanguage")}</Text>
                <Text style={styles.modalSubtitle}>Choose your preferred language</Text>
              </View>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowLangModal(false)}
                accessibilityRole="button"
                accessibilityLabel="Close language selection"
              >
                <MaterialCommunityIcons name="close" size={20} color={COLORS.dark} />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.languageList}
            >
              {LANGUAGES.map((language) => {
                const selected = language.code === currentLang;
                return (
                  <TouchableOpacity
                    key={language.code}
                    style={[styles.languageItem, selected && styles.languageItemSelected]}
                    onPress={() => changeLanguage(language.code)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.languageText, selected && styles.languageTextSelected]}>
                      {language.label}
                    </Text>
                    {selected ? (
                      <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.primary} />
                    ) : (
                      <View style={styles.unselectedCircle} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.deep },
  screen: { flex: 1, backgroundColor: COLORS.background },
  hero: {
    backgroundColor: COLORS.deep,
    paddingHorizontal: 22,
    paddingTop: 9,
    paddingBottom: 36,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
  },
  heroTop: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  brandIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: { color: COLORS.white, fontSize: 17, fontWeight: "900", letterSpacing: 0.3 },
  languageButton: {
    minHeight: 35,
    paddingHorizontal: 11,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  languageButtonText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
  heroContent: { alignItems: "center", paddingTop: 21 },
  heroContentCompact: { paddingTop: 10 },
  logoFrame: {
    width: 112,
    height: 112,
    borderRadius: 29,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.13,
    shadowRadius: 10,
    elevation: 5,
  },
  logo: { width: 96, height: 96 },
  welcome: {
    color: COLORS.white,
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "900",
    textAlign: "center",
  },
  welcomeSubtitle: {
    color: "rgba(255,255,255,0.82)",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
    textAlign: "center",
    paddingHorizontal: 15,
  },
  heroCurve: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    right: -90,
    top: 85,
  },
  main: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 27,
    paddingBottom: 12,
    justifyContent: "center",
  },
  mainCompact: { paddingTop: 18 },
  sectionHeading: { alignItems: "center", marginBottom: 19 },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.8,
    marginBottom: 6,
  },
  sectionTitle: {
    color: COLORS.dark,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  sectionSubtitle: { color: COLORS.muted, fontSize: 12, marginTop: 5, textAlign: "center" },
  roleCard: {
    minHeight: 112,
    backgroundColor: COLORS.white,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 13,
    shadowColor: "#163D25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.055,
    shadowRadius: 9,
    elevation: 2,
  },
  customerIcon: {
    width: 57,
    height: 57,
    borderRadius: 17,
    backgroundColor: COLORS.pale,
    alignItems: "center",
    justifyContent: "center",
  },
  sellerIcon: {
    width: 57,
    height: 57,
    borderRadius: 17,
    backgroundColor: COLORS.pale2,
    alignItems: "center",
    justifyContent: "center",
  },
  roleCopy: { flex: 1, marginLeft: 14, paddingRight: 8 },
  roleTitle: { color: COLORS.dark, fontSize: 17, fontWeight: "800" },
  roleDescription: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginTop: 4 },
  cardHint: { marginTop: 7, alignSelf: "flex-start" },
  cardHintText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.pale,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
  },
  noteLine: { width: 24, height: 1, backgroundColor: COLORS.border },
  footerText: { color: COLORS.muted, fontSize: 10, fontWeight: "600" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(8, 24, 13, 0.48)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  langModal: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    paddingHorizontal: 19,
    paddingTop: 12,
    paddingBottom: 18,
    maxHeight: "78%",
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#D8E2DA",
    alignSelf: "center",
    marginBottom: 17,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 13,
  },
  modalTitle: { fontSize: 19, fontWeight: "900", color: COLORS.dark },
  modalSubtitle: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  closeButton: {
    width: 35,
    height: 35,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  languageList: { paddingBottom: 4 },
  languageItem: {
    minHeight: 47,
    paddingHorizontal: 13,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 5,
    backgroundColor: "#FBFCFB",
  },
  languageItemSelected: { backgroundColor: COLORS.pale },
  languageText: { fontSize: 14, fontWeight: "600", color: COLORS.dark },
  languageTextSelected: { color: COLORS.primary, fontWeight: "800" },
  unselectedCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
});
