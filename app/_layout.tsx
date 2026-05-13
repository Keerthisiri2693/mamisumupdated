import { Stack } from "expo-router";
import { useEffect } from "react";



export default function Layout() {
  useEffect(() => {
    const oldHandler = ErrorUtils.getGlobalHandler();
    ErrorUtils.setGlobalHandler((error, isFatal) => {
      console.log("🔥 GLOBAL ERROR:", error);
      oldHandler(error, isFatal);
    });
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="sellerhome" />
      <Stack.Screen name="index" />
    </Stack>
  );
}
