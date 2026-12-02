// Two apps from one project, so the development build and the TestFlight /
// App Store build can sit side by side on one phone. app.json is the real
// app; with APP_VARIANT=development (set by the "development" profile in
// eas.json) it becomes "Bookish Dev": its own bundle id, App Group (which
// the widget follows) and link scheme, so neither app opens the other's
// links or reads the other's widget snapshot.

const IS_DEV = process.env.APP_VARIANT === 'development';

module.exports = ({ config }) => {
  if (!IS_DEV) return config;
  return {
    ...config,
    name: 'Bookish Dev',
    scheme: 'bookish-dev',
    ios: {
      ...config.ios,
      bundleIdentifier: 'com.irmakari.bookish.dev',
      entitlements: {
        ...config.ios.entitlements,
        'com.apple.security.application-groups': ['group.com.irmakari.bookish.dev'],
      },
    },
    android: {
      ...config.android,
      package: 'com.irmakari.bookish.dev',
    },
  };
};
