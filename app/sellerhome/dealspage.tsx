import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";

export default function DealsComingSoon() {
  return (
    <View style={styles.container}>
      <Image
        source={require("../../assets/images/comingsoon.jpg")}
        style={styles.image}
        resizeMode="contain"
      />

      <Text style={styles.title}>Deals Coming Soon 🎉</Text>

      <Text style={styles.subtitle}>
        We’re preparing exciting offers and discounts just for you.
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
    width: 240,
    height: 240,
    marginBottom: 24,
  },

  title: {
    fontSize: 22,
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
