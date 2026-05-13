import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

const API_BASE_URL = "https://api.mamisum.com";

/* ================= TYPES ================= */

type Ticket = {
  id: string;
  subject: string;
  message: string;
  status: string;
};

/* ================= SCREEN ================= */

export default function ViewTicket() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [token, setToken] = useState<string | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  /* ================= LOAD SESSION ================= */

  useEffect(() => {
    (async () => {
      const t = await AsyncStorage.getItem("token");

      if (!t) {
        router.replace("/common/selectionpage");
        return;
      }

      setToken(t);
      fetchTickets(t);
    })();
  }, []);

  /* ================= FETCH TICKETS ================= */

  const fetchTickets = async (authToken: string) => {
    try {
      setLoading(true);

      const res = await fetch(`${API_BASE_URL}/api/Ticket`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      const data: Ticket[] = await res.json();

      // only OPEN tickets
      const openTickets = data.filter(
        t => t.status?.toLowerCase() !== "closed"
      );

      if (openTickets.length === 0) {
        Alert.alert(
          "No New Tickets",
          "No tickets available at the moment.",
          [
            {
              text: "OK",
              onPress: () =>
                router.replace("/sellerhome/shopsetting"),
            },
          ],
          { cancelable: false }
        );
        return;
      }

      setTickets(openTickets);
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  /* ================= CLOSE TICKET ================= */

  const closeTicket = async (ticketId: string) => {
    if (!token) return;

    Alert.alert("Close Ticket", "Are you sure you want to close this ticket?", [
      { text: "Cancel" },
      {
        text: "Close",
        style: "destructive",
        onPress: async () => {
          try {
            await fetch(
              `${API_BASE_URL}/api/Ticket/update-status/${ticketId}`,
              {
                method: "PATCH",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify("Closed"),
              }
            );

            // ✅ remove ticket from UI
            setTickets(prev =>
              prev.filter(t => t.id !== ticketId)
            );

            Alert.alert("Success", "Ticket closed successfully");
          } catch {
            Alert.alert("Error", "Failed to close ticket");
          }
        },
      },
    ]);
  };

  /* ================= RENDER ITEM ================= */

  const renderItem = ({ item }: { item: Ticket }) => (
    <View style={styles.card}>
      <View style={styles.row}>
        <MaterialCommunityIcons
          name="ticket-confirmation-outline"
          size={20}
          color="#128321"
        />
        <Text style={styles.subject}>{item.subject}</Text>
      </View>

      <Text style={styles.message}>{item.message}</Text>

      <View style={styles.footer}>
        <Text style={styles.status}>{item.status}</Text>

        {/* ✅ CLOSE BUTTON ONLY IF OPEN */}
        {item.status.toLowerCase() !== "closed" && (
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => closeTicket(item.id)}
          >
            <MaterialCommunityIcons
              name="close-circle"
              size={16}
              color="#FFF"
            />
            <Text style={styles.closeText}>Close</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  /* ================= UI ================= */

  return (
    <SafeAreaView style={styles.safe} edges={["bottom"]}>
      <StatusBar style="light" backgroundColor="#128321" />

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

        <Text style={styles.headerTitle}>View Tickets</Text>
        <View style={{ width: 22 }} />
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
        />
      )}
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F3FAF6" },

  header: {
    backgroundColor: "#128321",
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "800",
  },

  card: {
    backgroundColor: "#FFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  subject: {
    fontWeight: "800",
    fontSize: 15,
    flex: 1,
  },

  message: {
    marginTop: 6,
    color: "#374151",
    fontSize: 13,
  },

  footer: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  status: {
    fontSize: 12,
    fontWeight: "700",
    color: "#F59E0B",
  },

  closeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#DC2626",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },

  closeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
  },
});
