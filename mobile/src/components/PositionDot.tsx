import React from 'react';
import { G, Circle, Line, Polygon } from 'react-native-svg';

interface PositionDotProps {
  x: number; // in SVG coordinate units
  y: number; // in SVG coordinate units
  headingDeg: number; // in degrees [0, 360)
  uncertaintyRadiusSvg: number; // in SVG coordinate units
  confidencePercent: number; // 0 to 100
}

export const PositionDot: React.FC<PositionDotProps> = ({
  x,
  y,
  headingDeg,
  uncertaintyRadiusSvg,
  confidencePercent,
}) => {
  // Arrow pointer indicating heading direction
  const headingRad = (headingDeg * Math.PI) / 180;
  const arrowLength = 16;
  const arrowTipX = x + arrowLength * Math.cos(headingRad);
  const arrowTipY = y + arrowLength * Math.sin(headingRad);

  // Uncertainty circle opacity: higher uncertainty (lower confidence) -> more prominent ring
  const uncertaintyOpacity = Math.max(0.12, Math.min(0.35, (100 - confidencePercent) / 150));

  return (
    <G>
      {/* Translucent Uncertainty Radius Circle (Section 5.7 requirement) */}
      <Circle
        cx={x}
        cy={y}
        r={Math.max(6, uncertaintyRadiusSvg)}
        fill="#38bdf8"
        fillOpacity={uncertaintyOpacity}
        stroke="#0284c7"
        strokeWidth={1.5}
        strokeDasharray="4 3"
      />

      {/* Outer Pulse Glow */}
      <Circle
        cx={x}
        cy={y}
        r={9}
        fill="#0284c7"
        fillOpacity={0.4}
      />

      {/* Main Position Center Dot */}
      <Circle
        cx={x}
        cy={y}
        r={5}
        fill="#0ea5e9"
        stroke="#ffffff"
        strokeWidth={2}
      />

      {/* Directional Heading Line */}
      <Line
        x1={x}
        y1={y}
        x2={arrowTipX}
        y2={arrowTipY}
        stroke="#facc15"
        strokeWidth={2.5}
        strokeLinecap="round"
      />

      {/* Heading Pointer Head */}
      <Circle
        cx={arrowTipX}
        cy={arrowTipY}
        r={2.5}
        fill="#facc15"
      />
    </G>
  );
};
