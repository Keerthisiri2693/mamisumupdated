import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import axios from "axios";

const API_BASE = "https://api.mamisum.com"; // PRODUCTION
const OTP_LENGTH = 6;

export default function VerifyOtp() {
  const router = useRouter();
  const { email, role } = useLocalSearchParams<{ email?: string; role?: string }>();
 
  /* ================= STATE ================= */
  const [otpArray, setOtpArray] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const inputs = useRef<Array<TextInput | null>>([]);
  const otp = otpArray.join("");

  /* ================= OTP HANDLERS ================= */
  const handleOtpChange = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;

    const newOtp = [...otpArray];
    newOtp[index] = value;
    setOtpArray(newOtp);

    if (value && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otpArray[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  /* ================= SUBMIT ================= */
  const submit = async () => {
    if (!email) {
      Alert.alert("Error", "Email missing. Please restart forgot password.");
      router.replace("/common/login");
      return;
    }

    if (otp.length !== OTP_LENGTH) {
      Alert.alert("Error", "Enter valid OTP");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }

    try {
      setLoading(true);
      console.log("Submitting reset password for:", email);

      const res = await axios.post(
        `${API_BASE}/api/User/otp/verify-forgot`,
        {
          Email: email,
          Role: role, // ✅ Send role for verification
          Otp: otp,
          NewPassword: newPassword,
        },
        { headers: { "Content-Type": "application/json" } }
      );

      console.log("Response:", res.data);

      if (res.data?.success) {
        if (Platform.OS === "web") {
          alert("Password updated successfully!");
          router.replace("/common/selectionpage");
        } else {
          Alert.alert("Success", "Password updated successfully", [
            {
              text: "OK",
              onPress: () => router.replace("/common/selectionpage"),
            },
          ]);
        }
      } else {
        const msg = res.data?.message || "Invalid OTP";
        Platform.OS === "web" ? alert("Error: " + msg) : Alert.alert("Error", msg);
      }
    } catch (e: any) {
      console.error("Reset Password Error:", e.response?.data || e.message);
      const errorMsg = e.response?.data?.message || "Failed to reset password";
      Platform.OS === "web" ? alert("Error: " + errorMsg) : Alert.alert("Error", errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.container}>
          <View style={styles.card}>
            <Text style={styles.title}>Verify OTP</Text>
            <Text style={styles.subtitle}>
              Enter the OTP sent to{" "}
              <Text style={styles.emailText}>{email}</Text>
            </Text>

            {/* OTP BOXES */}
            <View style={styles.otpRow}>
              {otpArray.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={ref => { inputs.current[index] = ref; }}
                  style={[
                    styles.otpBox,
                    digit && styles.otpBoxActive,
                  ]}
                  keyboardType="number-pad"
                  maxLength={1}
                  value={digit}
                  onChangeText={v => handleOtpChange(v, index)}
                  onKeyPress={({ nativeEvent }) =>
                    handleKeyPress(nativeEvent.key, index)
                  }
                />
              ))}
            </View>

            {/* PASSWORD */}
            <View style={styles.passwordBox}>
              <TextInput
                placeholder="New Password"
                placeholderTextColor="#9CA3AF"
                style={styles.passwordInput}
                secureTextEntry={!showPassword}
                value={newPassword}
                onChangeText={setNewPassword}
              />

              <TouchableOpacity
                onPress={() => setShowPassword(p => !p)}
                style={styles.eyeBtn}
              >
                <MaterialCommunityIcons
                  name={
                    showPassword
                      ? "eye-off-outline"
                      : "eye-outline"
                  }
                  size={22}
                  color="#6B7280"
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.helperText}>
              Password must be at least 6 characters
            </Text>

            {/* BUTTON */}
            <TouchableOpacity
              style={[
                styles.btn,
                (otp.length !== OTP_LENGTH ||
                  !newPassword ||
                  loading) && { opacity: 0.6 },
              ]}
              onPress={submit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.btnText}>
                  Reset Password
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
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
    justifyContent: "center",
    padding: 24,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    elevation: 6,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F2A1D",
    textAlign: "center",
  },

  subtitle: {
    marginTop: 8,
    fontSize: 13,
    color: "#6B8F7A",
    textAlign: "center",
    marginBottom: 24,
  },

  emailText: {
    fontWeight: "700",
    color: "#128321",
  },

  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  otpBox: {
    width: 46,
    height: 56,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#D4E9DE",
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: "#0F2A1D",
  },

  otpBoxActive: {
    borderColor: "#128321",
    backgroundColor: "#FFFFFF",
  },

  passwordBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#D4E9DE",
    paddingHorizontal: 14,
  },

  passwordInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: "#0F2A1D",
  },

  eyeBtn: {
    paddingLeft: 8,
  },

  helperText: {
    fontSize: 12,
    color: "#6B7280",
    marginTop: 6,
    marginBottom: 20,
  },

  btn: {
    backgroundColor: "#128321",
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: "center",
  },

  btnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
});
