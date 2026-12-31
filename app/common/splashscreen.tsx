import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter, type Href } from "expo-router";

const { width, height } = Dimensions.get("window");

const COLORS = {
  darkGreen: "#14532D",
  primary: "#128321",
  white: "#FFFFFF",
  softWhite: "rgba(255,255,255,0.86)",
};

export default function SplashScreen() {
  const router = useRouter();

  const scaleAnim = useRef(new Animated.Value(1.04)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(0)).current;
  const contentTranslate = useRef(new Animated.Value(12)).current;

  const isMounted = useRef(true);
  const hasNavigated = useRef(false);

  const safeNavigate = (path: Href) => {
    if (!isMounted.current || hasNavigated.current) return;

    hasNavigated.current = true;
    router.replace(path);
  };

  useEffect(() => {
    isMounted.current = true;
    hasNavigated.current = false;

    // Start splash animations without blocking navigation.
    const entranceAnimation = Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),

      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.timing(contentFade, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),

          Animated.timing(contentTranslate, {
            toValue: 0,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    entranceAnimation.start();

    // Check only the essential login session details.
    const checkAuth = async () => {
      try {
        const values = await AsyncStorage.multiGet(["token", "role"]);

        if (!isMounted.current) return;

        const storage = Object.fromEntries(values);

        const token = storage.token;
        const role = storage.role;

        if (!token || !role) {
          safeNavigate("/common/selectionpage");
          return;
        }

        const normalizedRole = role.trim().toUpperCase();

        switch (normalizedRole) {
          case "CUSTOMER":
            safeNavigate("/customerhome/customerhome");
            break;

          case "SELLER":
            safeNavigate("/sellerhome/sellerhome");
            break;

          default:
            safeNavigate("/common/selectionpage");
            break;
        }
      } catch (error) {
        console.error("Splash authentication error:", error);

        safeNavigate("/common/selectionpage");
      }
    };

    // Authentication and navigation are independent of animation duration.
    void checkAuth();

    return () => {
      isMounted.current = false;
      entranceAnimation.stop();
    };
  }, [router, fadeAnim, scaleAnim, contentFade, contentTranslate]);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={COLORS.darkGreen}
        translucent={false}
      />

      {/* Background image */}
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

      <View style={styles.imageOverlay} />
      <View style={styles.topGlow} />
      <View style={styles.bottomShade} />

      {/* Brand content */}
      <Animated.View
        style={[
          styles.brandContent,
          {
            opacity: contentFade,
            transform: [{ translateY: contentTranslate }],
          },
        ]}
      >
        <View style={styles.logoFrame}>
          <Image
            source={require("../../assets/images/mamisumlogo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.brandName}>Mamisum</Text>

        <View style={styles.brandDivider} />

        <Text style={styles.tagline}>Freshness you can trust</Text>
      </Animated.View>

      {/* Loading indicator */}
      <View style={styles.bottomContent}>
        <View style={styles.loadingPill}>
          <Dot delay={0} />
          <Dot delay={150} />
          <Dot delay={300} />

          <Text style={styles.loadingText}>Getting things ready...</Text>
        </View>

        <Text style={styles.footerText}>A better way to shop fresh</Text>
      </View>
    </View>
  );
}

// Animated loading dot
function Dot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),

        Animated.timing(anim, {
          toValue: 1,
          duration: 420,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),

        Animated.timing(anim, {
          toValue: 0.35,
          duration: 420,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();

    return () => {
      loop.stop();
    };
  }, [anim, delay]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          opacity: anim,
          transform: [
            {
              scale: anim.interpolate({
                inputRange: [0.35, 1],
                outputRange: [0.72, 1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkGreen,
    alignItems: "center",
    justifyContent: "center",
  },

  fullImage: {
    position: "absolute",
    width,
    height,
  },

  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(9, 48, 25, 0.48)",
  },

  topGlow: {
    position: "absolute",
    width: width * 1.2,
    height: width * 1.2,
    borderRadius: width,
    top: -height * 0.38,
    alignSelf: "center",
    backgroundColor: "rgba(20, 83, 45, 0.34)",
  },

  bottomShade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: height * 0.42,
    backgroundColor: "rgba(4, 28, 15, 0.42)",
  },

  brandContent: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: -height * 0.04,
  },

  logoFrame: {
    width: 112,
    height: 112,
    borderRadius: 32,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.75)",
    elevation: 8,
  },

  logo: {
    width: 94,
    height: 94,
  },

  brandName: {
    color: COLORS.white,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 0.8,
    marginTop: 19,
  },

  brandDivider: {
    width: 42,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#B8E6C5",
    marginTop: 11,
  },

  tagline: {
    color: COLORS.softWhite,
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 0.45,
    marginTop: 11,
  },

  bottomContent: {
    position: "absolute",
    left: 24,
    right: 24,
    bottom: 42,
    alignItems: "center",
  },

  loadingPill: {
    minHeight: 43,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 17,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },

  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.white,
    marginHorizontal: 3,
  },

  loadingText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "700",
    marginLeft: 8,
    letterSpacing: 0.2,
  },

  footerText: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 10,
    fontWeight: "500",
    letterSpacing: 0.5,
    marginTop: 13,
  },
});
