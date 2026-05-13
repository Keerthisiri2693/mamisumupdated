import React, { useState, useEffect, useTransition } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

/* ---------------- COLORS ---------------- */

const COLORS = {
  primary: "#128321",
  darkGreen: "#14532D",
  background: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
};

/* ---------------- SCREEN ---------------- */

export default function LocationScreen() {
  const router = useRouter();
  const {t} = useTranslation();

  const [role, setRole] = useState(""); // ✅ role from storage
  const [pincode, setPincode] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState(null);
  const [city, setCity] = useState(null);
  const [loading, setLoading] = useState(false);

  /* ---------- LOAD ROLE FROM STORAGE ---------- */
  useEffect(() => {
    (async () => {
      const storedRole = await AsyncStorage.getItem("role");
      if (!storedRole) {
        Alert.alert("Session expired", "Please login again");
        router.replace("/common/selectionpage");
        return;
      }
      setRole(storedRole.trim().toLowerCase());
    })();
  }, []);

  /* ---------- ROLE CHECK ---------- */
  const isCustomer = role === "customer";

  /* ---------- CITY EXTRACTION ---------- */
  const extractCityFromGeo = (geo) => {
    return geo.city || geo.district || null;
  };

  /* ---------- FORMAT ADDRESS ---------- */
  const formatAddress = (data) => {
    return [
      data.name,
      data.street,
      data.district || data.city,
      data.postalCode,
    ]
      .filter(Boolean)
      .join(", ");
  };

  /* ---------- AUTO PINCODE ---------- */
  useEffect(() => {
    if (pincode.length === 6) {
      getLocationFromPincode();
    }
  }, [pincode]);

  /* ---------- CURRENT LOCATION ---------- */
  const fetchCurrentLocation = async () => {
    try {
      setLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert("Permission required", "Please allow location access");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = location.coords;
      const geo = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (!geo.length) {
        Alert.alert("Error", "Unable to detect address");
        return;
      }

      const detectedCity = extractCityFromGeo(geo[0]);
      if (!detectedCity) {
        Alert.alert("Error", "Unable to detect city");
        return;
      }

      const formattedAddress = formatAddress(geo[0]);

      setAddress(formattedAddress);
      setCity(detectedCity.trim());
      setCoords({ latitude, longitude });
    } catch (e) {
      console.log("GPS ERROR:", e);
      Alert.alert("Error", "Unable to fetch current location");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- PINCODE LOCATION ---------- */
  const getLocationFromPincode = async () => {
    if (!/^\d{6}$/.test(pincode)) return;

    try {
      setLoading(true);

      const geo = await Location.geocodeAsync(pincode);
      if (!geo.length) {
        Alert.alert("Invalid pincode");
        return;
      }

      const { latitude, longitude } = geo[0];
      const rev = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (!rev.length) {
        Alert.alert("Error", "Unable to detect address");
        return;
      }

      const detectedCity = extractCityFromGeo(rev[0]);
      if (!detectedCity) {
        Alert.alert("Error", "Unable to detect city");
        return;
      }

      const formattedAddress = formatAddress(rev[0]);

      setAddress(formattedAddress);
      setCity(detectedCity.trim());
      setCoords({ latitude, longitude });
    } catch (e) {
      console.log("PINCODE ERROR:", e);
      Alert.alert("Error", "Unable to find location");
    } finally {
      setLoading(false);
    }
  };

  /* ---------- CONTINUE ---------- */
  const continueNext = async () => {
    if (!coords || !address || !city) {
      Alert.alert("Location required", "Please select your location");
      return;
    }

    await AsyncStorage.multiSet([
      ["address", address],
      ["latitude", String(coords.latitude)],
      ["longitude", String(coords.longitude)],
      ["city", city],
    ]);

    router.replace(
      isCustomer
        ? "/customerhome/customerhome"
        : "/sellerhome/sellerhome"
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 80}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>{t("selectlocation")}</Text>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={fetchCurrentLocation}
            disabled={loading}
          >
            <Text style={styles.primaryText}>{t("uselocation")}</Text>
          </TouchableOpacity>

          <Text style={styles.or}>{t("or")}</Text>

          <TextInput
            placeholder={t("enterpincode")}
            keyboardType="number-pad"
            value={pincode}
            onChangeText={setPincode}
            style={styles.input}
            maxLength={6}
          />

          {loading && (
            <ActivityIndicator size="large" color={COLORS.primary} />
          )}

          {address && (
            <View style={styles.addressBox}>
              <Text style={styles.addressLabel}>{t("detectaddress")}</Text>
              <Text style={styles.addressText}>{address}</Text>
              <Text style={styles.addressText}>City: {city}</Text>
            </View>
          )}

          {address && city && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={continueNext}
            >
              <Text style={styles.primaryText}>{t("continue")}</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { flex: 1, padding: 24, justifyContent: "center" },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.primary,
    marginBottom: 24,
    textAlign: "center",
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryText: { color: "#FFFFFF", fontWeight: "700" },
  or: { textAlign: "center", marginVertical: 12, color: COLORS.textMuted },
  input: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addressBox: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addressLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textDark,
    marginBottom: 6,
  },
  addressText: { fontSize: 14, color: COLORS.textMuted },
});
