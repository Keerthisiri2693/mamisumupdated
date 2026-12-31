import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  StatusBar as RNStatusBar,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "https://api.mamisum.com";
const OTP_LENGTH = 6;

const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  text: "#0F2A1D",
  muted: "#6B8F7A",
  border: "#D4E9DE",
  softGreen: "#E8F5EC",
  input: "#F8FBF9",
  disabled: "#A7C8B2",
};

export default function VerifyOtp() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const email = params.email as string | undefined;
  const activity = params.Activity as string | undefined;

  const [otpArray, setOtpArray] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);

  const inputs = useRef<Array<TextInput | null>>([]);
  const scrollRef = useRef<ScrollView>(null);
  const otp = otpArray.join("");

  useEffect(() => {
    if (!email || !activity) {
      Alert.alert("Invalid session", "Please try again", [
        { text: "OK", onPress: () => router.replace("/common/selectionpage") },
      ]);
    }
  }, [email, activity, router]);

  useEffect(() => {
    if (canResend) return;
    const timer = setTimeout(() => {
      setResendTimer((previous) => {
        if (previous <= 1) {
          setCanResend(true);
          return 0;
        }
        return previous - 1;
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [resendTimer, canResend]);

  useEffect(() => {
    const keyboardListener = Keyboard.addListener("keyboardDidShow", () => {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    });
    return () => keyboardListener.remove();
  }, []);

  const getVerifyOtpUrl = () =>
    activity === "ChangePassword"
      ? `${API_BASE_URL}/api/User/updatepassword-otpverify`
      : `${API_BASE_URL}/api/User/verifyOtp`;

  const handleOtpChange = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;
    const updatedOtp = [...otpArray];
    updatedOtp[index] = value;
    setOtpArray(updatedOtp);
    if (value && index < OTP_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === "Backspace" && !otpArray[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const verifyOtp = async () => {
    if (loading) return;
    Keyboard.dismiss();

    if (otp.length !== OTP_LENGTH) {
      Alert.alert("Invalid OTP", "Please enter the complete 6-digit verification code.");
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
          ["token", result.token ?? ""],
          ["userId", result.userId ?? ""],
          ["role", result.role ?? ""],
          ["isLoggedIn", "true"],
        ]);

        Alert.alert("Verified successfully", result.message || "Your OTP has been verified.", [
          {
            text: "Continue",
            onPress: () =>
              router.replace(
                result.role === "I am a Customer"
                  ? "/customerhome/customerhome"
                  : "/sellerhome/sellerhome"
              ),
          },
        ], { cancelable: false });
      } else {
        Alert.alert("Verification failed", result.message || "The OTP is invalid or expired.");
      }
    } catch (error) {
      console.error("OTP verification error:", error);
      Alert.alert("Something went wrong", "Unable to verify the OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email || !canResend || loading) return;
    try {
      Keyboard.dismiss();
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/User/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (response.ok && result.success) {
        Alert.alert("OTP sent", "A new verification code has been sent to your email.");
        setOtpArray(Array(OTP_LENGTH).fill(""));
        setResendTimer(30);
        setCanResend(false);
        inputs.current[0]?.focus();
      } else {
        Alert.alert("Unable to resend", result.message || "Please try again in a moment.");
      }
    } catch (error) {
      console.error("Resend OTP error:", error);
      Alert.alert("Network error", "Unable to resend OTP. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (loading) return;
    Keyboard.dismiss();
    router.back();
  };

  return (
    <View style={styles.root}>
      <RNStatusBar barStyle="light-content" backgroundColor={COLORS.darkGreen} translucent={false} />
      <SafeAreaView style={styles.safe} edges={["bottom"]}>
        <View style={[styles.header, { paddingTop: Platform.OS === "ios" ? insets.top : 0 }]}>
          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.75}
            onPress={handleBack}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
          >
            <MaterialCommunityIcons name="arrow-left" size={23} color={COLORS.darkGreen} />
          </TouchableOpacity>

          <View style={styles.headerTextWrap}>
            <Text style={styles.headerEyebrow}>ACCOUNT SECURITY</Text>
            <Text style={styles.headerTitle}>Verify OTP</Text>
          </View>

          <View style={styles.headerShield}>
            <MaterialCommunityIcons name="shield-check-outline" size={23} color="#FFFFFF" />
          </View>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={0}
        >
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          >
            <View style={styles.hero}>
              <View style={styles.heroIconOuter}>
                <View style={styles.heroIconInner}>
                  <MaterialCommunityIcons name="email-check-outline" size={35} color={COLORS.primary} />
                </View>
              </View>
              <Text style={styles.title}>Check your email</Text>
              <Text style={styles.subtitle}>
                We’ve sent a 6-digit verification code to the email address below.
              </Text>
              <View style={styles.emailBadge}>
                <MaterialCommunityIcons name="email-outline" size={17} color={COLORS.primary} />
                <Text style={styles.emailText} numberOfLines={2}>{email || "Email not available"}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeadingRow}>
                <View style={styles.cardHeadingIcon}>
                  <MaterialCommunityIcons name="form-textbox-password" size={19} color={COLORS.primary} />
                </View>
                <View style={styles.cardHeadingText}>
                  <Text style={styles.sectionTitle}>Enter verification code</Text>
                  <Text style={styles.sectionSubtitle}>The code contains 6 numbers</Text>
                </View>
              </View>

              <View style={styles.otpRow}>
                {otpArray.map((digit, index) => (
                  <TextInput
                    key={index}
                    ref={(ref) => { inputs.current[index] = ref; }}
                    style={[styles.otpBox, digit ? styles.otpBoxActive : null]}
                    keyboardType="number-pad"
                    returnKeyType="done"
                    maxLength={1}
                    value={digit}
                    selectTextOnFocus
                    onChangeText={(value) => handleOtpChange(value, index)}
                    onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                    onFocus={() => {
                      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 180);
                    }}
                    editable={!loading}
                    accessibilityLabel={`OTP digit ${index + 1}`}
                  />
                ))}
              </View>

              <View style={styles.helperRow}>
                <MaterialCommunityIcons name="information-outline" size={16} color={COLORS.muted} />
                <Text style={styles.helperText}>Enter the code exactly as received.</Text>
              </View>

              <TouchableOpacity
                style={[styles.verifyBtn, (otp.length !== OTP_LENGTH || loading) && styles.disabledButton]}
                disabled={otp.length !== OTP_LENGTH || loading}
                onPress={verifyOtp}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.verifyText}>Verify and continue</Text>
                    <MaterialCommunityIcons name="arrow-right" size={20} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.divider} />

              <Text style={styles.resendHint}>Didn't receive the verification code?</Text>
              <TouchableOpacity
                style={[styles.resendButton, !canResend && styles.resendButtonDisabled]}
                disabled={!canResend || loading}
                onPress={handleResendOtp}
                activeOpacity={0.75}
              >
                <MaterialCommunityIcons
                  name="refresh"
                  size={17}
                  color={canResend ? COLORS.primary : COLORS.muted}
                />
                <Text style={[styles.resendText, !canResend && styles.resendDisabled]}>
                  {canResend ? "Resend verification code" : `Resend code in 00:${String(resendTimer).padStart(2, "0")}`}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.securityNote}>
              <View style={styles.securityIcon}>
                <MaterialCommunityIcons name="lock-check-outline" size={18} color={COLORS.primary} />
              </View>
              <View style={styles.securityCopy}>
                <Text style={styles.securityTitle}>Your account is secure</Text>
                <Text style={styles.securityText}>Never share your verification code with anyone, including our team.</Text>
              </View>
            </View>
            <View style={styles.bottomSpace} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.darkGreen },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    minHeight: 76,
    backgroundColor: COLORS.darkGreen,
    paddingHorizontal: 18,
    paddingBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 5,
    zIndex: 5,
  },
  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  headerEyebrow: { color: "#B9DCC4", fontSize: 9, fontWeight: "800", letterSpacing: 1.5 },
  headerTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginTop: 3 },
  headerShield: { width: 43, height: 43, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  keyboardContainer: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 27, paddingBottom: 28 },
  hero: { alignItems: "center", marginBottom: 25 },
  heroIconOuter: { width: 82, height: 82, borderRadius: 27, backgroundColor: "#DCEFE2", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  heroIconInner: { width: 66, height: 66, borderRadius: 22, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 25, fontWeight: "900", letterSpacing: -0.5, textAlign: "center" },
  subtitle: { color: COLORS.muted, fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 8, maxWidth: 310 },
  emailBadge: { flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: COLORS.softGreen, borderWidth: 1, borderColor: COLORS.border, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 10, marginTop: 16, maxWidth: "100%", gap: 8 },
  emailText: { color: COLORS.darkGreen, fontSize: 12, fontWeight: "800", flexShrink: 1 },
  card: { backgroundColor: COLORS.card, borderRadius: 23, padding: 21, borderWidth: 1, borderColor: COLORS.border, shadowColor: "#174B2A", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 15, elevation: 3 },
  cardHeadingRow: { flexDirection: "row", alignItems: "center", marginBottom: 22, gap: 11 },
  cardHeadingIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.softGreen, alignItems: "center", justifyContent: "center" },
  cardHeadingText: { flex: 1 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "900" },
  sectionSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  otpRow: { flexDirection: "row", justifyContent: "space-between", gap: 7, marginBottom: 13 },
  otpBox: { flex: 1, maxWidth: 49, height: 56, borderRadius: 13, backgroundColor: COLORS.input, borderWidth: 1.3, borderColor: COLORS.border, textAlign: "center", fontSize: 21, fontWeight: "900", color: COLORS.text, padding: 0 },
  otpBoxActive: { borderColor: COLORS.primary, borderWidth: 2, backgroundColor: COLORS.softGreen },
  helperRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 20 },
  helperText: { color: COLORS.muted, fontSize: 11, fontWeight: "500" },
  verifyBtn: { minHeight: 54, borderRadius: 15, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 10, paddingHorizontal: 16, elevation: 3 },
  disabledButton: { backgroundColor: COLORS.disabled, elevation: 0 },
  verifyText: { color: "#FFFFFF", fontSize: 14, fontWeight: "900", letterSpacing: 0.2 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 22 },
  resendHint: { color: COLORS.muted, fontSize: 12, textAlign: "center" },
  resendButton: { minHeight: 40, alignSelf: "center", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 8, paddingHorizontal: 12, borderRadius: 12 },
  resendButtonDisabled: { backgroundColor: "#F7FAF8" },
  resendText: { color: COLORS.primary, fontSize: 13, fontWeight: "900" },
  resendDisabled: { color: COLORS.muted, fontWeight: "700" },
  securityNote: { flexDirection: "row", alignItems: "center", backgroundColor: "#EAF5ED", borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginTop: 20, gap: 11 },
  securityIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  securityCopy: { flex: 1 },
  securityTitle: { color: COLORS.darkGreen, fontSize: 12, fontWeight: "900", marginBottom: 3 },
  securityText: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },
  bottomSpace: { height: 18 },
});
