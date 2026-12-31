import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";

const API_BASE_URL = "https://api.mamisum.com/api/CustomerProfile";

const PRIMARY = "#216B45";
const PRIMARY_DARK = "#174D32";
const BACKGROUND = "#F5F7F5";
const BORDER = "#E5EAE6";
const TEXT = "#202B24";
const MUTED = "#78847C";

const STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
  "Andaman and Nicobar Islands",
  "Lakshadweep",
];

type AddressForm = {
  name: string;
  mobileNo: string;
  house: string;
  area: string;
  city: string;
  state: string;
};

type FormInputProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  keyboardType?: "default" | "phone-pad";
  maxLength?: number;
  multiline?: boolean;
};

const initialForm: AddressForm = {
  name: "",
  mobileNo: "",
  house: "",
  area: "",
  city: "",
  state: "",
};

/**
 * IMPORTANT:
 * Keep FormInput outside AddAddress.
 * Defining a component inside AddAddress creates a new component type
 * on every render, which can remount TextInput and make the cursor jump.
 */
const FormInput = React.memo(function FormInput({
  label,
  placeholder,
  value,
  onChangeText,
  icon,
  keyboardType = "default",
  maxLength,
  multiline = false,
}: FormInputProps) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>

      <View
        style={[
          styles.inputWrapper,
          multiline && styles.multilineWrapper,
        ]}
      >
        <MaterialCommunityIcons
          name={icon}
          size={21}
          color={PRIMARY}
          style={styles.inputIcon}
        />

        <TextInput
          style={[
            styles.input,
            multiline && styles.multilineInput,
          ]}
          placeholder={placeholder}
          placeholderTextColor="#A0AAA3"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          maxLength={maxLength}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          autoCorrect={false}
          blurOnSubmit={false}
          scrollEnabled={multiline}
          underlineColorAndroid="transparent"
        />
      </View>
    </View>
  );
});

export default function AddAddress() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const [form, setForm] = useState<AddressForm>(initialForm);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [stateModalVisible, setStateModalVisible] = useState(false);
  const [stateSearch, setStateSearch] = useState("");
  const [latitude, setLatitude] = useState(0);
  const [longitude, setLongitude] = useState(0);

  const isEdit = Boolean(params.address);

  useEffect(() => {
    if (!params.address) return;

    try {
      const addressData =
        typeof params.address === "string"
          ? JSON.parse(params.address)
          : params.address;

      const addressLine =
        addressData.addressLine || addressData.address || "";

      const addressParts = addressLine.split(",");

      setForm({
        name: addressData.name || "",
        mobileNo: addressData.mobileNo || "",
        house: addressParts[0]?.trim() || "",
        area: addressParts.slice(1).join(",").trim() || "",
        city: addressData.city || "",
        state: addressData.state || "",
      });

      setLatitude(Number(addressData.latitude) || 0);
      setLongitude(Number(addressData.longitude) || 0);
    } catch (error) {
      console.log("Address parsing error:", error);
    }
  }, [params.address]);

  const updateField = (key: keyof AddressForm, value: string) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  const getCurrentLocation = async () => {
    try {
      setLocationLoading(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        Alert.alert(
          "Permission required",
          "Please allow location permission to use your current location."
        );
        return;
      }

      const currentLocation =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      const lat = currentLocation.coords.latitude;
      const lng = currentLocation.coords.longitude;

      setLatitude(lat);
      setLongitude(lng);

      const result = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      });

      if (result.length > 0) {
        const address = result[0];

        // Build readable address parts from the reverse-geocoded location.
        // Keep the user's name and mobile number unchanged.
        const streetLine = [address.streetNumber, address.street]
          .filter(Boolean)
          .join(" ")
          .trim();

        const houseValue =
          streetLine || address.name || "";

        const areaValue = [
          address.district,
          address.subregion,
        ]
          .filter((value, index, values) =>
            Boolean(value) && values.indexOf(value) === index
          )
          .join(", ");

        const cityValue =
          address.city || address.subregion || address.district || "";
        const stateValue = address.region || "";

        setForm((previous) => ({
          ...previous,
          // Only replace a field when location lookup returned a value.
          house: houseValue || previous.house,
          area: areaValue || address.street || previous.area,
          city: cityValue || previous.city,
          state: stateValue || previous.state,
        }));

        Alert.alert(
          "Location added",
          "Your current location has been filled into the address fields. Please verify the details before saving."
        );
      } else {
        Alert.alert(
          "Address not found",
          "We got your coordinates, but could not find a readable address. Please enter the address manually."
        );
      }
    } catch (error) {
      console.log("Location error:", error);
      Alert.alert("Location", "Unable to get your current location.");
    } finally {
      setLocationLoading(false);
    }
  };

  const validateForm = () => {
    const requiredFields: (keyof AddressForm)[] = [
      "name",
      "mobileNo",
      "house",
      "area",
      "city",
      "state",
    ];

    for (const field of requiredFields) {
      if (!form[field].trim()) {
        Alert.alert(
          "Required Fields",
          "Please fill all required fields."
        );
        return false;
      }
    }

    if (!/^[6-9]\d{9}$/.test(form.mobileNo.trim())) {
      Alert.alert(
        "Invalid Mobile Number",
        "Please enter a valid 10-digit mobile number."
      );
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert(
          "Session Expired",
          "Please login again to continue."
        );
        return;
      }

      const addressLine = [
        form.house.trim(),
        form.area.trim(),
      ]
        .filter(Boolean)
        .join(", ");

      const payload: any = {
        name: form.name.trim(),
        mobileNo: form.mobileNo.trim(),
        addressLine,
        city: form.city.trim(),
        state: form.state.trim(),
        latitude,
        longitude,
        isPrimary: true,
      };

      let endpoint = `${API_BASE_URL}/add-address`;
      let method: "POST" | "PUT" = "POST";

      if (isEdit) {
        const addressData =
          typeof params.address === "string"
            ? JSON.parse(params.address)
            : params.address;

        payload.id = addressData.id || addressData._id;
        payload.isPrimary = addressData.isPrimary ?? true;

        endpoint = `${API_BASE_URL}/update-address`;
        method = "PUT";
      }

      const response = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || "Unable to save address."
        );
      }

      Alert.alert(
        "Success",
        isEdit
          ? "Address updated successfully."
          : "Address added successfully.",
        [
          {
            text: "OK",
            onPress: () =>
              router.replace("/customerhome/customerhome"),
          },
        ]
      );
    } catch (error: any) {
      console.log("Save address error:", error);
      Alert.alert(
        "Error",
        error.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredStates = STATES.filter((state) =>
    state.toLowerCase().includes(stateSearch.toLowerCase())
  );

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <StatusBar
        backgroundColor={PRIMARY}
        barStyle="light-content"
      />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={styles.headerTextContainer}>
          <Text style={styles.headerTitle}>
            {isEdit ? "Edit Address" : "Add Address"}
          </Text>
          <Text style={styles.headerSubtitle}>
            Manage your delivery location
          </Text>
        </View>

        <View style={styles.headerRight}>
          <MaterialCommunityIcons
            name="map-marker-radius"
            size={27}
            color="#FFFFFF"
          />
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 32 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          contentInsetAdjustmentBehavior="never"
        >
          <View style={styles.introContainer}>
            <Text style={styles.pageTitle}>
              Where should we deliver?
            </Text>
            <Text style={styles.pageDescription}>
              Enter your details and delivery address below.
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <MaterialCommunityIcons
                  name="account-outline"
                  size={21}
                  color={PRIMARY}
                />
              </View>

              <View>
                <Text style={styles.sectionTitle}>
                  Personal Details
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Your contact information
                </Text>
              </View>
            </View>

            <FormInput
              label="Full Name *"
              placeholder="Enter your full name"
              value={form.name}
              onChangeText={(value) => updateField("name", value)}
              icon="account-outline"
            />

            <FormInput
              label="Mobile Number *"
              placeholder="Enter 10-digit mobile number"
              value={form.mobileNo}
              onChangeText={(value) =>
                updateField(
                  "mobileNo",
                  value.replace(/\D/g, "").slice(0, 10)
                )
              }
              icon="phone-outline"
              keyboardType="phone-pad"
              maxLength={10}
            />
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={21}
                  color={PRIMARY}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>
                  Delivery Address
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Where would you like your order delivered?
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.locationButton}
              onPress={getCurrentLocation}
              disabled={locationLoading}
              activeOpacity={0.8}
            >
              {locationLoading ? (
                <ActivityIndicator color={PRIMARY} />
              ) : (
                <MaterialCommunityIcons
                  name="crosshairs-gps"
                  size={20}
                  color={PRIMARY}
                />
              )}

              <Text style={styles.locationButtonText}>
                {locationLoading
                  ? "Getting your location..."
                  : "Use Current Location"}
              </Text>
            </TouchableOpacity>

            <FormInput
              label="House / Flat / Building *"
              placeholder="House number, building name"
              value={form.house}
              onChangeText={(value) => updateField("house", value)}
              icon="home-outline"
            />

            <FormInput
              label="Area / Street *"
              placeholder="Street name, area, landmark"
              value={form.area}
              onChangeText={(value) => updateField("area", value)}
              icon="road-variant"
              multiline
            />

            <FormInput
              label="City *"
              placeholder="Enter your city"
              value={form.city}
              onChangeText={(value) => updateField("city", value)}
              icon="city-variant-outline"
            />

            <View style={styles.inputGroup}>
              <Text style={styles.label}>State *</Text>

              <TouchableOpacity
                style={styles.inputWrapper}
                onPress={() => setStateModalVisible(true)}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons
                  name="map-outline"
                  size={21}
                  color={PRIMARY}
                  style={styles.inputIcon}
                />

                <Text
                  style={[
                    styles.stateValue,
                    !form.state && styles.placeholderText,
                  ]}
                >
                  {form.state || "Select your state"}
                </Text>

                <MaterialCommunityIcons
                  name="chevron-down"
                  size={23}
                  color={MUTED}
                  style={{ marginRight: 14 }}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.privacyNote}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={21}
              color={PRIMARY}
            />
            <Text style={styles.privacyText}>
              Your address and contact details are securely used
              only for order delivery.
            </Text>
          </View>
        </ScrollView>

        <View
          style={[
            styles.bottomContainer,
            { paddingBottom: Math.max(insets.bottom, 1) },
          ]}
        >
          <TouchableOpacity
            style={[
              styles.saveButton,
              loading && styles.disabledButton,
            ]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                

                <Text style={styles.saveButtonText}>
                  {isEdit ? "Update Address" : "Save Address"}
                </Text>

                <MaterialCommunityIcons
                  name="arrow-right"
                  size={21}
                  color="#FFFFFF"
                />
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={stateModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setStateModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select State</Text>
                <Text style={styles.modalSubtitle}>
                  Choose your delivery state
                </Text>
              </View>

              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => {
                  setStateModalVisible(false);
                  setStateSearch("");
                }}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color={TEXT}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.searchWrapper}>
              <MaterialCommunityIcons
                name="magnify"
                size={21}
                color={MUTED}
              />

              <TextInput
                style={styles.searchInput}
                placeholder="Search state..."
                placeholderTextColor="#9AA49D"
                value={stateSearch}
                onChangeText={setStateSearch}
                autoCorrect={false}
                underlineColorAndroid="transparent"
              />
            </View>

            <FlatList
              data={filteredStates}
              keyExtractor={(item) => item}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="none"
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.stateItem}
                  onPress={() => {
                    updateField("state", item);
                    setStateModalVisible(false);
                    setStateSearch("");
                  }}
                >
                  <Text
                    style={[
                      styles.stateItemText,
                      form.state === item && styles.selectedStateText,
                    ]}
                  >
                    {item}
                  </Text>

                  {form.state === item && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={21}
                      color={PRIMARY}
                    />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  No states found.
                </Text>
              }
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PRIMARY,
  },

  header: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 86,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTextContainer: {
    flex: 1,
    marginLeft: 14,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  headerSubtitle: {
    fontSize: 12,
    color: "#D9EBDD",
    marginTop: 4,
  },

  headerRight: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },

  keyboardContainer: {
    flex: 1,
    backgroundColor: BACKGROUND,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 17,
    paddingTop: 22,
    paddingBottom: 32,
    flexGrow: 1,
  },

  introContainer: {
    marginBottom: 20,
  },

  pageTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: TEXT,
  },

  pageDescription: {
    fontSize: 13,
    color: MUTED,
    marginTop: 6,
    lineHeight: 19,
  },

  sectionCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 17,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: "#EDF0ED",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.035,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },

  sectionIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: "#EAF4ED",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: TEXT,
  },

  sectionSubtitle: {
    fontSize: 12,
    color: MUTED,
    marginTop: 3,
  },

  inputGroup: {
    marginBottom: 17,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#37443B",
    marginBottom: 8,
  },

  inputWrapper: {
    minHeight: 53,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: "#FBFCFB",
    flexDirection: "row",
    alignItems: "center",
  },

  inputIcon: {
    marginLeft: 14,
  },

  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: TEXT,
    paddingHorizontal: 12,
    paddingVertical: 12,
    includeFontPadding: false,
  },

  multilineWrapper: {
    minHeight: 85,
    alignItems: "flex-start",
  },

  multilineInput: {
    minHeight: 82,
    paddingTop: 14,
    textAlignVertical: "top",
  },

  stateValue: {
    flex: 1,
    fontSize: 14,
    color: TEXT,
    paddingHorizontal: 12,
  },

  placeholderText: {
    color: "#A0AAA3",
  },

  locationButton: {
    height: 47,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#C9DFCE",
    backgroundColor: "#F0F7F1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginBottom: 20,
  },

  locationButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: PRIMARY,
  },

  privacyNote: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 5,
    paddingVertical: 10,
    gap: 10,
  },

  privacyText: {
    flex: 1,
    fontSize: 12,
    color: MUTED,
    lineHeight: 18,
  },

  bottomContainer: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 17,
    paddingTop: 13,
  
    borderTopWidth: 1,
    borderTopColor: "#E9EDE9",
  },

  saveButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: PRIMARY,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    gap: 10,
    elevation: 3,
    shadowColor: PRIMARY_DARK,
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },

  saveButtonText: {
    flex: 1,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  disabledButton: {
    opacity: 0.65,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },

  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 25,
    height: "75%",
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: TEXT,
  },

  modalSubtitle: {
    fontSize: 12,
    color: MUTED,
    marginTop: 4,
  },

  modalClose: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: "#F0F3F0",
    alignItems: "center",
    justifyContent: "center",
  },

  searchWrapper: {
    height: 49,
    borderRadius: 12,
    backgroundColor: "#F5F7F5",
    borderWidth: 1,
    borderColor: BORDER,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    marginBottom: 12,
  },

  searchInput: {
    flex: 1,
    marginLeft: 9,
    fontSize: 14,
    color: TEXT,
  },

  stateItem: {
    minHeight: 51,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F2F0",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 5,
  },

  stateItemText: {
    fontSize: 14,
    color: TEXT,
  },

  selectedStateText: {
    color: PRIMARY,
    fontWeight: "700",
  },

  emptyText: {
    textAlign: "center",
    color: MUTED,
    padding: 25,
  },
});
