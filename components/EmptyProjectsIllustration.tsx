import React from "react";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

/**
 * Minimalist architectural line-art illustration for the Home empty state.
 */
export function EmptyProjectsIllustration() {
  return (
    <Svg width={180} height={132} viewBox="0 0 180 132" fill="none">
      {/* Tonal architectural backdrop */}
      <Circle cx={90} cy={66} r={54} fill="#F4F4F5" />

      {/* Subtle blueprint horizon & guide lines */}
      <Line
        x1={22}
        y1={108}
        x2={158}
        y2={108}
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Line
        x1={38}
        y1={115}
        x2={142}
        y2={115}
        stroke="#E4E4E7"
        strokeWidth={1.5}
        strokeLinecap="round"
      />

      {/* Secondary low-rise structure (left) */}
      <Rect
        x={38}
        y={68}
        width={30}
        height={40}
        rx={2}
        fill="#FFFFFF"
        stroke="#09090B"
        strokeWidth={1.5}
      />
      <Line x1={46} y1={78} x2={60} y2={78} stroke="#E4E4E7" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={46} y1={86} x2={60} y2={86} stroke="#E4E4E7" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={46} y1={94} x2={60} y2={94} stroke="#E4E4E7" strokeWidth={1.5} strokeLinecap="round" />

      {/* Primary tower structure (center) */}
      <Rect
        x={68}
        y={42}
        width={42}
        height={66}
        rx={2}
        fill="#FFFFFF"
        stroke="#09090B"
        strokeWidth={1.5}
      />
      {/* Floor slab lines */}
      <Line x1={76} y1={54} x2={102} y2={54} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={76} y1={65} x2={102} y2={65} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={76} y1={76} x2={102} y2={76} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={76} y1={87} x2={102} y2={87} stroke="#E4E4E7" strokeWidth={1.5} strokeLinecap="round" />
      {/* Entrance */}
      <Path
        d="M84 108V96H94V108"
        stroke="#09090B"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Tower crane (right) */}
      <Line x1={126} y1={108} x2={126} y2={24} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={132} y1={108} x2={132} y2={28} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      {/* Crane lattice */}
      <Line x1={126} y1={42} x2={132} y2={48} stroke="#A1A1AA" strokeWidth={1.25} />
      <Line x1={126} y1={60} x2={132} y2={66} stroke="#A1A1AA" strokeWidth={1.25} />
      <Line x1={126} y1={78} x2={132} y2={84} stroke="#A1A1AA" strokeWidth={1.25} />
      <Line x1={126} y1={96} x2={132} y2={102} stroke="#A1A1AA" strokeWidth={1.25} />
      {/* Crane jib */}
      <Line x1={82} y1={28} x2={146} y2={28} stroke="#09090B" strokeWidth={1.5} strokeLinecap="round" />
      <Line x1={126} y1={20} x2={92} y2={28} stroke="#09090B" strokeWidth={1.25} strokeLinecap="round" />
      <Line x1={126} y1={20} x2={142} y2={28} stroke="#09090B" strokeWidth={1.25} strokeLinecap="round" />
      {/* Counterweight */}
      <Rect x={138} y={28} width={10} height={6} rx={1.5} fill="#09090B" />
      {/* Hoist cable & accent beacon */}
      <Line x1={96} y1={28} x2={96} y2={38} stroke="#09090B" strokeWidth={1.25} strokeLinecap="round" />
      <Circle cx={126} cy={18} r={2.5} fill="#FF4D00" />
    </Svg>
  );
}

