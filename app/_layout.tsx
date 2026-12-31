import React, { useEffect } from "react";
import { Stack } from "expo-router";

export default function Layout() {
  useEffect(() => {
    const oldHandler = ErrorUtils.getGlobalHandler();

    const errorHandler = (error: Error, isFatal?: boolean) => {
      console.log("GLOBAL ERROR:", error);
      oldHandler(error, isFatal);
    };

    ErrorUtils.setGlobalHandler(errorHandler);

    return () => {
      ErrorUtils.setGlobalHandler(oldHandler);
    };
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "none",
      }}
    />
  );
}
