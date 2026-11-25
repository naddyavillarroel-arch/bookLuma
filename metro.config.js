const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts.push("sql"); // necesario para las migraciones de Drizzle
module.exports = config;
