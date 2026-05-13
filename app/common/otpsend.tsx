import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Keyboard,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useLocalSearchParams } from "expo-router";
import axios from "axios";

const API_BASE = "https://api.mamisum.com"; // PRODUCTION

export default function OtpSend() {
  const router = useRouter();
  const { role } = useLocalSearchParams<{ role?: string }>();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  // Map role from URL to DB format
  const mappedRole =
    (role === "Shopper" || role === "I am a Shopper") ? "I am a Shopper" : "I am a Customer";

  const sendOtp = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter email");
      return;
    }

    try {
      setLoading(true);
      Keyboard.dismiss();

      const res = await axios.post(
        `${API_BASE}/api/User/otp/send`,
        {
          email: email.trim(),
          role: mappedRole, // ✅ Send role for verification
        },
        { headers: { "Content-Type": "application/json" } }
      );

      if (res.data?.success) {
        const otp = res.data.otp; // ⚠️ DEV ONLY

        if (Platform.OS === "web") {
          // On web, native alert might be better or just navigate
          alert("OTP sent to your email: " + email.trim());
          router.push({
            pathname: "/common/forgotpaasword",
            params: {
              email: email.trim(),
              role: mappedRole, // ✅ Added missing role param for Web
              Activity: "ForgotPassword",
            },
          });
        } else {
          Alert.alert("Success", "OTP sent to your email", [
            {
              text: "OK",
              onPress: () =>
                router.push({
                  pathname: "/common/forgotpaasword",
                  params: {
                    email: email.trim(),
                    role: mappedRole, // ✅ Pass role
                    Activity: "ForgotPassword",
                  },
                }),
            },
          ]);
        }
      } else {
        Alert.alert("Error", "Failed to send OTP");
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || "Something went wrong";
      if (Platform.OS === "web") {
        alert("Error: " + msg);
      } else {
        Alert.alert("Error", msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <MaterialCommunityIcons
          name="email-lock-outline"
          size={56}
          color="#128321"
        />

        <Text style={styles.title}>Forgot Password</Text>
        <Text style={styles.subtitle}>
          Enter your registered email to receive OTP
        </Text>

        <View style={styles.inputBox}>
          <MaterialCommunityIcons
            name="email-outline"
            size={22}
            color="#128321"
          />
          <TextInput
            placeholder="Email address"
            style={styles.input}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={text => setEmail(text.toLowerCase())}
          />
        </View>

        <TouchableOpacity
          style={[styles.btn, !email && { opacity: 0.6 }]}
          onPress={sendOtp}
          disabled={!email || loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.btnText}>Send OTP</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F3FAF6",
  },
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    marginTop: 16,
    color: "#0F2A1D",
  },
  subtitle: {
    fontSize: 14,
    color: "#6B8F7A",
    marginTop: 6,
    marginBottom: 30,
    textAlign: "center",
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 52,
    borderWidth: 1,
    borderColor: "#D4E9DE",
    width: "100%",
    marginBottom: 20,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: "#0F2A1D",
  },
  btn: {
    width: "100%",
    height: 54,
    backgroundColor: "#128321",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  btnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});
