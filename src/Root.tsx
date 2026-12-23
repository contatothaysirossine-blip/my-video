import { Composition, Folder } from "remotion";
import { HelloWorld } from "./HelloWorld";
import { Logo } from "./HelloWorld/Logo";
import { Title } from "./HelloWorld/Title";
import { Filtros, filtrosMetadata, filtrosSchema } from "./Filtros";
import { Legendas, legendasMetadata, legendasSchema } from "./Legendas";

// Each <Composition> is an entry in the sidebar!

export const RemotionRoot: React.FC = () => {
  return (
    <>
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
        // You can take the "id" to render a video:
        // bunx remotion render HelloWorld
        id="HelloWorld"
        component={HelloWorld}
        durationInFrames={150}
        fps={30}
        width={1920}
        height={1080}
        // You can override these props for each render:
        // https://www.remotion.dev/docs/parametrized-rendering
        defaultProps={{
          titleText: "Welcome to Remotion",
          titleColor: "#000000",
        }}
      />
      <Composition
        // Preenchida por `npm run legendar -- video.mp4`
        id="Legendas"
        component={Legendas}
        schema={legendasSchema}
        calculateMetadata={legendasMetadata}
        durationInFrames={90}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          video: null,
          largura: 1080,
          altura: 1920,
          fps: 30,
          quadros: 90,
          estilo: "destaque" as const,
          cor: "#FFD60A",
          caixaAlta: true,
          posicao: 70,
          blocos: [
            [
              { texto: "Sua", inicioMs: 200, fimMs: 500 },
              { texto: "legenda", inicioMs: 500, fimMs: 1000 },
              { texto: "automática", inicioMs: 1000, fimMs: 1800 },
            ],
          ],
        }}
      />
      <Composition
        // Preenchida por `npm run filtros -- video.mp4`
        id="Filtros"
        component={Filtros}
        schema={filtrosSchema}
        calculateMetadata={filtrosMetadata}
        durationInFrames={1}
        fps={30}
        width={2544}
        height={1080}
        defaultProps={{ proporcao: 1, itens: [] }}
      />
    </>
  );
};
