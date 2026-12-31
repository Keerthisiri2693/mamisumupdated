
import React, { useState, useEffect } from "react";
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

/* ---------------- TYPES ---------------- */

type Coordinates = {
  latitude: number;
  longitude: number;
};

type GeoAddress = Location.LocationGeocodedAddress;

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
  const { t } = useTranslation();

  const [role, setRole] = useState<string>("");
  const [pincode, setPincode] = useState<string>("");
  const [address, setAddress] = useState<string>("");
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  /* ---------- LOAD ROLE FROM STORAGE ---------- */

  useEffect(() => {
    const loadRole = async () => {
      try {
        const storedRole = await AsyncStorage.getItem("role");

        if (!storedRole) {
          Alert.alert(
            "Session expired",
            "Please login again"
          );

          router.replace("/common/selectionpage");
          return;
        }

        setRole(storedRole.trim().toLowerCase());
      } catch (error) {
        console.log("ROLE LOAD ERROR:", error);

        Alert.alert("Error", "Unable to load user session");
      }
    };

    loadRole();
  }, []);

  /* ---------- ROLE CHECK ---------- */

  const isCustomer = role === "customer";

  /* ---------- CITY EXTRACTION ---------- */

  const extractCityFromGeo = (
    geo: GeoAddress
  ): string | null => {
    return geo.city || geo.district || null;
  };

  /* ---------- FORMAT ADDRESS ---------- */

  const formatAddress = (
    data: GeoAddress
  ): string => {
    return [
      data.name,
      data.street,
      data.district || data.city,
      data.postalCode,
    ]
      .filter(Boolean)
      .join(", ");
  };

  /* ---------- CURRENT LOCATION ---------- */

  const fetchCurrentLocation = async () => {
    try {
      setLoading(true);

      const { status } =
        await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Please allow location access"
        );
        return;
      }

      const location =
        await Location.getCurrentPositionAsync({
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
      setPincode(geo[0].postalCode || "");
    } catch (error) {
      console.log("GPS ERROR:", error);

      Alert.alert(
        "Error",
        "Unable to fetch current location"
      );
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
        Alert.alert(
          "Error",
          "Unable to detect address"
        );
        return;
      }

      const detectedCity = extractCityFromGeo(rev[0]);

      if (!detectedCity) {
        Alert.alert(
          "Error",
          "Unable to detect city"
        );
        return;
      }

      const formattedAddress = formatAddress(rev[0]);

      setAddress(formattedAddress);
      setCity(detectedCity.trim());
      setCoords({ latitude, longitude });
    } catch (error) {
      console.log("PINCODE ERROR:", error);

      Alert.alert(
        "Error",
        "Unable to find location"
      );
    } finally {
      setLoading(false);
    }
  };

  /* ---------- AUTO PINCODE ---------- */

  useEffect(() => {
    if (pincode.length === 6 && /^\d{6}$/.test(pincode)) {
      getLocationFromPincode();
    }
  }, [pincode]);

  /* ---------- CONTINUE ---------- */

  const continueNext = async () => {
    if (!coords || !address || !city) {
      Alert.alert(
        "Location required",
        "Please select your location"
      );
      return;
    }

    if (!role) {
      Alert.alert(
        "Please wait",
        "User session is loading"
      );
      return;
    }

    try {
      await AsyncStorage.multiSet([
        ["address", address],
        ["latitude", String(coords.latitude)],
        ["longitude", String(coords.longitude)],
        ["city", city],
      ]);

      if (isCustomer) {
        router.replace("/customerhome/customerhome");
      } else {
        router.replace("/sellerhome/sellerhome");
      }
    } catch (error) {
      console.log("SAVE LOCATION ERROR:", error);

      Alert.alert(
        "Error",
        "Unable to save location"
      );
    }
  };

  /* ---------- UI ---------- */

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>
            {t("selectlocation")}
          </Text>

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={fetchCurrentLocation}
            disabled={loading}
          >
            <Text style={styles.primaryText}>
              {t("uselocation")}
            </Text>
          </TouchableOpacity>

          <Text style={styles.or}>
            {t("or")}
          </Text>

          <TextInput
            placeholder={t("enterpincode")}
            keyboardType="number-pad"
            value={pincode}
            onChangeText={(value) => {
              setPincode(value.replace(/\D/g, "").slice(0, 6));
              setAddress("");
              setCity(null);
              setCoords(null);
            }}
            style={styles.input}
            maxLength={6}
          />

          {loading && (
            <ActivityIndicator
              size="large"
              color={COLORS.primary}
              style={{ marginTop: 15 }}
            />
          )}

          {address !== "" && (
            <View style={styles.addressBox}>
              <Text style={styles.addressLabel}>
                {t("detectaddress")}
              </Text>

              <Text style={styles.addressText}>
                {address}
              </Text>

              <Text style={styles.addressText}>
                City: {city}
              </Text>
            </View>
          )}

          {address !== "" && city && coords && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={continueNext}
              disabled={loading}
            >
              <Text style={styles.primaryText}>
                {t("continue")}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  container: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },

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

  primaryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  or: {
    textAlign: "center",
    marginVertical: 12,
    color: COLORS.textMuted,
  },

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

  addressText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
});
