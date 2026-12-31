import React from "react";
import { Img, staticFile } from "remotion";
import { COLORS, FONTS } from "../theme";

interface WatermarkProps {
  dark?: boolean;
  opacity?: number;
}

export const Watermark: React.FC<WatermarkProps> = ({ dark = false, opacity = 0.72 }) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 44,
        left: 56,
        display: "flex",
        alignItems: "center",
        gap: 12,
        opacity,
        zIndex: 80,
        pointerEvents: "none",
      }}
    >
      <Img
        src={staticFile("zellopos-icon.svg")}
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          boxShadow: dark ? "0 4px 16px rgba(157, 229, 0, 0.35)" : "0 2px 8px rgba(28, 25, 23, 0.08)",
        }}
      />
      <span
        style={{
          fontFamily: FONTS.sans,
          fontSize: 30,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          color: dark ? "rgba(255,255,255,0.78)" : COLORS.inkMuted,
        }}
      >
        ZelloPOS
      </span>
    </div>
  );
};
