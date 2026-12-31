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
import {
  Banknote,
  Boxes,
  Box,
  Calculator,
  ChevronRight,
  History,
  Home,
  LayoutGrid,
  Printer,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { HandCursor } from "../components/Cursor";
import { COLORS, FONTS } from "../theme";

const CHART_POINTS = [
  { x: 0, y: 120, day: "09:00" },
  { x: 110, y: 98, day: "11:00" },
  { x: 220, y: 104, day: "13:00" },
  { x: 330, y: 66, day: "15:00" },
  { x: 440, y: 74, day: "17:00" },
  { x: 550, y: 38, day: "19:00" },
  { x: 660, y: 20, day: "21:00" },
];

const buildPath = (pts: typeof CHART_POINTS) =>
  pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");

const QUICK_TILES = [
  { label: "Transaksi", icon: Banknote, bg: COLORS.tileTxBg, fg: COLORS.tileTxFg },
  { label: "Produk", icon: Box, bg: COLORS.tileProdBg, fg: COLORS.tileProdFg },
  { label: "Kelola Stok", icon: Boxes, bg: COLORS.tileStockBg, fg: COLORS.tileStockFg },
  { label: "Kategori", icon: LayoutGrid, bg: COLORS.tileCatBg, fg: COLORS.tileCatFg },
  { label: "Printer", icon: Printer, bg: COLORS.tilePrintBg, fg: COLORS.tilePrintFg },
  { label: "Laba & HPP", icon: Calculator, bg: COLORS.tileProfitBg, fg: COLORS.tileProfitFg },
];

export const DashboardScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Calm, smooth 3D window sweep up from bottom
  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 82, mass: 1.05 },
  });

  const translateY = interpolate(enter, [0, 1], [380, 0]);
  const rotateX = interpolate(frame, [0, 42, 86, 122], [14, 5, 3, 2], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const rotateY = interpolate(frame, [0, 42, 86, 122], [-14, -7, -3, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const rotateZ = interpolate(frame, [0, 42, 86, 122], [3, 1.5, 0.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // Gentle bouncy pop on "Buka Kasir" button click
  const buttonClickBounce = spring({
    frame: frame - 90,
    fps,
    config: { damping: 13, stiffness: 155, mass: 0.85 },
  });

  // Relaxed zoom toward the "Buka Kasir" button
  const zoomScale = interpolate(frame, [0, 40, 74, 112], [0.89, 0.96, 1.01, 1.15], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const zoomX = interpolate(frame, [74, 112], [0, -140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const zoomY = interpolate(frame, [74, 112], [0, 76], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // Relaxed chart draw progress
  const chartProgress = interpolate(frame, [18, 68], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });

  // Relaxed KPI counter
  const omzetValue = Math.round(
    interpolate(frame, [16, 66], [0, 4850000], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  ).toLocaleString("id-ID");

  const txValue = Math.round(
    interpolate(frame, [18, 66], [0, 127], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    })
  );

  // Relaxed macOS cursor glide directly onto center of "Buka Kasir" button
  const cursorOpacity = interpolate(frame, [46, 58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorX = interpolate(frame, [46, 84], [1020, 1344], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const cursorY = interpolate(frame, [46, 84], [480, 108], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.22, 1, 0.36, 1),
  });
  const clickProgress = interpolate(frame, [87, 97], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const rippleProgress = interpolate(frame, [88, 112], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Seamless handoff to TransitionSeries
  const sceneOpacity = 1;

  const linePath = buildPath(CHART_POINTS);
  const areaPath = `${linePath} L 660 160 L 0 160 Z`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgLight,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
        opacity: sceneOpacity,
        perspective: 1800,
      }}
    >
      {/* Ambient soft lime glow */}
      <div
        style={{
          position: "absolute",
          bottom: -240,
          left: "50%",
          width: 1700,
          height: 820,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at center, rgba(157, 229, 0, 0.30) 0%, rgba(163, 230, 53, 0.12) 45%, rgba(255,255,255,0) 72%)",
          transform: "translateX(-50%)",
          filter: "blur(60px)",
        }}
      />

      {/* 3D Browser/App Mockup Window */}
      <div
        style={{
          position: "relative",
          width: 1460,
          height: 840,
          borderRadius: 26,
          backgroundColor: COLORS.surface,
          border: `2px solid rgba(157, 229, 0, 0.55)`,
          boxShadow:
            "0 40px 100px rgba(28, 25, 23, 0.18), 0 0 0 1px rgba(255,255,255,0.8) inset, 0 0 60px rgba(157, 229, 0, 0.25)",
          transform: `translate(${zoomX}px, ${translateY + zoomY}px) scale(${zoomScale}) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
          transformStyle: "preserve-3d",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Window Top Chrome */}
        <div
          style={{
            height: 46,
            backgroundColor: "#f5f5f4",
            borderBottom: `1px solid ${COLORS.border}`,
            display: "flex",
            alignItems: "center",
            padding: "0 20px",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", gap: 8 }}>
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#f87171" }} />
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#fbbf24" }} />
            <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#4ade80" }} />
          </div>
          <div
            style={{
              marginLeft: 20,
              padding: "5px 18px",
              borderRadius: 8,
              backgroundColor: "#ffffff",
              border: `1px solid ${COLORS.border}`,
              fontFamily: FONTS.body,
              fontSize: 13,
              color: COLORS.inkMuted,
            }}
          >
            zellopos.app/dashboard
          </div>
        </div>

        {/* App Body */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {/* Sidebar (exact ZelloPOS sidebar structure) */}
          <div
            style={{
              width: 264,
              backgroundColor: COLORS.sidebar,
              borderRight: `1px solid ${COLORS.border}`,
              padding: "22px 16px",
              display: "flex",
              flexDirection: "column",
              gap: 18,
            }}
          >
            {/* Brand + Store Switcher */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "0 6px" }}>
              <Img
                src={staticFile("zellopos-icon.svg")}
                style={{ width: 38, height: 38, borderRadius: 10 }}
              />
              <div>
                <div style={{ fontFamily: FONTS.sans, fontWeight: 700, fontSize: 18, color: COLORS.ink }}>
                  ZelloPOS
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 5, fontFamily: FONTS.body, fontSize: 12, color: COLORS.inkMuted }}>
                  <Store size={12} /> Kopi Senja · Utama
                </div>
              </div>
            </div>

            {/* Nav Groups */}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.inkSubtle, padding: "4px 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Utama
              </div>
              <SidebarItem icon={Home} label="Halaman Utama" active />
              <SidebarItem icon={History} label="Riwayat Transaksi" />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.inkSubtle, padding: "4px 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Katalog &amp; Stok
              </div>
              <SidebarItem icon={Box} label="Daftar Produk" />
              <SidebarItem icon={LayoutGrid} label="Kategori" />
              <SidebarItem icon={Boxes} label="Kelola Stok" />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.inkSubtle, padding: "4px 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                Operasional
              </div>
              <SidebarItem icon={Printer} label="Cetak & Struk" />
              <SidebarItem icon={ReceiptText} label="Kustomisasi Struk" />
              <SidebarItem icon={RefreshCw} label="Antrean Sync" />
            </div>

            {/* Bottom Sync Badge */}
            <div
              style={{
                marginTop: "auto",
                padding: "12px 14px",
                borderRadius: 12,
                backgroundColor: COLORS.limeSoft,
                border: `1px solid ${COLORS.lime}`,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  backgroundColor: COLORS.limeDark,
                }}
              />
              <span style={{ fontFamily: FONTS.body, fontSize: 12, fontWeight: 600, color: COLORS.limeInk }}>
                Offline-ready · Tersinkron
              </span>
            </div>
          </div>

          {/* Main Dashboard Content */}
          <div style={{ flex: 1, padding: "28px 34px", backgroundColor: "#fcfcfb", display: "flex", flexDirection: "column", gap: 22 }}>
            {/* Header Row */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontFamily: FONTS.sans, fontSize: 32, fontWeight: 700, color: COLORS.ink, letterSpacing: "-0.03em" }}>
                  Selamat datang, <span style={{ color: COLORS.limeDark }}>Budi</span>
                </div>
                <div style={{ fontFamily: FONTS.body, fontSize: 14, color: COLORS.inkMuted, marginTop: 4 }}>
                  Ringkasan performa Kopi Senja hari ini · 31 Des 2026
                </div>
              </div>

              {/* Primary CTA Button */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "13px 26px",
                  borderRadius: 14,
                  backgroundColor: COLORS.lime,
                  color: COLORS.limeInk,
                  fontFamily: FONTS.sans,
                  fontSize: 16,
                  fontWeight: 700,
                  boxShadow:
                    clickProgress > 0 && clickProgress < 1
                      ? "0 2px 10px rgba(157, 229, 0, 0.4)"
                      : "0 10px 24px rgba(157, 229, 0, 0.42)",
                  transform: `scale(${
                    clickProgress > 0 && clickProgress < 0.6
                      ? interpolate(clickProgress, [0, 0.5], [1, 0.91])
                      : frame >= 90
                        ? interpolate(buttonClickBounce, [0, 1], [0.91, 1])
                        : 1
                  })`,
                }}
              >
                <ShoppingCart size={18} strokeWidth={2.4} />
                Buka Kasir
              </div>
            </div>

            {/* Period Filter Pills */}
            <div style={{ display: "flex", gap: 8 }}>
              {["Hari Ini", "Minggu Ini", "Bulan Ini", "Semua"].map((p, idx) => (
                <div
                  key={p}
                  style={{
                    padding: "7px 16px",
                    borderRadius: 999,
                    backgroundColor: idx === 0 ? COLORS.ink : "#ffffff",
                    color: idx === 0 ? "#ffffff" : COLORS.inkMuted,
                    border: `1px solid ${idx === 0 ? COLORS.ink : COLORS.border}`,
                    fontFamily: FONTS.body,
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {p}
                </div>
              ))}
            </div>

            {/* KPI Cards Row */}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 18 }}>
              <div
                style={{
                  padding: "20px 22px",
                  borderRadius: 18,
                  backgroundColor: COLORS.surface,
                  border: `1px solid ${COLORS.border}`,
                  boxShadow: "0 4px 16px rgba(28, 25, 23, 0.04)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.inkMuted, fontWeight: 500 }}>
                    Omzet Hari Ini
                  </span>
                  <div style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.limeSoft, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.limeDark }}>
                    <Wallet size={16} />
                  </div>
                </div>
                <div style={{ fontFamily: FONTS.sans, fontSize: 32, fontWeight: 700, color: COLORS.ink, marginTop: 10, letterSpacing: "-0.02em" }}>
                  Rp {omzetValue}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6, fontSize: 13, color: COLORS.limeDark, fontWeight: 600, fontFamily: FONTS.body }}>
                  <TrendingUp size={14} /> +18,4% dibanding kemarin
                </div>
              </div>

              <div
                style={{
                  padding: "20px 22px",
                  borderRadius: 18,
                  backgroundColor: COLORS.surface,
                  border: `1px solid ${COLORS.border}`,
                  boxShadow: "0 4px 16px rgba(28, 25, 23, 0.04)",
                }}
              >
                <span style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.inkMuted, fontWeight: 500 }}>
                  Transaksi Hari Ini
                </span>
                <div style={{ fontFamily: FONTS.sans, fontSize: 32, fontWeight: 700, color: COLORS.ink, marginTop: 10 }}>
                  {txValue}
                </div>
                <div style={{ fontSize: 13, color: COLORS.inkMuted, marginTop: 6, fontFamily: FONTS.body }}>
                  Tunai · QRIS · Transfer
                </div>
              </div>

              <div
                style={{
                  padding: "20px 22px",
                  borderRadius: 18,
                  backgroundColor: COLORS.limeSoft,
                  border: `1.5px solid ${COLORS.lime}`,
                }}
              >
                <span style={{ fontFamily: FONTS.body, fontSize: 13, color: COLORS.limeInk, fontWeight: 600 }}>
                  Laba Bersih Estimasi
                </span>
                <div style={{ fontFamily: FONTS.sans, fontSize: 32, fontWeight: 700, color: COLORS.limeInk, marginTop: 10 }}>
                  Rp 1.920.000
                </div>
                <div style={{ fontSize: 13, color: COLORS.limeDark, fontWeight: 600, marginTop: 6, fontFamily: FONTS.body }}>
                  Margin kotor 39,6%
                </div>
              </div>
            </div>

            {/* Bottom Split: Chart + Quick Access */}
            <div style={{ display: "grid", gridTemplateColumns: "1.45fr 1fr", gap: 18, flex: 1 }}>
              {/* Revenue Area Chart */}
              <div
                style={{
                  padding: "22px 24px",
                  borderRadius: 18,
                  backgroundColor: COLORS.surface,
                  border: `1px solid ${COLORS.border}`,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                  <span style={{ fontFamily: FONTS.sans, fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
                    Grafik Penjualan Hari Ini
                  </span>
                  <span style={{ fontFamily: FONTS.body, fontSize: 12, color: COLORS.limeDark, backgroundColor: COLORS.limeSoft, padding: "4px 10px", borderRadius: 999, fontWeight: 600 }}>
                    Live
                  </span>
                </div>
                <svg viewBox="0 0 660 165" style={{ width: "100%", flex: 1, overflow: "visible" }}>
                  <defs>
                    <linearGradient id="zelloAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.lime} stopOpacity="0.45" />
                      <stop offset="100%" stopColor={COLORS.lime} stopOpacity="0.0" />
                    </linearGradient>
                    <clipPath id="chartRevealClip">
                      <rect x="0" y="0" width={660 * chartProgress} height="170" />
                    </clipPath>
                  </defs>
                  <g clipPath="url(#chartRevealClip)">
                    <path d={areaPath} fill="url(#zelloAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke={COLORS.limeDark}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {CHART_POINTS.map((p) => (
                      <circle key={p.day} cx={p.x} cy={p.y} r="5" fill="#ffffff" stroke={COLORS.limeDark} strokeWidth="3" />
                    ))}
                  </g>
                  {CHART_POINTS.map((p) => (
                    <text
                      key={p.day}
                      x={p.x}
                      y={162}
                      textAnchor="middle"
                      fontSize="11"
                      fill={COLORS.inkSubtle}
                      fontFamily={FONTS.body}
                    >
                      {p.day}
                    </text>
                  ))}
                </svg>
              </div>

              {/* Akses Cepat Pastel Grid (exact colors from pos-dashboard-view.tsx) */}
              <div
                style={{
                  padding: "22px 24px",
                  borderRadius: 18,
                  backgroundColor: COLORS.surface,
                  border: `1px solid ${COLORS.border}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <span style={{ fontFamily: FONTS.sans, fontSize: 17, fontWeight: 700, color: COLORS.ink }}>
                    Akses Cepat
                  </span>
                  <ChevronRight size={16} color={COLORS.inkSubtle} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
                  {QUICK_TILES.map((tile) => {
                    const Icon = tile.icon;
                    return (
                      <div
                        key={tile.label}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 8,
                          padding: "12px 6px",
                          borderRadius: 14,
                          backgroundColor: "#fafaf9",
                          border: `1px solid ${COLORS.border}`,
                        }}
                      >
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            backgroundColor: tile.bg,
                            color: tile.fg,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Icon size={21} strokeWidth={2.2} />
                        </div>
                        <span style={{ fontFamily: FONTS.body, fontSize: 12, fontWeight: 600, color: COLORS.ink }}>
                          {tile.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cursor interacting inside the window */}
        <HandCursor
          x={cursorX}
          y={cursorY}
          clickProgress={clickProgress}
          rippleProgress={rippleProgress}
          opacity={cursorOpacity}
          scale={1.15}
        />
      </div>
    </AbsoluteFill>
  );
};

const SidebarItem: React.FC<{
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
  active?: boolean;
}> = ({ icon: Icon, label, active }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "9px 12px",
      borderRadius: 10,
      backgroundColor: active ? COLORS.limeSoft : "transparent",
      color: active ? COLORS.limeInk : COLORS.inkMuted,
      fontFamily: FONTS.body,
      fontSize: 13.5,
      fontWeight: active ? 700 : 500,
    }}
  >
    <Icon size={16} strokeWidth={active ? 2.4 : 2} />
    {label}
  </div>
);
