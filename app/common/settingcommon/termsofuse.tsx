import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  BackHandler,
  Platform,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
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

export default function TermsOfUse() {

  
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

        <Text style={styles.headerTitle}>Terms of Use</Text>

        <View style={{ width: 26 }} />
      </View>

      {/* CONTENT */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 32 }, // ✅ bottom gesture fix
        ]}
      >

        {/* SECTION 1 */}
        <Text style={styles.sectionTitle}>1. Introduction</Text>
        <Text style={styles.text}>
          By using Mamisum, you agree to these Terms of Use. Please read carefully
          before accessing or using our mobile app or website.
        </Text>

        {/* SECTION 2 */}
        <Text style={styles.sectionTitle}>
          2. Eligibility and Account Registration
        </Text>
        <Text style={styles.text}>
          Users must be at least 18 years old to create an account.{"\n"}
          A valid email address is required.{"\n"}
          Users are responsible for all account activity.
        </Text>

        {/* SECTION 3 */}
        <Text style={styles.sectionTitle}>3. License to Use</Text>
        <Text style={styles.text}>
          We grant a limited, non-exclusive, non-transferable license to use
          Mamisum in compliance with Indian law.
        </Text>

        {/* SECTION 4 */}
        <Text style={styles.sectionTitle}>4. User Conduct</Text>
        <Text style={styles.text}>
          • No unlawful activity or abuse.{"\n"}
          • No false or misleading content.{"\n"}
          • Respect intellectual property rights.{"\n"}
          • No hacking or system disruption attempts.
        </Text>

        {/* SECTION 5 */}
        <Text style={styles.sectionTitle}>5. Content Ownership</Text>
        <Text style={styles.text}>
          Mamisum owns all platform design content. Users retain ownership of
          uploaded content but grant us permission to use it to operate the
          service.
        </Text>

        {/* SECTION 6 */}
        <Text style={styles.sectionTitle}>6. Payments and Transactions</Text>
        <Text style={styles.text}>
          Use only official payment methods. Mamisum is not responsible for
          off-platform transactions.
        </Text>

        {/* SECTION 7 */}
        <Text style={styles.sectionTitle}>7. Termination and Suspension</Text>
        <Text style={styles.text}>
          Mamisum may suspend or delete accounts for violations. Users may close
          their account anytime via settings or by contacting support.
        </Text>

        {/* SECTION 8 */}
        <Text style={styles.sectionTitle}>8. Updates to Terms of Use</Text>
        <Text style={styles.text}>
          These terms may be updated from time to time. Continued use means you
          accept the changes. Major updates will be notified via email or app.
        </Text>

        {/* SECTION 9 */}
        <Text style={styles.sectionTitle}>
          9. Disclaimer and Limitation of Liability
        </Text>
        <Text style={styles.text}>
          The service is provided “as-is”. Mamisum is not responsible for user
          actions unless required by law.
        </Text>

        {/* SECTION 10 */}
        <Text style={styles.sectionTitle}>10. Governing Law</Text>
        <Text style={styles.text}>
          These terms are governed by Indian laws. Legal disputes will fall under
          the jurisdiction of Indian courts.
        </Text>

        {/* SECTION 11 */}
        <Text style={styles.sectionTitle}>11. Contact Information</Text>
        <Text style={styles.text}>
          For any terms-related queries, please contact support@mamisum.com.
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
