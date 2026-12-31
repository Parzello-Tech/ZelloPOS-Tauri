import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Banknote, Check, CreditCard, Printer, QrCode, ReceiptText } from "lucide-react";
import { HandCursor } from "../components/Cursor";
import { COLORS, FONTS } from "../theme";

export const CashierDarkScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Calm, relaxed 3D swoop up from dark background
  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 82, mass: 1.05 },
  });

  const qrisPop = spring({
    frame: frame - 72,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.85 },
  });
  const printPop = spring({
    frame: frame - 128,
    fps,
    config: { damping: 14, stiffness: 150, mass: 0.85 },
  });

  const frameY = interpolate(enter, [0, 1], [380, 0]);
  const rotateX = interpolate(frame, [0, 44, 130, 192], [14, 5, 3.5, 2.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const rotateY = interpolate(frame, [0, 44, 130, 192], [12, 6, -3.5, -5.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const rotateZ = interpolate(frame, [0, 44, 130, 192], [-2.5, -1.2, 0.8, 1.2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // Relaxed pan down to showcase options (payment method -> print options -> CTA)
  const panY = interpolate(frame, [38, 150], [28, -135], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  });
  const zoomScale = interpolate(frame, [0, 40, 110, 180], [0.92, 0.99, 1.05, 1.1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // Precise macOS cursor choreography directly on card/button centers:
  // Click 1: Center of QRIS card (398, 375)
  // Click 2: Center of "Cetak Struk Otomatis" toggle (215, 516)
  // Glide: Center of "Bayar & Cetak Struk" button (546, 770)
  const cursorX = interpolate(frame, [28, 66, 94, 122, 152, 182], [240, 398, 398, 215, 215, 546], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorY = interpolate(frame, [28, 66, 94, 122, 152, 182], [440, 375, 375, 516, 516, 770], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const click1 = interpolate(frame, [68, 78], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ripple1 = interpolate(frame, [69, 92], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const click2 = interpolate(frame, [124, 134], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const ripple2 = interpolate(frame, [125, 148], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const qrisSelected = frame >= 72;
  const autoPrintSelected = frame >= 128;

  // Seamless handoff to TransitionSeries fade
  const sceneExitOpacity = 1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgDark,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
        opacity: sceneExitOpacity,
        perspective: 1800,
      }}
    >
      {/* Dramatic glowing lime & emerald dark backdrop (matches reference dark neon glow) */}
      <div
        style={{
          position: "absolute",
          top: -220,
          left: "50%",
          width: 1700,
          height: 920,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.28) 0%, rgba(16, 185, 129, 0.16) 38%, rgba(12, 15, 10, 0) 72%)",
          transform: "translateX(-50%)",
          filter: "blur(70px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: -260,
          right: -140,
          width: 1100,
          height: 700,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(132, 204, 22, 0.34) 0%, rgba(16, 185, 129, 0.12) 45%, rgba(12, 15, 10, 0) 72%)",
          filter: "blur(80px)",
        }}
      />

      {/* Top glow rim */}
      <div
        style={{
          position: "relative",
          width: 1420,
          height: 830,
          borderRadius: 28,
          backgroundColor: COLORS.surface,
          border: `3px solid ${COLORS.lime}`,
          boxShadow:
            "0 45px 120px rgba(0, 0, 0, 0.65), 0 0 65px rgba(157, 229, 0, 0.42), 0 0 18px rgba(16, 185, 129, 0.35)",
          transform: `translateY(${frameY + panY}px) scale(${zoomScale}) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Checkout Header */}
        <div
          style={{
            height: 62,
            borderBottom: `1px solid ${COLORS.border}`,
            padding: "0 32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#fafaf9",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontFamily: FONTS.sans, fontSize: 18, fontWeight: 700, color: COLORS.ink }}>
              Kasir &amp; Pembayaran
            </span>
            <span
              style={{
                padding: "4px 12px",
                borderRadius: 999,
                backgroundColor: COLORS.limeSoft,
                color: COLORS.limeInk,
                fontFamily: FONTS.body,
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              #INV-2048
            </span>
          </div>
          <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.inkMuted }}>
            Kopi Senja · Shift Pagi
          </div>
        </div>

        {/* Split Content: Left Checkout Form / Right Live Thermal Receipt */}
        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1.28fr 1fr", overflow: "hidden" }}>
          {/* Left Panel */}
          <div style={{ padding: "30px 38px", display: "flex", flexDirection: "column", gap: 22, borderRight: `1px solid ${COLORS.border}` }}>
            <div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 28, fontWeight: 700, color: COLORS.ink, letterSpacing: "-0.02em" }}>
                Selesaikan pembayaran
              </div>
              <div style={{ fontFamily: FONTS.body, fontSize: 14, color: COLORS.inkMuted, marginTop: 4 }}>
                Pilih metode bayar &amp; opsi cetak struk instan
              </div>
            </div>

            {/* Cart Summary Card */}
            <div
              style={{
                padding: "16px 20px",
                borderRadius: 16,
                backgroundColor: "#fafaf9",
                border: `1px solid ${COLORS.border}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.inkMuted }}>
                  3 item · 4 pcs
                </div>
                <div style={{ fontFamily: FONTS.sans, fontSize: 15, fontWeight: 600, color: COLORS.ink, marginTop: 2 }}>
                  Kopi Susu Gula Aren, Croissant, Matcha
                </div>
              </div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 30, fontWeight: 700, color: COLORS.ink }}>
                Rp 118.000
              </div>
            </div>

            {/* Payment Method Cards */}
            <div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 15, fontWeight: 700, color: COLORS.ink, marginBottom: 12 }}>
                Metode Pembayaran
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
                <MethodCard icon={Banknote} label="Tunai" sub="Hitung kembalian" active={!qrisSelected} />
                <MethodCard
                  icon={QrCode}
                  label="QRIS"
                  sub="Konfirmasi instan"
                  active={qrisSelected}
                  scale={qrisSelected ? interpolate(qrisPop, [0, 1], [0.9, 1]) : 1}
                />
                <MethodCard icon={CreditCard} label="Transfer" sub="Upload bukti" active={false} />
              </div>
            </div>

            {/* Receipt Options */}
            <div>
              <div style={{ fontFamily: FONTS.sans, fontSize: 15, fontWeight: 700, color: COLORS.ink, marginBottom: 12 }}>
                Opsi Struk &amp; Printer
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <ToggleOption
                  icon={Printer}
                  label="Cetak Struk Otomatis"
                  sub="Thermal 58mm · LAN"
                  checked={autoPrintSelected}
                  scale={autoPrintSelected ? interpolate(printPop, [0, 1], [0.92, 1]) : 1}
                />
                <ToggleOption
                  icon={ReceiptText}
                  label="Simpan Struk Digital"
                  sub="Tautan QR publik"
                  checked={true}
                />
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div style={{ marginTop: "auto", display: "flex", gap: 14, paddingTop: 6 }}>
              <div
                style={{
                  flex: 1,
                  padding: "16px",
                  borderRadius: 14,
                  border: `1.5px solid ${COLORS.border}`,
                  textAlign: "center",
                  fontFamily: FONTS.sans,
                  fontSize: 16,
                  fontWeight: 600,
                  color: COLORS.inkMuted,
                }}
              >
                Simpan Hold Bill
              </div>
              <div
                style={{
                  flex: 1.5,
                  padding: "16px",
                  borderRadius: 14,
                  backgroundColor: COLORS.lime,
                  color: COLORS.limeInk,
                  textAlign: "center",
                  fontFamily: FONTS.sans,
                  fontSize: 17,
                  fontWeight: 700,
                  boxShadow: "0 12px 30px rgba(157, 229, 0, 0.45)",
                }}
              >
                Bayar &amp; Cetak Struk
              </div>
            </div>
          </div>

          {/* Right Panel: Thermal Receipt Preview */}
          <div
            style={{
              backgroundColor: "#f5f5f4",
              padding: "30px 36px",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                width: "100%",
                backgroundColor: "#ffffff",
                borderRadius: 18,
                padding: "28px 28px",
                boxShadow: "0 16px 40px rgba(28, 25, 23, 0.08)",
                border: `1px solid ${COLORS.border}`,
                fontFamily: FONTS.body,
                display: "flex",
                flexDirection: "column",
                gap: 14,
              }}
            >
              <div style={{ textAlign: "center", borderBottom: `1.5px dashed ${COLORS.border}`, paddingBottom: 14 }}>
                <div style={{ fontFamily: FONTS.sans, fontSize: 22, fontWeight: 700, color: COLORS.ink }}>
                  KOPI SENJA
                </div>
                <div style={{ fontSize: 12, color: COLORS.inkMuted, marginTop: 2 }}>
                  Jl. Braga No. 42, Bandung
                </div>
                <div style={{ fontSize: 12, color: COLORS.inkSubtle, marginTop: 2 }}>
                  #INV-2048 · 31 Des 2026 10:24
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13.5, color: COLORS.ink }}>
                <ReceiptRow name="Kopi Susu Gula Aren" qty="2x 24.000" total="Rp 48.000" />
                <ReceiptRow name="Croissant Butter" qty="1x 32.000" total="Rp 32.000" />
                <ReceiptRow name="Matcha Latte Iced" qty="1x 38.000" total="Rp 38.000" />
              </div>

              <div style={{ borderTop: `1.5px dashed ${COLORS.border}`, paddingTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: FONTS.sans, fontSize: 15, fontWeight: 700, color: COLORS.ink }}>
                  Total Tagihan
                </span>
                <span style={{ fontFamily: FONTS.sans, fontSize: 24, fontWeight: 700, color: COLORS.limeInk }}>
                  Rp 118.000
                </span>
              </div>

              <div
                style={{
                  marginTop: 4,
                  padding: "10px 14px",
                  borderRadius: 10,
                  backgroundColor: qrisSelected ? COLORS.limeSoft : "#fafaf9",
                  border: `1px solid ${qrisSelected ? COLORS.lime : COLORS.border}`,
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: qrisSelected ? COLORS.limeInk : COLORS.inkMuted,
                }}
              >
                <span>Metode</span>
                <span>{qrisSelected ? "QRIS · INSTAN" : "TUNAI"}</span>
              </div>

              {/* Faux Barcode */}
              <div style={{ marginTop: 12, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ display: "flex", gap: 3, height: 38, alignItems: "stretch" }}>
                  {[3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 3, 1, 2, 4, 1, 2, 1, 3].map((w, i) => (
                    <div key={i} style={{ width: w * 2, backgroundColor: COLORS.ink, borderRadius: 1 }} />
                  ))}
                </div>
                <div style={{ fontSize: 11, color: COLORS.inkSubtle, letterSpacing: "0.2em" }}>
                  2048-3112-2026
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Crisp Hand Cursor */}
        <HandCursor
          x={cursorX}
          y={cursorY}
          clickProgress={frame < 105 ? click1 : click2}
          rippleProgress={frame < 105 ? ripple1 : ripple2}
          scale={1.15}
        />
      </div>
    </AbsoluteFill>
  );
};

const MethodCard: React.FC<{
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
  sub: string;
  active: boolean;
  scale?: number;
}> = ({ icon: Icon, label, sub, active, scale = 1 }) => (
  <div
    style={{
      padding: "16px 14px",
      borderRadius: 14,
      backgroundColor: active ? COLORS.limeSoft : "#ffffff",
      border: `2px solid ${active ? COLORS.limeDark : COLORS.border}`,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
      boxShadow: active ? "0 8px 20px rgba(132, 204, 22, 0.22)" : "none",
      transform: `scale(${scale})`,
    }}
  >
    <div style={{ color: active ? COLORS.limeInk : COLORS.inkMuted }}>
      <Icon size={22} strokeWidth={2.3} />
    </div>
    <div style={{ fontFamily: FONTS.sans, fontSize: 15, fontWeight: 700, color: active ? COLORS.limeInk : COLORS.ink }}>
      {label}
    </div>
    <div style={{ fontFamily: FONTS.body, fontSize: 11.5, color: COLORS.inkMuted }}>{sub}</div>
  </div>
);

const ToggleOption: React.FC<{
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
  sub: string;
  checked: boolean;
  scale?: number;
}> = ({ icon: Icon, label, sub, checked, scale = 1 }) => (
  <div
    style={{
      padding: "14px 16px",
      borderRadius: 14,
      backgroundColor: checked ? COLORS.limeSoft : "#fafaf9",
      border: `1.5px solid ${checked ? COLORS.lime : COLORS.border}`,
      display: "flex",
      alignItems: "center",
      gap: 12,
      transform: `scale(${scale})`,
    }}
  >
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: checked ? COLORS.lime : "#e7e5e4",
        color: checked ? COLORS.limeInk : COLORS.inkMuted,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {checked ? <Check size={18} strokeWidth={2.8} /> : <Icon size={17} />}
    </div>
    <div>
      <div style={{ fontFamily: FONTS.sans, fontSize: 13.5, fontWeight: 700, color: COLORS.ink }}>{label}</div>
      <div style={{ fontFamily: FONTS.body, fontSize: 11.5, color: COLORS.inkMuted }}>{sub}</div>
    </div>
  </div>
);

const ReceiptRow: React.FC<{ name: string; qty: string; total: string }> = ({ name, qty, total }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
    <div>
      <div style={{ fontWeight: 600 }}>{name}</div>
      <div style={{ fontSize: 12, color: COLORS.inkSubtle }}>{qty}</div>
    </div>
    <div style={{ fontWeight: 600 }}>{total}</div>
  </div>
);
