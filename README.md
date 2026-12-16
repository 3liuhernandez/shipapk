# ShipAPK — Serverless Android Distribution & Dual Update Platform (AWS Hackathon)

**ShipAPK** es una plataforma 100% serverless nativa en AWS para desarrolladores Android (Flutter y React Native/Expo) que combina:

1. **Ficha publica estilo "Mini Play Store" (`/store/:slug`)**: icono, galeria de capturas, descripcion, objetivos/beneficios, historial de versiones y descarga directa del ultimo APK desde Amazon S3.
2. **Developer Dashboard (`/dashboard`)**: portal autenticado con **Amazon Cognito** para administrar apps, editar fichas, subir paquetes `.apk` y `.zip`/`.json` OTA con **S3 Presigned URLs** y gestionar credenciales aisladas (`appId` + `x-api-key` con hash SHA-256).
3. **Dual Update Check API (`GET /v1/apps/{appId}/check-update`)**: endpoint agnostico que indica a la app movil si corresponde `NONE`, `OTA` (parche ligero) o `BINARY` (rebuild completo de APK) devolviendo una Presigned URL temporal de descarga desde S3.

## URLs en Vivo (AWS `us-east-2`)

- **Web App (Dashboard + Tienda Publica — CloudFront + S3):** `https://d1ax0zq42x4j3y.cloudfront.net`
- **API Gateway HTTP API:** `https://7a138y5tj0.execute-api.us-east-2.amazonaws.com`

## Arquitectura Serverless en AWS (`us-east-2`)

- **Infraestructura como Codigo:** AWS CDK v2 (TypeScript) en `infra/`
- **Compute & API:** AWS Lambda (Node.js 22, ARM64) + Amazon API Gateway HTTP API en `backend/`
- **Base de datos:** Amazon DynamoDB On-Demand (`ShipApkApps` con GSIs `SlugIndex` y `OwnerIndex`, y `ShipApkReleases`)
- **Almacenamiento:** Amazon S3 privado (Block Public Access ON) con Presigned URLs para subidas y descargas directas
- **Autenticacion:** Amazon Cognito User Pools (desarrolladores) + `x-api-key` con SHA-256 por aplicacion
- **Frontend:** React + Vite + Tailwind CSS servido por Amazon S3 + Amazon CloudFront (OAC) en `frontend/`
- **Mobile Demo:** React Native / Expo en `mobile-demo/`

## Estructura del Repositorio

- `infra/` — Stack CDK (`ShipApkStack`)
- `backend/` — 6 handlers Lambda (TypeScript + AWS SDK v3) + script de smoke test (`npm run smoke`)
- `frontend/` — Portal Developer + Tienda Publica (`/store/:slug`)
- `mobile-demo/` — App Expo para demostrar en vivo `NONE -> OTA -> BINARY`
- `demo-assets/` — Archivos listos para probar la demo en 2 minutos
- `docs/` — Especificacion tecnica (`docs/architecture.md`) y hoja de ruta (`docs/roadmap.md`)

## Comandos Utiles (Windows PowerShell)

```powershell
# 1. Desplegar infraestructura y backend en us-east-2
$env:AWS_DEFAULT_REGION = "us-east-2"
cd infra
npx cdk deploy --outputs-file outputs.json

# 2. Ejecutar prueba integral end-to-end contra AWS
cd ..\backend
npm run smoke

# 3. Compilar y publicar el frontend a S3 + CloudFront
cd ..\frontend
npm run build
aws s3 sync dist s3://shipapkstack-frontendbucketefe2e19c-bes9toppkuga --delete --region us-east-2
aws cloudfront create-invalidation --distribution-id E274IDKRJAQN1B --paths "/*" --region us-east-2

# 4. Ejecutar la app movil demo (Expo)
cd ..\mobile-demo
npm install
npx expo start --web
```
