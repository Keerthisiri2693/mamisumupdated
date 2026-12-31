
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  Keyboard,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import axios from "axios";
import { useTranslation } from "react-i18next";
import * as NavigationBar from "expo-navigation-bar";

/* ================= API ================= */
const API_BASE_URL = "https://api.mamisum.com";

/* ================= COLORS ================= */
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

export default function RegisterScreen() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const { t } = useTranslation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rolename, setRolename] = useState("");

  const nameInputRef = useRef<TextInput>(null);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  /* ================= NAVIGATION BAR ================= */
  useEffect(() => {
    if (Platform.OS === "android") {
      NavigationBar.setBackgroundColorAsync(
        COLORS.background
      ).catch(() => {});

      NavigationBar.setButtonStyleAsync("dark").catch(() => {});
    }
  }, []);

  /* ================= ROLE ================= */
  useEffect(() => {
    if (role === "I am a Customer") {
      setRolename("Customer");
    } else if (role === "I am a Seller") {
      setRolename("Seller");
    } else {
      setRolename("");
    }
  }, [role]);

  /* ================= KEYBOARD HANDLING ================= */
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios"
        ? "keyboardWillShow"
        : "keyboardDidShow";

    const hideEvent =
      Platform.OS === "ios"
        ? "keyboardWillHide"
        : "keyboardDidHide";

    const showSubscription = Keyboard.addListener(
      showEvent,
      () => {
        // Allow ScrollView to adjust to the keyboard.
      }
    );

    const hideSubscription = Keyboard.addListener(
      hideEvent,
      () => {
        // Keyboard closed.
      }
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  /* ================= VALIDATION ================= */
  const isValid =
    name.trim().length > 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    password.length >= 4;

  /* ================= REGISTER API ================= */
  const registerUser = async () => {
    if (!isValid || loading) return;

    Keyboard.dismiss();

    try {
      setLoading(true);

      const payload = {
        id: "",
        email: email.trim(),
        password: password,
        name: name.trim(),
        role: role || "customer",
        fcmToken: "",
      };

      const res = await axios.post(
        `${API_BASE_URL}/api/User/register`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      Alert.alert(
        "Success",
        res.data?.message || "Registered successfully"
      );

      router.push({
        pathname: "/common/verifyotp",
        params: {
          email: email.trim(),
          role,
          Activity: "Register",
        },
      });
    } catch (error: any) {
      Alert.alert(
        "Registration Failed",
        error?.response?.data?.message ||
          error?.message ||
          "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  };

  const roleLabel =
    rolename ||
    (String(role || "").toLowerCase().includes("seller")
      ? "Seller"
      : "Customer");

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.darkGreen}
      />

      <View style={styles.page}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={
              Platform.OS === "ios"
            }
            showsVerticalScrollIndicator={false}
            removeClippedSubviews={false}
            scrollEventThrottle={16}
          >

            {/* ================= HERO HEADER ================= */}
            <View style={styles.hero}>
              <View style={styles.heroTop}>
                <TouchableOpacity
                  style={styles.backButton}
                  activeOpacity={0.78}
                  onPress={() => router.back()}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <MaterialCommunityIcons
                    name="arrow-left"
                    size={21}
                    color="#FFFFFF"
                  />
                </TouchableOpacity>

                <View style={styles.secureBadge}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={14}
                    color="#FFFFFF"
                  />

                  <Text style={styles.secureBadgeText}>
                    CREATE ACCOUNT
                  </Text>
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

                <Text style={styles.brandTitle}>
                  {t("appname")}
                </Text>

                <Text style={styles.brandSubtitle}>
                  {t("appsubcontent")}
                </Text>

                <View style={styles.rolePill}>
                  <MaterialCommunityIcons
                    name={
                      roleLabel === "Customer"
                        ? "cart-outline"
                        : "storefront-outline"
                    }
                    size={15}
                    color={COLORS.darkGreen}
                  />

                  <Text style={styles.rolePillText}>
                    {roleLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.heroCircle} />
            </View>

            {/* ================= FORM SECTION ================= */}
            <View style={styles.main}>
              <View style={styles.heading}>
                <Text style={styles.eyebrow}>
                  GET STARTED
                </Text>

                <Text style={styles.title}>
                  {t("createaccount")}
                </Text>

                <Text style={styles.subtitle}>
                  Create your account to get started
                </Text>
              </View>

              <View style={styles.formCard}>

                {/* FULL NAME */}
                <Text style={styles.fieldLabel}>
                  {t("fullname")}
                </Text>

                <View style={styles.inputBox}>
                  <MaterialCommunityIcons
                    name="account-outline"
                    size={20}
                    color={COLORS.textMuted}
                  />

                  <TextInput
                    ref={nameInputRef}
                    placeholder={t("fullname")}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    autoCorrect={false}
                    blurOnSubmit={false}
                    returnKeyType="next"
                    onSubmitEditing={() =>
                      emailInputRef.current?.focus()
                    }
                  />

                  {name.trim().length > 2 && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={17}
                      color={COLORS.primary}
                    />
                  )}
                </View>

                {/* EMAIL ADDRESS */}
                <Text style={styles.fieldLabel}>
                  {t("Email_Address")}
                </Text>

                <View style={styles.inputBox}>
                  <MaterialCommunityIcons
                    name="email-outline"
                    size={20}
                    color={COLORS.textMuted}
                  />

                  <TextInput
                    ref={emailInputRef}
                    placeholder={t("Email_Address")}
                    placeholderTextColor={COLORS.textMuted}
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    textContentType="emailAddress"
                    importantForAutofill="yes"
                    blurOnSubmit={false}
                    returnKeyType="next"
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollToEnd({
                          animated: true,
                        });
                      }, 250);
                    }}
                    onSubmitEditing={() =>
                      passwordInputRef.current?.focus()
                    }
                  />

                  {email.includes("@") && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={17}
                      color={COLORS.primary}
                    />
                  )}
                </View>

                {/* PASSWORD */}
                <Text style={styles.fieldLabel}>
                  {t("password")}
                </Text>

                <View style={styles.inputBox}>
                  <MaterialCommunityIcons
                    name="lock-outline"
                    size={20}
                    color={COLORS.textMuted}
                  />

                  <TextInput
                    ref={passwordInputRef}
                    placeholder={t("password")}
                    placeholderTextColor={COLORS.textMuted}
                    secureTextEntry={!showPassword}
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollToEnd({
                          animated: true,
                        });
                      }, 250);
                    }}
                    onSubmitEditing={registerUser}
                  />

                  <TouchableOpacity
                    onPress={() =>
                      setShowPassword((prev) => !prev)
                    }
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        showPassword
                          ? "eye-off-outline"
                          : "eye-outline"
                      }
                      size={21}
                      color={COLORS.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.passwordHint}>
                  <MaterialCommunityIcons
                    name="information-outline"
                    size={14}
                    color={COLORS.textMuted}
                  />

                  <Text style={styles.passwordHintText}>
                    Password must be at least 4 characters
                  </Text>
                </View>

                {/* REGISTER BUTTON */}
                <TouchableOpacity
                  style={[
                    styles.registerBtn,
                    (!isValid || loading) &&
                      styles.registerBtnDisabled,
                  ]}
                  disabled={!isValid || loading}
                  activeOpacity={0.85}
                  onPress={registerUser}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.registerText}>
                        {t("createaccount")}
                      </Text>

                      <MaterialCommunityIcons
                        name="arrow-right"
                        size={20}
                        color="#FFFFFF"
                      />
                    </>
                  )}
                </TouchableOpacity>

                {/* FOOTER */}
                <View style={styles.footer}>
                  <Text style={styles.footerText}>
                    {t("logincontent")}
                  </Text>

                  <TouchableOpacity
                    onPress={() => router.back()}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.login}>
                      {t("login")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* BOTTOM NOTE */}
              <View style={styles.bottomNote}>
                <MaterialCommunityIcons
                  name="shield-check-outline"
                  size={14}
                  color={COLORS.textMuted}
                />

                <Text style={styles.bottomNoteText}>
                  Your information is protected
                </Text>
              </View>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.darkGreen,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  keyboardView: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
    backgroundColor: COLORS.background,
  },

  hero: {
    backgroundColor: COLORS.darkGreen,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 28,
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

  secureBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
  },

  secureBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },

  heroContent: {
    alignItems: "center",
    paddingTop: 13,
  },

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

  logo: {
    width: 64,
    height: 64,
  },

  brandTitle: {
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: 0.25,
    color: "#FFFFFF",
  },

  brandSubtitle: {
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
    marginTop: 12,
  },

  rolePillText: {
    color: COLORS.darkGreen,
    fontSize: 12,
    fontWeight: "800",
  },

  heroCircle: {
    position: "absolute",
    width: 165,
    height: 165,
    borderRadius: 83,
    backgroundColor: "rgba(255,255,255,0.045)",
    right: -65,
    top: 55,
  },

  main: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },

  heading: {
    marginBottom: 16,
  },

  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 5,
  },

  title: {
    color: COLORS.textDark,
    fontSize: 24,
    fontWeight: "900",
  },

  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
  },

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
    marginBottom: 14,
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
  },

  passwordHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: -3,
    marginBottom: 10,
    marginLeft: 2,
  },

  passwordHintText: {
    color: COLORS.textMuted,
    fontSize: 10,
  },

  registerBtn: {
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

  registerBtnDisabled: {
    opacity: 0.55,
    elevation: 0,
  },

  registerText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },

  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 17,
  },

  footerText: {
    color: COLORS.textMuted,
    fontSize: 12,
  },

  login: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },

  bottomNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 19,
  },

  bottomNoteText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "600",
  },
});
