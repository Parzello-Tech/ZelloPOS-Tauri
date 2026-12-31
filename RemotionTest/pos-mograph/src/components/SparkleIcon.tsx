import React from "react";
import { COLORS } from "../theme";

interface SparkleIconProps {
  size?: number;
  rotation?: number;
  scale?: number;
  opacity?: number;
  color?: string;
}

export const SparkleIcon: React.FC<SparkleIconProps> = ({
  size = 64,
  rotation = 0,
  scale = 1,
  opacity = 1,
  color = COLORS.limeMid,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      style={{
        opacity,
        transform: `rotate(${rotation}deg) scale(${scale})`,
        filter: `drop-shadow(0 0 18px ${COLORS.limeGlow})`,
      }}
    >
      <defs>
        <linearGradient id="zelloSparkleGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#d9f99d" />
          <stop offset="45%" stopColor={COLORS.lime} />
          <stop offset="100%" stopColor={color} />
        </linearGradient>
      </defs>
      <path
        d="M32 2C32 20 44 32 62 32C44 32 32 44 32 62C32 44 20 32 2 32C20 32 32 20 32 2Z"
        fill="url(#zelloSparkleGrad)"
      />
    </svg>
  );
};
