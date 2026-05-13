import { useRouter } from "expo-router";
import { useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Localization from "expo-localization";
import { setI18nLanguage } from "../src/i18n/translations";

const SUPPORTED_LANGUAGES = [
  "en","hi","ta","te","ml","kn","mr","gu","bn","pa","or","ur","as",
];

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        /* ================= LANGUAGE ================= */
        const savedLang = await AsyncStorage.getItem("selected_language");

        if (!mounted) return;

        if (savedLang && SUPPORTED_LANGUAGES.includes(savedLang)) {
          await setI18nLanguage(savedLang);
        } else {
          const deviceLang =
            Localization.getLocales()?.[0]?.languageCode ?? "en";

          const finalLang = SUPPORTED_LANGUAGES.includes(deviceLang)
            ? deviceLang
            : "en";

          await setI18nLanguage(finalLang);
        }

        /* ================= FIRST INSTALL FIX ================= */
        const firstLaunch = await AsyncStorage.getItem("firstLaunch");

        if (!firstLaunch) {
          // 🔥 IMPORTANT FOR REDMI / MIUI
          await AsyncStorage.clear();
          await AsyncStorage.setItem("firstLaunch", "true");

          router.replace("/common/splashscreen");
          return;
        }

        /* ================= AUTH SAFETY CHECK ================= */
        const token = await AsyncStorage.getItem("token");
        const isLoggedIn = await AsyncStorage.getItem("isLoggedIn");
        const role = await AsyncStorage.getItem("role");

        if (!token || isLoggedIn !== "true" || !role) {
          // ❌ invalid session
          await AsyncStorage.multiRemove([
            "token",
            "loginuserId",
            "role",
            "isLoggedIn",
          ]);

          router.replace("/common/splashscreen");
          return;
        }

        // ✅ valid session
        if (role === "CUSTOMER") {
          router.replace("/customerhome/customerhome");
        } else {
          router.replace("/sellerhome/sellerhome");
        }
      } catch (e) {
        console.log("INIT ERROR", e);
        router.replace("/common/splashscreen");
      }
    };

    init();

    return () => {
      mounted = false;
    };
  }, [router]);

  return null;
}
