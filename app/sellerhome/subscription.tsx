import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function SubscriptionComingSoon() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/images/comingsoon.jpg")}
        style={styles.image}
        resizeMode="contain"
      />

      <Text style={styles.title}>Subscriptions Coming Soon</Text>

      <Text style={styles.subtitle}>
        We’re working hard to bring you exciting subscription plans.
      </Text>
    </View>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },

  image: {
    width: 220,
    height: 220,
    marginBottom: 24,
  },

  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
  },
});
