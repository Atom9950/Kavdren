import React from "react";
import type { ColorValue } from "react-native";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

/**
 * Custom editorial SVG icons for Home and Sites project cards,
 * matching the Kavdren CarouselIcons visual language.
 */
export function SiteTitleIcon({
  size = 20,
  color = "#FFFFFF",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line
        x1={3}
        y1={20}
        x2={21}
        y2={20}
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Rect
        x={5.5}
        y={6}
        width={8.5}
        height={14}
        rx={1.5}
        stroke={color}
        strokeWidth={1.6}
      />
      <Path
        d="M14 11H18.5C19.05 11 19.5 11.45 19.5 12V20"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Line x1={8} y1={10} x2={11.5} y2={10} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={8} y1={13.5} x2={11.5} y2={13.5} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={8} y1={17} x2={11.5} y2={17} stroke="#A1A1AA" strokeWidth={1.4} strokeLinecap="round" />
      <Circle cx={9.75} cy={3.25} r={1.35} fill="#FF4D00" />
    </Svg>
  );
}

export function CompanyCardIcon({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={3} y={4} width={9} height={13} rx={1.5} stroke="#09090B" strokeWidth={1.5} />
      <Path d="M12 8.5H16C16.55 8.5 17 8.95 17 9.5V17H12" stroke="#09090B" strokeWidth={1.5} strokeLinejoin="round" />
      <Line x1={5.5} y1={7.5} x2={9.5} y2={7.5} stroke="#A1A1AA" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={5.5} y1={10.5} x2={9.5} y2={10.5} stroke="#A1A1AA" strokeWidth={1.3} strokeLinecap="round" />
      <Circle cx={14.5} cy={6} r={1.2} fill="#FF4D00" />
    </Svg>
  );
}

export function ClientCardIcon({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx={10} cy={6.5} r={3} stroke="#09090B" strokeWidth={1.5} />
      <Path
        d="M4.5 16.5C4.5 13.7 7 11.8 10 11.8C13 11.8 15.5 13.7 15.5 16.5"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx={14.5} cy={5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function LocationCardIcon({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 17.2C10 17.2 15.2 12.6 15.2 8.2C15.2 5.3 12.9 3 10 3C7.1 3 4.8 5.3 4.8 8.2C4.8 12.6 10 17.2 10 17.2Z"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Circle cx={10} cy={8.2} r={1.9} fill="#FF4D00" />
    </Svg>
  );
}

export function CodeCardIcon({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Line x1={4} y1={7.5} x2={16} y2={7.5} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={4} y1={12.5} x2={16} y2={12.5} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={8.2} y1={4} x2={6.8} y2={16} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={13.2} y1={4} x2={11.8} y2={16} stroke="#A1A1AA" strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={15.5} cy={4.5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function PhaseCardIcon({ size = 14 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 3.2L16.8 6.8L10 10.4L3.2 6.8L10 3.2Z"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d="M3.2 10.2L10 13.8L16.8 10.2"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3.2 13.4L10 17L16.8 13.4"
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={10} cy={6.8} r={1.1} fill="#FF4D00" />
    </Svg>
  );
}

export function StoreCardIcon({ size = 15 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M10 2.8L16.5 6.4V13.6L10 17.2L3.5 13.6V6.4L10 2.8Z"
        stroke="#09090B"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <Path d="M3.5 6.4L10 10L16.5 6.4" stroke="#A1A1AA" strokeWidth={1.3} strokeLinejoin="round" />
      <Line x1={10} y1={10} x2={10} y2={17.2} stroke="#A1A1AA" strokeWidth={1.3} />
      <Circle cx={14.5} cy={4.5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function EmptyPhotoCardIcon({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Rect
        x={3.5}
        y={5.5}
        width={21}
        height={17}
        rx={3}
        stroke="#71717A"
        strokeWidth={1.5}
      />
      <Path
        d="M5 19.5L10.5 13.5L15 18L18.5 14.5L23 19.5"
        stroke="#71717A"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={19} cy={10.2} r={1.6} fill="#FF4D00" />
    </Svg>
  );
}

export function CalendarCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={3} y={4.5} width={14} height={12.5} rx={2} stroke="#09090B" strokeWidth={1.5} />
      <Line x1={3} y1={8.5} x2={17} y2={8.5} stroke="#A1A1AA" strokeWidth={1.3} />
      <Line x1={6.8} y1={2.8} x2={6.8} y2={5.5} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={13.2} y1={2.8} x2={13.2} y2={5.5} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Circle cx={13} cy={12.5} r={1.3} fill="#FF4D00" />
    </Svg>
  );
}

export function PhoneCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M6.2 3.5H4.5C3.95 3.5 3.5 3.95 3.5 4.5C3.5 11.4 8.6 16.5 15.5 16.5C16.05 16.5 16.5 16.05 16.5 15.5V13.8C16.5 13.3 16.15 12.88 15.66 12.8L13.1 12.3C12.66 12.22 12.22 12.42 12 12.8L11.3 13.9C9.1 12.8 7.2 10.9 6.1 8.7L7.2 8C7.58 7.78 7.78 7.34 7.7 6.9L7.2 4.34C7.12 3.85 6.7 3.5 6.2 3.5Z"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Circle cx={14.5} cy={5.5} r={1.3} fill="#FF4D00" />
    </Svg>
  );
}

export function WorkersCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Circle cx={7.8} cy={6.8} r={2.5} stroke="#09090B" strokeWidth={1.5} />
      <Path
        d="M3.2 16C3.2 13.5 5.2 11.8 7.8 11.8C10.4 11.8 12.4 13.5 12.4 16"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx={13.5} cy={7.8} r={2} stroke="#A1A1AA" strokeWidth={1.4} />
      <Path
        d="M14.2 12.2C15.8 12.6 17 13.9 17 15.8"
        stroke="#A1A1AA"
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Circle cx={15.5} cy={4.5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function BatchCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={3} y={6.5} width={14} height={10} rx={2} stroke="#09090B" strokeWidth={1.5} />
      <Path
        d="M7.5 6.5V5C7.5 4.45 7.95 4 8.5 4H11.5C12.05 4 12.5 4.45 12.5 5V6.5"
        stroke="#09090B"
        strokeWidth={1.5}
      />
      <Line x1={3} y1={11} x2={17} y2={11} stroke="#A1A1AA" strokeWidth={1.3} />
      <Circle cx={10} cy={11} r={1.3} fill="#FF4D00" />
    </Svg>
  );
}

export function MailCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={3} y={4.8} width={14} height={10.4} rx={2} stroke="#09090B" strokeWidth={1.5} />
      <Path
        d="M4 6.2L10 10.6L16 6.2"
        stroke="#A1A1AA"
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={15.5} cy={5.5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function ContractCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={4} y={3} width={12} height={14} rx={2} stroke="#09090B" strokeWidth={1.5} />
      <Line x1={7} y1={7.5} x2={13} y2={7.5} stroke="#A1A1AA" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={7} y1={10.5} x2={13} y2={10.5} stroke="#A1A1AA" strokeWidth={1.3} strokeLinecap="round" />
      <Line x1={7} y1={13.5} x2={10.5} y2={13.5} stroke="#09090B" strokeWidth={1.3} strokeLinecap="round" />
      <Circle cx={14.5} cy={4.5} r={1.15} fill="#FF4D00" />
    </Svg>
  );
}

export function BudgetCardIcon({ size = 16 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Rect x={3} y={5} width={14} height={10.5} rx={2} stroke="#09090B" strokeWidth={1.5} />
      <Path
        d="M12.5 8.8H17V11.8H12.5C11.67 11.8 11 11.13 11 10.3C11 9.47 11.67 8.8 12.5 8.8Z"
        stroke="#09090B"
        strokeWidth={1.4}
      />
      <Circle cx={13} cy={10.3} r={1.05} fill="#FF4D00" />
    </Svg>
  );
}

export function StatusCardIcon({
  status,
  size = 14,
}: {
  status: "on_track" | "paused" | "closed";
  size?: number;
}) {
  if (status === "paused") {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Circle cx={10} cy={10} r={7} stroke="#09090B" strokeWidth={1.5} />
        <Line x1={8.2} y1={7.2} x2={8.2} y2={12.8} stroke="#09090B" strokeWidth={1.6} strokeLinecap="round" />
        <Line x1={11.8} y1={7.2} x2={11.8} y2={12.8} stroke="#09090B" strokeWidth={1.6} strokeLinecap="round" />
      </Svg>
    );
  }
  if (status === "closed") {
    return (
      <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
        <Rect x={4.5} y={9} width={11} height={7.5} rx={2} stroke="#09090B" strokeWidth={1.5} />
        <Path d="M7 9V6.8C7 5.1 8.3 3.8 10 3.8C11.7 3.8 13 5.1 13 6.8V9" stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M3.2 13.8L7.6 9.4L10.8 12.2L16.8 6.2"
        stroke="#09090B"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M13 6.2H16.8V10"
        stroke="#09090B"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Custom editorial SVG icons for the bottom navigation dock.
 */
export function DockHomeIcon({
  size = 20,
  color = "#09090B",
  focused = false,
}: {
  size?: number;
  color?: ColorValue;
  focused?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 10.5L12 4L20 10.5V19C20 19.55 19.55 20 19 20H5C4.45 20 4 19.55 4 19V10.5Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M9.5 20V14.5C9.5 13.95 9.95 13.5 10.5 13.5H13.5C14.05 13.5 14.5 13.95 14.5 14.5V20"
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {focused ? <Circle cx={17.5} cy={5.5} r={1.6} fill="#FF4D00" /> : null}
    </Svg>
  );
}

export function DockSitesIcon({
  size = 20,
  color = "#09090B",
  focused = false,
}: {
  size?: number;
  color?: ColorValue;
  focused?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={4.5}
        y={5}
        width={9.5}
        height={15}
        rx={1.5}
        stroke={color}
        strokeWidth={1.6}
      />
      <Path
        d="M14 10H18.5C19.05 10 19.5 10.45 19.5 11V20H14"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Line
        x1={7.5}
        y1={9}
        x2={11}
        y2={9}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Line
        x1={7.5}
        y1={12.5}
        x2={11}
        y2={12.5}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <Line
        x1={7.5}
        y1={16}
        x2={11}
        y2={16}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      {focused ? <Circle cx={18} cy={6} r={1.6} fill="#FF4D00" /> : null}
    </Svg>
  );
}

export function DockStockIcon({
  size = 20,
  color = "#09090B",
  focused = false,
}: {
  size?: number;
  color?: ColorValue;
  focused?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5L19.5 7.8V16.2L12 20.5L4.5 16.2V7.8L12 3.5Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M4.5 7.8L12 12L19.5 7.8"
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <Line
        x1={12}
        y1={12}
        x2={12}
        y2={20.5}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
      />
      {focused ? <Circle cx={18.5} cy={4.8} r={1.6} fill="#FF4D00" /> : null}
    </Svg>
  );
}

export function DockFinanceIcon({
  size = 20,
  color = "#09090B",
  focused = false,
}: {
  size?: number;
  color?: ColorValue;
  focused?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x={3.5}
        y={5.5}
        width={17}
        height={13}
        rx={2.5}
        stroke={color}
        strokeWidth={1.6}
      />
      <Line
        x1={3.5}
        y1={10}
        x2={20.5}
        y2={10}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
      />
      <Line
        x1={7}
        y1={14.5}
        x2={12}
        y2={14.5}
        stroke={focused ? color : "#A1A1AA"}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      {focused ? <Circle cx={18} cy={5} r={1.6} fill="#FF4D00" /> : null}
    </Svg>
  );
}

/**
 * Custom editorial SVG icons for the top navigation bar.
 */
export function NavbarTeamIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={9.5} cy={8} r={3.2} stroke="#09090B" strokeWidth={1.6} />
      <Path
        d="M3.5 19.5C3.5 16.2 6.2 14 9.5 14C12.8 14 15.5 16.2 15.5 19.5"
        stroke="#09090B"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Path
        d="M15.2 5.2C16.8 5.6 18 7 18 8.7C18 10.4 16.8 11.8 15.2 12.2"
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M16.5 14.3C18.8 15 20.5 17 20.5 19.5"
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx={19} cy={5.5} r={1.6} fill="#FF4D00" />
    </Svg>
  );
}

export function NavbarBellIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6.5 10.5C6.5 7.46 8.96 5 12 5C15.04 5 17.5 7.46 17.5 10.5C17.5 14.2 19 16 19.5 16.8H4.5C5 16 6.5 14.2 6.5 10.5Z"
        stroke="#09090B"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path
        d="M10 19.2C10.4 20 11.15 20.5 12 20.5C12.85 20.5 13.6 20 14 19.2"
        stroke="#A1A1AA"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx={17.5} cy={5.5} r={1.6} fill="#FF4D00" />
    </Svg>
  );
}

