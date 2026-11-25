// Configuración de la app. Se combina con tu app.json si existe:
// conserva tu `android.package`, `extra.eas.projectId`, `owner` y lo que EAS haya guardado ahí.
// El nombre visible se cambia en brand.json.
// Es JavaScript simple (sin imports de "expo") para que EAS CLI pueda leerlo desde cualquier lugar.
const brand = require("./brand.json");

module.exports = ({ config }) => ({
  ...config,
  name: brand.name,
  slug: config.slug || "lectura",
  version: config.version || "1.0.0",
  scheme: config.scheme || "lectura",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  android: {
    ...config.android,
    package: (config.android && config.android.package) || "com.tunombre.lectura",
    // Permisos mínimos (ayuda en la revisión de Play Store). La app usa selectores del sistema para fotos y archivos,
    // guarda todo en su carpeta privada y no graba audio ni dibuja sobre otras apps.
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/images/adaptive-icon.png",
      backgroundColor: "#8D1B23",
    },
  },
  web: { favicon: "./assets/images/favicon.png" },
  plugins: [
    "expo-router",
    "expo-sqlite",
    [
      "expo-splash-screen",
      { image: "./assets/images/splash-icon.png", imageWidth: 180, resizeMode: "contain", backgroundColor: "#FAF7F2" },
    ],
    [
      "expo-image-picker",
      {
        cameraPermission: `${brand.name} usa la cámara para fotografiar tus libros y escanear texto. / uses the camera to photograph your books and scan text.`,
        photosPermission: false,
        microphonePermission: false,
      },
    ],
  ],
  experiments: { typedRoutes: true },
});
