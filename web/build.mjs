import { build } from "esbuild";
import { existsSync, readFileSync, writeFileSync, renameSync } from "node:fs";
const result = await build({
  entryPoints: ["studio.jsx"],
  bundle: true,
  write: false,
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
  target: "es2022",
});
const local = existsSync("local-images.js")
  ? `(()=>{window.sample="data:image/png;base64,${readFileSync("sample.png").toString("base64")}";${readFileSync("local-images.js", "utf8")}})();`
  : "";
const script = result.outputFiles[0].text.replaceAll(
  /<\/script/gi,
  "<\\/script",
);
writeFileSync(
  "../index.next",
  `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qwen · 生图工作台</title><style>${readFileSync("node_modules/yet-another-react-lightbox/dist/styles.css")}${readFileSync("studio.css")}</style><div id="root"></div><script>${local}${script}</script></html>`,
);
renameSync("../index.next", "../index.html");
