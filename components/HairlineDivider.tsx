import React from "react";
import { StyleSheet, View } from "react-native";

/**
 * Crisp 0.5px / device-hairline divider matching #E4E4E7.
 */
export function HairlineDivider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#E4E4E7",
    width: "100%",
  },
});

