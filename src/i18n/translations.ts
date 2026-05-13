import i18n from "i18next";
import { initReactI18next, Translation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";

import en from "./en";
import ta from "./ta";
import hi from "./hi";
import te from "./te";
import ml from "./ml";
import kn from "./kn";
import mr from "./mr";
import gu from  "./gu";
import pa from  "./pa";
import or from "./or";
import ur from "./ur";
import bn from "./bn";
import as from "./as";

export const SUPPORTED_LANGUAGES = ["en", "ta", "hi", "te", "ml","kn","mr","gu","pa","or","ur","bn","as"];

i18n.use(initReactI18next).init({
  compatibilityJSON: "v4",
  resources: {
    en: { translation: en },
    ta: { translation: ta },
    hi: { translation: hi },
    te: { translation: te },
    ml: { translation: ml }, // ✅ FIXED
    kn: { translation: kn },
    mr: { translation: mr },
    gu: { translation: gu},
    pa: { translation: pa},
    or: { translation: or},
    ur: { translation: ur},
    bn: { translation: bn},
    as: { translation: as},
  },
  lng: "en", // default
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

/* =========================
   RESTORE SAVED LANGUAGE
========================= */
if (typeof window !== "undefined") {
  AsyncStorage.getItem("selected_language").then((lang) => {
    if (lang && SUPPORTED_LANGUAGES.includes(lang)) {
      i18n.changeLanguage(lang);
    }
  });
}

/* =========================
   LANGUAGE SETTER
========================= */
export const setI18nLanguage = async (lang: string) => {
  const finalLang = SUPPORTED_LANGUAGES.includes(lang) ? lang : "en";
  await AsyncStorage.setItem("selected_language", finalLang);
  i18n.changeLanguage(finalLang);
};

/* =========================
   LANGUAGE GETTER
========================= */
export const getSavedLanguage = async () => {
  const lang = await AsyncStorage.getItem("selected_language");
  return lang && SUPPORTED_LANGUAGES.includes(lang) ? lang : "en";
};

export default i18n;
