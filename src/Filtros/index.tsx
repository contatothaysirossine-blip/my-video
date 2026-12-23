import { loadFont } from "@remotion/google-fonts/Montserrat";
import {
  AbsoluteFill,
  CalculateMetadataFunction,
  Img,
  staticFile,
} from "remotion";
import { z } from "zod";

const { fontFamily } = loadFont("normal", {
  weights: ["800"],
  subsets: ["latin", "latin-ext"],
});

const COLUNAS = 5;
const LARGURA = 480;
const ESPACO = 24;
const ROTULO = 60;

export const filtrosSchema = z.object({
  proporcao: z.number(),
  itens: z.array(
    z.object({ id: z.string(), rotulo: z.string(), imagem: z.string() }),
  ),
});
type Props = z.infer<typeof filtrosSchema>;

export const filtrosMetadata: CalculateMetadataFunction<Props> = ({
  props,
}) => {
  const linhas = Math.max(1, Math.ceil(props.itens.length / COLUNAS));
  const altura = Math.round(LARGURA / props.proporcao) + ROTULO;
  return {
    width: COLUNAS * LARGURA + (COLUNAS + 1) * ESPACO,
    height: linhas * altura + (linhas + 1) * ESPACO,
  };
};

export const Filtros: React.FC<Props> = ({ itens }) => (
  <AbsoluteFill
    style={{
      backgroundColor: "#141414",
      padding: ESPACO,
      display: "grid",
      gridTemplateColumns: `repeat(${COLUNAS}, ${LARGURA}px)`,
      gap: ESPACO,
      alignContent: "start",
      fontFamily,
      fontWeight: 800,
      color: "#FFFFFF",
    }}
  >
    {itens.map((item) => (
      <div key={item.id}>
        <Img
          src={staticFile(item.imagem)}
          style={{ width: LARGURA, display: "block" }}
        />
        <div
          style={{ height: ROTULO, lineHeight: `${ROTULO}px`, fontSize: 28 }}
        >
          {item.rotulo}
        </div>
      </div>
    ))}
  </AbsoluteFill>
);
