import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Check, Printer, QrCode, ReceiptText, ShieldCheck, Store } from "lucide-react";
import { HandCursor } from "../components/Cursor";
import { SparkleIcon } from "../components/SparkleIcon";
import { COLORS, FONTS } from "../theme";

export const OutroCtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Phase 1: Calm, relaxed macro tilted close-up of the glowing payment card
  const enter = spring({
    frame,
    fps,
    config: { damping: 17, stiffness: 95, mass: 1.0 },
  });

  // Smooth state transition when clicked (frame 32 -> 46)
  const successT = spring({
    frame: frame - 32,
    fps,
    config: { damping: 15, stiffness: 135, mass: 0.9 },
  });
  const successOpacity = interpolate(frame, [32, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const preClickOpacity = 1 - successOpacity;

  // Celebratory ring pulse & sparkles on success
  const ringPulse = interpolate(frame, [32, 62], [0.6, 1.55], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const ringOpacity = interpolate(frame, [32, 40, 62], [0, 0.65, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const sparklePop = spring({
    frame: frame - 35,
    fps,
    config: { damping: 12, stiffness: 160, mass: 0.75 },
  });

  // Relaxed macOS cursor glide directly onto center of "Bayar & Cetak Struk" button (960, 668)
  const cursorX = interpolate(frame, [4, 26, 46, 62], [1180, 960, 960, 1060], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorY = interpolate(frame, [4, 26, 46, 62], [820, 668, 668, 740], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorOpacity = interpolate(frame, [42, 56], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const clickProgress = interpolate(frame, [27, 37], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleProgress = interpolate(frame, [28, 52], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Smooth, unhurried dissolve of CTA card (kept mounted for zero reflow)
  const ctaProgressOut = interpolate(frame, [56, 78], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.4, 0, 0.2, 1),
  });
  const ctaOpacity = 1 - ctaProgressOut;
  const ctaScale = interpolate(ctaProgressOut, [0, 1], [1, 0.85]);
  const ctaBlur = interpolate(ctaProgressOut, [0, 1], [0, 14]);
  const ctaLiftY = interpolate(ctaProgressOut, [0, 1], [0, -24]);

  // Phase 2: ZelloPOS Brand Lockup emerges smoothly and holds calmly
  const brandEnter = spring({
    frame: frame - 64,
    fps,
    config: { damping: 16, stiffness: 95, mass: 1.0 },
  });
  const brandOpacity = interpolate(frame, [62, 82], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const brandScale = interpolate(brandEnter, [0, 1], [0.86, 1]);
  const brandY = interpolate(brandEnter, [0, 1], [28, 0]);
  const brandBlur = interpolate(frame, [62, 82], [10, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

  const glowScale = interpolate(frame, [32, 54, 78, 115], [1, 1.22, 1.16, 1.05], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.ease),
  });

  const isSuccess = frame >= 32;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        overflow: "hidden",
      }}
    >
      {/* Rich glowing lime ambient backdrop */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 1500,
          height: 860,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.38) 0%, rgba(16, 185, 129, 0.18) 42%, rgba(12, 15, 10, 0) 72%)",
          transform: `translate(-50%, -50%) scale(${glowScale})`,
          filter: "blur(75px)",
        }}
      />

      {/* Layer 1: Elevated Rich Payment Card */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          perspective: 1600,
          opacity: ctaOpacity,
          filter: ctaBlur > 0.2 ? `blur(${ctaBlur}px)` : "none",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 880,
            height: 430,
            borderRadius: 36,
            overflow: "hidden",
            border: `2.5px solid ${isSuccess ? "rgba(157, 229, 0, 0.85)" : "rgba(157, 229, 0, 0.72)"}`,
            boxShadow: isSuccess
              ? "0 50px 130px rgba(0, 0, 0, 0.75), 0 0 90px rgba(157, 229, 0, 0.45), inset 0 1px 0 rgba(255,255,255,0.2)"
              : "0 45px 120px rgba(0, 0, 0, 0.62), 0 0 70px rgba(157, 229, 0, 0.35), inset 0 1px 0 rgba(255,255,255,0.9)",
            transform: `translateY(${ctaLiftY}px) scale(${interpolate(enter, [0, 1], [0.88, 1]) * ctaScale}) rotateX(7deg) rotateY(-6deg) rotateZ(-1.5deg)`,
          }}
        >
          {/* PRE-CLICK STATE: Sleek ZelloPOS Checkout Summary Card */}
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(155deg, #ffffff 0%, #f9fcee 55%, #f1fcd4 100%)",
              padding: "34px 44px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              opacity: preClickOpacity,
            }}
          >
            {/* Header Row */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: COLORS.lime,
                    color: COLORS.limeInk,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Store size={22} strokeWidth={2.4} />
                </div>
                <div>
                  <div style={{ fontFamily: FONTS.sans, fontSize: 18, fontWeight: 700, color: COLORS.ink }}>
                    Kopi Senja
                  </div>
                  <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.inkMuted }}>
                    Kasir Utama · Shift Pagi
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: "7px 16px",
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.85)",
                  border: `1.5px solid ${COLORS.border}`,
                  fontFamily: FONTS.body,
                  fontSize: 14,
                  fontWeight: 600,
                  color: COLORS.inkMuted,
                }}
              >
                #INV-2048
              </div>
            </div>

            {/* Amount Highlight Row */}
            <div
              style={{
                padding: "20px 26px",
                borderRadius: 22,
                backgroundColor: "rgba(255,255,255,0.86)",
                border: `1.5px solid rgba(132, 204, 22, 0.35)`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 10px 30px rgba(28, 25, 23, 0.05)",
              }}
            >
              <div>
                <div style={{ fontFamily: FONTS.body, fontSize: 14, color: COLORS.inkMuted, fontWeight: 500 }}>
                  Total Tagihan · 3 item (4 pcs)
                </div>
                <div style={{ fontFamily: FONTS.sans, fontSize: 44, fontWeight: 700, color: COLORS.ink, letterSpacing: "-0.03em", marginTop: 2 }}>
                  Rp 118.000
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 18px",
                  borderRadius: 14,
                  backgroundColor: COLORS.limeSoft,
                  border: `1.5px solid ${COLORS.lime}`,
                  fontFamily: FONTS.sans,
                  fontSize: 16,
                  fontWeight: 700,
                  color: COLORS.limeInk,
                }}
              >
                <QrCode size={18} strokeWidth={2.4} />
                QRIS
              </div>
            </div>

            {/* Primary CTA Button */}
            <div style={{ display: "flex", justifyContent: "center" }}>
              <div
                style={{
                  width: "100%",
                  height: 92,
                  borderRadius: 22,
                  background: `linear-gradient(135deg, ${COLORS.limeBright} 0%, ${COLORS.lime} 55%, #84cc16 100%)`,
                  color: COLORS.limeInk,
                  fontFamily: FONTS.sans,
                  fontSize: 32,
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 14,
                  boxShadow: "0 16px 40px rgba(132, 204, 22, 0.48), inset 0 1px 0 rgba(255,255,255,0.65)",
                  transform: `scale(${clickProgress > 0 && clickProgress < 1 ? 0.95 : 1})`,
                }}
              >
                <Printer size={30} strokeWidth={2.4} />
                Bayar &amp; Cetak Struk
              </div>
            </div>
          </AbsoluteFill>

          {/* SUCCESS STATE: Premium Dark Olive-Emerald Receipt Confirmation Card */}
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(145deg, #16220e 0%, #0f160b 52%, #192d10 100%)",
              padding: "36px 44px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "center",
              opacity: successOpacity,
            }}
          >
            {/* Inner subtle radial lime glow */}
            <div
              style={{
                position: "absolute",
                top: -110,
                left: "50%",
                width: 640,
                height: 360,
                borderRadius: "50%",
                background:
                  "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.34) 0%, rgba(16, 185, 129, 0.14) 45%, rgba(0,0,0,0) 72%)",
                transform: "translateX(-50%)",
                filter: "blur(40px)",
                pointerEvents: "none",
              }}
            />

            {/* Decorative corner sparkles */}
            <div
              style={{
                position: "absolute",
                top: 38,
                left: 62,
                transform: `scale(${sparklePop})`,
                opacity: sparklePop * 0.9,
              }}
            >
              <SparkleIcon size={28} rotation={interpolate(frame, [34, 78], [0, 60])} />
            </div>
            <div
              style={{
                position: "absolute",
                top: 56,
                right: 68,
                transform: `scale(${sparklePop * 0.85})`,
                opacity: sparklePop * 0.85,
              }}
            >
              <SparkleIcon size={36} rotation={interpolate(frame, [34, 78], [20, -45])} />
            </div>

            {/* Top Verified Pill */}
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 18px",
                borderRadius: 999,
                backgroundColor: "rgba(157, 229, 0, 0.14)",
                border: "1px solid rgba(157, 229, 0, 0.38)",
                color: COLORS.lime,
                fontFamily: FONTS.body,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              <ShieldCheck size={15} strokeWidth={2.5} />
              Transaksi Terverifikasi
            </div>

            {/* Center Glowing Check Medallion + Title */}
            <div
              style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 16,
                transform: `scale(${interpolate(successT, [0, 1], [0.85, 1])})`,
              }}
            >
              <div style={{ position: "relative", width: 92, height: 92, display: "flex", alignItems: "center", justifyContent: "center" }}>
                {/* Expanding Celebration Ring */}
                <div
                  style={{
                    position: "absolute",
                    inset: -6,
                    borderRadius: "50%",
                    border: `3px solid ${COLORS.lime}`,
                    transform: `scale(${ringPulse})`,
                    opacity: ringOpacity,
                  }}
                />
                {/* Glowing Lime Circle */}
                <div
                  style={{
                    width: 86,
                    height: 86,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, #d9f99d 0%, ${COLORS.lime} 55%, #84cc16 100%)`,
                    color: COLORS.limeInk,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 14px 40px rgba(157, 229, 0, 0.55)",
                  }}
                >
                  <Check size={48} strokeWidth={3.2} />
                </div>
              </div>

              <div style={{ textAlign: "center" }}>
                <div
                  style={{
                    fontFamily: FONTS.sans,
                    fontSize: 44,
                    fontWeight: 700,
                    color: "#ffffff",
                    letterSpacing: "-0.03em",
                    lineHeight: 1.1,
                  }}
                >
                  Pembayaran <span style={{ color: COLORS.lime }}>Berhasil</span>
                </div>
                <div
                  style={{
                    fontFamily: FONTS.body,
                    fontSize: 16,
                    color: "rgba(255, 255, 255, 0.68)",
                    marginTop: 6,
                  }}
                >
                  Kopi Senja · #INV-2048 · 31 Des 2026
                </div>
              </div>
            </div>

            {/* Bottom Frosted Stats Row */}
            <div
              style={{
                position: "relative",
                width: "100%",
                display: "grid",
                gridTemplateColumns: "1.25fr 1fr 1fr",
                gap: 14,
              }}
            >
              <StatPill label="Total Dibayar" value="Rp 118.000" highlight />
              <StatPill label="Metode Bayar" value="QRIS · Instan" />
              <StatPill label="Status Struk" value="Tercetak" icon />
            </div>
          </AbsoluteFill>
        </div>
      </AbsoluteFill>

      {/* Cursor retreats and fades smoothly */}
      <HandCursor
        x={cursorX}
        y={cursorY}
        clickProgress={clickProgress}
        rippleProgress={rippleProgress}
        opacity={cursorOpacity}
        scale={1.35}
      />

      {/* Layer 2: Brand Lockup Outro */}
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          opacity: brandOpacity,
          filter: brandBlur > 0.2 ? `blur(${brandBlur}px)` : "none",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
            transform: `translateY(${brandY}px) scale(${brandScale})`,
          }}
        >
          <div style={{ position: "relative" }}>
            <Img
              src={staticFile("zellopos-icon.svg")}
              style={{
                width: 118,
                height: 118,
                borderRadius: 28,
                boxShadow: "0 20px 60px rgba(157, 229, 0, 0.45)",
              }}
            />
            <div style={{ position: "absolute", top: -22, right: -26 }}>
              <SparkleIcon size={46} rotation={interpolate(frame, [64, 119], [0, 75])} />
            </div>
          </div>

          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: 82,
              fontWeight: 700,
              color: "#ffffff",
              letterSpacing: "-0.04em",
              lineHeight: 1,
            }}
          >
            Zello<span style={{ color: COLORS.lime }}>POS</span>
          </div>

          <div
            style={{
              fontFamily: FONTS.body,
              fontSize: 28,
              color: "rgba(255, 255, 255, 0.78)",
              fontWeight: 400,
            }}
          >
            Kasir modern. Cepat &amp; offline-ready.
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const StatPill: React.FC<{
  label: string;
  value: string;
  highlight?: boolean;
  icon?: boolean;
}> = ({ label, value, highlight, icon }) => (
  <div
    style={{
      padding: "14px 18px",
      borderRadius: 18,
      backgroundColor: highlight
        ? "rgba(157, 229, 0, 0.14)"
        : "rgba(255, 255, 255, 0.06)",
      border: highlight
        ? "1px solid rgba(157, 229, 0, 0.4)"
        : "1px solid rgba(255, 255, 255, 0.12)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 3,
    }}
  >
    <span
      style={{
        fontFamily: FONTS.body,
        fontSize: 12,
        color: "rgba(255, 255, 255, 0.56)",
        fontWeight: 500,
      }}
    >
      {label}
    </span>
    <span
      style={{
        fontFamily: FONTS.sans,
        fontSize: 19,
        fontWeight: 700,
        color: highlight ? COLORS.lime : "#ffffff",
        display: "flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      {icon && <ReceiptText size={16} color={COLORS.lime} />}
      {value}
    </span>
  </div>
);
