import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CheckCircle2, QrCode } from "lucide-react";
import { HandCursor } from "../components/Cursor";
import { COLORS, FONTS } from "../theme";

export const FocusRowScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 95, mass: 0.95 },
  });

  // Relaxed macOS cursor glide directly onto center of PENDING/LUNAS badge
  const cursorX = interpolate(frame, [6, 30], [1180, 995], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorY = interpolate(frame, [6, 30], [720, 540], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const clickProgress = interpolate(frame, [32, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleProgress = interpolate(frame, [33, 56], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const isPaid = frame >= 37;
  const badgePop = spring({
    frame: frame - 37,
    fps,
    config: { damping: 12, stiffness: 155, mass: 0.85 },
  });

  // Seamless handoff to TransitionSeries wipe
  const exitScale = 1;
  const exitOpacity = 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLight,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
        opacity: exitOpacity,
      }}
    >
      {/* Ambient soft lime glow directly behind the focused strip (mirrors reference) */}
      <div
        style={{
          position: "absolute",
          width: 1450,
          height: 460,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.32) 0%, rgba(163, 230, 53, 0.14) 45%, rgba(255,255,255,0) 75%)",
          filter: "blur(50px)",
        }}
      />

      {/* Focused Floating Transaction Strip */}
      <div
        style={{
          width: 1560,
          height: 152,
          borderRadius: 28,
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          border: `1.5px solid ${isPaid ? COLORS.lime : COLORS.border}`,
          boxShadow: isPaid
            ? "0 30px 90px rgba(132, 204, 22, 0.28), 0 0 0 1px rgba(157,229,0,0.4) inset"
            : "0 24px 70px rgba(28, 25, 23, 0.09)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 64px",
          transform: `scale(${interpolate(enter, [0, 1], [0.88, 1]) * exitScale})`,
          fontFamily: FONTS.sans,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <span style={{ fontSize: 34, color: COLORS.inkMuted, fontWeight: 500 }}>
            #INV-2048 · 31 Des, 2026
          </span>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              backgroundColor: COLORS.limeSoft,
              color: COLORS.limeInk,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1.5px solid ${COLORS.lime}`,
            }}
          >
            <QrCode size={28} />
          </div>
        </div>

        {/* Interactive Status Badge (PENDING -> LUNAS) */}
        <div
          style={{
            padding: "16px 46px",
            borderRadius: 999,
            backgroundColor: isPaid ? COLORS.lime : "#1c1917",
            color: isPaid ? COLORS.limeInk : "#ffffff",
            fontSize: 32,
            fontWeight: 700,
            letterSpacing: "0.04em",
            display: "flex",
            alignItems: "center",
            gap: 12,
            transform: `scale(${
              isPaid
                ? interpolate(badgePop, [0, 0.5, 1], [0.86, 1.12, 1])
                : clickProgress > 0 && clickProgress < 1
                  ? 0.92
                  : 1
            })`,
            boxShadow: isPaid ? "0 14px 36px rgba(157, 229, 0, 0.45)" : "0 10px 24px rgba(28, 25, 23, 0.2)",
          }}
        >
          {isPaid && <CheckCircle2 size={30} strokeWidth={2.6} />}
          {isPaid ? "LUNAS" : "PENDING"}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <span style={{ fontSize: 38, fontWeight: 700, color: COLORS.ink, letterSpacing: "-0.02em" }}>
            Rp 185.000
          </span>
          <span
            style={{
              padding: "8px 18px",
              borderRadius: 10,
              border: `1.5px solid ${COLORS.border}`,
              fontSize: 22,
              fontWeight: 700,
              color: COLORS.inkMuted,
            }}
          >
            QRIS
          </span>
        </div>
      </div>

      {/* Crisp Hand Cursor */}
      <HandCursor
        x={cursorX}
        y={cursorY}
        clickProgress={clickProgress}
        rippleProgress={rippleProgress}
        scale={1.35}
      />
    </AbsoluteFill>
  );
};
