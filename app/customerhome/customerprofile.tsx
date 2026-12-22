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
  bg: "#F3FAF6",
  card: "#FFFFFF",
  textDark: "#0F2A1D",
  textMuted: "#6B8F7A",
  border: "#D1E7DD",
};


const API_BASE_URL = "https://api.mamisum.com";


/* =========================================================
   COMPONENT
========================================================= */

export default function CustomerProfile() {

  const router = useRouter();

  const insets = useSafeAreaInsets();

  const isMounted = useRef(true);


  /* =========================================================
     STATES
  ========================================================= */

  const [loading, setLoading] = useState(true);

  const [token, setToken] =
    useState<string | null>(null);


  // PROFILE DETAILS

  const [name, setName] = useState("");

  const [email, setEmail] = useState("");

  const [phone, setPhone] = useState("");


  // LOCATION DETAILS

  const [address, setAddress] = useState("");

  const [city, setCity] = useState("");

  const [state, setState] = useState("");

  const [latitude, setLatitude] =
    useState<number | null>(null);

  const [longitude, setLongitude] =
    useState<number | null>(null);


  // IMAGE

  const [profileImage, setProfileImage] =
    useState<string | null>(null);

  const [pickedImage, setPickedImage] =
    useState<any>(null);


  // CREATE / UPDATE

  const [isUpdate, setIsUpdate] =
    useState(false);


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
     ANDROID BACK BUTTON
  ========================================================= */

  useFocusEffect(

    useCallback(() => {

      if (Platform.OS !== "android") {

        return;

      }


      const onBackPress = () => {

        router.replace(
          "/customerhome/customersettings"
        );

        return true;

      };


      const subscription =
        BackHandler.addEventListener(
          "hardwareBackPress",
          onBackPress
        );


      return () => {

        subscription.remove();

      };

    }, [router])

  );


  /* =========================================================
     LOAD LOCATION FROM ASYNC STORAGE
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


      const savedAddress =
        values[0][1] || "";

      const savedCity =
        values[1][1] || "";

      const savedState =
        values[2][1] || "";

      const savedLatitude =
        values[3][1];

      const savedLongitude =
        values[4][1];


      const latitudeValue =
        savedLatitude !== null
          ? Number(savedLatitude)
          : null;


      const longitudeValue =
        savedLongitude !== null
          ? Number(savedLongitude)
          : null;


      setAddress(savedAddress);

      setCity(savedCity);

      setState(savedState);


      setLatitude(

        latitudeValue !== null &&
        !Number.isNaN(latitudeValue)

          ? latitudeValue

          : null

      );


      setLongitude(

        longitudeValue !== null &&
        !Number.isNaN(longitudeValue)

          ? longitudeValue

          : null

      );


      console.log(

        "LOCATION LOADED:",

        {

          address: savedAddress,

          city: savedCity,

          state: savedState,

          latitude: latitudeValue,

          longitude: longitudeValue,

        }

      );


    } catch (error) {

      console.log(

        "LOAD LOCATION ERROR:",

        error

      );

    }

  };


  /* =========================================================
     LOAD SESSION
  ========================================================= */

  const loadSession = async () => {

    try {

      const storedToken =
        await AsyncStorage.getItem("token");


      if (!storedToken) {

        Alert.alert(

          "Session expired",

          "Please login again",

          [

            {

              text: "OK",

              onPress: () =>

                router.replace(
                  "/common/login"
                ),

            },

          ],

          {

            cancelable: false,

          }

        );


        if (isMounted.current) {

          setLoading(false);

        }


        return;

      }


      setToken(storedToken);


      await getProfile(storedToken);


    } catch (error) {

      console.log(

        "LOAD SESSION ERROR:",

        error

      );


      Alert.alert(

        "Error",

        "Failed to load session"

      );


      if (isMounted.current) {

        setLoading(false);

      }

    }

  };


  /* =========================================================
     GET CURRENT PROFILE
  ========================================================= */

  const getProfile = async (
    authToken: string
  ) => {

    try {

      setLoading(true);


      const res = await fetch(

        `${API_BASE_URL}/api/CustomerProfile/current-userprofile`,

        {

          method: "GET",

          headers: {

            Authorization:
              `Bearer ${authToken}`,

            Accept:
              "application/json",

          },

        }

      );


      const responseText =
        await res.text();


      console.log(

        "GET PROFILE STATUS:",

        res.status

      );


      console.log(

        "GET PROFILE RESPONSE:",

        responseText

      );


      /* =============================================
         PROFILE DOES NOT EXIST
      ============================================= */

      if (!res.ok) {

        setIsUpdate(false);

        return;

      }


      let profile: any;


      try {

        profile =
          responseText
            ? JSON.parse(responseText)
            : null;

      } catch (error) {

        console.log(

          "PROFILE JSON ERROR:",

          error

        );


        setIsUpdate(false);

        return;

      }


      if (!profile) {

        setIsUpdate(false);

        return;

      }


      /* =============================================
         SET PROFILE VALUES
      ============================================= */

      setName(
        profile.name ??
        profile.Name ??
        ""
      );


      setEmail(
        profile.emailId ??
        profile.EmailId ??
        ""
      );


      setPhone(
        profile.mobileNo ??
        profile.MobileNo ??
        ""
      );


      /* =============================================
         IMPORTANT

         Only overwrite location values when API
         actually contains those values.

         Otherwise keep AsyncStorage location.
      ============================================= */

      const apiAddress =
        profile.address ??
        profile.Address;


      const apiCity =
        profile.city ??
        profile.City;


      const apiState =
        profile.state ??
        profile.State;


      const apiLatitude =
        profile.latitude ??
        profile.Latitude;


      const apiLongitude =
        profile.longitude ??
        profile.Longitude;


      if (
        apiAddress !== undefined &&
        apiAddress !== null &&
        String(apiAddress).trim() !== ""
      ) {

        setAddress(
          String(apiAddress)
        );

      }


      if (
        apiCity !== undefined &&
        apiCity !== null &&
        String(apiCity).trim() !== ""
      ) {

        setCity(
          String(apiCity)
        );

      }


      if (
        apiState !== undefined &&
        apiState !== null &&
        String(apiState).trim() !== ""
      ) {

        setState(
          String(apiState)
        );

      }


      if (
        apiLatitude !== undefined &&
        apiLatitude !== null &&
        !Number.isNaN(
          Number(apiLatitude)
        )
      ) {

        setLatitude(
          Number(apiLatitude)
        );

      }


      if (
        apiLongitude !== undefined &&
        apiLongitude !== null &&
        !Number.isNaN(
          Number(apiLongitude)
        )
      ) {

        setLongitude(
          Number(apiLongitude)
        );

      }


      /* =============================================
         PROFILE IMAGE
      ============================================= */

      const image =

        profile.profileImage ??

        profile.ProfileImage ??

        profile.imageUrl ??

        profile.ImageUrl ??

        null;


      setProfileImage(image);


      /* =============================================
         UPDATE MODE
      ============================================= */

      setIsUpdate(true);


    } catch (error) {

      console.log(

        "GET PROFILE ERROR:",

        error

      );


      Alert.alert(

        "Error",

        "Failed to load profile"

      );


      setIsUpdate(false);


    } finally {

      if (isMounted.current) {

        setLoading(false);

      }

    }

  };


  /* =========================================================
     PICK IMAGE
  ========================================================= */

  const pickImage = async () => {

    try {

      const permission =

        await ImagePicker
          .requestMediaLibraryPermissionsAsync();


      if (!permission.granted) {

        Alert.alert(

          "Permission required",

          "Please allow gallery access"

        );

        return;

      }


      const result =

        await ImagePicker
          .launchImageLibraryAsync({

            mediaTypes:
              ImagePicker.MediaTypeOptions.Images,

            allowsEditing: true,

            quality: 1,

          });


      if (

        result.canceled ||

        !result.assets?.length

      ) {

        return;

      }


      const asset =
        result.assets[0];


      const manipulated =

        await ImageManipulator
          .manipulateAsync(

            asset.uri,

            [

              {

                resize: {

                  width: 1024,

                },

              },

            ],

            {

              compress: 0.7,

              format:
                ImageManipulator
                  .SaveFormat
                  .JPEG,

            }

          );


      setPickedImage({

        ...asset,

        uri:
          manipulated.uri,

        fileName:
          asset.fileName ||
          `profile_${Date.now()}.jpg`,

        mimeType:
          "image/jpeg",

      });


      setProfileImage(
        manipulated.uri
      );


    } catch (error) {

      console.log(

        "PICK IMAGE ERROR:",

        error

      );


      Alert.alert(

        "Error",

        "Failed to select image"

      );

    }

  };


  /* =========================================================
     GET PROFILE IMAGE SOURCE
  ========================================================= */

  const getProfileImageSource = () => {

    if (

      !profileImage ||

      profileImage.trim() === ""

    ) {

      return require(
        "../../assets/images/account_icon.jpg"
      );

    }


    if (

      profileImage.startsWith("file://") ||

      profileImage.startsWith("content://")

    ) {

      return {

        uri: profileImage,

      };

    }


    if (

      profileImage.startsWith("http")

    ) {

      return {

        uri: profileImage,

      };

    }


    return {

      uri:
        API_BASE_URL +
        profileImage,

    };

  };


  /* =========================================================
     SAVE / UPDATE PROFILE
  ========================================================= */

  const saveProfile = async () => {

    /* =============================================
       VALIDATION
    ============================================= */

    if (!name.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your name"

      );

      return;

    }


    if (!email.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your email"

      );

      return;

    }


    if (!phone.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your mobile number"

      );

      return;

    }


    if (!address.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your address"

      );

      return;

    }


    if (!city.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your city"

      );

      return;

    }


    if (!state.trim()) {

      Alert.alert(

        "Validation",

        "Please enter your state"

      );

      return;

    }


    if (!token) {

      Alert.alert(

        "Session expired",

        "Please login again"

      );

      return;

    }


    try {

      setLoading(true);


      /* =============================================
         CREATE FORM DATA
      ============================================= */

      const formData =
        new FormData();


      formData.append(

        "Name",

        name.trim()

      );


      formData.append(

        "MobileNo",

        phone.trim()

      );


      formData.append(

        "EmailId",

        email.trim()

      );


      /* =============================================
         FIXED

         Previously you were sending:

         Address: ""
         City: ""
         State: ""

         Now actual TextInput values are sent.
      ============================================= */

      formData.append(

        "Address",

        address.trim()

      );


      formData.append(

        "City",

        city.trim()

      );


      formData.append(

        "State",

        state.trim()

      );


      formData.append(

        "Latitude",

        String(latitude ?? 0)

      );


      formData.append(

        "Longitude",

        String(longitude ?? 0)

      );


      /* =============================================
         IMAGE
      ============================================= */

      if (pickedImage?.uri) {

        formData.append(

          "ImageFile",

          {

            uri:
              pickedImage.uri,

            name:
              pickedImage.fileName ||
              `profile_${Date.now()}.jpg`,

            type:
              pickedImage.mimeType ||
              "image/jpeg",

          } as any

        );

      }


      /* =============================================
         API URL AND METHOD
      ============================================= */

      const url = isUpdate

        ? `${API_BASE_URL}/api/CustomerProfile/update-userprofile`

        : `${API_BASE_URL}/api/CustomerProfile/create-userprofile`;


      const method = isUpdate

        ? "PUT"

        : "POST";


      /* =============================================
         DEBUG
      ============================================= */

      console.log(

        "PROFILE URL:",

        url

      );


      console.log(

        "PROFILE METHOD:",

        method

      );


      console.log(

        "PROFILE DATA:",

        {

          Name:
            name.trim(),

          MobileNo:
            phone.trim(),

          EmailId:
            email.trim(),

          Address:
            address.trim(),

          City:
            city.trim(),

          State:
            state.trim(),

          Latitude:
            latitude ?? 0,

          Longitude:
            longitude ?? 0,

          HasNewImage:
            !!pickedImage?.uri,

        }

      );


      /* =============================================
         API CALL
      ============================================= */

      const res = await fetch(

        url,

        {

          method,

          headers: {

            Authorization:
              `Bearer ${token}`,

            Accept:
              "application/json",

          },

          body:
            formData,

        }

      );


      /* =============================================
         RESPONSE
      ============================================= */

      const responseText =
        await res.text();


      console.log(

        "PROFILE STATUS:",

        res.status

      );


      console.log(

        "PROFILE RESPONSE:",

        responseText

      );


      /* =============================================
         ERROR
      ============================================= */

      if (!res.ok) {

        let errorMessage =
          "Failed to save profile";


        try {

          const errorData =
            responseText

              ? JSON.parse(
                  responseText
                )

              : {};


          if (errorData?.errors) {

            errorMessage =

              Object.entries(
                errorData.errors
              )

                .map(

                  ([field, messages]: any) =>

                    `${field}: ${
                      Array.isArray(messages)
                        ? messages.join(", ")
                        : String(messages)
                    }`

                )

                .join("\n");

          } else if (

            errorData?.message

          ) {

            errorMessage =
              errorData.message;

          } else if (

            errorData?.title

          ) {

            errorMessage =
              errorData.title;

          }


        } catch {

          errorMessage =

            responseText ||

            "Failed to save profile";

        }


        throw new Error(
          errorMessage
        );

      }


      /* =============================================
         SUCCESS
      ============================================= */

      Alert.alert(

        "Success",

        isUpdate

          ? "Profile updated successfully"

          : "Profile created successfully",

        [

          {

            text: "OK",

            onPress: () =>

              router.replace(
                "/customerhome/customersettings"
              ),

          },

        ],

        {

          cancelable: false,

        }

      );


    } catch (error: any) {

      console.log(

        "SAVE PROFILE ERROR:",

        error

      );


      Alert.alert(

        "Error",

        error?.message ||

        "Failed to save profile"

      );


    } finally {

      if (isMounted.current) {

        setLoading(false);

      }

    }

  };


  /* =========================================================
     UI
  ========================================================= */

  return (

    <View style={styles.container}>

      <StatusBar
        style="light"
        backgroundColor={COLORS.primary}
      />


      {/* HEADER */}

      <View

        style={[

          styles.header,

          {

            paddingTop:
              insets.top + 14,

          },

        ]}

      >

        <TouchableOpacity

          onPress={() =>

            router.replace(
              "/customerhome/customersettings"
            )

          }

        >

          <MaterialCommunityIcons

            name="arrow-left"

            size={26}

            color="#FFFFFF"

          />

        </TouchableOpacity>


        <Text style={styles.headerTitle}>

          Profile

        </Text>


        <View style={{ width: 26 }} />

      </View>


      {/* CONTENT */}

      <KeyboardAvoidingView
  style={{ flex: 1 }}
  behavior={Platform.OS === "ios" ? "padding" : "height"}
  keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
>
  <ScrollView
    style={{ flex: 1 }}
    contentContainerStyle={styles.scrollContent}
    keyboardShouldPersistTaps="handled"
    showsVerticalScrollIndicator={false}
    automaticallyAdjustKeyboardInsets={true}
  >
      

          {loading ? (

            <View style={styles.loaderContainer}>

              <ActivityIndicator

                size="large"

                color={COLORS.primary}

              />

            </View>

          ) : (

            <>


              {/* PROFILE IMAGE */}

              <TouchableOpacity

                style={styles.avatarBox}

                onPress={pickImage}

              >

                <Image

                  source={
                    getProfileImageSource()
                  }

                  style={styles.avatar}

                />


                <Text style={styles.changePhoto}>

                  Change Photo

                </Text>

              </TouchableOpacity>


              {/* FORM */}

              <View style={styles.form}>


                {/* NAME */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    Name

                  </Text>


                  <TextInput

                    style={styles.input}

                    value={name}

                    onChangeText={setName}

                    placeholder="Enter your name"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                  />

                </View>


                {/* EMAIL */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    Email

                  </Text>


                  <TextInput

                    style={styles.input}

                    value={email}

                    onChangeText={setEmail}

                    placeholder="Enter your email"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                    keyboardType="email-address"

                    autoCapitalize="none"

                  />

                </View>


                {/* PHONE */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    Phone

                  </Text>


                  <TextInput

                    style={styles.input}

                    value={phone}

                    onChangeText={setPhone}

                    placeholder="Enter your phone number"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                    keyboardType="phone-pad"

                    maxLength={10}

                  />

                </View>


                {/* ADDRESS */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    Address

                  </Text>


                  <TextInput

                    style={[

                      styles.input,

                      styles.addressInput,

                    ]}

                    value={address}

                    onChangeText={setAddress}

                    placeholder="Enter your address"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                    multiline

                    numberOfLines={3}

                    textAlignVertical="top"

                  />

                </View>


                {/* CITY */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    City

                  </Text>


                  <TextInput

                    style={styles.input}

                    value={city}

                    onChangeText={setCity}

                    placeholder="Enter your city"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                  />

                </View>


                {/* STATE */}

                <View style={styles.field}>

                  <Text style={styles.label}>

                    State

                  </Text>


                  <TextInput

                    style={styles.input}

                    value={state}

                    onChangeText={setState}

                    placeholder="Enter your state"

                    placeholderTextColor={
                      COLORS.textMuted
                    }

                  />

                </View>


              </View>


              {/* SAVE BUTTON */}

              <TouchableOpacity

                style={styles.button}

                onPress={saveProfile}

                activeOpacity={0.8}

              >

                <Text style={styles.buttonText}>

                  {isUpdate

                    ? "Update Profile"

                    : "Save Profile"}

                </Text>

              </TouchableOpacity>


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


  header: {

    width: "100%",

    backgroundColor: COLORS.primary,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "space-between",

    paddingHorizontal: 16,

    paddingBottom: 14,

  },


  headerTitle: {

    fontSize: 18,

    fontWeight: "800",

    color: "#FFFFFF",

  },


  scrollContent: {

    flexGrow: 1,

    paddingHorizontal: 16,

    paddingBottom: 40,

  },


  loaderContainer: {

    flex: 1,

    minHeight: 400,

    alignItems: "center",

    justifyContent: "center",

  },


  avatarBox: {

    alignItems: "center",

    marginTop: 24,

  },


  avatar: {

    width: 110,

    height: 110,

    borderRadius: 55,

    backgroundColor: COLORS.border,

  },


  changePhoto: {

    marginTop: 8,

    color: COLORS.primary,

    fontWeight: "600",

  },


  form: {

    marginTop: 24,

  },


  field: {

    marginBottom: 16,

  },


  label: {

    fontSize: 14,

    color: COLORS.textDark,

    marginBottom: 6,

    fontWeight: "600",

  },


  input: {

    height: 48,

    borderWidth: 1,

    borderColor: COLORS.border,

    borderRadius: 10,

    paddingHorizontal: 14,

    fontSize: 16,

    color: COLORS.textDark,

    backgroundColor: COLORS.card,

  },


  addressInput: {

    height: 90,

    paddingTop: 12,

    paddingBottom: 12,

  },


  button: {

    backgroundColor: COLORS.primary,

    height: 54,

    borderRadius: 16,

    alignItems: "center",

    justifyContent: "center",

    marginTop: 8,

    marginBottom: 20,

  },


  buttonText: {

    color: "#FFFFFF",

    fontSize: 16,

    fontWeight: "700",

  },

});