# ShipAPK Mobile Demo (React Native / Expo)

App ligera de demostracion para probar en vivo el ciclo `NONE -> OTA -> BINARY` contra tu API de ShipAPK en AWS (`us-east-2`).

## Ejecutar en local (Web o telefono Android con Expo Go)

```powershell
cd mobile-demo
npm install
npx expo start --web
```

- **En navegador (`--web`):** Ideal para mostrar la app movil junto al Dashboard en la misma pantalla durante el pitch del hackathon.
- **En Android fisico:** Ejecuta `npx expo start` y escanea el QR con la app **Expo Go**.

## Como demostrar el flujo completo en 2 minutos

1. Crea una app en tu Dashboard de ShipAPK y copia el `appId` y la `x-api-key`.
2. Sube el archivo `demo-assets/sample-v1.0.0.apk` como `BINARY` (`versionName: 1.0.0`, `versionCode: 1`).
3. Pega `appId` y `x-api-key` en la app demo y pulsa **Buscar Actualizaciones** -> respondera **`NONE`** (ya tienes la v1.0.0).
4. En el Dashboard sube `demo-assets/sample-ota-v1.0.1.json` como `OTA` (`versionName: 1.0.1-ota`, `versionCode: 1`, `targetBinaryVersion: 1.0.0`).
5. Pulsa **Buscar Actualizaciones** -> detecta **`OTA`** -> pulsa **Descargar y Aplicar OTA en Vivo** -> el banner cambia de color y texto directo desde Amazon S3 sin reinstalar.
6. En el Dashboard sube `demo-assets/sample-v2.0.0.apk` como `BINARY` (`versionName: 2.0.0`, `versionCode: 2`, marca **Obligatoria**).
7. Pulsa **Buscar Actualizaciones** -> detecta **`BINARY`** obligatorio con enlace de descarga directa del nuevo APK desde S3.
