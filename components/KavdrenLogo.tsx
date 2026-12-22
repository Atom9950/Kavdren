import React from "react";
import Svg, { Path, Rect } from "react-native-svg";

interface KavdrenLogoProps {
  size?: number;
  color?: string;
}

/**
 * Geometric Kavdren monogram matching the Stitch design system.
 */
export function KavdrenLogo({ size = 28, color = "#09090B" }: KavdrenLogoProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Rect x={3} y={3} width={22} height={22} rx={4} />
      <Path d="M11 3v22" />
      <Path d="M11 14h14" />
      <Path d="M11 14l9-7" />
    </Svg>
  );
}

