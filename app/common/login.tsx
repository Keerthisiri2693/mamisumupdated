import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/* ---------------- COLORS ---------------- */

export const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D4E9DE",
};

/* ---------------- API ---------------- */

const API_BASE = "https://api.mamisum.com"; // PRODUCTION

/* ---------------- SCREEN ---------------- */

export default function MeatShopLogin() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();
  const selectedRole = role;

  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isValid = email.trim().length > 0 && password.length >= 4;

  const onLogin = async () => {
    if (!isValid || loading) return;

    /* ✅ ROLE SAFETY */
    if (!selectedRole) {
      Alert.alert("Error", "User role missing. Please select role again.", [
        {
          text: "OK",
          onPress: () => router.replace("/common/selectionpage"),
        },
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

      /* ✅ NORMALIZE ROLE */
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

      /* ✅ SAVE SESSION */
      await AsyncStorage.multiSet([
        ["token", token],
        ["loginuserId", String(userId)],
        ["role", normalizedRole],
        ["isLoggedIn", "true"],
      ]);

      /* ✅ SAFE NAVIGATION */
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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* HEADER */}
          <View style={styles.header}>
            <Image
              source={require("../../assets/images/mamisumlogo.png")}
              style={styles.logo}
            />
            <Text style={styles.title}>{t("appname")}</Text>
            <Text style={styles.subtitle}>{t("appsubcontent")}</Text>
            <Text style={styles.subtitle}>{role}</Text>
          </View>

          {/* EMAIL */}
          <View style={styles.inputBox}>
            <MaterialCommunityIcons
              name="email-outline"
              size={22}
              color={COLORS.primary}
            />
            <TextInput
              placeholder={t("Email_Address")}
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={text => setEmail(text.toLowerCase())}
            />
          </View>

          {/* PASSWORD */}
          <View style={styles.inputBox}>
            <MaterialCommunityIcons
              name="lock-outline"
              size={22}
              color={COLORS.primary}
            />
            <TextInput
              placeholder={t("password")}
              placeholderTextColor={COLORS.textMuted}
              secureTextEntry={!showPassword}
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={onLogin}
            />
            <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
              <MaterialCommunityIcons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={22}
                color={COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>

          {/* FORGOT PASSWORD */}
          <TouchableOpacity
            style={styles.forgotBtn}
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

          {/* LOGIN BUTTON */}
          <TouchableOpacity
            style={[styles.loginBtn, !isValid && { opacity: 0.5 }]}
            disabled={!isValid || loading}
            onPress={onLogin}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.loginText}>{t("login")}</Text>
            )}
          </TouchableOpacity>

          {/* CREATE ACCOUNT */}
          <TouchableOpacity
            style={styles.createAccountBtn}
            onPress={() =>
              router.push({
                pathname: "/common/register",
                params: { role: selectedRole },
              })
            }
          >
            <Text style={styles.createAccountText}>{t("registerpage")}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, padding: 24, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 36 },
  logo: { width: 100, height: 100, resizeMode: "contain" },
  title: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: COLORS.textDark,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginTop: 6,
    textAlign: "center",
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 52,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.textDark },
  loginBtn: {
    height: 54,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 14,
  },
  loginText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  createAccountBtn: { marginTop: 20, alignItems: "center" },
  createAccountText: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.primary,
  },
  forgotBtn: {
    alignItems: "flex-end",
    marginBottom: 10,
    marginTop: -6,
  },

  forgotText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
});
