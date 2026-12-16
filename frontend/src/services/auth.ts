import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { APP_CONFIG } from "./config";

export interface AuthSession {
  idToken: string;
  accessToken: string;
  email: string;
  name: string;
  sub: string;
  expiresAt: number;
}

const STORAGE_KEY = "shipapk_auth_session";

const cognitoClient = new CognitoIdentityProviderClient({
  region: APP_CONFIG.region,
});

function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return {};
  }
  const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = atob(base64);
  return JSON.parse(json) as Record<string, unknown>;
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed.idToken || Date.now() >= parsed.expiresAt - 60_000) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export async function signInDeveloper(email: string, password: string): Promise<AuthSession> {
  const res = await cognitoClient.send(
    new InitiateAuthCommand({
      AuthFlow: "USER_PASSWORD_AUTH",
      ClientId: APP_CONFIG.userPoolClientId,
      AuthParameters: {
        USERNAME: email.trim().toLowerCase(),
        PASSWORD: password,
      },
    })
  );

  const auth = res.AuthenticationResult;
  if (!auth?.IdToken || !auth?.AccessToken) {
    throw new Error("No se recibieron tokens de sesion desde Amazon Cognito.");
  }

  const claims = decodeJwtPayload(auth.IdToken);
  const expSeconds = typeof claims.exp === "number" ? claims.exp : Math.floor(Date.now() / 1000) + 3600;
  const session: AuthSession = {
    idToken: auth.IdToken,
    accessToken: auth.AccessToken,
    email: String(claims.email || email),
    name: String(claims.name || email.split("@")[0]),
    sub: String(claims.sub || ""),
    expiresAt: expSeconds * 1000,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

export async function signUpDeveloper(
  email: string,
  password: string,
  fullName: string
): Promise<AuthSession> {
  const normalizedEmail = email.trim().toLowerCase();
  await cognitoClient.send(
    new SignUpCommand({
      ClientId: APP_CONFIG.userPoolClientId,
      Username: normalizedEmail,
      Password: password,
      UserAttributes: [
        { Name: "email", Value: normalizedEmail },
        { Name: "name", Value: fullName.trim() || normalizedEmail.split("@")[0] },
      ],
    })
  );

  // PreSignUp Lambda trigger auto-confirms users, so we sign in immediately
  return signInDeveloper(normalizedEmail, password);
}
