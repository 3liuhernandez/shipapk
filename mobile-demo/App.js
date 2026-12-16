import React, { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

const DEFAULT_API_URL = "https://7a138y5tj0.execute-api.us-east-2.amazonaws.com";

export default function App() {
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [appId, setAppId] = useState("");
  const [apiKey, setApiKey] = useState("");

  // Current installed version state on this device
  const [binaryVersion, setBinaryVersion] = useState("1.0.0");
  const [binaryCode, setBinaryCode] = useState(1);
  const [otaCode, setOtaCode] = useState(0);

  // Live OTA-controlled UI banner (changes immediately when OTA is applied)
  const [bannerTitle, setBannerTitle] = useState("Version Base Instalada (v1.0.0)");
  const [bannerMessage, setBannerMessage] = useState(
    "Conecta tu App ID y x-api-key de ShipAPK para probar actualizaciones OTA y APK en vivo."
  );
  const [bannerColor, setBannerColor] = useState("#1e293b");

  // Network state
  const [checking, setChecking] = useState(false);
  const [applyingOta, setApplyingOta] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const checkForUpdates = async () => {
    if (!appId.trim() || !apiKey.trim()) {
      setError("Ingresa el App ID y la x-api-key generados en el Dashboard de ShipAPK.");
      return;
    }

    setError("");
    setResult(null);
    setChecking(true);

    try {
      const base = apiUrl.replace(/\/$/, "");
      const qs = new URLSearchParams({
        currentBinaryCode: String(binaryCode),
        currentBinaryVersion: binaryVersion.trim(),
        currentOtaCode: String(otaCode),
      });
      const res = await fetch(
        `${base}/v1/apps/${encodeURIComponent(appId.trim())}/check-update?${qs}`,
        {
          headers: {
            "x-api-key": apiKey.trim(),
          },
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Error HTTP ${res.status}`);
      }
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo consultar ShipAPK.");
    } finally {
      setChecking(false);
    }
  };

  const applyOtaUpdate = async () => {
    if (!result?.release?.downloadUrl) return;
    setApplyingOta(true);
    setError("");

    try {
      // Download OTA package directly from Amazon S3 Presigned URL
      const res = await fetch(result.release.downloadUrl);
      if (!res.ok) {
        throw new Error(`Descarga S3 fallo con HTTP ${res.status}`);
      }
      const rawText = await res.text();

      // If the OTA payload is JSON (for live demo), apply live theme & copy immediately
      try {
        const parsed = JSON.parse(rawText);
        setBannerTitle(parsed.bannerTitle || `OTA v${result.release.versionName} Aplicado`);
        setBannerMessage(parsed.bannerMessage || result.release.changelog);
        setBannerColor(parsed.bannerColor || "#065f46");
      } catch {
        setBannerTitle(`Paquete OTA v${result.release.versionName} Aplicado`);
        setBannerMessage(
          `Descargado directo desde S3 (${rawText.length} bytes). Notas: ${result.release.changelog}`
        );
        setBannerColor("#0f766e");
      }

      setOtaCode(result.release.versionCode);
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error aplicando actualizacion OTA.");
    } finally {
      setApplyingOta(false);
    }
  };

  const openBinaryDownload = async () => {
    if (!result?.release?.downloadUrl) return;
    await Linking.openURL(result.release.downloadUrl);
  };

  const resetDemoState = () => {
    setBinaryVersion("1.0.0");
    setBinaryCode(1);
    setOtaCode(0);
    setBannerTitle("Version Base Instalada (v1.0.0)");
    setBannerMessage("Estado reiniciado para volver a demostrar NONE -> OTA -> BINARY.");
    setBannerColor("#1e293b");
    setResult(null);
    setError("");
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.badge}>SHIPAPK MOBILE DEMO (EXPO / REACT NATIVE)</Text>
        <Text style={styles.title}>Cliente de Actualizaciones</Text>

        {/* Live OTA Banner */}
        <View style={[styles.banner, { backgroundColor: bannerColor }]}>
          <Text style={styles.bannerTitle}>{bannerTitle}</Text>
          <Text style={styles.bannerText}>{bannerMessage}</Text>
          <View style={styles.versionRow}>
            <Text style={styles.pill}>Binary: v{binaryVersion} (code {binaryCode})</Text>
            <Text style={styles.pill}>OTA: code {otaCode}</Text>
          </View>
        </View>

        {/* Connection Credentials */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Credenciales de la App (ShipAPK)</Text>

          <Text style={styles.label}>API Endpoint Base (AWS us-east-2)</Text>
          <TextInput
            style={styles.input}
            value={apiUrl}
            onChangeText={setApiUrl}
            autoCapitalize="none"
            placeholderTextColor="#64748b"
          />

          <Text style={styles.label}>App ID</Text>
          <TextInput
            style={styles.input}
            value={appId}
            onChangeText={setAppId}
            placeholder="app_xxxxxxxxxx"
            autoCapitalize="none"
            placeholderTextColor="#64748b"
          />

          <Text style={styles.label}>x-api-key</Text>
          <TextInput
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="sk_live_..."
            autoCapitalize="none"
            placeholderTextColor="#64748b"
          />

          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={[styles.primaryBtn, checking && styles.disabledBtn]}
              onPress={checkForUpdates}
              disabled={checking}
            >
              {checking ? (
                <ActivityIndicator color="#020617" />
              ) : (
                <Text style={styles.primaryBtnText}>Buscar Actualizaciones</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryBtn} onPress={resetDemoState}>
              <Text style={styles.secondaryBtnText}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Server Decision Card */}
        {result ? (
          <View style={styles.resultCard}>
            <Text style={styles.resultHeader}>
              Respuesta AWS Lambda: {result.updateType}
            </Text>

            {result.updateType === "NONE" ? (
              <Text style={styles.resultBody}>
                Tu aplicacion ya tiene la ultima version binaria y OTA disponible.
              </Text>
            ) : null}

            {result.updateType === "OTA" && result.release ? (
              <>
                <Text style={styles.resultSub}>
                  Actualizacion OTA disponible: v{result.release.versionName} (code{" "}
                  {result.release.versionCode})
                </Text>
                <Text style={styles.resultBody}>{result.release.changelog}</Text>
                <TouchableOpacity
                  style={styles.otaBtn}
                  onPress={applyOtaUpdate}
                  disabled={applyingOta}
                >
                  <Text style={styles.primaryBtnText}>
                    {applyingOta
                      ? "Descargando desde Amazon S3..."
                      : "Descargar y Aplicar OTA en Vivo"}
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}

            {result.updateType === "BINARY" && result.release ? (
              <>
                {result.isMandatory ? (
                  <Text style={styles.mandatoryBadge}>ACTUALIZACION OBLIGATORIA (REBUILD NATIVO)</Text>
                ) : null}
                <Text style={styles.resultSub}>
                  Nuevo APK completo: v{result.release.versionName} (code{" "}
                  {result.release.versionCode})
                </Text>
                <Text style={styles.resultBody}>{result.release.changelog}</Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={openBinaryDownload}>
                  <Text style={styles.primaryBtnText}>
                    Descargar APK desde Amazon S3 ({result.release.fileName})
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#020617" },
  scroll: { padding: 20, maxWidth: 560, width: "100%", alignSelf: "center" },
  badge: {
    color: "#34d399",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 4,
  },
  title: { color: "#ffffff", fontSize: 26, fontWeight: "800", marginBottom: 16 },
  banner: {
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  bannerTitle: { color: "#ffffff", fontSize: 18, fontWeight: "700" },
  bannerText: { color: "#e2e8f0", fontSize: 13, marginTop: 6, lineHeight: 19 },
  versionRow: { flexDirection: "row", gap: 8, marginTop: 12, flexWrap: "wrap" },
  pill: {
    backgroundColor: "rgba(2, 6, 23, 0.55)",
    color: "#cbd5e1",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 11,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#0f172a",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  cardTitle: { color: "#f8fafc", fontSize: 15, fontWeight: "700", marginBottom: 10 },
  label: { color: "#94a3b8", fontSize: 12, marginTop: 10, marginBottom: 4 },
  input: {
    backgroundColor: "#020617",
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 10,
    color: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  primaryBtn: {
    flex: 1,
    backgroundColor: "#10b981",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 8,
  },
  otaBtn: {
    backgroundColor: "#06b6d4",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 12,
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { color: "#020617", fontSize: 13, fontWeight: "800" },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
    marginTop: 8,
  },
  secondaryBtnText: { color: "#cbd5e1", fontSize: 13, fontWeight: "600" },
  errorBox: {
    marginTop: 14,
    backgroundColor: "rgba(244, 63, 94, 0.14)",
    borderColor: "rgba(244, 63, 94, 0.4)",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { color: "#fda4af", fontSize: 13 },
  resultCard: {
    marginTop: 16,
    backgroundColor: "#0f172a",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#10b981",
  },
  resultHeader: { color: "#34d399", fontSize: 14, fontWeight: "800" },
  resultSub: { color: "#ffffff", fontSize: 15, fontWeight: "700", marginTop: 8 },
  resultBody: { color: "#cbd5e1", fontSize: 13, marginTop: 6, lineHeight: 19 },
  mandatoryBadge: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.2)",
    color: "#fcd34d",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
});
