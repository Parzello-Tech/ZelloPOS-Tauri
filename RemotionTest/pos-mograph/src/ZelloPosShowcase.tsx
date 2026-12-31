import React from "react";
import { HtmlInCanvasMotionBlur } from "@remotion/motion-blur";
import { TransitionSeries, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Watermark } from "./components/Watermark";
import { CashierDarkScene } from "./scenes/CashierDarkScene";
import { DashboardScene } from "./scenes/DashboardScene";
import { FocusRowScene } from "./scenes/FocusRowScene";
import { IntroScene } from "./scenes/IntroScene";
import { OutroCtaScene } from "./scenes/OutroCtaScene";

/**
 * Relaxed, seamless timeline math with TransitionSeries:
 * 112 + 122 + 78 + 192 + 119 = 623
 * Overlaps: 24 + 24 + 26 + 24 = 98
 * Total = 623 - 98 = 525 frames (17.5s @ 30fps)
 */
export const ZelloPosShowcase: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // Switch watermark smoothly to light ink as we wipe into the dark Kasir scene (around frame 250)
  const isDarkPhase = frame >= 250;
  const watermarkOpacity =
    frame < 435
      ? isDarkPhase
        ? 0.68
        : 0.74
      : interpolate(frame, [435, 458], [0.68, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  return (
    <AbsoluteFill>
      {/* Subtle silky motion blur */}
      <HtmlInCanvasMotionBlur
        width={width}
        height={height}
        samples={8}
        shutterAngle={90}
      >
        <TransitionSeries>
          {/* Scene 1: Kinetic Typography Intro (0 - 112f, transition starts at 88f after full settle) */}
          <TransitionSeries.Sequence durationInFrames={112} name="Intro Kinetic">
            <IntroScene />
          </TransitionSeries.Sequence>

          <TransitionSeries.Transition
            presentation={slide({ direction: "from-bottom" })}
            timing={springTiming({
              durationInFrames: 24,
              config: { damping: 22, stiffness: 80, mass: 1.0 },
            })}
          />

          {/* Scene 2: 3D Hero Dashboard Reveal (58 - 180f) */}
          <TransitionSeries.Sequence durationInFrames={122} name="Dashboard 3D Reveal">
            <DashboardScene />
          </TransitionSeries.Sequence>

          <TransitionSeries.Transition
            presentation={slide({ direction: "from-right" })}
            timing={springTiming({
              durationInFrames: 24,
              config: { damping: 22, stiffness: 80, mass: 1.0 },
            })}
          />

          {/* Scene 3: Zoomed Transaction Strip Focus & Click (156 - 234f) */}
          <TransitionSeries.Sequence durationInFrames={78} name="Focus Row Click">
            <FocusRowScene />
          </TransitionSeries.Sequence>

          <TransitionSeries.Transition
            presentation={wipe({ direction: "from-bottom" })}
            timing={springTiming({
              durationInFrames: 26,
              config: { damping: 22, stiffness: 75, mass: 1.05 },
            })}
          />

          {/* Scene 4: Dramatic Dark 3D Kasir & Live Receipt (208 - 400f) */}
          <TransitionSeries.Sequence durationInFrames={192} name="Kasir Dark Checkout">
            <CashierDarkScene />
          </TransitionSeries.Sequence>

          <TransitionSeries.Transition
            presentation={fade()}
            timing={springTiming({
              durationInFrames: 24,
              config: { damping: 24, stiffness: 80 },
            })}
          />

          {/* Scene 5: Tight Macro CTA Click & Brand Lockup (376 - 495f) */}
          <TransitionSeries.Sequence durationInFrames={119} name="Outro CTA & Brand">
            <OutroCtaScene />
          </TransitionSeries.Sequence>
        </TransitionSeries>
      </HtmlInCanvasMotionBlur>

      {/* Crisp watermark outside motion blur, fades out smoothly before brand outro */}
      {watermarkOpacity > 0.01 && (
        <Watermark dark={isDarkPhase} opacity={watermarkOpacity} />
      )}
    </AbsoluteFill>
  );
};
