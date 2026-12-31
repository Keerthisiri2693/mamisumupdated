
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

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
  BackHandler,
  ScrollView,
  StatusBar,
  Keyboard,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import {
  useRouter,
  useLocalSearchParams,
  useFocusEffect,
} from "expo-router";

import { MaterialCommunityIcons } from "@expo/vector-icons";
import axios from "axios";

/* ================= CONFIG ================= */

const API_BASE = "https://api.mamisum.com";
const OTP_LENGTH = 6;

const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D4E9DE",
  softGreen: "#E8F5EC",
};

/* ================= SCREEN ================= */

export default function VerifyOtp() {
  const router = useRouter();

  const { email, role } = useLocalSearchParams<{
    email?: string;
    role?: string;
  }>();

  const [otpArray, setOtpArray] = useState<string[]>(
    Array(OTP_LENGTH).fill("")
  );

  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const inputs = useRef<Array<TextInput | null>>([]);
  const passwordInputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);

  const otp = otpArray.join("");

  /* ================= ANDROID HARDWARE BACK ================= */

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => true
      );

      return () => subscription.remove();
    }, [])
  );

  /* ================= KEYBOARD SCROLL FIX ================= */

  const scrollToBottom = useCallback((delay = 300) => {
    setTimeout(() => {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({
          animated: true,
        });
      });
    }, delay);
  }, []);

  // Important: scroll AFTER Android keyboard has opened.
  useEffect(() => {
    const keyboardShowListener = Keyboard.addListener(
      "keyboardDidShow",
      () => {
        scrollToBottom(150);
      }
    );

    return () => {
      keyboardShowListener.remove();
    };
  }, [scrollToBottom]);

  const handlePasswordFocus = () => {
    // First scroll immediately after focus.
    scrollToBottom(150);

    // Scroll again after keyboard animation.
    scrollToBottom(450);
  };

  /* ================= BACK BUTTON ================= */

  const handleBack = () => {
    if (loading) return;

    Keyboard.dismiss();
    router.replace("/common/login");
  };

  /* ================= OTP INPUT ================= */

  const handleOtpChange = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;

    const updatedOtp = [...otpArray];
    updatedOtp[index] = value;

    setOtpArray(updatedOtp);

    if (value && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  /* ================= OTP BACKSPACE ================= */

  const handleKeyPress = (key: string, index: number) => {
    if (
      key === "Backspace" &&
      !otpArray[index] &&
      index > 0
    ) {
      inputs.current[index - 1]?.focus();
    }
  };

  /* ================= SUBMIT PASSWORD ================= */

  const submit = async () => {
    if (loading) return;

    Keyboard.dismiss();

    if (!email) {
      Alert.alert(
        "Error",
        "Email missing. Please restart forgot password."
      );

      router.replace("/common/login");
      return;
    }

    if (otp.length !== OTP_LENGTH) {
      Alert.alert(
        "Invalid OTP",
        "Please enter the complete 6-digit OTP."
      );
      return;
    }

    if (!newPassword.trim()) {
      Alert.alert(
        "Password Required",
        "Please enter your new password."
      );
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert(
        "Invalid Password",
        "Password must be at least 6 characters."
      );
      return;
    }

    try {
      setLoading(true);

      const res = await axios.post(
        `${API_BASE}/api/User/otp/verify-forgot`,
        {
          Email: email,
          Role: role,
          Otp: otp,
          NewPassword: newPassword,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      console.log("RESET PASSWORD RESPONSE:", res.data);

      if (res.data?.success) {
        if (Platform.OS === "web") {
          alert("Password updated successfully!");
          router.replace("/common/selectionpage");
        } else {
          Alert.alert(
            "Success",
            "Password updated successfully.",
            [
              {
                text: "OK",
                onPress: () =>
                  router.replace("/common/selectionpage"),
              },
            ],
            { cancelable: false }
          );
        }
      } else {
        const message =
          res.data?.message || "Invalid OTP";

        if (Platform.OS === "web") {
          alert("Error: " + message);
        } else {
          Alert.alert("Error", message);
        }
      }
    } catch (error: any) {
      console.error(
        "RESET PASSWORD ERROR:",
        error.response?.data || error.message
      );

      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.title ||
        "Failed to reset password.";

      if (Platform.OS === "web") {
        alert("Error: " + errorMessage);
      } else {
        Alert.alert("Error", errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */

  return (
    <SafeAreaView
      style={styles.safe}
      edges={["bottom"]}
    >
      {/* The top inset stays dark green; the bottom inset stays light green. */}
      <SafeAreaView
        style={styles.headerSafeArea}
        edges={["top"]}
      >
        <StatusBar
          backgroundColor={COLORS.darkGreen}
          barStyle="light-content"
          translucent={false}
        />

        {/* HEADER */}

        <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
          disabled={loading}
          hitSlop={{
            top: 10,
            bottom: 10,
            left: 10,
            right: 10,
          }}
          accessibilityRole="button"
          accessibilityLabel="Go back to forgot password"
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={25}
            color={COLORS.darkGreen}
          />
        </TouchableOpacity>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>
            Account Security
          </Text>

          <Text style={styles.headerSubtitle}>
            Password recovery
          </Text>
        </View>

        <View style={styles.headerShield}>
          <MaterialCommunityIcons
            name="shield-check"
            size={23}
            color="#FFFFFF"
          />
        </View>
        </View>
      </SafeAreaView>

      {/* KEYBOARD AREA */}

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={
          Platform.OS === "ios" ? "padding" : "height"
        }
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets={
            Platform.OS === "ios"
          }
          removeClippedSubviews={false}
          nestedScrollEnabled
          scrollEventThrottle={16}
        >
          {/* INTRO */}

          <View style={styles.intro}>
            <View style={styles.mainIcon}>
              <MaterialCommunityIcons
                name="email-check-outline"
                size={39}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.title}>
              Verify Your Email
            </Text>

            <Text style={styles.description}>
              Enter the 6-digit verification code sent to
              your email address.
            </Text>

            <View style={styles.emailBadge}>
              <MaterialCommunityIcons
                name="email-outline"
                size={18}
                color={COLORS.primary}
              />

              <Text
                style={styles.emailText}
                numberOfLines={2}
              >
                {email || "Email not available"}
              </Text>
            </View>
          </View>

          {/* FORM CARD */}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Enter Verification Code
            </Text>

            <Text style={styles.cardDescription}>
              Enter the OTP received in your inbox.
            </Text>

            {/* OTP BOXES */}

            <View style={styles.otpRow}>
              {otpArray.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={(ref) => {
                    inputs.current[index] = ref;
                  }}
                  style={[
                    styles.otpBox,
                    digit ? styles.otpBoxActive : null,
                  ]}
                  keyboardType="number-pad"
                  maxLength={1}
                  value={digit}
                  onChangeText={(value) =>
                    handleOtpChange(value, index)
                  }
                  onKeyPress={({ nativeEvent }) =>
                    handleKeyPress(nativeEvent.key, index)
                  }
                  selectTextOnFocus
                  editable={!loading}
                  accessibilityLabel={`OTP digit ${index + 1}`}
                />
              ))}
            </View>

            <View style={styles.infoRow}>
              <MaterialCommunityIcons
                name="information-outline"
                size={15}
                color={COLORS.textMuted}
              />

              <Text style={styles.infoText}>
                Enter all 6 digits to continue.
              </Text>
            </View>

            <View style={styles.divider} />

            {/* PASSWORD */}

            <Text style={styles.fieldLabel}>
              Create New Password
            </Text>

            <View style={styles.passwordBox}>
              <MaterialCommunityIcons
                name="lock-outline"
                size={21}
                color={COLORS.textMuted}
              />

              <TextInput
                ref={passwordInputRef}
                style={styles.passwordInput}
                placeholder="Enter new password"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPassword}
                value={newPassword}
                onChangeText={setNewPassword}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="done"
                blurOnSubmit={false}
                onSubmitEditing={submit}
                onFocus={handlePasswordFocus}
                editable={!loading}
              />

              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() =>
                  setShowPassword((previous) => !previous)
                }
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                <MaterialCommunityIcons
                  name={
                    showPassword
                      ? "eye-off-outline"
                      : "eye-outline"
                  }
                  size={22}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.passwordHint}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={15}
                color={COLORS.primary}
              />

              <Text style={styles.passwordHintText}>
                Password must be at least 6 characters.
              </Text>
            </View>

            {/* SUBMIT */}

            <TouchableOpacity
              style={[
                styles.submitButton,
                (
                  otp.length !== OTP_LENGTH ||
                  newPassword.length < 6 ||
                  loading
                ) && styles.submitDisabled,
              ]}
              onPress={submit}
              disabled={
                loading ||
                otp.length !== OTP_LENGTH ||
                newPassword.length < 6
              }
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text style={styles.submitText}>
                    Reset Password
                  </Text>

                  <MaterialCommunityIcons
                    name="arrow-right"
                    size={21}
                    color="#FFFFFF"
                  />
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* FOOTER */}

          <View style={styles.footer}>
            <MaterialCommunityIcons
              name="shield-lock-outline"
              size={17}
              color={COLORS.textMuted}
            />

            <Text style={styles.footerText}>
              Your account information is protected.
            </Text>
          </View>

          {/* Extra scroll space for keyboard visibility */}

          <View style={styles.bottomSpace} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  headerSafeArea: {
    backgroundColor: COLORS.darkGreen,
  },

  /* HEADER */

  header: {
    minHeight: 72,
    backgroundColor: COLORS.darkGreen,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    elevation: 8,
    zIndex: 100,
  },

  backButton: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FFFFFF",
    elevation: 5,
    zIndex: 101,
    flexShrink: 0,
  },

  headerTitleContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },

  headerSubtitle: {
    color: "#D4E9DE",
    fontSize: 10,
    marginTop: 3,
  },

  headerShield: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  /* PAGE */

  keyboardView: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 10,
  },

  bottomSpace: {
    height: 5,
  },

  /* INTRO */

  intro: {
    alignItems: "center",
    marginBottom: 25,
  },

  mainIcon: {
    width: 78,
    height: 78,
    borderRadius: 25,
    backgroundColor: COLORS.softGreen,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },

  title: {
    fontSize: 24,
    fontWeight: "900",
    color: COLORS.textDark,
    textAlign: "center",
  },

  description: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: "center",
    marginTop: 8,
    maxWidth: 310,
  },

  emailBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 17,
    gap: 8,
    maxWidth: "100%",
  },

  emailText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
    flexShrink: 1,
  },

  /* CARD */

  card: {
    width: "100%",
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: "#174B2A",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.07,
    shadowRadius: 13,
    elevation: 3,
  },

  cardTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.textDark,
  },

  cardDescription: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 6,
    marginBottom: 23,
  },

  /* OTP */

  otpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 7,
    width: "100%",
  },

  otpBox: {
    flex: 1,
    maxWidth: 49,
    height: 55,
    borderRadius: 12,
    backgroundColor: "#F8FBF9",
    borderWidth: 1,
    borderColor: COLORS.border,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textDark,
    padding: 0,
  },

  otpBoxActive: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: "#FFFFFF",
  },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },

  infoText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 22,
  },

  /* PASSWORD */

  fieldLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textDark,
    marginBottom: 9,
  },

  passwordBox: {
    minHeight: 53,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FBF9",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 13,
    gap: 10,
  },

  passwordInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textDark,
  },

  eyeButton: {
    padding: 7,
  },

  passwordHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    marginBottom: 20,
  },

  passwordHintText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },

  /* BUTTON */

  submitButton: {
    minHeight: 53,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
    elevation: 3,
  },

  submitDisabled: {
    opacity: 0.5,
    elevation: 0,
  },

  submitText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },

  /* FOOTER */

  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 23,
  },

  footerText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
});
