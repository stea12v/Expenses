import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.spendly.tracker',
  appName: 'Expenses Tracker',
  webDir: 'dist',
  plugins: {
    GoogleAuth: {
      scopes: ["profile", "email"],
      // NOTE: Replace this with your actual Web Client ID from Google Cloud Console / Firebase
      serverClientId: "YOUR_WEB_CLIENT_ID_FROM_FIREBASE",
      forceCodeForRefreshToken: true,
    }
  }
};

export default config;
