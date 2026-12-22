import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from "react-native";
import { useState } from "react";
import { router ,useRouter} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "@/constants/theme";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";
import React, { useCallback } from "react";


const API_URL = "https://api.mamisum.com/api/User/updatePassword";

export default function ChangePasswordScreen() {
  const router = useRouter();

  useFocusEffect(
  useCallback(() => {
    const onBackPress = () => {
      return true; // disables Android hardware back button
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
const [showCurrentPassword, setShowCurrentPassword] = useState(false);
const [showNewPassword, setShowNewPassword] = useState(false);

  const updatePassword = async () => {
    if (!email || !currentPassword || !newPassword) {
      Alert.alert("Error", "All fields are required");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          currentPassword,
          newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result?.message || "Invalid current password");
      }

      Alert.alert("OTP Sent", "Please check your email for OTP", [
        {
          text: "OK",
          onPress: () =>
            router.push({
              pathname: "/customerhome/updatepasswordotpverify",
              params: { email: email.trim() },
            }),
        },
      ]);
    } catch (error) {
      Alert.alert("Error", error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };
return (
  <KeyboardAvoidingView
    style={{ flex: 1 }}
    behavior={Platform.OS === "ios" ? "padding" : "height"}
    keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
  >
    {/* HEADER */}
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.back()}
        activeOpacity={0.7}
      >
        <Ionicons
          name="arrow-back"
          size={26}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      <Text style={styles.headerTitle}>
        Change Password
      </Text>

      {/* Empty view for center alignment */}
      <View style={styles.headerRight} />
    </View>

    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Text style={styles.title}>
          Change Password
        </Text>

        <Text style={styles.subtitle}>
          Secure your account by updating your password
        </Text>

        {/* EMAIL */}
        <TextInput
          placeholder="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
        />

        {/* CURRENT PASSWORD */}
        <View style={styles.passwordWrapper}>
          <TextInput
            placeholder="Current Password"
            secureTextEntry={!showCurrentPassword}
            style={styles.passwordInput}
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />

          <TouchableOpacity
            onPress={() =>
              setShowCurrentPassword(
                !showCurrentPassword
              )
            }
          >
            <Ionicons
              name={
                showCurrentPassword
                  ? "eye-off"
                  : "eye"
              }
              size={22}
              color="#6B7280"
            />
          </TouchableOpacity>
        </View>

        {/* NEW PASSWORD */}
        <View style={styles.passwordWrapper}>
          <TextInput
            placeholder="New Password"
            secureTextEntry={!showNewPassword}
            style={styles.passwordInput}
            value={newPassword}
            onChangeText={setNewPassword}
          />

          <TouchableOpacity
            onPress={() =>
              setShowNewPassword(
                !showNewPassword
              )
            }
          >
            <Ionicons
              name={
                showNewPassword
                  ? "eye-off"
                  : "eye"
              }
              size={22}
              color="#6B7280"
            />
          </TouchableOpacity>
        </View>

        {/* BUTTON */}
        <TouchableOpacity
          style={[
            styles.button,
            loading && styles.buttonDisabled,
          ]}
          onPress={updatePassword}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              Send OTP
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>
);

}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    justifyContent: "center",
    padding: 20,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
    textAlign: "center",
  },

  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 24,
  },

  input: {
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: "#111827",
    marginBottom: 14,
    backgroundColor: "#F9FAFB",
  },

  button: {
    backgroundColor: "#2E7D32",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 10,
  },

  buttonDisabled: {
    opacity: 0.7,
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  passwordWrapper: {
  flexDirection: "row",
  alignItems: "center",
  borderWidth: 1.5,
  borderColor: "#D1D5DB",
  borderRadius: 12,
  paddingHorizontal: 14,
  backgroundColor: "#F9FAFB",
  marginBottom: 14,
},

passwordInput: {
  flex: 1,
  paddingVertical: 12,
  fontSize: 16,
  color: "#111827",
},



header: {
  height: 100,
  backgroundColor: "#128321",
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  paddingHorizontal: 16,
},

backButton: {
  width: 40,
  height: 40,
  alignItems: "flex-start",
  justifyContent: "center",
},

headerTitle: {
  flex: 1,
  textAlign: "center",
  fontSize: 18,
  fontWeight: "700",
  color: "#FFFFFF",
},

headerRight: {
  width: 40,
},

});
