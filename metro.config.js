// Default Expo config, plus .gz files as assets: the game data shipped inside the app
// (assets/data/game-data.json.gz) is read and unpacked at run time, not bundled as JavaScript.
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("gz");

module.exports = config;
