import { continueRender, delayRender, staticFile } from "remotion";
import fonts from "./fonts.json";

// Fontes servidas localmente (public/fonts) para o render não depender da internet
export const fontFamily = "Montserrat";
export const serif = "Playfair Display";

const handle = delayRender("Carregando fontes locais");
Promise.all(
  fonts.map((f) => {
    const face = new FontFace(f.family, `url(${staticFile(`fonts/${f.file}`)}) format('woff2')`, {
      style: f.style,
      weight: f.family === "Montserrat" ? "100 900" : "400 900",
      unicodeRange: f.range,
    });
    document.fonts.add(face);
    return face.load();
  }),
).then(() => continueRender(handle));
