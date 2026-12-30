import type { CEP_Config } from "vite-cep-plugin";
import { version } from "./package.json";

const config: CEP_Config = {
  version,
  id: "com.snipetube.panel", 
  displayName: "SnipeTube", 
  symlink: "local",
  port: 3010,
  servePort: 5010,
  startingDebugPort: 8870,
  extensionManifestVersion: 6.0,
  requiredRuntimeVersion: 9.0,
  hosts: [
    { name: "PPRO", version: "[25.0,99.9]" }, 
  ],

  type: "Panel",
  // served from src/js/public
  iconDarkNormal: "./icons/light.png",
  iconNormal: "./icons/dark.png",
  iconDarkNormalRollOver: "./icons/light.png",
  iconNormalRollOver: "./icons/dark.png",
  parameters: ["--enable-nodejs", "--mixed-context"],
  width: 560,
  height: 640,

  panels: [
    {
      mainPath: "./main/index.html",
      name: "main",
      panelDisplayName: "SnipeTube", 
      autoVisible: true,
      width: 560,
      height: 460,
      minWidth: 320,
      minHeight: 240,
    },
  ],
  build: {
    jsxBin: "off",
    sourceMap: true,
  },
  zxp: {
    country: "US",
    province: "CA",
    org: "SnipeTube",
    // Only protects the throwaway self-signed certificate made for each build.
    password: "password",
    tsa: [
      "http://timestamp.digicert.com/", // Windows Only
      "http://timestamp.apple.com/ts01", // MacOS Only
    ],
    allowSkipTSA: false,
    sourceMap: false,
    jsxBin: "off",
  },
  installModules: [],
  copyAssets: [],
  copyZipAssets: [],
};
export default config;
