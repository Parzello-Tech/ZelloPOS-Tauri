import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SparkleIcon } from "../components/SparkleIcon";
import { COLORS, FONTS } from "../theme";

export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Calm, smooth, gently bouncy word-by-word kinetic reveal
  const word1 = spring({ frame, fps, config: { damping: 16, stiffness: 105, mass: 0.95 } });
  const word2 = spring({ frame: frame - 10, fps, config: { damping: 16, stiffness: 105, mass: 0.95 } });
  const word3 = spring({ frame: frame - 20, fps, config: { damping: 16, stiffness: 100, mass: 1.0 } });
  const word4 = spring({ frame: frame - 30, fps, config: { damping: 16, stiffness: 95, mass: 1.0 } });

  const pillSpring = spring({
    frame: frame - 36,
    fps,
    config: { damping: 17, stiffness: 95, mass: 1.0 },
  });

  // One continuous, silky parabolic arc for the sparkle (zero mid-air pause!)
  // Arcs gracefully from upper-left of "Kelola" and settles cleanly floating above-right of "cepat"
  const sparkleT = interpolate(frame, [2, 62], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  });
  const sparkleX = -460 + sparkleT * 1015; // rests cleanly at +555px (generous gap past "cepat")
  const sparkleY = -125 * Math.sin(sparkleT * Math.PI) - 68 * sparkleT - 20;
  const sparkleScale = 0.55 + Math.sin(sparkleT * Math.PI) * 0.55 + sparkleT * 0.25;
  const sparkleRotate = interpolate(sparkleT, [0, 1], [-45, 135]);
  const sparkleOpacity = interpolate(frame, [2, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const glowScale = interpolate(frame, [0, 82], [0.88, 1.12], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLight,
        overflow: "hidden",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {/* Soft lime ambient glow from bottom */}
      <div
        style={{
          position: "absolute",
          bottom: -260,
          left: "50%",
          width: 1500,
          height: 680,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.36) 0%, rgba(163, 230, 53, 0.16) 42%, rgba(255, 255, 255, 0) 72%)",
          transform: `translateX(-50%) scale(${glowScale})`,
          filter: "blur(55px)",
        }}
      />

      {/* Subtle top-right accent blob */}
      <div
        style={{
          position: "absolute",
          top: -180,
          right: -120,
          width: 720,
          height: 520,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(217, 249, 157, 0.28) 0%, rgba(255, 255, 255, 0) 70%)",
          filter: "blur(60px)",
        }}
      />

      {/* Kinetic Typography */}
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          fontFamily: FONTS.sans,
          fontSize: 96,
          fontWeight: 600,
          letterSpacing: "-0.04em",
          color: COLORS.ink,
        }}
      >
        <span
          style={{
            display: "inline-block",
            opacity: interpolate(word1, [0, 0.5, 1], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            transform: `translateY(${(1 - word1) * 34}px)`,
          }}
        >
          Kelola
        </span>
        <span
          style={{
            display: "inline-block",
            opacity: interpolate(word2, [0, 0.5, 1], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            transform: `translateY(${(1 - word2) * 34}px)`,
          }}
        >
          toko
        </span>
        <span
          style={{
            display: "inline-block",
            opacity: interpolate(word3, [0, 0.5, 1], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            transform: `translateY(${(1 - word3) * 34}px)`,
            color: COLORS.limeDark,
          }}
        >
          lebih
        </span>
        <span
          style={{
            display: "inline-block",
            opacity: interpolate(word4, [0, 0.5, 1], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
            transform: `translateY(${(1 - word4) * 34}px)`,
            color: COLORS.limeInk,
            position: "relative",
          }}
        >
          cepat
          <span
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 6,
              height: 12,
              borderRadius: 6,
              backgroundColor: COLORS.lime,
              opacity: interpolate(word4, [0, 1], [0, 0.55], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              zIndex: -1,
            }}
          />
        </span>

        {/* Sweeping Sparkle */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: `translate(-50%, -50%) translate(${sparkleX}px, ${sparkleY}px)`,
            pointerEvents: "none",
          }}
        >
          <SparkleIcon
            size={64}
            rotation={sparkleRotate}
            scale={sparkleScale}
            opacity={sparkleOpacity}
          />
        </div>
      </div>

      {/* Subtle subtitle pill */}
      <div
        style={{
          marginTop: 28,
          padding: "10px 26px",
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.88)",
          border: `1.5px solid ${COLORS.border}`,
          fontFamily: FONTS.body,
          fontSize: 26,
          fontWeight: 500,
          color: COLORS.inkMuted,
          opacity: interpolate(pillSpring, [0, 0.55, 1], [0, 1, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          transform: `scale(${interpolate(pillSpring, [0, 1], [0.88, 1])}) translateY(${interpolate(pillSpring, [0, 1], [24, 0])}px)`,
          boxShadow: "0 8px 24px rgba(28, 25, 23, 0.05)",
        }}
      >
        Dashboard, Kasir, Stok &amp; Laporan dalam satu aplikasi
      </div>
    </AbsoluteFill>
  );
};
