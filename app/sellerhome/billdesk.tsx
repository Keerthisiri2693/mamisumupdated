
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
import {
  useLocalSearchParams,
  useRouter,
  type Href,
} from "expo-router";

const RETURN_PATH = "/api/billdesk/return";

type BillDeskParams = {
  mercid?: string | string[];
  bdorderid?: string | string[];
  rdata?: string | string[];
  redirectUrl?: string | string[];
};

const getParam = (
  value: string | string[] | undefined
): string => {
  return Array.isArray(value) ? value[0] || "" : value || "";
};

// Escape values before inserting them into HTML attributes
const escapeHtml = (value: string): string => {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
};

export default function BillDeskScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView>(null);

  const [loading, setLoading] = useState(true);
  const [handledResult, setHandledResult] = useState(false);

  const params = useLocalSearchParams<BillDeskParams>();

  const mercid = getParam(params.mercid);
  const bdorderid = getParam(params.bdorderid);
  const rdata = getParam(params.rdata);
  const redirectUrl = getParam(params.redirectUrl);

  const isValidParams = Boolean(
    mercid && bdorderid && rdata && redirectUrl
  );

  // Validate payment parameters
  useEffect(() => {
    if (!isValidParams) {
      Alert.alert(
        "Payment Error",
        "Invalid BillDesk payment data",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    }
  }, [isValidParams, router]);

  // Disable Android hardware back button during payment
  useEffect(() => {
    if (Platform.OS !== "android") return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true
    );

    return () => subscription.remove();
  }, []);

  // Validate redirect URL
  const isValidRedirectUrl = (() => {
    try {
      const parsedUrl = new URL(redirectUrl);
      return parsedUrl.protocol === "https:";
    } catch {
      return false;
    }
  })();

  // Prepare BillDesk POST HTML
  const postHTML = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0"
        />
      </head>

      <body onload="document.getElementById('billdeskForm').submit()">
        <form
          id="billdeskForm"
          method="POST"
          action="${escapeHtml(redirectUrl)}"
        >
          <input
            type="hidden"
            name="mercid"
            value="${escapeHtml(mercid)}"
          />

          <input
            type="hidden"
            name="bdorderid"
            value="${escapeHtml(bdorderid)}"
          />

          <input
            type="hidden"
            name="rdata"
            value="${escapeHtml(rdata)}"
          />
        </form>
      </body>
    </html>
  `;

  // Handle payment navigation
  const handleNavigation = (url: string) => {
    if (!url || handledResult) return;

    console.log("BillDesk URL:", url);

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url);
    } catch {
      return;
    }

    // Payment return URL
    if (url.includes(RETURN_PATH)) {
      setHandledResult(true);

      router.replace(
        "/sellerhome/payment-processing" as Href
      );

      return;
    }

    // Failure URL
    if (/cancel|failed|error/i.test(url)) {
      setHandledResult(true);

      router.replace(
        "/sellerhome/payment-failed" as Href
      );
    }
  };

  if (!isValidParams || !isValidRedirectUrl) {
    return (
      <View style={styles.container}>
        <ActivityIndicator
          size="large"
          color="#128321"
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loader}>
          <ActivityIndicator
            size="large"
            color="#128321"
          />
        </View>
      )}

      <WebView
        ref={webViewRef}
        originWhitelist={["https://*", "http://*"]}
        source={{
          html: postHTML,
          baseUrl: redirectUrl,
        }}
        javaScriptEnabled
        domStorageEnabled
        incognito
        cacheEnabled={false}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onShouldStartLoadWithRequest={(request) => {
          handleNavigation(request.url);
          return true;
        }}
        onError={(event) => {
          console.log(
            "BillDesk WebView Error:",
            event.nativeEvent.description
          );

          if (handledResult) return;

          setHandledResult(true);

          Alert.alert(
            "Payment Error",
            "Unable to load BillDesk payment page",
            [
              {
                text: "OK",
                onPress: () => router.back(),
              },
            ]
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  loader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    zIndex: 10,
  },
});
