import { Composition, Folder } from "remotion";
import { HelloWorld } from "./HelloWorld";
import { Logo } from "./HelloWorld/Logo";
import { Title } from "./HelloWorld/Title";
import { Reel, clipFrames, END_CARD_FRAMES } from "./Reel/Reel";
import { FPS } from "./Reel/theme";
import type { Clip } from "./Reel/types";
import clipsJson from "./Reel/clips.json";
import clipsEp2Json from "./Reel/clips_ep2.json";

const clips = clipsJson as Clip[];
const clipsEp2 = clipsEp2Json as Clip[];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Reels-Episodio-1">
        {clips.map((clip) => (
          <Composition
            key={clip.id}
            id={clip.id}
            component={Reel}
            durationInFrames={clipFrames(clip) + END_CARD_FRAMES}
            fps={FPS}
            width={1080}
            height={1920}
            defaultProps={{ clip }}
          />
        ))}
      </Folder>
      <Folder name="Reels-Episodio-2">
        {clipsEp2.map((clip) => (
          <Composition
            key={clip.id}
            id={clip.id}
            component={Reel}
            durationInFrames={clipFrames(clip) + END_CARD_FRAMES}
            fps={FPS}
            width={1080}
            height={1920}
            defaultProps={{ clip }}
          />
        ))}
      </Folder>
      <Folder name="Elements">
        <Composition
          id="Logo"
          component={Logo}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            logoColor1: "#91EAE4",
            logoColor2: "#86A8E7",
          }}
        />
        <Composition
          id="Title"
          component={Title}
          durationInFrames={115}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{
            titleText: "Welcome to Remotion",
            titleColor: "#000000",
          }}
        />
      </Folder>
      <Composition
        id="HelloWorld"
        component={HelloWorld}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          titleText: "Welcome to Remotion",
          titleColor: "#000000",
        }}
      />
    </>
  );
};
