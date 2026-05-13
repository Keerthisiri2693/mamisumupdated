import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,Platform,BackHandler
} from "react-native";
import { useRouter,useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#FAFAFA",
  textDark: "#000000",
  textMuted: "#444444",
  sectionTitle: "#222222",
};

export default function PrivacyPolicy() {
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

        <Text style={styles.headerTitle}>Privacy Policy</Text>

        <View style={{ width: 26 }} />
      </View>

      {/* CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 }, // ✅ gesture-safe
        ]}
      >
       

        {/* SECTION 1 */}
        <Text style={styles.sectionTitle}>1. Introduction</Text>
        <Text style={styles.text}>
          This Privacy Policy explains how Mamisum collects, uses, and protects
          users’ personal information via our mobile app and web application.
        </Text>

        {/* SECTION 2 */}
        <Text style={styles.sectionTitle}>2. Information We Collect</Text>
        <Text style={styles.text}>
          • Personal data – name, email address, contact information.{"\n"}
          • Transaction data – payment history and transaction details.{"\n"}
          • Location data – to connect buyers and sellers within selected
          radii.{"\n"}
          • Technical data – device type, app usage logs, cookies (for web).{"\n"}
          • Language preferences – to serve users in their regional language.
        </Text>

        {/* SECTION 3 */}
        <Text style={styles.sectionTitle}>3. How We Use Information</Text>
        <Text style={styles.text}>
          • To provide and improve our services.{"\n"}
          • To facilitate payments and deliveries.{"\n"}
          • For customer support and communication.{"\n"}
          • To ensure platform security and safety.{"\n"}
          • To comply with legal obligations.
        </Text>

        {/* SECTION 4 */}
        <Text style={styles.sectionTitle}>4. Sharing and Disclosure</Text>
        <Text style={styles.text}>
          We do not sell personal information to third parties. Information may
          be shared with payment processors, delivery partners, and as required
          by law. Data may be accessed by trusted third-party services strictly
          for operational purposes.
        </Text>

        {/* SECTION 5 */}
        <Text style={styles.sectionTitle}>5. Data Security</Text>
        <Text style={styles.text}>
          We implement appropriate technical and organizational measures to
          protect your information. All transactions are encrypted and secure.
        </Text>

        {/* SECTION 6 */}
        <Text style={styles.sectionTitle}>
          6. Data Retention and Deletion
        </Text>
        <Text style={styles.text}>
          • Personal data is retained as needed or as required by law.{"\n"}
          • You may request deletion via app settings or by contacting support.
        </Text>

        {/* SECTION 7 */}
        <Text style={styles.sectionTitle}>7. User Rights</Text>
        <Text style={styles.text}>
          Users can access, correct, update, or request deletion of their data.
          Users may opt out of non-essential communications at any time.
        </Text>

        {/* SECTION 8 */}
        <Text style={styles.sectionTitle}>8. Children’s Privacy</Text>
        <Text style={styles.text}>
          Our services are not intended for children under 18, and we do not
          knowingly collect data from minors.
        </Text>

        {/* SECTION 9 */}
        <Text style={styles.sectionTitle}>9. Policy Updates</Text>
        <Text style={styles.text}>
          This policy may change from time to time. Users will be notified of
          major updates via email or app notifications.
        </Text>

        {/* SECTION 10 */}
        <Text style={styles.sectionTitle}>10. Contact Us</Text>
        <Text style={styles.text}>
          For any privacy-related concerns, please contact
          support@mamisum.com.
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

  mainTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textDark,
    alignSelf: "center",
    marginBottom: 24,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.sectionTitle,
    marginBottom: 6,
  },

  text: {
    fontSize: 14,
    color: COLORS.textMuted,
    lineHeight: 21,
    marginBottom: 16,
  },
});
