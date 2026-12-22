import React from "react";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

/**
 * Custom editorial SVG icons for the Home carousel stacked deck badges.
 */
export function ApprovalDeckIcon() {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      {/* Document outline */}
      <Rect
        x={5}
        y={5}
        width={15}
        height={19}
        rx={3}
        stroke="#FFFFFF"
        strokeWidth={1.6}
      />
      {/* Top clip */}
      <Path
        d="M9.5 5V4C9.5 3.45 9.95 3 10.5 3H14.5C15.05 3 15.5 3.45 15.5 4V5"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      {/* Checklist lines */}
      <Line
        x1={8.5}
        y1={11}
        x2={14.5}
        y2={11}
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Line
        x1={8.5}
        y1={15.5}
        x2={12.5}
        y2={15.5}
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      {/* Approval stamp circle */}
      <Circle cx={20.5} cy={19.5} r={5} fill="#09090B" stroke="#FF4D00" strokeWidth={1.6} />
      <Path
        d="M18.3 19.5L19.8 21L22.8 18"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function IssueDeckIcon({ hasIssues }: { hasIssues: boolean }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      {/* Safety triangle */}
      <Path
        d="M12.6 5.4C13.2 4.3 14.8 4.3 15.4 5.4L23.2 19.6C23.8 20.7 23 22 21.8 22H6.2C5 22 4.2 20.7 4.8 19.6L12.6 5.4Z"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Line
        x1={14}
        y1={10.5}
        x2={14}
        y2={15.5}
        stroke="#FFFFFF"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <Circle
        cx={14}
        cy={18.5}
        r={1.3}
        fill={hasIssues ? "#FF4D00" : "#A1A1AA"}
      />
    </Svg>
  );
}

export function SitesDeckIcon() {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      {/* Ground line */}
      <Line
        x1={4}
        y1={23}
        x2={24}
        y2={23}
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      {/* Main tower */}
      <Rect
        x={7}
        y={7}
        width={10}
        height={16}
        rx={1.5}
        stroke="#FFFFFF"
        strokeWidth={1.6}
      />
      {/* Floor lines */}
      <Line x1={10} y1={11} x2={14} y2={11} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={10} y1={15} x2={14} y2={15} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={10} y1={19} x2={14} y2={19} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      {/* Side wing + crane accent */}
      <Path
        d="M17 13H21.5C22.05 13 22.5 13.45 22.5 14V23"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Circle cx={12} cy={4} r={1.4} fill="#FF4D00" />
    </Svg>
  );
}

