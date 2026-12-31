
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";

import { MaterialCommunityIcons } from "@expo/vector-icons";

import {
  useFocusEffect,
  useRouter,
} from "expo-router";

import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

/* =========================================================
   THEME
========================================================= */

const COLORS = {
  primary: "#128321",
  primaryDark: "#075D19",
  primaryLight: "#EAF6EC",
  bg: "#F5F8F5",
  card: "#FFFFFF",
  textDark: "#172B1D",
  textMuted: "#7B897E",
  border: "#E4EBE5",
  inputBg: "#FAFCFA",
};

const API_BASE_URL = "https://api.mamisum.com";

/* =========================================================
   COMPONENT
========================================================= */

export default function CustomerProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isMounted = useRef(true);

  /* STATES */

  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [pickedImage, setPickedImage] = useState<any>(null);

  const [isUpdate, setIsUpdate] = useState(false);

  /* =========================================================
     SAFE UNMOUNT
  ========================================================= */

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  /* =========================================================
     INITIAL LOAD
  ========================================================= */

  useEffect(() => {
    const initializeScreen = async () => {
      await loadLocationData();
      await loadSession();
    };

    initializeScreen();
  }, []);

  /* =========================================================
     BACK BUTTON
  ========================================================= */

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const onBackPress = () => {
        router.replace("/customerhome/customersettings");
        return true;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress
      );

      return () => subscription.remove();
    }, [router])
  );

  /* =========================================================
     LOAD LOCATION
  ========================================================= */

  const loadLocationData = async () => {
    try {
      const values = await AsyncStorage.multiGet([
        "address",
        "city",
        "state",
        "latitude",
        "longitude",
      ]);

      const savedAddress = values[0][1] || "";
      const savedCity = values[1][1] || "";
      const savedState = values[2][1] || "";

      const savedLatitude = values[3][1];
      const savedLongitude = values[4][1];

      const latitudeValue =
        savedLatitude !== null ? Number(savedLatitude) : null;

      const longitudeValue =
        savedLongitude !== null ? Number(savedLongitude) : null;

      setAddress(savedAddress);
      setCity(savedCity);
      setState(savedState);

      setLatitude(
        latitudeValue !== null && !Number.isNaN(latitudeValue)
          ? latitudeValue
          : null
      );

      setLongitude(
        longitudeValue !== null && !Number.isNaN(longitudeValue)
          ? longitudeValue
          : null
      );
    } catch (error) {
      console.log("LOAD LOCATION ERROR:", error);
    }
  };

  /* =========================================================
     LOAD SESSION
  ========================================================= */

  const loadSession = async () => {
    try {
      const storedToken = await AsyncStorage.getItem("token");

      if (!storedToken) {
        Alert.alert(
          "Session expired",
          "Please login again",
          [
            {
              text: "OK",
              onPress: () => router.replace("/common/login"),
            },
          ],
          { cancelable: false }
        );

        if (isMounted.current) setLoading(false);
        return;
      }

      setToken(storedToken);
      await getProfile(storedToken);
    } catch (error) {
      console.log("LOAD SESSION ERROR:", error);

      Alert.alert("Error", "Failed to load session");

      if (isMounted.current) setLoading(false);
    }
  };

  /* =========================================================
     GET PROFILE
  ========================================================= */

  const getProfile = async (authToken: string) => {
    try {
      setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${authToken}`,
            Accept: "application/json",
          },
        }
      );

      const responseText = await res.text();

      console.log("GET PROFILE STATUS:", res.status);
      console.log("GET PROFILE RESPONSE:", responseText);

      if (!res.ok) {
        setIsUpdate(false);
        return;
      }

      let profile: any;

      try {
        profile = responseText ? JSON.parse(responseText) : null;
      } catch (error) {
        console.log("PROFILE JSON ERROR:", error);
        setIsUpdate(false);
        return;
      }

      if (!profile) {
        setIsUpdate(false);
        return;
      }

      setName(profile.name ?? profile.Name ?? "");
      setEmail(profile.emailId ?? profile.EmailId ?? "");
      setPhone(profile.mobileNo ?? profile.MobileNo ?? "");

      const apiAddress = profile.address ?? profile.Address;
      const apiCity = profile.city ?? profile.City;
      const apiState = profile.state ?? profile.State;

      const apiLatitude = profile.latitude ?? profile.Latitude;
      const apiLongitude = profile.longitude ?? profile.Longitude;

      if (
        apiAddress !== undefined &&
        apiAddress !== null &&
        String(apiAddress).trim() !== ""
      ) {
        setAddress(String(apiAddress));
      }

      if (
        apiCity !== undefined &&
        apiCity !== null &&
        String(apiCity).trim() !== ""
      ) {
        setCity(String(apiCity));
      }

      if (
        apiState !== undefined &&
        apiState !== null &&
        String(apiState).trim() !== ""
      ) {
        setState(String(apiState));
      }

      if (
        apiLatitude !== undefined &&
        apiLatitude !== null &&
        !Number.isNaN(Number(apiLatitude))
      ) {
        setLatitude(Number(apiLatitude));
      }

      if (
        apiLongitude !== undefined &&
        apiLongitude !== null &&
        !Number.isNaN(Number(apiLongitude))
      ) {
        setLongitude(Number(apiLongitude));
      }

      const image =
        profile.profileImage ??
        profile.ProfileImage ??
        profile.imageUrl ??
        profile.ImageUrl ??
        null;

      setProfileImage(image);
      setIsUpdate(true);
    } catch (error) {
      console.log("GET PROFILE ERROR:", error);

      Alert.alert("Error", "Failed to load profile");
      setIsUpdate(false);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  /* =========================================================
     PICK PROFILE IMAGE
  ========================================================= */

  const pickImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission required",
          "Please allow gallery access"
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
      });

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];

      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 1024 } }],
        {
          compress: 0.7,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      setPickedImage({
        ...asset,
        uri: manipulated.uri,
        fileName: asset.fileName || `profile_${Date.now()}.jpg`,
        mimeType: "image/jpeg",
      });

      setProfileImage(manipulated.uri);
    } catch (error) {
      console.log("PICK IMAGE ERROR:", error);
      Alert.alert("Error", "Failed to select image");
    }
  };

  /* =========================================================
     PROFILE IMAGE SOURCE
  ========================================================= */

  const getProfileImageSource = () => {
    if (!profileImage || profileImage.trim() === "") {
      return require("../../assets/images/account_icon.jpg");
    }

    if (
      profileImage.startsWith("file://") ||
      profileImage.startsWith("content://") ||
      profileImage.startsWith("http")
    ) {
      return { uri: profileImage };
    }

    return {
      uri: API_BASE_URL + profileImage,
    };
  };

  /* =========================================================
     SAVE / UPDATE PROFILE
  ========================================================= */

  const saveProfile = async () => {
    if (!name.trim()) {
      Alert.alert("Validation", "Please enter your name");
      return;
    }

    if (!email.trim()) {
      Alert.alert("Validation", "Please enter your email");
      return;
    }

    if (!phone.trim()) {
      Alert.alert("Validation", "Please enter your mobile number");
      return;
    }

    if (!address.trim()) {
      Alert.alert("Validation", "Please enter your address");
      return;
    }

    if (!city.trim()) {
      Alert.alert("Validation", "Please enter your city");
      return;
    }

    if (!state.trim()) {
      Alert.alert("Validation", "Please enter your state");
      return;
    }

    if (!token) {
      Alert.alert("Session expired", "Please login again");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();

      formData.append("Name", name.trim());
      formData.append("MobileNo", phone.trim());
      formData.append("EmailId", email.trim());
      formData.append("Address", address.trim());
      formData.append("City", city.trim());
      formData.append("State", state.trim());
      formData.append("Latitude", String(latitude ?? 0));
      formData.append("Longitude", String(longitude ?? 0));

      if (pickedImage?.uri) {
        formData.append(
          "ImageFile",
          {
            uri: pickedImage.uri,
            name: pickedImage.fileName || `profile_${Date.now()}.jpg`,
            type: pickedImage.mimeType || "image/jpeg",
          } as any
        );
      }

      const url = isUpdate
        ? `${API_BASE_URL}/api/CustomerProfile/update-userprofile`
        : `${API_BASE_URL}/api/CustomerProfile/create-userprofile`;

      const method = isUpdate ? "PUT" : "POST";

      console.log("PROFILE URL:", url);
      console.log("PROFILE METHOD:", method);

      console.log("PROFILE DATA:", {
        Name: name.trim(),
        MobileNo: phone.trim(),
        EmailId: email.trim(),
        Address: address.trim(),
        City: city.trim(),
        State: state.trim(),
        Latitude: latitude ?? 0,
        Longitude: longitude ?? 0,
        HasNewImage: !!pickedImage?.uri,
      });

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: formData,
      });

      const responseText = await res.text();

      console.log("PROFILE STATUS:", res.status);
      console.log("PROFILE RESPONSE:", responseText);

      if (!res.ok) {
        let errorMessage = "Failed to save profile";

        try {
          const errorData = responseText
            ? JSON.parse(responseText)
            : {};

          if (errorData?.errors) {
            errorMessage = Object.entries(errorData.errors)
              .map(([field, messages]: any) => {
                return `${field}: ${
                  Array.isArray(messages)
                    ? messages.join(", ")
                    : String(messages)
                }`;
              })
              .join("\n");
          } else if (errorData?.message) {
            errorMessage = errorData.message;
          } else if (errorData?.title) {
            errorMessage = errorData.title;
          }
        } catch {
          errorMessage = responseText || "Failed to save profile";
        }

        throw new Error(errorMessage);
      }

      Alert.alert(
        "Success",
        isUpdate
          ? "Profile updated successfully"
          : "Profile created successfully",
        [
          {
            text: "OK",
            onPress: () =>
              router.replace("/customerhome/customersettings"),
          },
        ],
        { cancelable: false }
      );
    } catch (error: any) {
      console.log("SAVE PROFILE ERROR:", error);

      Alert.alert(
        "Error",
        error?.message || "Failed to save profile"
      );
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  /* =========================================================
     REUSABLE INPUT
  ========================================================= */

  const renderInput = (
    label: string,
    placeholder: string,
    value: string,
    onChangeText: (value: string) => void,
    icon: keyof typeof MaterialCommunityIcons.glyphMap,
    options?: {
      keyboardType?: any;
      multiline?: boolean;
      maxLength?: number;
      autoCapitalize?: any;
    }
  ) => {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>

        <View
          style={[
            styles.inputContainer,
            options?.multiline && styles.multilineContainer,
          ]}
        >
          <MaterialCommunityIcons
            name={icon}
            size={21}
            color={COLORS.primary}
            style={[
              styles.inputIcon,
              options?.multiline && styles.multilineIcon,
            ]}
          />

          <TextInput
            style={[
              styles.input,
              options?.multiline && styles.addressInput,
            ]}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor="#A0AAA4"
            keyboardType={options?.keyboardType || "default"}
            multiline={options?.multiline || false}
            maxLength={options?.maxLength}
            autoCapitalize={options?.autoCapitalize || "sentences"}
            textAlignVertical={
              options?.multiline ? "top" : "center"
            }
          />
        </View>
      </View>
    );
  };

  /* =========================================================
     UI
  ========================================================= */

  return (
    <View style={styles.container}>
      <StatusBar
        style="light"
        backgroundColor={COLORS.primaryDark}
      />

      {/* GREEN HEADER */}

      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 12 },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() =>
            router.replace("/customerhome/customersettings")
          }
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>
            Manage your personal information
          </Text>
        </View>

        <View style={styles.headerBadge}>
          <MaterialCommunityIcons
            name="account-circle-outline"
            size={25}
            color="#FFFFFF"
          />
        </View>
      </View>

      {/* MAIN CONTENT */}

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets
        >
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator
                size="large"
                color={COLORS.primary}
              />
              <Text style={styles.loadingText}>
                Loading your profile...
              </Text>
            </View>
          ) : (
            <>
              {/* PROFILE CARD */}

              <View style={styles.profileCard}>
                <View style={styles.avatarWrapper}>
                  <Image
                    source={getProfileImageSource()}
                    style={styles.avatar}
                  />

                  <TouchableOpacity
                    style={styles.cameraButton}
                    onPress={pickImage}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons
                      name="camera"
                      size={18}
                      color="#FFFFFF"
                    />
                  </TouchableOpacity>
                </View>

                <Text style={styles.profileName}>
                  {name.trim() || "Your Name"}
                </Text>

                <Text style={styles.profileEmail}>
                  {email.trim() || "Add your email address"}
                </Text>

                <TouchableOpacity
                  style={styles.changePhotoButton}
                  onPress={pickImage}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="image-edit-outline"
                    size={16}
                    color={COLORS.primary}
                  />
                  <Text style={styles.changePhotoText}>
                    Change Profile Photo
                  </Text>
                </TouchableOpacity>
              </View>

              {/* PERSONAL INFORMATION */}

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <MaterialCommunityIcons
                      name="account-outline"
                      size={22}
                      color={COLORS.primary}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>
                      Personal Information
                    </Text>
                    <Text style={styles.sectionSubtitle}>
                      Your contact details
                    </Text>
                  </View>
                </View>

                {renderInput(
                  "Full Name",
                  "Enter your full name",
                  name,
                  setName,
                  "account-outline"
                )}

                {renderInput(
                  "Email Address",
                  "Enter your email address",
                  email,
                  setEmail,
                  "email-outline",
                  {
                    keyboardType: "email-address",
                    autoCapitalize: "none",
                  }
                )}

                {renderInput(
                  "Mobile Number",
                  "Enter your mobile number",
                  phone,
                  setPhone,
                  "phone-outline",
                  {
                    keyboardType: "phone-pad",
                    maxLength: 10,
                  }
                )}
              </View>

              {/* ADDRESS INFORMATION */}

              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIcon}>
                    <MaterialCommunityIcons
                      name="map-marker-outline"
                      size={22}
                      color={COLORS.primary}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>
                      Address Information
                    </Text>
                    <Text style={styles.sectionSubtitle}>
                      Your delivery location
                    </Text>
                  </View>
                </View>

                {renderInput(
                  "Address",
                  "Enter your complete address",
                  address,
                  setAddress,
                  "home-outline",
                  { multiline: true }
                )}

                {renderInput(
                  "City",
                  "Enter your city",
                  city,
                  setCity,
                  "city-variant-outline"
                )}

                {renderInput(
                  "State",
                  "Enter your state",
                  state,
                  setState,
                  "map-outline"
                )}

                <View style={styles.locationInfo}>
                  <MaterialCommunityIcons
                    name="shield-check-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                  <Text style={styles.locationInfoText}>
                    Your address details are used to provide
                    a smooth delivery experience.
                  </Text>
                </View>
              </View>

              {/* SAVE BUTTON */}

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  loading && styles.disabledButton,
                ]}
                onPress={saveProfile}
                activeOpacity={0.85}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialCommunityIcons
                      name="check-circle-outline"
                      size={21}
                      color="#FFFFFF"
                    />

                    <Text style={styles.saveButtonText}>
                      {isUpdate
                        ? "Update Profile"
                        : "Save Profile"}
                    </Text>

                    <MaterialCommunityIcons
                      name="arrow-right"
                      size={21}
                      color="#FFFFFF"
                    />
                  </>
                )}
              </TouchableOpacity>

              <Text style={styles.footerText}>
                Your profile information is securely managed.
              </Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  /* HEADER */

  header: {
    backgroundColor: COLORS.primary,
    width: "100%",
    minHeight: 105,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 17,
  },

  backButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerText: {
    flex: 1,
    marginLeft: 14,
  },

  headerTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: 0.2,
  },

  headerSubtitle: {
    color: "#D8F0DD",
    fontSize: 12,
    marginTop: 4,
  },

  headerBadge: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  scrollContent: {
    paddingHorizontal: 17,
    paddingTop: 20,
    paddingBottom: 35,
  },

  /* LOADING */

  loaderContainer: {
    flex: 1,
    minHeight: 400,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    marginTop: 13,
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "500",
  },

  /* PROFILE CARD */

  profileCard: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    paddingVertical: 24,
    paddingHorizontal: 18,
    alignItems: "center",
    marginBottom: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.035,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
  },

  avatarWrapper: {
    position: "relative",
    marginBottom: 13,
  },

  avatar: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: COLORS.primaryLight,
    borderWidth: 4,
    borderColor: "#E4F2E7",
  },

  cameraButton: {
    position: "absolute",
    right: 1,
    bottom: 3,
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  profileName: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.textDark,
    textAlign: "center",
  },

  profileEmail: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 5,
  },

  changePhotoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 15,
  },

  changePhotoText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: "700",
  },

  /* SECTION CARD */

  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 19,
    padding: 17,
    marginBottom: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.025,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 21,
  },

  sectionIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textDark,
  },

  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },

  /* INPUTS */

  field: {
    marginBottom: 17,
  },

  label: {
    fontSize: 13,
    color: COLORS.textDark,
    marginBottom: 8,
    fontWeight: "700",
  },

  inputContainer: {
    minHeight: 53,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 13,
    backgroundColor: COLORS.inputBg,
    flexDirection: "row",
    alignItems: "center",
  },

  inputIcon: {
    marginLeft: 14,
  },

  input: {
    flex: 1,
    minHeight: 51,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textDark,
  },

  multilineContainer: {
    minHeight: 100,
    alignItems: "flex-start",
  },

  multilineIcon: {
    marginTop: 15,
  },

  addressInput: {
    minHeight: 98,
    paddingTop: 14,
    textAlignVertical: "top",
  },

  /* ADDRESS INFO */

  locationInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primaryLight,
    borderRadius: 12,
    padding: 12,
    gap: 9,
    marginTop: 1,
  },

  locationInfoText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 17,
    color: COLORS.textMuted,
  },

  /* SAVE BUTTON */

  saveButton: {
    minHeight: 55,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    gap: 11,
    marginTop: 3,
    elevation: 3,
    shadowColor: COLORS.primaryDark,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },

  saveButtonText: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  disabledButton: {
    opacity: 0.65,
  },

  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 14,
    marginBottom: 8,
  },
});
