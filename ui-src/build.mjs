import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outHtml = path.resolve(__dirname, "..", "ui", "app.html");

const res = await esbuild.build({
  entryPoints: [path.join(__dirname, "app.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  target: ["es2020"],
  write: false,
});

const jsCode = res.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");
const tpl = fs.readFileSync(path.join(__dirname, "template.html"), "utf8");
const finalHtml = tpl.replace("/*__BUNDLE__*/", () => jsCode);

fs.mkdirSync(path.dirname(outHtml), { recursive: true });
fs.writeFileSync(outHtml, finalHtml, "utf8");
console.log(
  `Built ${path.relative(process.cwd(), outHtml)} (${(
    Buffer.byteLength(finalHtml, "utf8") / 1024
  ).toFixed(1)} KB)`
);
