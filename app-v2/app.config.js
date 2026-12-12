// Wraps app.json. HEALTHKIT=1 adds the HealthKit entitlement, which needs a paid Apple Developer account:
// free Apple IDs (AltStore) can't sign it, so the default build leaves it out and Apple Health shows as unavailable.
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    entitlements: {
      ...config.ios.entitlements,
      ...(process.env.HEALTHKIT === '1' ? { 'com.apple.developer.healthkit': true, 'com.apple.developer.healthkit.access': [] } : {}),
    },
  },
});
