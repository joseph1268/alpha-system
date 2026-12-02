// Metro detecta automaticamente o monorepo (workspaces) a partir do SDK 52.
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
