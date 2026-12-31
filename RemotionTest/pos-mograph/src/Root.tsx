import React from "react";
import { Composition } from "remotion";
import { ZelloPosShowcase } from "./ZelloPosShowcase";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ZelloPosShowcase"
        component={ZelloPosShowcase}
        durationInFrames={525}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
