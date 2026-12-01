const path = require("path");
const rcedit = require("rcedit");

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "win32") return;
  const exe = path.join(context.appOutDir, "Finext Community.exe");
  const icon = path.join(__dirname, "icon.ico");
  await rcedit(exe, { icon });
  console.log("embedded Finext icon into", exe);
};
