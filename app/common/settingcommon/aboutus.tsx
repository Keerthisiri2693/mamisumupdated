import React,{useCallback}from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Linking,Platform,BackHandler,
} from "react-native";
import { useRouter,useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#FFFFFF",
  textDark: "#000000",
  textMuted: "#374151",
};

export default function AboutUs() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useFocusEffect(
      useCallback(() => {
        if (Platform.OS !== "android") return;
  
        const onBackPress = () => {
          router.replace("/customerhome/customersettings"); // ✅ Go Home
          return true; // ⛔ block default behavior
        };
  
        const subscription = BackHandler.addEventListener(
          "hardwareBackPress",
          onBackPress
        );
  
        return () => subscription.remove();
      }, [router])
    );

  return (
    <View style={styles.container}>
      {/* STATUS BAR */}
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      {/* TOOLBAR */}
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <TouchableOpacity onPress={() => router.push("/customerhome/customersettings")}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={26}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>About Us</Text>

        <View style={{ width: 26 }} />
      </View>

      {/* CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 }, // ✅ BOTTOM GESTURE FIX
        ]}
      >
        {/* LOGO */}
        <Image
          source={require("../../../assets/images/mamisumlogo.png")}
          style={styles.logo}
        />


        {/* ABOUT */}
        <Text style={styles.sectionTitle}>About Mamisum</Text>
        <Text style={styles.text}>
          Mamisum is a pioneering digital platform revolutionizing the way India
          shops for meat. Developed by Alize Software Services LLP, Mamisum
          bridges the gap between local meat sellers and buyers across the
          country. Enabling seamless transactions and reliable delivery within a
          user-selected radius.
        </Text>

        {/* WHAT SETS APART */}
        <Text style={styles.sectionTitle}>What Sets Mamisum Apart?</Text>
        <Text style={styles.text}>
          • Hyperlocal connections – buyers connect with sellers within their
          chosen area.{"\n"}
          • Easy onboarding – email-based registration for sellers and shoppers.
          {"\n"}
          • Inclusive language support – available in all Indian regional
          languages.{"\n"}
          • Convenient payment and delivery options for stress-free shopping.
        </Text>

        {/* KEY FEATURES */}
        <Text style={styles.sectionTitle}>Key Features</Text>
        <Text style={styles.text}>
          • Real-time seller discovery by distance.{"\n"}
          • Email-based sign-up in a multilingual experience.{"\n"}
          • Secure payments with flexible delivery times.{"\n"}
          • Community-focused commerce.
        </Text>

        {/* MISSION */}
        <Text style={styles.sectionTitle}>Our Mission</Text>
        <Text style={styles.text}>
          To make meat shopping easy, trustworthy, and accessible for every
          Indian. Empowering local businesses and celebrating regional diversity.
        </Text>

        {/* WHY CHOOSE */}
        <Text style={styles.sectionTitle}>Why Choose Mamisum</Text>
        <Text style={styles.text}>
          Seamless bridge between local meat shops and online customers.{"\n"}
          Quick and inclusive onboarding, trusted payments, and reliable
          delivery.{"\n"}
          Personalized local experience across India.
        </Text>

        {/* CONTACT */}
        <Text style={styles.sectionTitle}>Contact Us</Text>

        <Text
          style={styles.contact}
          onPress={() => Linking.openURL("mailto:support@mamisum.com")}
        >
          Email: support@mamisum.com
        </Text>

        <Text
          style={styles.contact}
          onPress={() => Linking.openURL("tel:+919876543210")}
        >
          Phone: +91 98765 43210
        </Text>

        <Text
          style={styles.contact}
          onPress={() => Linking.openURL("https://www.mamisum.com")}
        >
          Website: www.mamisum.com
        </Text>
      </ScrollView>
    </View>
  );
}

/* 🎨 STYLES */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },

  content: {
    padding: 16,
  },

  logo: {
    width: 100,
    height: 100,
    alignSelf: "center",
    marginBottom: 16,
    resizeMode: "contain",
  },

  companyName: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textDark,
    alignSelf: "center",
    marginBottom: 24,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textDark,
    marginBottom: 8,
  },

  text: {
    fontSize: 15,
    color: COLORS.textMuted,
    lineHeight: 22,
    marginBottom: 16,
  },

  contact: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: 8,
    textDecorationLine: "underline",
  },
});
