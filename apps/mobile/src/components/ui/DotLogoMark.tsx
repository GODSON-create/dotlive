import React from "react";
import Svg, { Circle } from "react-native-svg";

interface DotLogoMarkProps {
  size?: number;
  ringColor?: string;
  coreColor?: string;
  goldColor?: string;
}

/**
 * Architectural DOT native vector emblem (deep emerald ring + inner chamber + restrained gold focal dots).
 */
export function DotLogoMark({
  size = 36,
  ringColor = "#3CC48A",
  coreColor = "#0A1913",
  goldColor = "#DFB35C",
}: DotLogoMarkProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="BUILD by DOT emblem">
      <Circle cx="32" cy="32" r="24" fill={coreColor} stroke={ringColor} strokeWidth="6.5" />
      <Circle cx="32" cy="32" r="6.2" fill={goldColor} />
      <Circle cx="50" cy="14" r="5" fill={goldColor} />
    </Svg>
  );
}
