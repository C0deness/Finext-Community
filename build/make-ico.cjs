const fs = require("fs");
const path = require("path");
const mod = require("png-to-ico");
const pngToIco = typeof mod === "function" ? mod : mod.default;

const root = __dirname;
const files = [16, 24, 32, 48, 64, 128, 256].map((size) => path.join(root, `icon-${size}.png`));

pngToIco(files).then((buf) => {
  fs.writeFileSync(path.join(root, "icon.ico"), buf);
  console.log("wrote icon.ico", buf.length);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
