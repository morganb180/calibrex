const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure Nitro modules are properly resolved
config.resolver.sourceExts = [...config.resolver.sourceExts, 'cjs'];

module.exports = config;
