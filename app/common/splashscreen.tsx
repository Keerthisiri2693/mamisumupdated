import React, { useEffect, useRef } from "react";
import {
  View,
  StyleSheet,
  Animated,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width, height } = Dimensions.get("window");

export default function SplashScreen() {
  const router = useRouter();

  const scaleAnim = useRef(new Animated.Value(1.1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const isMounted = useRef(true);

  useEffect(() => {
    // 🎬 Start Animation
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 1800,
        useNativeDriver: true,
      }),
    ]).start();

    const checkAuth = async () => {
      try {
        // 🔥 Xiaomi Restore Protection (First Launch Check)
        const firstLaunch = await AsyncStorage.getItem("firstLaunch");

        if (!firstLaunch) {
          await AsyncStorage.clear();
          await AsyncStorage.setItem("firstLaunch", "true");
        }

        const token = await AsyncStorage.getItem("token");
        const role = await AsyncStorage.getItem("role");

        // 🚫 No token
        if (!token) {
          safeNavigate("/common/selectionpage");
          return;
        }

        // 🚫 No role
        if (!role) {
          await AsyncStorage.clear();
          safeNavigate("/common/selectionpage");
          return;
        }

        const normalizedRole = role.trim().toUpperCase();

        if (normalizedRole === "CUSTOMER") {
          safeNavigate("/customerhome/customerhome");
        } else if (normalizedRole === "SELLER") {
          safeNavigate("/sellerhome/sellerhome");
        } else {
          // 🚫 Invalid role
          await AsyncStorage.clear();
          safeNavigate("/common/selectionpage");
        }

      } catch (error) {
        await AsyncStorage.clear();
        safeNavigate("/common/selectionpage");
      }
    };

    const timer = setTimeout(checkAuth, 2500);

    return () => {
      isMounted.current = false;
      clearTimeout(timer);
    };
  }, []);

  const safeNavigate = (path: string) => {
    if (isMounted.current) {
      router.replace(path);
    }
  };

  return (
    <View style={styles.container}>
      <Animated.Image
        source={require("../../assets/images/splashimage.jpeg")}
        resizeMode="cover"
        style={[
          styles.fullImage,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      />

      <View style={styles.loader}>
        <Dot delay={0} />
        <Dot delay={150} />
        <Dot delay={300} />
      </View>
    </View>
  );
}

/* 🔵 Loading Dot */
function Dot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 400,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          opacity: anim,
          transform: [
            {
              scale: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.6, 1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  fullImage: {
    position: "absolute",
    width,
    height,
  },
  loader: {
    position: "absolute",
    bottom: 60,
    alignSelf: "center",
    flexDirection: "row",
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E53935",
    marginHorizontal: 6,
  },
});
