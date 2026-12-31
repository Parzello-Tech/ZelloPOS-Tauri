import React from "react";
import { COLORS } from "../theme";

interface HandCursorProps {
  x: number;
  y: number;
  clickProgress?: number; // 0 = idle, 0.5 = pressed down, 1 = released
  rippleProgress?: number; // 0..1 expanding click ripple
  opacity?: number;
  scale?: number;
}

/**
 * Crisp macOS-style arrow cursor whose exact tip (hotspot) sits cleanly at (x, y).
 */
export const HandCursor: React.FC<HandCursorProps> = ({
  x,
  y,
  clickProgress = 0,
  rippleProgress = 0,
  opacity = 1,
  scale = 1,
}) => {
  const pressScale =
    clickProgress > 0 && clickProgress < 1
      ? 1 - Math.sin(clickProgress * Math.PI) * 0.16
      : 1;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity,
        pointerEvents: "none",
        zIndex: 100,
        transformOrigin: "0px 0px",
        transform: `scale(${scale * pressScale})`,
      }}
    >
      {/* Click ripple centered directly at the exact cursor tip (0, 0) */}
      {rippleProgress > 0 && rippleProgress < 1 && (
        <div
          style={{
            position: "absolute",
            left: -34,
            top: -34,
            width: 68,
            height: 68,
            borderRadius: "50%",
            border: `3.5px solid ${COLORS.lime}`,
            backgroundColor: "rgba(157, 229, 0, 0.24)",
            transform: `scale(${0.22 + rippleProgress * 1.45})`,
            opacity: (1 - rippleProgress) * 0.92,
          }}
        />
      )}

      {/* Authentic macOS black pointer arrow with crisp white outline & tip at (0, 0) */}
      <svg
        width="36"
        height="46"
        viewBox="0 0 28 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          position: "absolute",
          left: -2,
          top: -2,
          filter: "drop-shadow(0 5px 10px rgba(0, 0, 0, 0.34))",
        }}
      >
        <path
          d="M2.5 2.5L2.5 29.8L9.2 23.2L13.7 32.8C14.1 33.6 15 33.9 15.8 33.5L18.4 32.2C19.2 31.8 19.5 30.9 19.1 30.1L14.6 20.6L23.5 20.6L2.5 2.5Z"
          fill="#111111"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
