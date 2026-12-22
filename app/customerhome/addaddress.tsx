import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Modal } from "react-native";

/* ================= API ================= */

const ADD_API =
  "https://api.mamisum.com/api/CustomerProfile/add-address";
const UPDATE_API =
  "https://api.mamisum.com/api/CustomerProfile/update-address";

/* ================= THEME ================= */

const COLORS = {
  primary: "#2E7D32",
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#1B4332",
  textMuted: "#7C9A8E",
  border: "#D4E9DE",
};


  /* 🇮🇳 INDIAN STATES */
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
];



/* ================= SCREEN ================= */

export default function AddAddress() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const isEdit = params.mode === "edit";

  /* ✅ MEMOIZED EDIT ADDRESS (CRITICAL FIX) */
  const editAddress = useMemo(() => {
    if (!params.address) return null;
    try {
      return JSON.parse(params.address as string);
    } catch {
      return null;
    }
  }, [params.address]);

  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState("");

  const [showStateModal, setShowStateModal] = useState(false);
const [stateSearch, setStateSearch] = useState("");

const filteredStates = useMemo(() => {
  if (!stateSearch.trim()) return STATES;

  const query = stateSearch.toLowerCase();

  return STATES
    .filter((s) => s.toLowerCase().includes(query))
    .sort((a, b) => {
      const aStarts = a.toLowerCase().startsWith(query);
      const bStarts = b.toLowerCase().startsWith(query);
      return Number(bStarts) - Number(aStarts);
    });
}, [stateSearch]);


  const [form, setForm] = useState({
    name: "",
    mobileNo: "",
    house: "",
    area: "",
    city: "",
    state: "",
  });

  /* 🔐 LOAD TOKEN */
  useEffect(() => {
    AsyncStorage.getItem("token").then((t) => {
      if (t) setToken(t);
    });
  }, []);

  /* ✏️ PREFILL ONLY ONCE WHEN EDIT MODE */
  useEffect(() => {
  if (isEdit && editAddress) {
    // ✏️ EDIT MODE → PREFILL
    const parts = editAddress.addressLine?.split(",") || [];

    setForm({
      name: editAddress.name ?? "",
      mobileNo: editAddress.mobileNo ?? "",
      house: parts[0]?.trim() ?? "",
      area: parts.slice(1).join(",").trim(),
      city: editAddress.city ?? "",
      state: editAddress.state ?? "",
    });
  } else {
    // ➕ ADD MODE → RESET FORM
    setForm({
      name: "",
      mobileNo: "",
      house: "",
      area: "",
      city: "",
      state: "",
    });
  }
}, [isEdit]); // ✅ ONLY MODE DEPENDENCY

  const update = (key: string, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));



  /* ✅ VALIDATION */
  const validate = () => {
    if (!form.name || !form.mobileNo || !form.house || !form.city || form.state || form.area) {
      Alert.alert("Validation", "Please fill all required fields");
      return false;
    }
    if (form.mobileNo.length !== 10) {
      Alert.alert("Validation", "Invalid mobile number");
      return false;
    }
    if (!token) {
      Alert.alert("Error", "User not authenticated");
      return false;
    }
    return true;
  };

  /* 🚀 SAVE / UPDATE */
  const onSave = async () => {
    if (!validate()) return;
    setLoading(true);

    try {
      const { status } =
        await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied", "Location permission required");
        return;
      }

      const geo = await Location.geocodeAsync(
        `${form.house}, ${form.area}, ${form.city}, ${form.state}`
      );

      const latitude = geo?.[0]?.latitude ?? 0;
      const longitude = geo?.[0]?.longitude ?? 0;

      const payload = isEdit
        ? {
            id: editAddress.id,
            name: form.name.trim(),
            mobileNo: form.mobileNo.trim(),
            addressLine: `${form.house}, ${form.area}`.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            latitude,
            longitude,
            isPrimary: editAddress.isPrimary,
          }
        : {
            name: form.name.trim(),
            mobileNo: form.mobileNo.trim(),
            addressLine: `${form.house}, ${form.area}`.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            latitude,
            longitude,
            isPrimary: true,
          };

      const response = await fetch(
        isEdit ? UPDATE_API : ADD_API,
        {
          method: isEdit ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) throw new Error("Request failed");

      Alert.alert(
        "Success",
        isEdit
          ? "Address updated successfully"
          : "Address added successfully"
      );

    router.push("/customerhome/customerhome")

    } catch (e: any) {
      Alert.alert("Error", e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: COLORS.bg }]}
      edges={["left", "right", "bottom"]}
    >
      <StatusBar translucent style="light" backgroundColor="transparent" />

      {/* HEADER */}
      <View
        style={[
          styles.header,
          { backgroundColor: COLORS.primary, paddingTop: insets.top + 12 },
        ]}
      >
        <TouchableOpacity onPress={() => router.push("/customerhome/customerhome")}>
          <MaterialCommunityIcons name="arrow-left" size={26} color="#fff" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          {isEdit ? "Edit Address" : "Add Address"}
        </Text>

        <View style={{ width: 26 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <Input label="Full Name *" value={form.name} onChange={(v) => update("name", v)} />
          <Input label="Mobile Number *" value={form.mobileNo} keyboard="phone-pad" onChange={(v) => update("mobileNo", v)} />
          <Input label="House / Flat *" value={form.house} onChange={(v) => update("house", v)} />
          <Input label="Area / Street" value={form.area} onChange={(v) => update("area", v)} />
          <Input label="City *" value={form.city} onChange={(v) => update("city", v)} />
        <TouchableOpacity onPress={() => setShowStateModal(true)}>
  <Input
    label="State"
    value={form.state}
    editable={false}
  />
</TouchableOpacity>




          <TouchableOpacity
            style={[styles.btn, { backgroundColor: COLORS.primary }]}
            onPress={onSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>
                {isEdit ? "Update Address" : "Save Address"}
              </Text>
            )}
          </TouchableOpacity>
      {/* 🏳️ STATE SELECT MODAL */}
<Modal visible={showStateModal} transparent animationType="slide">
  <View style={styles.overlay}>
    <View style={styles.stateModal}>

      <Text style={styles.modalTitle}>Select State</Text>

      {/* 🔍 SEARCH */}
      <View style={styles.searchBox}>
        <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textMuted} />
        <TextInput
          placeholder="Search state"
          value={stateSearch}
          onChangeText={setStateSearch}
          style={styles.searchInput}
        />
      </View>

      <ScrollView>
        {filteredStates.map((state) => (
          <TouchableOpacity
            key={state}
            style={styles.stateItem}
            onPress={() => {
              update("state", state);
              setShowStateModal(false);
              setStateSearch("");
            }}
          >
            <Text style={styles.stateText}>{state}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={styles.closeBtn}
        onPress={() => {
          setShowStateModal(false);
          setStateSearch("");
        }}
      >
        <Text style={{ color: COLORS.primary, fontWeight: "600" }}>
          Close
        </Text>
      </TouchableOpacity>

    </View>
  </View>
</Modal>
          
        </ScrollView>
        
      </KeyboardAvoidingView>


    </SafeAreaView>
  );
}

/* ================= INPUT ================= */

function Input({ label, value, onChange, keyboard, editable = true }: any) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        style={styles.input}
        keyboardType={keyboard || "default"}
        editable={editable}   // ✅ FIX
      />
    </View>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "600" },
  container: { padding: 16 },
  inputWrap: { marginBottom: 14 },
  label: { fontSize: 13, color: COLORS.textMuted, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    backgroundColor: COLORS.card,
    color: COLORS.textDark,
  },
  btn: {
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 24,
  },
  btnText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  overlay: {
  flex: 1,
  backgroundColor: "rgba(0,0,0,0.4)",
  justifyContent: "flex-end",
},

stateModal: {
  backgroundColor: "#FFF",
  borderTopLeftRadius: 20,
  borderTopRightRadius: 20,
  padding: 16,
  maxHeight: "70%",
},

modalTitle: {
  fontSize: 18,
  fontWeight: "700",
  marginBottom: 12,
  textAlign: "center",
},

searchBox: {
  flexDirection: "row",
  alignItems: "center",
  backgroundColor: COLORS.bg,
  borderRadius: 10,
  paddingHorizontal: 10,
  height: 44,
  marginBottom: 12,
},

searchInput: {
  flex: 1,
  marginLeft: 8,
},

stateItem: {
  paddingVertical: 14,
  borderBottomWidth: 1,
  borderColor: COLORS.border,
},

stateText: {
  fontSize: 15,
  color: COLORS.textDark,
},

closeBtn: {
  alignItems: "center",
  marginTop: 10,
},

});
