import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Play,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { api, formatBytes, uploadFileToS3 } from "../services/api";
import { APP_CONFIG } from "../services/config";
import type { ReleaseType, ShipApp, ShipRelease, UpdateCheckResult } from "../types";

type TabId = "releases" | "showcase" | "integration";

export function AppManagePage() {
  const { appId } = useParams<{ appId: string }>();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabId>("releases");
  const [app, setApp] = useState<ShipApp | null>(null);
  const [releases, setReleases] = useState<ShipRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Release form
  const [relType, setRelType] = useState<ReleaseType>("BINARY");
  const [versionName, setVersionName] = useState("1.0.0");
  const [versionCode, setVersionCode] = useState("1");
  const [targetBinaryVersion, setTargetBinaryVersion] = useState("1.0.0");
  const [changelog, setChangelog] = useState("");
  const [isMandatory, setIsMandatory] = useState(false);
  const [relFile, setRelFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadingRel, setUploadingRel] = useState(false);

  // Showcase editor state
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editOwner, setEditOwner] = useState("");
  const [editShort, setEditShort] = useState("");
  const [editLong, setEditLong] = useState("");
  const [editBenefitsText, setEditBenefitsText] = useState("");
  const [savingShowcase, setSavingShowcase] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // API Key & Simulator state
  const [rotatedKey, setRotatedKey] = useState("");
  const [rotating, setRotating] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [simKey, setSimKey] = useState("");
  const [simBinCode, setSimBinCode] = useState("1");
  const [simBinVer, setSimBinVer] = useState("1.0.0");
  const [simOtaCode, setSimOtaCode] = useState("0");
  const [simResult, setSimResult] = useState<UpdateCheckResult | null>(null);
  const [simError, setSimError] = useState("");
  const [simLoading, setSimLoading] = useState(false);

  const loadAppData = async () => {
    if (!appId) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.getMyApp(appId);
      setApp(res.app);
      setReleases(res.releases);
      setEditName(res.app.name);
      setEditSlug(res.app.slug);
      setEditOwner(res.app.ownerName);
      setEditShort(res.app.shortDescription);
      setEditLong(res.app.longDescription);
      setEditBenefitsText((res.app.benefits || []).join("\n"));

      const nextBinCode = (res.app.latestBinaryCode || 0) + 1;
      setVersionCode(String(nextBinCode));
      setVersionName(nextBinCode === 1 ? "1.0.0" : `${nextBinCode}.0.0`);
      setTargetBinaryVersion(res.app.latestBinaryVersion || "1.0.0");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error cargando la aplicacion");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppData();
  }, [appId]);

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  };

  const handleReleaseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!app || !relFile) {
      setError("Selecciona un archivo (.apk o .zip) antes de publicar.");
      return;
    }

    setError("");
    setNotice("");
    setUploadingRel(true);
    setUploadPct(5);

    try {
      const contentType =
        relFile.type ||
        (relType === "BINARY"
          ? "application/vnd.android.package-archive"
          : "application/zip");

      const { uploadUrl, s3Key } = await api.getUploadUrl(app.appId, {
        purpose: relType === "BINARY" ? "binary" : "ota",
        fileName: relFile.name,
        contentType,
        versionName: versionName.trim(),
      });

      await uploadFileToS3(uploadUrl, relFile, contentType, setUploadPct);

      const { release } = await api.createRelease(app.appId, {
        type: relType,
        versionName: versionName.trim(),
        versionCode: Number.parseInt(versionCode, 10),
        targetBinaryVersion: relType === "OTA" ? targetBinaryVersion.trim() : undefined,
        changelog: changelog.trim() || `Release ${relType} v${versionName.trim()}`,
        s3Key,
        fileName: relFile.name,
        fileSizeBytes: relFile.size,
        isMandatory,
      });

      setReleases((prev) => [release, ...prev]);
      setRelFile(null);
      setChangelog("");
      setUploadPct(0);
      setNotice(`Release ${release.type} v${release.versionName} publicado en S3 y DynamoDB.`);
      await loadAppData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error subiendo el release");
    } finally {
      setUploadingRel(false);
    }
  };

  const handleSaveShowcase = async (e: FormEvent) => {
    e.preventDefault();
    if (!app) return;
    setSavingShowcase(true);
    setError("");
    setNotice("");
    try {
      const benefits = editBenefitsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const { app: updated } = await api.updateApp(app.appId, {
        name: editName.trim(),
        slug: editSlug.trim(),
        ownerName: editOwner.trim(),
        shortDescription: editShort.trim(),
        longDescription: editLong.trim(),
        benefits,
      });
      setApp(updated);
      setEditSlug(updated.slug);
      setNotice("Ficha publica actualizada correctamente.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo guardar la ficha");
    } finally {
      setSavingShowcase(false);
    }
  };

  const handleIconUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !app) return;
    setUploadingMedia(true);
    setError("");
    try {
      const contentType = file.type || "image/png";
      const { uploadUrl, s3Key } = await api.getUploadUrl(app.appId, {
        purpose: "icon",
        fileName: file.name,
        contentType,
      });
      await uploadFileToS3(uploadUrl, file, contentType);
      const { app: updated } = await api.updateApp(app.appId, { iconKey: s3Key });
      setApp(updated);
      setNotice("Icono subido directamente a Amazon S3.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error subiendo icono");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleScreenshotUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !app) return;
    setUploadingMedia(true);
    setError("");
    try {
      const newKeys: string[] = [];
      for (const file of files) {
        const contentType = file.type || "image/png";
        const { uploadUrl, s3Key } = await api.getUploadUrl(app.appId, {
          purpose: "screenshot",
          fileName: file.name,
          contentType,
        });
        await uploadFileToS3(uploadUrl, file, contentType);
        newKeys.push(s3Key);
      }
      const { app: updated } = await api.updateApp(app.appId, {
        screenshotKeys: [...(app.screenshotKeys || []), ...newKeys],
      });
      setApp(updated);
      setNotice(`${newKeys.length} captura(s) subida(s) a S3.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error subiendo capturas");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleRemoveScreenshot = async (idx: number) => {
    if (!app) return;
    const nextKeys = app.screenshotKeys.filter((_, i) => i !== idx);
    try {
      const { app: updated } = await api.updateApp(app.appId, { screenshotKeys: nextKeys });
      setApp(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error eliminando captura");
    }
  };

  const handleRotateKey = async () => {
    if (!app) return;
    setRotating(true);
    setError("");
    try {
      const res = await api.rotateKey(app.appId);
      setRotatedKey(res.apiKey);
      setSimKey(res.apiKey);
      setApp({ ...app, apiKeyPrefix: res.apiKeyPrefix });
      setNotice("Nueva API Key generada. La llave anterior quedo revocada.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error rotando la llave");
    } finally {
      setRotating(false);
    }
  };

  const handleSimulateCheck = async (e: FormEvent) => {
    e.preventDefault();
    if (!app || !simKey.trim()) {
      setSimError("Ingresa la x-api-key de esta app (puedes rotarla arriba si no la guardaste).");
      return;
    }
    setSimError("");
    setSimLoading(true);
    try {
      const res = await api.checkUpdate(app.appId, simKey.trim(), {
        currentBinaryCode: Number.parseInt(simBinCode, 10) || 0,
        currentBinaryVersion: simBinVer.trim(),
        currentOtaCode: Number.parseInt(simOtaCode, 10) || 0,
      });
      setSimResult(res);
    } catch (err: unknown) {
      setSimResult(null);
      setSimError(err instanceof Error ? err.message : "Error ejecutando check-update");
    } finally {
      setSimLoading(false);
    }
  };

  const handleDeleteApp = async () => {
    if (!app || !window.confirm(`Eliminar "${app.name}" y todo su historial de releases?`)) {
      return;
    }
    try {
      await api.deleteApp(app.appId);
      navigate("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la app");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-rose-400">{error || "Aplicacion no encontrada."}</p>
        <Link to="/dashboard" className="mt-4 inline-block text-sm text-emerald-400 underline">
          Volver al Dashboard
        </Link>
      </div>
    );
  }

  const checkEndpoint = `${APP_CONFIG.apiUrl}/v1/apps/${app.appId}/check-update`;
  const curlSnippet = `curl -H "x-api-key: ${rotatedKey || "TU_API_KEY"}" \\\n  "${checkEndpoint}?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=0"`;
  const rnSnippet = `const res = await fetch(\n  "${checkEndpoint}?currentBinaryCode=1&currentBinaryVersion=1.0.0&currentOtaCode=0",\n  { headers: { "x-api-key": "${rotatedKey || "TU_API_KEY"}" } }\n);\nconst data = await res.json();\n// data.updateType -> "NONE" | "OTA" | "BINARY"\n// data.release?.downloadUrl -> Presigned S3 URL`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Mis Aplicaciones</span>
          </Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">{app.name}</h1>
            <code className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300">
              {app.appId}
            </code>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/store/${app.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Abrir Ficha Publica (/store/{app.slug})</span>
          </Link>
          <button
            type="button"
            onClick={handleDeleteApp}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Eliminar</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {(
          [
            { id: "releases", label: "Releases (APK & OTA)", icon: Upload },
            { id: "showcase", label: "Ficha Publica (Play Store)", icon: ImageIcon },
            { id: "integration", label: "API Key & Simulador", icon: Code2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === id
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {notice && (
        <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* TAB 1: RELEASES */}
      {tab === "releases" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <form
            onSubmit={handleReleaseSubmit}
            className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-2"
          >
            <h2 className="text-lg font-bold text-white">Subir Nuevo Release</h2>
            <p className="mt-1 text-xs text-slate-400">
              El archivo sube directo a Amazon S3 con Presigned URL (sin pasar por Lambda).
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Tipo de paquete
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["BINARY", "OTA"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setRelType(t);
                        if (t === "OTA") {
                          const nextOta = (app.latestOtaCode || 0) + 1;
                          setVersionCode(String(nextOta));
                          setVersionName(`${app.latestBinaryVersion || "1.0.0"}-ota.${nextOta}`);
                        } else {
                          const nextBin = (app.latestBinaryCode || 0) + 1;
                          setVersionCode(String(nextBin));
                          setVersionName(nextBin === 1 ? "1.0.0" : `${nextBin}.0.0`);
                        }
                      }}
                      className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                        relType === t
                          ? t === "BINARY"
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                            : "border-cyan-500 bg-cyan-500/15 text-cyan-300"
                          : "border-slate-700 bg-slate-950 text-slate-400 hover:text-white"
                      }`}
                    >
                      {t === "BINARY" ? "BINARY (.apk)" : "OTA (.zip / json)"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Version Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={versionName}
                    onChange={(e) => setVersionName(e.target.value)}
                    placeholder="1.0.0"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Version Code *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={versionCode}
                    onChange={(e) => setVersionCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {relType === "OTA" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Compatible con Binary Version (targetBinaryVersion)
                  </label>
                  <input
                    type="text"
                    value={targetBinaryVersion}
                    onChange={(e) => setTargetBinaryVersion(e.target.value)}
                    placeholder="Ej. 1.0.0"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Notas de la version (Changelog)
                </label>
                <textarea
                  rows={3}
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="Describe que cambio en esta version..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Archivo ({relType === "BINARY" ? ".apk" : ".zip o .json"}) *
                </label>
                <input
                  type="file"
                  accept={relType === "BINARY" ? ".apk,application/vnd.android.package-archive" : ".zip,.json"}
                  onChange={(e) => setRelFile(e.target.files?.[0] || null)}
                  className="w-full cursor-pointer rounded-xl border border-dashed border-slate-700 bg-slate-950 p-3 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                />
                {relFile && (
                  <p className="mt-1 text-[11px] text-emerald-400">
                    {relFile.name} ({formatBytes(relFile.size)})
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
                />
                <span>Marcar como actualizacion obligatoria (forceUpdate)</span>
              </label>

              {uploadingRel && (
                <div className="space-y-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                  <p className="text-right text-[11px] text-slate-400">
                    Subiendo directo a S3... {uploadPct}%
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={uploadingRel || !relFile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>{uploadingRel ? "Publicando en AWS..." : "Publicar Release"}</span>
              </button>
            </div>
          </form>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-3">
            <h2 className="text-lg font-bold text-white">
              Historial de Releases ({releases.length})
            </h2>
            {releases.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                Aun no has publicado versiones. Sube tu primer APK u OTA a la izquierda.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800">
                {releases.map((rel) => (
                  <div
                    key={rel.releaseId}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            rel.type === "BINARY"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-cyan-500/20 text-cyan-300"
                          }`}
                        >
                          {rel.type}
                        </span>
                        <span className="font-semibold text-white">v{rel.versionName}</span>
                        <span className="font-mono text-xs text-slate-400">
                          code {rel.versionCode}
                        </span>
                        {rel.targetBinaryVersion && (
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                            target {rel.targetBinaryVersion}
                          </span>
                        )}
                        {rel.isMandatory && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-300">
                            <AlertTriangle className="h-3 w-3" />
                            Obligatoria
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-300">{rel.changelog}</p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {rel.fileName} • {formatBytes(rel.fileSizeBytes)} •{" "}
                        {new Date(rel.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {rel.downloadUrl && (
                      <a
                        href={rel.downloadUrl}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Descargar</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SHOWCASE EDITOR */}
      {tab === "showcase" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveShowcase}
            className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 lg:col-span-2"
          >
            <h2 className="text-lg font-bold text-white">Datos de la Ficha Publica</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Nombre</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Slug publico (/store/{editSlug})
                </label>
                <input
                  type="text"
                  required
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Nombre del Creador / Estudio
              </label>
              <input
                type="text"
                value={editOwner}
                onChange={(e) => setEditOwner(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Descripcion corta
              </label>
              <input
                type="text"
                value={editShort}
                onChange={(e) => setEditShort(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-300">
                  Descripcion completa (soporta Markdown)
                </label>
                <span className="font-mono text-[11px] text-emerald-400">
                  ## Titulos · **negrita** · - listas · `codigo`
                </span>
              </div>
              <textarea
                rows={6}
                value={editLong}
                onChange={(e) => setEditLong(e.target.value)}
                placeholder={"## Que hace esta app\nExplica tu app con **Markdown**, listas y bloques de codigo..."}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Objetivos y beneficios (uno por linea)
              </label>
              <textarea
                rows={4}
                value={editBenefitsText}
                onChange={(e) => setEditBenefitsText(e.target.value)}
                placeholder={"Funciona sin conexion\nActualizaciones instantaneas OTA\n100% gratis para testers"}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingShowcase}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{savingShowcase ? "Guardando..." : "Guardar Ficha"}</span>
            </button>
          </form>

          {/* Media uploads */}
          <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
            <div>
              <h3 className="text-sm font-bold text-white">Icono de la App</h3>
              <div className="mt-3 flex items-center gap-4">
                {app.iconUrl ? (
                  <img
                    src={app.iconUrl}
                    alt="Icon"
                    className="h-16 w-16 rounded-2xl border border-slate-700 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800 text-lg font-bold text-emerald-300">
                    {app.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <label className="cursor-pointer rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-500/50">
                  <span>{uploadingMedia ? "Subiendo..." : "Subir Icono"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleIconUpload}
                    disabled={uploadingMedia}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Capturas ({app.screenshotUrls?.length || 0})
                </h3>
                <label className="cursor-pointer rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700">
                  <span>+ Agregar</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleScreenshotUpload}
                    disabled={uploadingMedia}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {(app.screenshotUrls || []).map((url, idx) => (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-xl border border-slate-800"
                  >
                    <img src={url} alt={`Shot ${idx + 1}`} className="h-32 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemoveScreenshot(idx)}
                      className="absolute right-1.5 top-1.5 rounded-lg bg-slate-950/85 p-1 text-rose-400 opacity-0 transition group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: API KEY & INTEGRATION */}
      {tab === "integration" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <KeyRound className="h-5 w-5 text-emerald-400" />
                <span>Credenciales Aisladas de esta App</span>
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Usa estas credenciales en tu app React Native o Flutter para consultar actualizaciones.
              </p>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                <span className="text-[11px] uppercase tracking-wider text-slate-500">App ID</span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="font-mono text-sm text-emerald-300">{app.appId}</code>
                  <button
                    type="button"
                    onClick={() => copyText("appid", app.appId)}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    {copiedId === "appid" ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                <span className="text-[11px] uppercase tracking-wider text-slate-500">
                  Update Endpoint
                </span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-xs text-cyan-300">{checkEndpoint}</code>
                  <button
                    type="button"
                    onClick={() => copyText("endpoint", checkEndpoint)}
                    className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
                  >
                    {copiedId === "endpoint" ? "Copiado" : "Copiar"}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-slate-500">
                      x-api-key (Hash SHA-256 en DynamoDB)
                    </span>
                    <p className="mt-1 font-mono text-xs text-slate-300">
                      {rotatedKey || `${app.apiKeyPrefix || "sk_live_"}••••••••••••••••••••`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRotateKey}
                    disabled={rotating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
                    <span>{rotating ? "Rotando..." : "Rotar Key"}</span>
                  </button>
                </div>
                {rotatedKey && (
                  <button
                    type="button"
                    onClick={() => copyText("rotkey", rotatedKey)}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950"
                  >
                    {copiedId === "rotkey" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId === "rotkey" ? "Nueva key copiada" : "Copiar nueva key"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Code Snippets */}
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-bold text-white">Snippets rapidos de integracion</h3>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                  <span>React Native / Expo (fetch)</span>
                  <button
                    type="button"
                    onClick={() => copyText("rn", rnSnippet)}
                    className="text-emerald-400 hover:underline"
                  >
                    {copiedId === "rn" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                  {rnSnippet}
                </pre>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                  <span>Prueba con cURL</span>
                  <button
                    type="button"
                    onClick={() => copyText("curl", curlSnippet)}
                    className="text-emerald-400 hover:underline"
                  >
                    {copiedId === "curl" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                  {curlSnippet}
                </pre>
              </div>
            </div>
          </div>

          {/* Interactive Update Simulator */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Play className="h-5 w-5 text-cyan-400" />
              <span>Simulador en Vivo del Endpoint</span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Prueba como respondera AWS API Gateway + Lambda a un dispositivo Android real.
            </p>

            <form onSubmit={handleSimulateCheck} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  x-api-key de esta app
                </label>
                <input
                  type="text"
                  required
                  value={simKey}
                  onChange={(e) => setSimKey(e.target.value)}
                  placeholder="sk_live_..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Binary Code
                  </label>
                  <input
                    type="number"
                    value={simBinCode}
                    onChange={(e) => setSimBinCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Binary Ver
                  </label>
                  <input
                    type="text"
                    value={simBinVer}
                    onChange={(e) => setSimBinVer(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    OTA Code
                  </label>
                  <input
                    type="number"
                    value={simOtaCode}
                    onChange={(e) => setSimOtaCode(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={simLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
              >
                <Play className="h-4 w-4" />
                <span>{simLoading ? "Consultando Lambda..." : "Ejecutar GET /check-update"}</span>
              </button>
            </form>

            {simError && (
              <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {simError}
              </div>
            )}

            {simResult && (
              <div className="mt-5 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Decision del servidor:</span>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      simResult.updateType === "BINARY"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : simResult.updateType === "OTA"
                          ? "bg-cyan-500/20 text-cyan-300"
                          : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {simResult.updateType}
                  </span>
                </div>
                <pre className="max-h-72 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                  {JSON.stringify(simResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
