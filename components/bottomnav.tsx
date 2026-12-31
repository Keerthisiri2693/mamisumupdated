
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

const COLORS = {
  primary: "#16A34A",
};

export default function BottomNav() {
  return (
    <View style={styles.bottomNav}>
      <TouchableOpacity style={styles.navItem}>
        <MaterialCommunityIcons
          name="home"
          size={26}
          color={COLORS.primary}
        />
        <Text style={styles.navTextActive}>Home</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem}>
        <MaterialCommunityIcons
          name="food"
          size={26}
          color="#9CA3AF"
        />
        <Text style={styles.navText}>Categories</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem}>
        <MaterialCommunityIcons
          name="map-marker-radius"
          size={26}
          color="#9CA3AF"
        />
        <Text style={styles.navText}>Nearby</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.navItem}>
        <MaterialCommunityIcons
          name="account-outline"
          size={26}
          color="#9CA3AF"
        />
        <Text style={styles.navText}>Profile</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderColor: "#E5E7EB",
  },

  navItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },

  navText: {
    fontSize: 11,
    color: "#9CA3AF",
    marginTop: 2,
  },

  navTextActive: {
    fontSize: 11,
    color: COLORS.primary,
    marginTop: 2,
    fontWeight: "700",
  },
});
