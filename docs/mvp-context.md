# Contexto del proyecto: ShipAPK (MVP Hackathon AWS)

## Qué es ShipAPK
Plataforma para desarrolladores móviles (enfocada inicialmente en Android: APK completo y paquetes OTA) donde cada dev puede:
- Crear cuenta (correo y contraseña) y gestionar sus apps.
- Configurar una ficha pública tipo "Play Store" (nombre, descripción, beneficios/objetivos, capturas, autor) y obtener su `appId` y `apiKey` / endpoint aislado por app.
- Subir versiones `APK` (instalador completo) y `OTA` (paquetes de actualización ligeros) con notas de versión.
- Consultar actualizaciones mediante un endpoint para que la app sepa si corresponde actualización `OTA` o `BINARY` (APK) y descargue el archivo.

## Alcance del MVP (entrega mañana)
- Priorizar velocidad y flujo extremo a extremo funcional para la demo.
- Solo Android (APK + paquetes OTA); omitir iOS, builds en la nube, pagos y funciones secundarias.
- No cubrimos configuración interna de cada app móvil más allá de un contrato claro de API / guía básica.

## Stack y entorno técnico
- Sistema operativo: Windows.
- Perfil AWS CLI activo: `aws-user3548`.
- Frontend: React.
- Backend: Node.js en AWS Lambda (+ API Gateway).
- Almacenamiento y datos: Amazon S3 (con Presigned URLs para subida/descarga) y Amazon DynamoDB (`ShipApkApps`, `ShipApkReleases`).