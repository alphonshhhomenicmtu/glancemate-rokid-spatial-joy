export default {
  onLaunch() {
    console.log('[GlanceMate] App onLaunch: AIUI 1.3.0 on-device HUD engine ready');
  },
  onShow() {
    console.log('[GlanceMate] App onShow');
  },
  onHide() {
    console.log('[GlanceMate] App onHide');
  },
  onError(message) {
    console.error('[GlanceMate] App onError:', message);
  },
  globalData: {
    appName: '镜译通 GlanceMate',
    version: '1.0.3',
    engineMode: 'on-device-deterministic',
    defaultLocale: 'zh-CN',
  },
};
