export const APP_CONFIG = {
  apiUrl: (import.meta.env.VITE_API_URL || "").replace(/\/$/, ""),
  region: import.meta.env.VITE_AWS_REGION || "us-east-2",
  userPoolClientId: import.meta.env.VITE_COGNITO_CLIENT_ID || "",
};
