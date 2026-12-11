import { build } from "esbuild";
import { readFileSync, writeFileSync, readdirSync } from "fs";

await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: true,
  format: "iife",
  jsx: "automatic",
  outdir: "dist",
  loader: { ".css": "css", ".woff2": "dataurl" },
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "none",
  logLevel: "warning",
});
const files = readdirSync("dist");
const js = readFileSync("dist/" + files.find((f) => f.endsWith(".js")), "utf8").replace(/<\/script/gi, "<\\/script");
const css = readFileSync("dist/" + files.find((f) => f.endsWith(".css")), "utf8");
const html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CryptoLab Dashboard</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>`;
writeFileSync("index.html", html);
console.log("built", (html.length / 1024).toFixed(0) + " KB");
