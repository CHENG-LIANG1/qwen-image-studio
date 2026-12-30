import { compile } from "tailwindcss";
import { readdirSync } from "node:fs";
const components = readdirSync("ui")
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => readFileSync("ui/" + f, "utf8"))
  .join(" ");
const compiler = await compile(
  readFileSync("node_modules/tailwindcss/theme.css", "utf8") +
    `
@theme {--color-background:#151618;--color-popover:#252629;--color-popover-foreground:#eee;--color-accent:#393b40;--color-accent-foreground:white;--color-primary:#ebc49a;--color-primary-foreground:#161719;--color-muted:#47484a;--color-muted-foreground:#a6a7aa;--color-input:#3b3d41;--color-ring:#ebc49a}
@layer utilities {@tailwind utilities;}`,
);
const utilities = compiler.build(components.split(/[\s"`]+/));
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
  `<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qwen · 生图工作台</title><style>${utilities}${readFileSync("node_modules/yet-another-react-lightbox/dist/styles.css")}${readFileSync("studio.css")}</style><div id="root"></div><script>${local}${script}</script></html>`,
);
renameSync("../index.next", "../index.html");
