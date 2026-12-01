#!/usr/bin/env node
/**
 * Finext Community Hub — servidor cloud multi-PC.
 * Uso:
 *   FINEEXT_HUB_HOST=0.0.0.0 FINEEXT_HUB_PORT=47910 FINEEXT_DATA_DIR=/var/lib/finext-community node server/index.cjs
 */
const path = require("path");
const fs = require("fs");

process.env.FINEEXT_HUB_HOST = process.env.FINEEXT_HUB_HOST || "0.0.0.0";
process.env.FINEEXT_HUB_PORT = process.env.FINEEXT_HUB_PORT || process.env.PORT || "47910";

const dataDir = process.env.FINEEXT_DATA_DIR
  || path.join(__dirname, "..", "data");
fs.mkdirSync(dataDir, { recursive: true });

const { createHub, PORT, HOST } = require("../electron/hub.cjs");

createHub(dataDir)
  .then(() => {
    console.log(`Finext Community Hub listo en ws://${HOST}:${PORT}`);
    console.log(`Health: http://${HOST === "0.0.0.0" ? "127.0.0.1" : HOST}:${PORT}/health`);
  })
  .catch((error) => {
    console.error("No se pudo arrancar el hub:", error);
    process.exit(1);
  });
