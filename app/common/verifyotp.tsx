import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "https://api.mamisum.com"; // PRODUCTION

/* ================= CONSTANTS ================= */

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  text: "#0F2A1D",
  muted: "#6B7280",
  danger: "#DC2626",
};

const OTP_LENGTH = 6;

/* ================= SCREEN ================= */

export default function VerifyOtp() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const email = params.email as string | undefined;
  const activity = params.Activity as string | undefined; // Register | ChangePassword

  const [otpArray, setOtpArray] = useState<string[]>(
    Array(OTP_LENGTH).fill("")
  );
  const [loading, setLoading] = useState(false);

  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const inputs = useRef<Array<TextInput | null>>([]);

  const otp = otpArray.join("");

  /* ================= VALIDATE PARAMS ================= */

  useEffect(() => {
    if (!email || !activity) {
      Alert.alert("Invalid session", "Please try again", [
        {
          text: "OK",
          onPress: () => router.replace("/common/selectionpage"),
        },
      ]);
    }
  }, [email, activity]);

  /* ================= RESEND TIMER ================= */

  useEffect(() => {
    if (canResend) return;

    const timer = setTimeout(() => {
      setResendTimer(prev => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer, canResend]);

  /* ================= HELPERS ================= */

  const getVerifyOtpUrl = () =>
    activity === "ChangePassword"
      ? `${API_BASE_URL}/api/User/updatepassword-otpverify`
      : `${API_BASE_URL}/api/User/verifyOtp`;

  /* ================= OTP INPUT ================= */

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

  /* ================= VERIFY OTP ================= */

  const verifyOtp = async () => {
    if (otp.length !== OTP_LENGTH) {
      Alert.alert("Invalid OTP", "Please enter complete OTP");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(getVerifyOtpUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        await AsyncStorage.multiSet([
          ["token", result.token],
          ["userId", result.userId],
          ["role", result.role],
          ["isLoggedIn", "true"],
        ]);

        Alert.alert(
          "Success",
          result.message || "OTP verified",
          [
            {
              text: "OK",
              onPress: () => {
                router.replace(
                  result.role === "I am a Customer"
                    ? "/customerhome/customerhome"
                    : "/sellerhome/sellerhome"
                );
              },
            },
          ],
          { cancelable: false }
        );
      } else {
        Alert.alert("Error", result.message || "Invalid OTP");
      }
    } catch (error) {
      Alert.alert("Error", "Something went wrong. Try again.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  /* ================= RESEND OTP ================= */

  const handleResendOtp = async () => {
    if (!email || !canResend) return;

    try {
      setLoading(true);

      const response = await fetch(`${API_BASE_URL}/api/User/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        Alert.alert("Success", "OTP resent successfully");
        setOtpArray(Array(OTP_LENGTH).fill(""));
        inputs.current[0]?.focus();
        setResendTimer(30);
        setCanResend(false);
      } else {
        Alert.alert("Error", result.message || "Failed to resend OTP");
      }
    } catch (error) {
      Alert.alert("Error", "Unable to resend OTP");
    } finally {
      setLoading(false);
    }
  };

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
        <TouchableOpacity onPress={() => router.back()}>
          <MaterialCommunityIcons name="arrow-left" size={22} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verify OTP</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* CONTENT */}
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>OTP Verification</Text>
          <Text style={styles.sub}>
            Enter the OTP sent to{"\n"}
            <Text style={{ fontWeight: "700" }}>{email}</Text>
          </Text>

          {/* OTP INPUTS */}
          <View style={styles.otpRow}>
            {otpArray.map((digit, index) => (
              <TextInput
                key={index}
                ref={ref => { inputs.current[index] = ref; }}
                style={[styles.otpBox, digit && styles.otpBoxActive]}
                keyboardType="number-pad"
                maxLength={1}
                value={digit}
                autoFocus={index === 0}
                onChangeText={v => handleOtpChange(v, index)}
                onKeyPress={({ nativeEvent }) =>
                  handleKeyPress(nativeEvent.key, index)
                }
              />
            ))}
          </View>

          {/* VERIFY BUTTON */}
          <TouchableOpacity
            style={[
              styles.verifyBtn,
              otp.length !== OTP_LENGTH && { opacity: 0.5 },
            ]}
            disabled={otp.length !== OTP_LENGTH || loading}
            onPress={verifyOtp}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={styles.verifyText}>VERIFY OTP</Text>
            )}
          </TouchableOpacity>

          {/* RESEND */}
          <TouchableOpacity
            style={styles.resend}
            disabled={!canResend}
            onPress={handleResendOtp}
          >
            <Text
              style={[
                styles.resendText,
                !canResend && { color: COLORS.muted },
              ]}
            >
              {canResend
                ? "Resend OTP"
                : `Resend OTP in ${resendTimer}s`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: { color: "#FFF", fontSize: 18, fontWeight: "800" },

  container: { flex: 1, justifyContent: "center", padding: 20 },

  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 24,
    elevation: 6,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 8,
  },

  sub: { color: COLORS.muted, marginBottom: 24, lineHeight: 20 },

  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  otpBox: {
    width: 46,
    height: 56,
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.text,
  },

  otpBoxActive: {
    borderColor: COLORS.primary,
    backgroundColor: "#FFFFFF",
  },

  verifyBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },

  verifyText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 16,
  },

  resend: { marginTop: 18, alignItems: "center" },

  resendText: { color: COLORS.primary, fontWeight: "700" },
});
