import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as ImageManipulator from "expo-image-manipulator";
import { BackHandler, Platform } from "react-native";
import { useFocusEffect } from "expo-router";

/* 🌿 THEME */
const COLORS = {
  primary: "#128321",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D1E7DD",
};

const API_BASE_URL = "https://api.mamisum.com";

export default function CustomerProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isMounted = useRef(true);

  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [pickedImage, setPickedImage] = useState<any>(null);
  const [oldProfileImage, setOldProfileImage] = useState<string | null>(null);

  const [isUpdate, setIsUpdate] = useState(false);

  /* ================= SAFE UNMOUNT ================= */
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  /* ================= LOAD SESSION ================= */
  useEffect(() => {
    loadSession();
  }, []);

  /* ================= ANDROID BACK HANDLER ================= */
useFocusEffect(
  React.useCallback(() => {
    if (Platform.OS !== "android") return;

    const onBackPress = () => {
      router.replace("/customerhome/customersettings");
      return true; // ⛔ block default back behavior
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress
    );

    return () => subscription.remove();
  }, [])
);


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
              onPress: () =>
                router.replace("/customerhome/customersettings"),
            },
          ],
          { cancelable: false }
        );
        return;
      }

      setToken(storedToken);
      getProfile(storedToken);
    } catch {
      Alert.alert("Error", "Failed to load session");
      if (isMounted.current) setLoading(false);
    }
  };

  /* ================= GET PROFILE ================= */
  const getProfile = async (authToken: string) => {
    try {
      setLoading(true);

      const res = await fetch(
        `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );

      if (!res.ok) {
        setIsUpdate(false);
        return;
      }

      const profile = await res.json();

      if (!profile?.name || profile.name.trim() === "") {
        setIsUpdate(false);
        Alert.alert("Info", "Please complete your profile.");
        return;
      }

      setName(profile.name);
      setEmail(profile.emailId);
      setPhone(profile.mobileNo);
      setProfileImage(profile.profileImage);
      setOldProfileImage(profile.profileImage);
      setIsUpdate(true);
    } catch {
      Alert.alert("Error", "Failed to load profile");
      setIsUpdate(false);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  /* ================= PICK IMAGE ================= */
  const pickImage = async () => {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission required", "Allow gallery access");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });

    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];

    const manipulated = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 1024 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );

    setPickedImage({ ...asset, uri: manipulated.uri });
    setProfileImage(manipulated.uri);
  };

  /* ================= IMAGE SOURCE ================= */
  const getProfileImageSource = () => {
    if (!profileImage || profileImage.trim() === "") {
      return require("../../assets/images/account_icon.jpg");
    }
    if (profileImage.startsWith("file://")) return { uri: profileImage };
    if (profileImage.startsWith("http")) return { uri: profileImage };
    return { uri: API_BASE_URL + profileImage };
  };

  /* ================= SAVE / UPDATE ================= */
  const saveProfile = async () => {
    if (!name || !email || !phone) {
      Alert.alert("Validation", "All fields are required");
      return;
    }

    if (!token) {
      Alert.alert("Session expired", "Please login again");
      return;
    }

    const formData = new FormData();
    formData.append("Name", name);
    formData.append("MobileNo", phone);
    formData.append("EmailId", email);

    if (pickedImage) {
      formData.append("ImageFile", {
        uri: pickedImage.uri,
        name: "profile.jpg",
        type: "image/jpeg",
      } as any);
    } else if (isUpdate && oldProfileImage) {
      formData.append("ImageUrl", oldProfileImage);
    }

    const url = isUpdate
      ? `${API_BASE_URL}/api/CustomerProfile/update-userprofile`
      : `${API_BASE_URL}/api/CustomerProfile/create-userprofile`;

    const method = isUpdate ? "PUT" : "POST";

    try {
      setLoading(true);

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
        },
        body: formData,
      });

      if (res.status === 404) {
        Alert.alert(
          "No Changes",
          "No changes occurred in your profile.",
          [
            {
              text: "OK",
              onPress: () =>
                router.replace("/customerhome/customersettings"),
            },
          ]
        );
        return;
      }

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText);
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
      Alert.alert("Error", error.message || "Failed to save profile");
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  /* ================= UI ================= */
  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={COLORS.primary} />

      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <TouchableOpacity onPress={() =>  router.replace("/customerhome/customersettings") }>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={{ width: 26 }} />
      </View>

    <View style={styles.content}>
  {loading ? (
    <ActivityIndicator size="large" color={COLORS.primary} />
  ) : (
    <>
      <TouchableOpacity style={styles.avatarBox} onPress={pickImage}>
        <Image source={getProfileImageSource()} style={styles.avatar} />
        <Text style={styles.changePhoto}>Change Photo</Text>
      </TouchableOpacity>

      <View style={styles.form}>

        {/* Name */}
        <View style={styles.field}>
          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter your name"
          />
        </View>

        {/* Email */}
        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email"
            keyboardType="email-address"
          />
        </View>

        {/* Phone */}
        <View style={styles.field}>
          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Enter your phone number"
            keyboardType="phone-pad"
          />
        </View>

      </View>

      <TouchableOpacity style={styles.button} onPress={saveProfile}>
        <Text style={styles.buttonText}>
          {isUpdate ? "Update Profile" : "Save Profile"}
        </Text>
      </TouchableOpacity>
    </>
  )}
</View>

    </View>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    width: "100%",
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#FFFFFF" },
  content: { flex: 1, paddingHorizontal: 16 },
  avatarBox: { alignItems: "center", marginTop: 24 },
  avatar: { width: 110, height: 110, borderRadius: 55 },
  changePhoto: { marginTop: 8, color: COLORS.primary, fontWeight: "600" },
  form: { marginTop: 24 },

  button: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  buttonText: { color: "#FFF", fontSize: 16, fontWeight: "700" },

  field: {
  marginBottom: 16,
},

label: {
  fontSize: 14,
  color: '#666',
  marginBottom: 6,
  fontWeight: '500',
},

input: {
  height: 48,
  borderWidth: 1,
  borderColor: '#ddd',
  borderRadius: 10,
  paddingHorizontal: 14,
  fontSize: 16,
  backgroundColor: '#fff',
},

});
