import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as NavigationBar from "expo-navigation-bar";

export const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D4E9DE",
  softGreen: "#E8F5EC",
};

const API_BASE = "https://api.mamisum.com";

export default function MeatShopLogin() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const selectedRole = role;
  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  // Keep Android system navigation area the same pale color as the login page.
  useEffect(() => {
    if (Platform.OS === "android") {
      NavigationBar.setBackgroundColorAsync(COLORS.background).catch(() => {});
      NavigationBar.setButtonStyleAsync("dark").catch(() => {});
    }
  }, []);

  // Restore the login screen to its normal top position after the keyboard closes.
  useEffect(() => {
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      });
    });

    return () => hideSubscription.remove();
  }, []);
  const isValid = email.trim().length > 0 && password.length >= 4;
  const roleLabel = String(selectedRole || "").toLowerCase().includes("customer")
    ? "Customer"
    : "Shopper";

  const onLogin = async () => {
    if (!isValid || loading) return;

    if (!selectedRole) {
      Alert.alert("Error", "User role missing. Please select role again.", [
        { text: "OK", onPress: () => router.replace("/common/selectionpage") },
      ]);
      return;
    }

    try {
      setLoading(true);
      Keyboard.dismiss();

      const res = await axios.post(
        `${API_BASE}/api/User/Login`,
        {
          email: email.trim(),
          password,
          role: selectedRole,
        },
        { headers: { "Content-Type": "application/json" } },
      );

      const data = res?.data;

      if (!data || !data.token || !data.role) {
        Alert.alert("Error", "Invalid login response");
        return;
      }

      const { token, userId, role } = data;
      const apiRole = String(role).toLowerCase();
      let normalizedRole: "CUSTOMER" | "SELLER";

      if (apiRole.includes("customer")) {
        normalizedRole = "CUSTOMER";
      } else if (apiRole.includes("seller") || apiRole.includes("shopper")) {
        normalizedRole = "SELLER";
      } else {
        Alert.alert("Error", "Unknown user role");
        return;
      }

      await AsyncStorage.multiSet([
        ["token", token],
        ["loginuserId", String(userId)],
        ["role", normalizedRole],
        ["isLoggedIn", "true"],
      ]);

      if (normalizedRole === "CUSTOMER") {
        router.replace("/customerhome/customerhome");
      } else {
        router.replace("/sellerhome/sellerhome");
      }
    } catch (err: any) {
      const message = axios.isAxiosError(err)
        ? err.response?.data?.message || "Login failed"
        : "Invalid email or password";
      Alert.alert("Login Failed", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.darkGreen}
        translucent={false}
        hidden={false}
      />
      <View style={styles.page}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoiding}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
      <ScrollView
        ref={scrollViewRef}
        style={styles.keyboardView}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="none"
        nestedScrollEnabled={true}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
      >
          <View style={styles.hero}>
            <View style={styles.heroTop}>
              <TouchableOpacity
                style={styles.backButton}
                activeOpacity={0.78}
                onPress={() => router.back()}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <MaterialCommunityIcons name="arrow-left" size={21} color="#FFFFFF" />
              </TouchableOpacity>
              <View style={styles.secureLabel}>
                <MaterialCommunityIcons name="shield-check-outline" size={14} color="#FFFFFF" />
                <Text style={styles.secureText}>SECURE LOGIN</Text>
              </View>
            </View>

            <View style={styles.heroContent}>
              <View style={styles.logoFrame}>
                <Image
                  source={require("../../assets/images/mamisumlogo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.title}>{t("appname")}</Text>
              <Text style={styles.subtitle}>{t("appsubcontent")}</Text>
              <View style={styles.rolePill}>
                <MaterialCommunityIcons
                  name={roleLabel === "Customer" ? "cart-outline" : "storefront-outline"}
                  size={15}
                  color={COLORS.darkGreen}
                />
                <Text style={styles.roleText}>{role || roleLabel}</Text>
              </View>
            </View>
            <View style={styles.heroBottomAccent} />
          </View>

          <View style={styles.main}>
            <View style={styles.formHeading}>
              <Text style={styles.eyebrow}>WELCOME BACK</Text>
              <Text style={styles.formTitle}>{t("login")}</Text>
              <Text style={styles.formSubtitle}>Sign in to continue to your account</Text>
            </View>

            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>{t("Email_Address")}</Text>
              <View style={styles.inputBox}>
                <MaterialCommunityIcons
                  name="email-outline"
                  size={20}
                  color={COLORS.textMuted}
                />
                <TextInput
                  ref={emailInputRef}
                  editable={true}
                  showSoftInputOnFocus={true}
                  placeholder={t("Email_Address")}
                  placeholderTextColor={COLORS.textMuted}
                  style={styles.input}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={(text) => setEmail(text.toLowerCase())}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  blurOnSubmit={false}
                  returnKeyType="next"
                />
                {email.trim().length > 0 && (
                  <MaterialCommunityIcons name="check-circle" size={18} color={COLORS.primary} />
                )}
              </View>

              <Text style={styles.fieldLabel}>{t("password")}</Text>
              <View style={styles.inputBox}>
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={20}
                  color={COLORS.textMuted}
                />
                <TextInput
                  ref={passwordInputRef}
                  editable={true}
                  showSoftInputOnFocus={true}
                  placeholder={t("password")}
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPassword}
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  onSubmitEditing={onLogin}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={21}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.forgotBtn}
                activeOpacity={0.7}
                onPress={() =>
                  router.push({
                    pathname: "/common/otpsend",
                    params: { role: selectedRole },
                  })
                }
              >
                <Text style={styles.forgotText}>
                  {t("forgotpassword") || "Forgot Password?"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.loginBtn, (!isValid || loading) && styles.loginBtnDisabled]}
                disabled={!isValid || loading}
                activeOpacity={0.85}
                onPress={onLogin}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.loginText}>{t("login")}</Text>
                    <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.registerRow}>
                <Text style={styles.registerHint}>Don't have an account?</Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() =>
                    router.push({
                      pathname: "/common/register",
                      params: { role: selectedRole },
                    })
                  }
                >
                  <Text style={styles.createAccountText}>{t("registerpage")}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.footer}>
              <View style={styles.footerLine} />
              <MaterialCommunityIcons name="shield-check-outline" size={14} color={COLORS.textMuted} />
              <Text style={styles.footerText}>Simple shopping. Better connections.</Text>
              <View style={styles.footerLine} />
            </View>
          </View>
      </ScrollView>
      </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // The top system inset is dark green; the app content below it is pale green.
  safe: { flex: 1, backgroundColor: COLORS.darkGreen },
  page: { flex: 1, backgroundColor: COLORS.background },
  keyboardAvoiding: { flex: 1, backgroundColor: COLORS.background },
  keyboardView: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, backgroundColor: COLORS.background, paddingBottom: 18 },
  hero: {
    backgroundColor: COLORS.darkGreen,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 30,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    overflow: "hidden",
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  secureLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
  },
  secureText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  heroContent: { alignItems: "center", paddingTop: 14 },
  logoFrame: {
    width: 76,
    height: 76,
    borderRadius: 23,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
  },
  logo: { width: 64, height: 64 },
  title: { fontSize: 25, fontWeight: "900", letterSpacing: 0.25, color: "#FFFFFF" },
  subtitle: {
    fontSize: 12,
    color: "rgba(255,255,255,0.82)",
    marginTop: 5,
    textAlign: "center",
  },
  rolePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 13,
  },
  roleText: { color: COLORS.darkGreen, fontSize: 12, fontWeight: "800" },
  heroBottomAccent: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(255,255,255,0.045)",
    right: -70,
    top: 55,
  },
  main: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 25,
    paddingBottom: 12,
  },
  formHeading: { marginBottom: 17 },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 5,
  },
  formTitle: { color: COLORS.textDark, fontSize: 24, fontWeight: "900" },
  formSubtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  formCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 19,
    paddingBottom: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#174B2A",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.06,
    shadowRadius: 13,
    elevation: 2,
  },
  fieldLabel: {
    color: COLORS.textDark,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 7,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FBF9",
    borderRadius: 13,
    paddingHorizontal: 13,
    height: 51,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: COLORS.textDark,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  forgotBtn: { alignItems: "flex-end", marginTop: -3, marginBottom: 10 },
  forgotText: { fontSize: 12, fontWeight: "800", color: COLORS.primary },
  loginBtn: {
    height: 51,
    backgroundColor: COLORS.primary,
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 2,
  },
  loginBtnDisabled: { opacity: 0.55, elevation: 0 },
  loginText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  registerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 17,
  },
  registerHint: { color: COLORS.textMuted, fontSize: 12 },
  createAccountText: { fontSize: 12, fontWeight: "900", color: COLORS.primary },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    marginTop: 20,
  },
  footerLine: { height: 1, flex: 1, backgroundColor: COLORS.border },
  footerText: { color: COLORS.textMuted, fontSize: 10, fontWeight: "600" },
});
