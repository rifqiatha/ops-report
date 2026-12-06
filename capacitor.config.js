// The native app deliberately loads the HTTPS production application. That
// keeps Android, iOS and browsers on the same CasaOS API and MySQL database.
// Override OPS_MOBILE_URL only at build time; never put database credentials
// or Cloudflare tokens in this file.
const serverUrl = (process.env.OPS_MOBILE_URL || 'https://sisops-bsi.site').replace(/\/$/, '');
const serverHost = new URL(serverUrl).host;

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: 'site.sisops.opsreport',
  appName: 'OPS Report',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    url: serverUrl,
    cleartext: false,
    allowNavigation: [serverHost]
  },
  android: {
    allowMixedContent: false
  },
  ios: {
    contentInset: 'automatic'
  }
};

module.exports = config;
