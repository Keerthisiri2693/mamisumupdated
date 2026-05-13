import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { WebView } from "react-native-webview";
import { SafeAreaView } from "react-native-safe-area-context";

const RAZORPAY_KEY = "rzp_test_RnXVmf2MoVqodU"; // 🔴 your key
const AMOUNT = 500; // rupees

export default function PaymentScreen() {
  const [showWebView, setShowWebView] = useState(false);
  const [loading, setLoading] = useState(false);

  const razorpayHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      </head>
      <body>
        <script>
          var options = {
            key: "${RAZORPAY_KEY}",
            amount: ${AMOUNT * 100},
            currency: "INR",
            name: "Mamisum",
            description: "Order Payment",
            handler: function (response) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                status: "success",
                paymentId: response.razorpay_payment_id
              }));
            },
            modal: {
              ondismiss: function () {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  status: "cancel"
                }));
              }
            },
            theme: { color: "#128321" }
          };
          var rzp = new Razorpay(options);
          rzp.open();
        </script>
      </body>
    </html>
  `;

  const handleMessage = (event: any) => {
    const data = JSON.parse(event.nativeEvent.data);

    setShowWebView(false);
    setLoading(false);

    if (data.status === "success") {
      Alert.alert("Payment Success", `Payment ID: ${data.paymentId}`);
    } else {
      Alert.alert("Payment Cancelled");
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      {!showWebView ? (
        <View style={styles.container}>
          <Text style={styles.amount}>₹ {AMOUNT}</Text>

          <TouchableOpacity
            style={styles.payBtn}
            onPress={() => {
              setLoading(true);
              setShowWebView(true);
            }}
          >
            <Text style={styles.payText}>PAY NOW</Text>
          </TouchableOpacity>

          {loading && <ActivityIndicator style={{ marginTop: 20 }} />}
        </View>
      ) : (
        <WebView
          originWhitelist={["*"]}
          source={{ html: razorpayHtml }}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F3FAF6",
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  amount: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 20,
  },
  payBtn: {
    backgroundColor: "#128321",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 10,
  },
  payText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "700",
  },
});
