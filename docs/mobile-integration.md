# ShipAPK — Guia de Integracion en Apps Android (Flutter & React Native / Expo)

Esta guia explica paso a paso como conectar cualquier aplicacion Android real a tu backend de **ShipAPK** en AWS (`us-east-2`) para detectar e instalar actualizaciones **OTA** y **BINARY (APK)**.

---

## 1. Contrato de la API de Actualizaciones

Todas las apps (sin importar el framework) consultan el mismo endpoint:

```http
GET https://7a138y5tj0.execute-api.us-east-2.amazonaws.com/v1/apps/{appId}/check-update?currentBinaryCode={versionCode}&currentBinaryVersion={versionName}&currentOtaCode={otaCode}
x-api-key: sk_live_...
```

### Parametros Query
- `currentBinaryCode`: Entero del `versionCode` instalado (ej. `1`).
- `currentBinaryVersion`: Cadena del `versionName` instalado (ej. `"1.0.0"`).
- `currentOtaCode`: Entero de la ultima OTA aplicada localmente (empieza en `0`).

### Posibles Respuestas (`200 OK`)
- `updateType: "NONE"` -> La app esta al dia (`release: null`).
- `updateType: "OTA"` -> Hay un paquete ligero compatible con `currentBinaryVersion`. `release.downloadUrl` es una Presigned URL temporal de Amazon S3 (15 min).
- `updateType: "BINARY"` -> Hay un APK mas nuevo (`versionCode > currentBinaryCode`). `isMandatory` indica si debes bloquear la app hasta actualizar.

---

## 2. Integracion en Flutter (Android)

### Paso 1: Agregar dependencias en `pubspec.yaml`
```yaml
dependencies:
  http: ^1.2.2
  package_info_plus: ^8.1.0
  path_provider: ^2.1.5
  open_filex: ^4.5.0
  shared_preferences: ^2.3.3
```

Ejecuta:
```powershell
flutter pub get
```

### Paso 2: Configurar permisos en `android/app/src/main/AndroidManifest.xml`
Agrega estas dos lineas dentro de `<manifest>` (antes de `<application>`):
```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
```

### Paso 3: Crear el servicio `lib/services/shipapk_updater.dart`
```dart
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ShipApkUpdate {
  final String updateType; // "NONE" | "OTA" | "BINARY"
  final bool isMandatory;
  final String? versionName;
  final int? versionCode;
  final String? changelog;
  final String? downloadUrl;
  final String? fileName;

  ShipApkUpdate({
    required this.updateType,
    required this.isMandatory,
    this.versionName,
    this.versionCode,
    this.changelog,
    this.downloadUrl,
    this.fileName,
  });

  factory ShipApkUpdate.fromJson(Map<String, dynamic> json) {
    final release = json['release'] as Map<String, dynamic>?;
    return ShipApkUpdate(
      updateType: json['updateType'] as String? ?? 'NONE',
      isMandatory: json['isMandatory'] as bool? ?? false,
      versionName: release?['versionName'] as String?,
      versionCode: release?['versionCode'] as int?,
      changelog: release?['changelog'] as String?,
      downloadUrl: release?['downloadUrl'] as String?,
      fileName: release?['fileName'] as String?,
    );
  }
}

class ShipApkUpdater {
  final String baseUrl;
  final String appId;
  final String apiKey;

  static const _otaCodeKey = 'shipapk_current_ota_code';

  ShipApkUpdater({
    required this.baseUrl,
    required this.appId,
    required this.apiKey,
  });

  Future<ShipApkUpdate> checkUpdate() async {
    final info = await PackageInfo.fromPlatform();
    final prefs = await SharedPreferences.getInstance();
    final currentOtaCode = prefs.getInt(_otaCodeKey) ?? 0;

    final uri = Uri.parse('$baseUrl/v1/apps/$appId/check-update').replace(
      queryParameters: {
        'currentBinaryCode': info.buildNumber,
        'currentBinaryVersion': info.version,
        'currentOtaCode': currentOtaCode.toString(),
      },
    );

    final res = await http.get(uri, headers: {'x-api-key': apiKey});
    if (res.statusCode != 200) {
      throw Exception('ShipAPK error ${res.statusCode}: ${res.body}');
    }
    return ShipApkUpdate.fromJson(jsonDecode(res.body) as Map<String, dynamic>);
  }

  /// Descarga el .apk desde S3 Presigned URL y abre el instalador nativo de Android
  Future<void> downloadAndInstallApk(ShipApkUpdate update) async {
    if (update.downloadUrl == null) return;
    final res = await http.get(Uri.parse(update.downloadUrl!));
    if (res.statusCode != 200) {
      throw Exception('Error descargando APK desde S3 (${res.statusCode})');
    }

    final dir = await getTemporaryDirectory();
    final file = File('${dir.path}/${update.fileName ?? 'update.apk'}');
    await file.writeAsBytes(res.bodyBytes);

    final result = await OpenFilex.open(file.path);
    if (result.type != ResultType.done) {
      throw Exception('No se pudo abrir el instalador: ${result.message}');
    }
  }

  /// Descarga el paquete OTA (JSON o bundle) y persiste el nuevo otaCode
  Future<String> downloadOtaPayload(ShipApkUpdate update) async {
    if (update.downloadUrl == null) return '';
    final res = await http.get(Uri.parse(update.downloadUrl!));
    if (res.statusCode != 200) {
      throw Exception('Error descargando OTA (${res.statusCode})');
    }
    if (update.versionCode != null) {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_otaCodeKey, update.versionCode!);
    }
    return res.body;
  }
}
```

### Paso 4: Invocar al iniciar la app (ejemplo en `initState`)
```dart
final updater = ShipApkUpdater(
  baseUrl: 'https://7a138y5tj0.execute-api.us-east-2.amazonaws.com',
  appId: 'TU_APP_ID',
  apiKey: 'TU_API_KEY',
);

Future<void> verifyUpdates(BuildContext context) async {
  final update = await updater.checkUpdate();
  if (update.updateType == 'BINARY') {
    // Muestra un dialogo con update.changelog (y bloquea cierre si update.isMandatory == true)
    await updater.downloadAndInstallApk(update);
  } else if (update.updateType == 'OTA') {
    final otaContent = await updater.downloadOtaPayload(update);
    // Aplica configuracion dinamica, textos, feature flags o assets
  }
}
```

---

## 3. Integracion en React Native / Expo (Android)

### Paso 1: Instalar dependencias
```powershell
npx expo install expo-application expo-file-system expo-intent-launcher @react-native-async-storage/async-storage
```

### Paso 2: Declarar permiso Android en `app.json`
```json
{
  "expo": {
    "android": {
      "package": "com.tuempresa.tuapp",
      "versionCode": 1,
      "permissions": ["REQUEST_INSTALL_PACKAGES"]
    }
  }
}
```

### Paso 3: Crear el modulo `src/services/shipapkUpdater.ts`
```ts
import * as Application from "expo-application";
import * as FileSystem from "expo-file-system";
import * as IntentLauncher from "expo-intent-launcher";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Linking, Platform } from "react-native";

const OTA_CODE_KEY = "shipapk_current_ota_code";

export interface ShipApkRelease {
  type: "BINARY" | "OTA";
  versionName: string;
  versionCode: number;
  changelog: string;
  fileName: string;
  downloadUrl: string;
}

export interface ShipApkCheckResponse {
  updateType: "NONE" | "OTA" | "BINARY";
  isMandatory: boolean;
  release: ShipApkRelease | null;
}

export async function checkShipApkUpdate(
  baseUrl: string,
  appId: string,
  apiKey: string
): Promise<ShipApkCheckResponse> {
  const binaryCode = Application.nativeBuildVersion || "1";
  const binaryVersion = Application.nativeApplicationVersion || "1.0.0";
  const savedOta = (await AsyncStorage.getItem(OTA_CODE_KEY)) || "0";

  const qs = new URLSearchParams({
    currentBinaryCode: binaryCode,
    currentBinaryVersion: binaryVersion,
    currentOtaCode: savedOta,
  });

  const res = await fetch(
    `${baseUrl.replace(/\/$/, "")}/v1/apps/${encodeURIComponent(appId)}/check-update?${qs}`,
    { headers: { "x-api-key": apiKey } }
  );

  if (!res.ok) {
    throw new Error(`ShipAPK HTTP ${res.status}`);
  }
  return (await res.json()) as ShipApkCheckResponse;
}

export async function downloadAndInstallApk(release: ShipApkRelease): Promise<void> {
  if (Platform.OS !== "android") return;

  const localUri = `${FileSystem.cacheDirectory}${release.fileName || "update.apk"}`;
  const download = await FileSystem.downloadAsync(release.downloadUrl, localUri);

  try {
    const contentUri = await FileSystem.getContentUriAsync(download.uri);
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
      data: contentUri,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      type: "application/vnd.android.package-archive",
    });
  } catch {
    // Fallback al navegador (util en Expo Go o dispositivos con restricciones de intent)
    await Linking.openURL(release.downloadUrl);
  }
}

export async function applyOtaPayload(release: ShipApkRelease): Promise<string> {
  const res = await fetch(release.downloadUrl);
  if (!res.ok) {
    throw new Error(`Error descargando OTA (${res.status})`);
  }
  const body = await res.text();
  await AsyncStorage.setItem(OTA_CODE_KEY, String(release.versionCode));
  return body;
}
```

### Paso 4: Uso dentro de un componente React Native
```ts
const update = await checkShipApkUpdate(
  "https://7a138y5tj0.execute-api.us-east-2.amazonaws.com",
  "TU_APP_ID",
  "TU_API_KEY"
);

if (update.updateType === "BINARY" && update.release) {
  await downloadAndInstallApk(update.release);
} else if (update.updateType === "OTA" && update.release) {
  const payload = await applyOtaPayload(update.release);
  console.log("OTA aplicado:", payload);
}
```

---

## 4. Recomendaciones de Seguridad en el Cliente Movil
- No subas tu `x-api-key` real en repositorios publicos; inyectala via variables de entorno en build (`--dart-define` en Flutter o `EXPO_PUBLIC_SHIPAPK_KEY` / EAS Secrets en Expo).
- Si una llave se filtra, usa el boton **Rotar Key** en el Dashboard de ShipAPK y publica una nueva version.
- Incrementa siempre `versionCode` en `android/app/build.gradle` (Flutter) o `app.json` (Expo) antes de compilar un nuevo `.apk`.
