import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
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
  createdAt?: string;
};

/* ================= SCREEN ================= */

export default function TicketHistory() {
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
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const text = await res.text();

      let data: Ticket[] = [];
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error("Invalid server response");
      }

      setTickets(data);
    } catch (e: any) {
      Alert.alert("Error", e.message || "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  };

  /* ================= RENDER ITEM ================= */

  const renderItem = ({ item }: { item: Ticket }) => {
    const statusColor =
      item.status?.toLowerCase() === "closed"
        ? "#22C55E"
        : "#F59E0B";

    return (
      <View style={styles.card}>
        <View style={styles.row}>
          <MaterialCommunityIcons
            name="ticket-outline"
            size={20}
            color="#128321"
          />
          <Text style={styles.subject}>{item.subject}</Text>
        </View>

        <Text style={styles.message} numberOfLines={3}>
          {item.message}
        </Text>

        <View style={styles.footer}>
          <Text style={[styles.status, { color: statusColor }]}>
            {item.status}
          </Text>
        </View>
      </View>
    );
  };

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
        <TouchableOpacity
          onPress={() => router.replace("/sellerhome/shopsetting")}
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#FFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Ticket History</Text>

        <View style={{ width: 22 }} />
      </View>

      {/* CONTENT */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <MaterialCommunityIcons
                name="ticket-outline"
                size={60}
                color="#9CA3AF"
              />
              <Text style={styles.emptyText}>No tickets found</Text>
            </View>
          }
        />
      )}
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
    alignItems: "flex-end",
  },

  status: {
    fontSize: 12,
    fontWeight: "700",
  },

  emptyWrap: {
    marginTop: 100,
    alignItems: "center",
  },

  emptyText: {
    marginTop: 10,
    color: "#6B7280",
    fontWeight: "600",
  },
});
