import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Share,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE_URL = "https://api.mamisum.com";

/* ================= SCREEN ================= */

const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  text: "#0F2A1D",
  muted: "#6B7280",
  danger: "#DC2626",
  border: "#E5E7EB",
};

export default function NewTicket() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const [token, setToken] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  /* ================= LOAD SESSION ================= */

  useEffect(() => {
    (async () => {
      const t =
        (params.token as string) ||
        (await AsyncStorage.getItem("token"));

      if (!t) {
        router.replace("/common/selectionpage");
        return;
      }

      setToken(t);
    })();
  }, []);

  /* ================= SUBMIT ================= */
const submitTicket = async () => {
  if (!subject.trim() || !message.trim()) {
    Alert.alert("Validation", "Please fill all fields");
    return;
  }

  if (!token) return;

  try {
    setLoading(true);

    const res = await fetch(`${API_BASE_URL}/api/Ticket/shopper`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        subject: subject.trim(),
        message: message.trim(),
      }),
    });

    // ✅ read as TEXT first
    const text = await res.text();

    let data: any = null;

    // ✅ try JSON parse safely
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text }; // backend returned plain text
    }

    if (!res.ok) {
      throw new Error(data?.message || "Server error");
    }

    Alert.alert("Success", data?.message || "Ticket submitted");

    sendTicketEmail(subject, message);
    router.back();

  } catch (e: any) {
    Alert.alert("Error", e.message || "Failed to submit ticket");
  } finally {
    setLoading(false);
  }
};


  /* ================= EMAIL ================= */

  const sendTicketEmail = async (subject: string, message: string) => {
    try {
      await Share.share({
        title: `Support Ticket: ${subject}`,
        message: message,
      });
    } catch {
      // silent
    }
  };

  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="dark" />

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

        <Text style={styles.headerTitle}>New Ticket</Text>

        <View style={{ width: 22 }} />
      </View>

      {/* FORM */}
      <View style={styles.container}>
        <Text style={styles.label}>Subject</Text>
        <TextInput
          placeholder="Enter subject"
          value={subject}
          onChangeText={setSubject}
          style={styles.input}
        />

        <Text style={styles.label}>Message</Text>
        <TextInput
          placeholder="Describe your issue"
          value={message}
          onChangeText={setMessage}
          style={[styles.input, styles.textArea]}
          multiline
        />

        <TouchableOpacity
          style={styles.submitBtn}
          onPress={submitTicket}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={styles.submitText}>Submit Ticket</Text>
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

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderColor: "#E5E7EB",
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.card,
  },

  container: {
    padding: 20,
  },

  label: {
    fontWeight: "700",
    marginBottom: 6,
    color: "#111827",
  },

  input: {
    backgroundColor: "#FFF",
    padding: 14,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  textArea: {
    height: 120,
    textAlignVertical: "top",
  },

  submitBtn: {
    backgroundColor: "#128321",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },

  submitText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "800",
  },
});
