import React, {
  useCallback,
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
} from "react-native";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useRouter,
  useLocalSearchParams,
  useFocusEffect,
} from "expo-router";

import {
  MaterialCommunityIcons,
} from "@expo/vector-icons";

import axios from "axios";


const API_BASE = "https://api.mamisum.com";

const OTP_LENGTH = 6;


export default function VerifyOtp() {

  const router = useRouter();


  const { email, role } =
    useLocalSearchParams<{
      email?: string;
      role?: string;
    }>();


  /* ================= STATE ================= */

  const [otpArray, setOtpArray] =
    useState<string[]>(
      Array(OTP_LENGTH).fill("")
    );


  const [newPassword, setNewPassword] =
    useState("");


  const [showPassword, setShowPassword] =
    useState(false);


  const [loading, setLoading] =
    useState(false);


  const inputs =
    useRef<Array<TextInput | null>>([]);


  const otp = otpArray.join("");


  /* =========================================================
     DISABLE ANDROID DEFAULT / HARDWARE BACK BUTTON
  ========================================================= */

  useFocusEffect(

    useCallback(() => {

      if (Platform.OS !== "android") {
        return;
      }


      const onBackPress = () => {

        // Disable Android default back button

        return true;

      };


      const subscription =
        BackHandler.addEventListener(

          "hardwareBackPress",

          onBackPress

        );


      return () => {

        subscription.remove();

      };

    }, [])

  );


  /* =========================================================
     CUSTOM BACK BUTTON
  ========================================================= */

  const handleBack = () => {

    router.replace(
      "/common/forgotpaasword"
    );

  };


  /* =========================================================
     OTP CHANGE
  ========================================================= */

  const handleOtpChange = (
    value: string,
    index: number
  ) => {

    if (!/^\d?$/.test(value)) {
      return;
    }


    const newOtp = [...otpArray];


    newOtp[index] = value;


    setOtpArray(newOtp);


    if (

      value &&

      index < OTP_LENGTH - 1

    ) {

      inputs.current[
        index + 1
      ]?.focus();

    }

  };


  /* =========================================================
     OTP BACKSPACE
  ========================================================= */

  const handleKeyPress = (
    key: string,
    index: number
  ) => {

    if (

      key === "Backspace" &&

      !otpArray[index] &&

      index > 0

    ) {

      inputs.current[
        index - 1
      ]?.focus();

    }

  };


  /* =========================================================
     SUBMIT
  ========================================================= */

  const submit = async () => {

    /* ================= EMAIL VALIDATION ================= */

    if (!email) {

      Alert.alert(

        "Error",

        "Email missing. Please restart forgot password."

      );


      router.replace(
        "/common/login"
      );


      return;

    }


    /* ================= OTP VALIDATION ================= */

    if (otp.length !== OTP_LENGTH) {

      Alert.alert(

        "Error",

        "Please enter the complete 6-digit OTP"

      );


      return;

    }


    /* ================= PASSWORD VALIDATION ================= */

    if (!newPassword.trim()) {

      Alert.alert(

        "Error",

        "Please enter your new password"

      );


      return;

    }


    if (newPassword.length < 6) {

      Alert.alert(

        "Error",

        "Password must be at least 6 characters"

      );


      return;

    }


    try {

      setLoading(true);


      console.log(
        "Submitting reset password for:",
        email
      );


      console.log(
        "Role:",
        role
      );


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

            "Content-Type":
              "application/json",

          },

        }

      );


      console.log(

        "RESET PASSWORD RESPONSE:",

        res.data

      );


      /* ================= SUCCESS ================= */

      if (res.data?.success) {

        if (Platform.OS === "web") {

          alert(
            "Password updated successfully!"
          );


          router.replace(
            "/common/selectionpage"
          );

        } else {

          Alert.alert(

            "Success",

            "Password updated successfully",

            [

              {

                text: "OK",

                onPress: () =>

                  router.replace(
                    "/common/selectionpage"
                  ),

              },

            ],

            {

              cancelable: false,

            }

          );

        }

      } else {

        const msg =

          res.data?.message ||

          "Invalid OTP";


        if (Platform.OS === "web") {

          alert(
            "Error: " + msg
          );

        } else {

          Alert.alert(
            "Error",
            msg
          );

        }

      }


    } catch (e: any) {

      console.error(

        "RESET PASSWORD ERROR:",

        e.response?.data ||

        e.message

      );


      const errorMsg =

        e.response?.data?.message ||

        e.response?.data?.title ||

        "Failed to reset password";


      if (Platform.OS === "web") {

        alert(
          "Error: " + errorMsg
        );

      } else {

        Alert.alert(

          "Error",

          errorMsg

        );

      }


    } finally {

      setLoading(false);

    }

  };


  /* =========================================================
     UI
  ========================================================= */

  return (

    <SafeAreaView style={styles.safe}>


      {/* =====================================================
          CUSTOM BACK BUTTON
      ===================================================== */}

      <TouchableOpacity

        style={styles.backButton}

        onPress={handleBack}

        activeOpacity={0.7}

      >

        <MaterialCommunityIcons

          name="arrow-left"

          size={27}

          color="#128321"

        />

      </TouchableOpacity>


      {/* =====================================================
          KEYBOARD AVOIDING VIEW
      ===================================================== */}

      <KeyboardAvoidingView

        style={styles.keyboardView}

        behavior={
          Platform.OS === "ios"
            ? "padding"
            : "height"
        }

        keyboardVerticalOffset={
          Platform.OS === "ios"
            ? 20
            : 0
        }

      >


        <ScrollView

          style={styles.scrollView}

          contentContainerStyle={
            styles.scrollContent
          }

          keyboardShouldPersistTaps="handled"

          showsVerticalScrollIndicator={false}

        >


          {/* =================================================
              CARD
          ================================================= */}

          <View style={styles.card}>


            {/* ================= TITLE ================= */}

            <Text style={styles.title}>

              Verify OTP

            </Text>


            {/* ================= SUBTITLE ================= */}

            <Text style={styles.subtitle}>

              Enter the OTP sent to{" "}

              <Text style={styles.emailText}>

                {email}

              </Text>

            </Text>


            {/* =================================================
                OTP BOXES
            ================================================= */}

            <View style={styles.otpRow}>


              {otpArray.map(

                (digit, index) => (

                  <TextInput

                    key={index}

                    ref={(ref) => {

                      inputs.current[index] =
                        ref;

                    }}

                    style={[

                      styles.otpBox,

                      digit
                        ? styles.otpBoxActive
                        : null,

                    ]}

                    keyboardType="number-pad"

                    maxLength={1}

                    value={digit}

                    onChangeText={(value) =>

                      handleOtpChange(
                        value,
                        index
                      )

                    }

                    onKeyPress={({
                      nativeEvent,
                    }) =>

                      handleKeyPress(

                        nativeEvent.key,

                        index

                      )

                    }

                    selectTextOnFocus

                  />

                )

              )}


            </View>


            {/* =================================================
                NEW PASSWORD
            ================================================= */}

            <View style={styles.passwordBox}>


              <TextInput

                placeholder="New Password"

                placeholderTextColor="#9CA3AF"

                style={styles.passwordInput}

                secureTextEntry={
                  !showPassword
                }

                value={newPassword}

                onChangeText={
                  setNewPassword
                }

                autoCapitalize="none"

                autoCorrect={false}

              />


              {/* ================= EYE BUTTON ================= */}

              <TouchableOpacity

                onPress={() =>

                  setShowPassword(
                    (previous) =>
                      !previous
                  )

                }

                style={styles.eyeBtn}

                activeOpacity={0.7}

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


            {/* ================= HELPER TEXT ================= */}

            <Text style={styles.helperText}>

              Password must be at least 6 characters

            </Text>


            {/* =================================================
                RESET PASSWORD BUTTON
            ================================================= */}

            <TouchableOpacity

              style={[

                styles.btn,

                (

                  otp.length !== OTP_LENGTH ||

                  newPassword.length < 6 ||

                  loading

                ) && styles.btnDisabled,

              ]}

              onPress={submit}

              disabled={loading}

              activeOpacity={0.8}

            >


              {loading ? (

                <ActivityIndicator

                  color="#FFFFFF"

                />

              ) : (

                <Text style={styles.btnText}>

                  Reset Password

                </Text>

              )}


            </TouchableOpacity>


          </View>


        </ScrollView>


      </KeyboardAvoidingView>


    </SafeAreaView>

  );

}


/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({


  safe: {

    flex: 1,

    backgroundColor: "#F3FAF6",

  },


  keyboardView: {

    flex: 1,

  },


  scrollView: {

    flex: 1,

  },


  scrollContent: {

    flexGrow: 1,

    justifyContent: "center",

    paddingHorizontal: 24,

    paddingTop: 80,

    paddingBottom: 40,

  },


  /* =========================================================
     BACK BUTTON
  ========================================================= */

  backButton: {

    position: "absolute",

    top: 16,

    left: 16,

    width: 44,

    height: 44,

    borderRadius: 22,

    backgroundColor: "#FFFFFF",

    alignItems: "center",

    justifyContent: "center",

    elevation: 5,

    shadowColor: "#000000",

    shadowOffset: {

      width: 0,

      height: 2,

    },

    shadowOpacity: 0.12,

    shadowRadius: 4,

    zIndex: 100,

  },


  /* =========================================================
     CARD
  ========================================================= */

  card: {

    width: "100%",

    backgroundColor: "#FFFFFF",

    borderRadius: 20,

    padding: 24,

    elevation: 6,

    shadowColor: "#000000",

    shadowOffset: {

      width: 0,

      height: 3,

    },

    shadowOpacity: 0.1,

    shadowRadius: 6,

  },


  /* =========================================================
     TITLE
  ========================================================= */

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


  /* =========================================================
     OTP
  ========================================================= */

  otpRow: {

    flexDirection: "row",

    justifyContent: "space-between",

    marginBottom: 20,

  },


  otpBox: {

    width: 42,

    height: 56,

    borderRadius: 12,

    backgroundColor: "#F9FAFB",

    borderWidth: 1,

    borderColor: "#D4E9DE",

    textAlign: "center",

    fontSize: 20,

    fontWeight: "700",

    color: "#0F2A1D",

    padding: 0,

  },


  otpBoxActive: {

    borderColor: "#128321",

    borderWidth: 2,

    backgroundColor: "#FFFFFF",

  },


  /* =========================================================
     PASSWORD
  ========================================================= */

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

    paddingVertical: 10,

  },


  helperText: {

    fontSize: 12,

    color: "#6B7280",

    marginTop: 6,

    marginBottom: 20,

  },


  /* =========================================================
     BUTTON
  ========================================================= */

  btn: {

    minHeight: 50,

    backgroundColor: "#128321",

    paddingVertical: 15,

    borderRadius: 16,

    alignItems: "center",

    justifyContent: "center",

  },


  btnDisabled: {

    opacity: 0.6,

  },


  btnText: {

    color: "#FFFFFF",

    fontWeight: "800",

    fontSize: 15,

  },

});