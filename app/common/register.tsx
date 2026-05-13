import React, { useState, useEffect } from "react";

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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import axios from "axios";
  import { setI18nLanguage } from "@/src/i18n";
import { useTranslation } from "react-i18next";

/* ================= API ================= */
const API_BASE_URL = "https://api.mamisum.com"; // PRODUCTION

/* ================= COLORS ================= */
export const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D4E9DE",
};


export default function RegisterScreen() {
  const router = useRouter();
  const { role } = useLocalSearchParams();
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rolename, setRolename] =useState("");

 useEffect(() => {
  if (role === "I am a Customer") {
    setRolename("Customer");
  } else if (role === "I am a Seller") {
    setRolename("Seller");
  } else {
    setRolename("");
  }
}, [role]);
  const isValid =
    name.trim().length > 2 &&
    email.includes("@") &&
    password.length >= 4;

  /* ================= REGISTER API ================= */
  const registerUser = async () => {
    if (!isValid) return;

    try {
      setLoading(true);

      // ✅ EXACT backend schema
      const payload = {
        id: "", // backend will generate
        email: email.trim(),
        password: password,
        name: name.trim(),
        role: role || "customer",
        fcmToken: "", // add real FCM later
      };

      const res = await axios.post(
        `${API_BASE_URL}/api/User/register`,
        payload,
        { headers: { "Content-Type": "application/json" } }
      );

      Alert.alert(
        "Success",
        res.data?.message || "Registered successfully"
      );

      // 👉 OTP screen (same flow as Android)
      router.push({
        pathname: "/common/verifyotp",
        params: {
          email,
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

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* HEADER */}
        <View style={styles.header}>
         <Image
              source={require("../../assets/images/mamisumlogo.png")}
              style={styles.logo}
            />
         <Text style={styles.title}>
  {t("createaccount")} 
</Text>

          <Text style={styles.subtitle}>
           {role}
          </Text>
        </View>

        {/* NAME */}
        <View style={styles.inputBox}>
          <MaterialCommunityIcons
            name="account-outline"
            size={22}
            color={COLORS.primary}
          />
          <TextInput
            placeholder={t("fullname")}
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            value={name}
            onChangeText={setName}
          />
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
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
          >
            <MaterialCommunityIcons
              name={showPassword ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* REGISTER BUTTON */}
        <TouchableOpacity
          style={[styles.registerBtn, !isValid && { opacity: 0.5 }]}
          disabled={!isValid || loading}
          onPress={registerUser}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.registerText}>{t("createaccount")}</Text>
          )}
        </TouchableOpacity>

        {/* LOGIN */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>{t("logincontent")}</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.login}>{t("login")}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, padding: 24, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 32 },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.card,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    marginBottom: 14,
  },
  logo: { width: 120, height: 120, resizeMode: "contain" },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.textDark },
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
  registerBtn: {
    height: 54,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 14,
  },
  registerText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  footer: { flexDirection: "row", justifyContent: "center", marginTop: 26 },
  footerText: { color: COLORS.textMuted },
  login: { color: COLORS.primary, fontWeight: "700" },
});
