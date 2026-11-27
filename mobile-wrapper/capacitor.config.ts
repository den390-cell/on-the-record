import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.note.karaoke',
  appName: 'On The Record',
  webDir: 'www',
  // Remote URL keeps web UI updates on the existing Vercel deployment.
  // Native-shell changes still require a new APK. Test auth/OAuth redirects on-device.
  server: {
    url: 'https://on-the-record-app.vercel.app',
    cleartext: false,
    androidScheme: 'https'
  }
};

export default config;
