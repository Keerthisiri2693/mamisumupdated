
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  RefreshControl,
  TouchableOpacity,
  BackHandler,
  Platform,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";

/* ================= TYPES ================= */

type Address = {
  id: string;
  name: string;
  mobileNo: string;
  addressLine: string;
  city: string;
  state: string;
  location: number[];
  isPrimary: boolean;
};

type UserProfile = {
  id: string;
  name: string;
  mobileNo: string;
  emailId: string;
  address?: string;
  city?: string;
  state?: string;
  profileImage: string;
  userId: string;
  location?: number[];
  addresses: Address[];
};

/* ================= API ================= */

const API_BASE_URL = "https://api.mamisum.com";

const PROFILE_API =
  `${API_BASE_URL}/api/CustomerProfile/current-userprofile`;

const DELETE_API =
  `${API_BASE_URL}/api/CustomerProfile/remove-address`;

/* ================= COLORS ================= */

const COLORS = {
  primary: "#216B45",
  primaryDark: "#174D32",
  primaryLight: "#E8F4EC",
  background: "#F4F8F5",
  white: "#FFFFFF",
  text: "#202B24",
  secondary: "#78847C",
  border: "#E8EEE9",
  danger: "#D64545",
};

/* ================= SCREEN ================= */

export default function CustomerProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [imageError, setImageError] = useState(false);

  /* ================= LOAD PROFILE ================= */

  const loadProfile = async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        setProfile(null);
        return;
      }

      const res = await fetch(PROFILE_API, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch profile (${res.status})`);
      }

      const data: UserProfile = await res.json();

      console.log("Customer Profile:", data);
      console.log("Profile Image Path:", data.profileImage);

      setProfile(data);
      setImageError(false);
    } catch (error: any) {
      console.log("Profile loading error:", error);

      Alert.alert(
        "Unable to load profile",
        error?.message || "Something went wrong."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  /* ================= FOCUS LOAD ================= */

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  /* ================= BACK HANDLER ================= */

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return;

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          router.replace("/customerhome/customerhome");
          return true;
        }
      );

      return () => subscription.remove();
    }, [router])
  );

  const handleBack = () => {
    router.replace("/customerhome/customerhome");
  };

  /* ================= REFRESH ================= */

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadProfile();
  }, []);

  /* ================= PROFILE IMAGE ================= */

  const getProfileImage = () => {
    const imagePath = profile?.profileImage?.trim();

    if (!imagePath || imageError) {
      return require("../../assets/images/account_icon.jpg");
    }

    // Already a complete image URL
    if (/^https?:\/\//i.test(imagePath)) {
      return { uri: imagePath };
    }

    // Remove starting slash if present
    const cleanPath = imagePath.replace(/^\/+/, "");

    // Convert backend relative path to absolute URL
    const imageUrl = `${API_BASE_URL}/${cleanPath}`;

    console.log("Final Profile Image URL:", imageUrl);

    return { uri: imageUrl };
  };

  /* ================= IMAGE ERROR ================= */

  const handleImageError = (error: any) => {
    console.log(
      "Profile image loading failed:",
      error?.nativeEvent?.error
    );

    setImageError(true);
  };

  /* ================= SELECT ADDRESS ================= */

  const selectAddress = async (addr: Address) => {
    try {
      await AsyncStorage.multiSet([
        ["selectedAddressLine", addr.addressLine],
        ["selectedAddressCity", addr.city],
        ["selectedAddressState", addr.state],
      ]);

      router.replace("/customerhome/customerhome");
    } catch (error) {
      console.log("Address selection error:", error);

      Alert.alert(
        "Error",
        "Unable to select this address."
      );
    }
  };

  /* ================= EDIT ADDRESS ================= */

  const editAddress = (addr: Address) => {
    router.push({
      pathname: "/customerhome/addaddress",
      params: {
        mode: "edit",
        address: JSON.stringify(addr),
      },
    });
  };

  /* ================= ADD ADDRESS ================= */

  const addAddress = () => {
    router.push({
      pathname: "/customerhome/addaddress",
      params: {
        mode: "add",
      },
    });
  };

  /* ================= DELETE CONFIRMATION ================= */

  const confirmDelete = (addressId: string) => {
    Alert.alert(
      "Delete Address",
      "Are you sure you want to delete this address?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteAddress(addressId),
        },
      ]
    );
  };

  /* ================= DELETE ADDRESS ================= */

  const deleteAddress = async (addressId: string) => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert(
          "Session expired",
          "Please log in again."
        );
        return;
      }

      const res = await fetch(
        `${DELETE_API}/${addressId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        }
      );

      if (!res.ok) {
        throw new Error("Failed to delete address");
      }

      Alert.alert(
        "Success",
        "Address deleted successfully."
      );

      loadProfile();
    } catch (error: any) {
      Alert.alert(
        "Error",
        error?.message || "Something went wrong."
      );
    }
  };

  /* ================= LOADING ================= */

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar
          style="light"
          backgroundColor={COLORS.primary}
        />

        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading your profile...
        </Text>
      </SafeAreaView>
    );
  }

  /* ================= PROFILE UNAVAILABLE ================= */

  if (!profile) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <StatusBar style="dark" />

        <MaterialCommunityIcons
          name="account-alert-outline"
          size={55}
          color={COLORS.secondary}
        />

        <Text style={styles.emptyTitle}>
          Profile unavailable
        </Text>

        <Text style={styles.emptyDescription}>
          Please check your login session and try again.
        </Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            loadProfile();
          }}
        >
          <Text style={styles.retryButtonText}>
            Try Again
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  /* ================= MAIN UI ================= */

  return (
    <SafeAreaView
      style={styles.safe}
      edges={["left", "right", "bottom"]}
    >
      <StatusBar
        style="light"
        backgroundColor={COLORS.primary}
      />

      {/* HEADER */}

      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12) + 10,
          },
        ]}
      >
        <TouchableOpacity
          style={styles.headerIcon}
          onPress={handleBack}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={24}
            color={COLORS.white}
          />
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>
            My Profile
          </Text>

          <Text style={styles.headerSubtitle}>
            Manage your personal details
          </Text>
        </View>

        <TouchableOpacity
          style={styles.headerIcon}
          onPress={addAddress}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons
            name="plus"
            size={25}
            color={COLORS.white}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
      >
        {/* PROFILE CARD */}

        <View style={styles.profileCard}>
          <View style={styles.avatarWrapper}>
            <Image
              source={getProfileImage()}
              style={styles.avatar}
              resizeMode="cover"
              onError={handleImageError}
            />

            <View style={styles.verifiedIcon}>
              <MaterialCommunityIcons
                name="check"
                size={13}
                color={COLORS.white}
              />
            </View>
          </View>

          <Text style={styles.profileName}>
            {profile.name || "Customer"}
          </Text>

          <View style={styles.profileInfo}>
            <MaterialCommunityIcons
              name="email-outline"
              size={16}
              color={COLORS.secondary}
            />

            <Text style={styles.profileInfoText}>
              {profile.emailId || "Email not available"}
            </Text>
          </View>

          <View style={styles.profileInfo}>
            <MaterialCommunityIcons
              name="phone-outline"
              size={16}
              color={COLORS.secondary}
            />

            <Text style={styles.profileInfoText}>
              {profile.mobileNo || "Mobile number not available"}
            </Text>
          </View>

          <View style={styles.profileDivider} />

          <View style={styles.profileFooter}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={17}
              color={COLORS.primary}
            />

            <Text style={styles.profileFooterText}>
              Your account information
            </Text>
          </View>
        </View>

        {/* ADDRESS SECTION HEADER */}

        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Saved Addresses
            </Text>

            <Text style={styles.sectionSubtitle}>
              Manage your delivery locations
            </Text>
          </View>

         
        </View>

        {/* ADDRESS LIST */}

        {profile.addresses?.length > 0 ? (
          profile.addresses.map((addr) => (
            <TouchableOpacity
              key={addr.id}
              style={styles.addressCard}
              onPress={() => selectAddress(addr)}
              activeOpacity={0.85}
            >
              <View style={styles.addressTop}>
                <View style={styles.addressTypeIcon}>
                  <MaterialCommunityIcons
                    name="map-marker-outline"
                    size={22}
                    color={COLORS.primary}
                  />
                </View>

                <View style={styles.addressNameContainer}>
                  <Text style={styles.addressName}>
                    {addr.name || "Delivery Address"}
                  </Text>

                  {addr.isPrimary && (
                    <View style={styles.primaryBadge}>
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={12}
                        color={COLORS.primary}
                      />

                      <Text style={styles.primaryText}>
                        PRIMARY
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.addressActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => editAddress(addr)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons
                      name="pencil-outline"
                      size={19}
                      color={COLORS.primary}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      styles.deleteAction,
                    ]}
                    onPress={() => confirmDelete(addr.id)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={19}
                      color={COLORS.danger}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.addressDivider} />

              <Text style={styles.addressLine}>
                {addr.addressLine}
              </Text>

              <View style={styles.addressDetailRow}>
                <MaterialCommunityIcons
                  name="city-variant-outline"
                  size={15}
                  color={COLORS.secondary}
                />

                <Text style={styles.addressDetail}>
                  {addr.city}, {addr.state}
                </Text>
              </View>

              <View style={styles.addressDetailRow}>
                <MaterialCommunityIcons
                  name="phone-outline"
                  size={15}
                  color={COLORS.secondary}
                />

                <Text style={styles.addressDetail}>
                  {addr.mobileNo}
                </Text>
              </View>

              <View style={styles.selectAddressFooter}>
                <Text style={styles.selectAddressText}>
                  Deliver to this address
                </Text>

                <MaterialCommunityIcons
                  name="chevron-right"
                  size={19}
                  color={COLORS.primary}
                />
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyAddressCard}>
            <View style={styles.emptyAddressIcon}>
              <MaterialCommunityIcons
                name="map-marker-off-outline"
                size={35}
                color={COLORS.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              No saved addresses
            </Text>

            <Text style={styles.emptyDescription}>
              Add your delivery address to make ordering easier.
            </Text>

            <TouchableOpacity
              style={styles.emptyAddButton}
              onPress={addAddress}
            >
              <MaterialCommunityIcons
                name="plus"
                size={19}
                color={COLORS.white}
              />

              <Text style={styles.emptyAddButtonText}>
                Add Address
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.bottomSpace} />
      </ScrollView>
    </SafeAreaView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },

  loadingText: {
    marginTop: 12,
    color: COLORS.secondary,
    fontSize: 14,
  },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 17,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },

  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerCenter: {
    flex: 1,
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.white,
  },

  headerSubtitle: {
    color: "#DCECE1",
    fontSize: 11,
    marginTop: 3,
  },

  scrollContent: {
    padding: 17,
    paddingBottom: 35,
  },

  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 21,
    alignItems: "center",
    elevation: 3,
    shadowColor: "#173D27",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    marginBottom: 27,
  },

  avatarWrapper: {
    position: "relative",
    marginBottom: 12,
  },

  avatar: {
    width: 91,
    height: 91,
    borderRadius: 46,
    borderWidth: 4,
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primaryLight,
  },

  verifiedIcon: {
    position: "absolute",
    right: 0,
    bottom: 3,
    width: 23,
    height: 23,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  profileName: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 10,
  },

  profileInfo: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 7,
  },

  profileInfoText: {
    color: COLORS.secondary,
    fontSize: 13,
  },

  profileDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    width: "100%",
    marginTop: 18,
    marginBottom: 13,
  },

  profileFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  profileFooterText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.text,
  },

  sectionSubtitle: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 4,
  },

  addAddressButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
    gap: 4,
  },

  addAddressText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  addressCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: "#173D27",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 7,
  },

  addressTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  addressTypeIcon: {
    width: 41,
    height: 41,
    borderRadius: 13,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  addressNameContainer: {
    flex: 1,
    marginLeft: 11,
  },

  addressName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },

  primaryBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
    marginTop: 5,
    gap: 3,
  },

  primaryText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "800",
  },

  addressActions: {
    flexDirection: "row",
    gap: 7,
  },

  actionButton: {
    width: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },

  deleteAction: {
    backgroundColor: "#FFF0F0",
  },

  addressDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 13,
  },

  addressLine: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 21,
    fontWeight: "500",
    marginBottom: 9,
  },

  addressDetailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 5,
  },

  addressDetail: {
    fontSize: 12,
    color: COLORS.secondary,
  },

  selectAddressFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: 14,
    paddingTop: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  selectAddressText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },

  emptyAddressCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 25,
    alignItems: "center",
    elevation: 2,
  },

  emptyAddressIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: COLORS.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.text,
    marginTop: 10,
  },

  emptyDescription: {
    color: COLORS.secondary,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 7,
    marginBottom: 17,
  },

  emptyAddButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 7,
  },

  emptyAddButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },

  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 18,
  },

  retryButtonText: {
    color: COLORS.white,
    fontWeight: "700",
  },

  bottomSpace: {
    height: 20,
  },
});
