import i18n from "i18next";
import { initReactI18next } from "react-i18next";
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

i18n.use(initReactI18next).init({
  compatibilityJSON: "v3",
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
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export const setI18nLanguage = async (lang: string) => {
  await i18n.changeLanguage(lang);
  await AsyncStorage.setItem("selected_language", lang);
};

export default i18n;
