import React, { useEffect, useRef, useState } from "react";
import {
  View,
  ActivityIndicator,
  StyleSheet,
  Alert,
  BackHandler,
  Platform,
} from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useRouter } from "expo-router";

const RETURN_PATH = "/api/billdesk/return";

export default function BillDeskScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView>(null);

  const [loading, setLoading] = useState(true);
  const [handledResult, setHandledResult] = useState(false);

  // 🔹 Normalize params (VERY IMPORTANT)
  const params = useLocalSearchParams<any>();

  const mercid = Array.isArray(params.mercid)
    ? params.mercid[0]
    : params.mercid;

  const bdorderid = Array.isArray(params.bdorderid)
    ? params.bdorderid[0]
    : params.bdorderid;

  const rdata = Array.isArray(params.rdata)
    ? params.rdata[0]
    : params.rdata;

  const redirectUrl = Array.isArray(params.redirectUrl)
    ? params.redirectUrl[0]
    : params.redirectUrl;

  /* 🔒 Validate params */
  useEffect(() => {
    if (!mercid || !bdorderid || !rdata || !redirectUrl) {
      Alert.alert("Payment Error", "Invalid BillDesk data");
      router.back();
    }
  }, [mercid, bdorderid, rdata, redirectUrl]);

  /* 🚫 Disable Android back button */
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true
    );
    return () => sub.remove();
  }, []);

  /* 🔥 Auto-submit BillDesk POST (escaped) */
  const postHTML = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body onload="document.forms[0].submit()">
        <form method="POST" action="${redirectUrl}">
          <input type="hidden" name="mercid" value="${mercid}" />
          <input type="hidden" name="bdorderid" value="${bdorderid}" />
          <input type="hidden" name="rdata" value="${encodeURIComponent(
            rdata
          )}" />
        </form>
      </body>
    </html>
  `;

  const handleNavigation = (url?: string) => {
    if (!url || handledResult) return;

    console.log("🔁 BillDesk URL:", url);

    // ✅ Payment finished → backend return URL
    if (url.includes(RETURN_PATH)) {
      setHandledResult(true);
      router.replace("/sellerhome/payment-processing");
      return;
    }

    // ❌ Cancel / failure
    if (/cancel|failed|error/i.test(url)) {
      setHandledResult(true);
      router.replace("/sellerhome/payment-failed");
    }
  };

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator size="large" />
        </View>
      )}

      <WebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ html: postHTML }}
        javaScriptEnabled
        domStorageEnabled
        incognito
        cacheEnabled={false}
        onLoadEnd={() => setLoading(false)}
        onShouldStartLoadWithRequest={(req) => {
          handleNavigation(req.url);
          return true;
        }}
        onError={() => {
          Alert.alert(
            "Payment Error",
            "Unable to load BillDesk payment page"
          );
          router.back();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
});
