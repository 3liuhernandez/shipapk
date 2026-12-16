import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Download,
  HardDrive,
  Share2,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { api, formatBytes } from "../services/api";
import type { ShipApp, ShipRelease } from "../types";

export function PublicStorePage() {
  const { slug } = useParams<{ slug: string }>();
  const [app, setApp] = useState<ShipApp | null>(null);
  const [latestBinary, setLatestBinary] = useState<ShipRelease | null>(null);
  const [releases, setReleases] = useState<ShipRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    api
      .getPublicApp(slug)
      .then((res) => {
        setApp(res.app);
        setLatestBinary(res.latestBinary);
        setReleases(res.releases);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Ficha no encontrada"))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleShare = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (error || !app) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-2xl font-bold text-white">Aplicacion no encontrada</h1>
        <p className="mt-2 text-sm text-slate-400">{error || "Verifica el enlace compartido."}</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a la Tienda</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-emerald-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Volver al catalogo ShipAPK</span>
      </Link>

      {/* Play Store-style Header Card */}
      <section className="mt-5 rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-900/60 p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-5">
            {app.iconUrl ? (
              <img
                src={app.iconUrl}
                alt={app.name}
                className="h-20 w-20 rounded-3xl border border-slate-700 object-cover shadow-xl sm:h-24 sm:w-24"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-400/20 to-cyan-500/20 text-2xl font-extrabold text-emerald-300 ring-1 ring-emerald-500/30 sm:h-24 sm:w-24">
                {app.name.slice(0, 2).toUpperCase()}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{app.name}</h1>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                  Android
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-emerald-400">{app.ownerName}</p>
              <p className="mt-2 max-w-xl text-sm text-slate-300">
                {app.shortDescription || "Distribucion directa de APK y actualizaciones OTA."}
              </p>

              <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-400">
                {latestBinary && (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
                      v{latestBinary.versionName} (code {latestBinary.versionCode})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="h-3.5 w-3.5 text-cyan-400" />
                      {formatBytes(latestBinary.fileSizeBytes)}
                    </span>
                  </>
                )}
                {app.latestOtaVersion && (
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    OTA activo: {app.latestOtaVersion}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:items-end">
            {latestBinary?.downloadUrl ? (
              <a
                href={latestBinary.downloadUrl}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
              >
                <Download className="h-4 w-4" />
                <span>Descargar APK (v{latestBinary.versionName})</span>
              </a>
            ) : (
              <span className="rounded-2xl border border-slate-700 bg-slate-950 px-5 py-3 text-xs font-medium text-slate-400">
                Sin APK publicado todavia
              </span>
            )}

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{copiedLink ? "Enlace copiado" : "Compartir ficha"}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Screenshots Gallery */}
      {app.screenshotUrls && app.screenshotUrls.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-white">Capturas de pantalla</h2>
          <div className="mt-4 flex gap-4 overflow-x-auto pb-3">
            {app.screenshotUrls.map((url, idx) => (
              <a
                key={idx}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-emerald-500/50"
              >
                <img
                  src={url}
                  alt={`Captura ${idx + 1} de ${app.name}`}
                  className="h-72 w-auto object-cover"
                />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Description + Benefits */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
          <h2 className="text-lg font-bold text-white">Acerca de esta aplicacion</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {app.longDescription ||
              app.shortDescription ||
              "El desarrollador aun no ha agregado una descripcion detallada."}
          </p>
        </section>

        <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
          <h2 className="text-lg font-bold text-white">Objetivos y Beneficios</h2>
          {app.benefits?.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {app.benefits.map((benefit, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-400">
              Distribucion agil de versiones Android con soporte para parches OTA y binarios
              completos.
            </p>
          )}
        </section>
      </div>

      {/* Release History */}
      <section className="mt-8 rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
        <h2 className="text-lg font-bold text-white">Historial de Versiones (APK y OTA)</h2>
        {releases.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Aun no hay versiones publicadas.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-800">
            {releases.map((rel) => (
              <div
                key={rel.releaseId}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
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
                      {rel.type === "BINARY" ? "APK BINARIO" : "PAQUETE OTA"}
                    </span>
                    <span className="font-semibold text-white">v{rel.versionName}</span>
                    <span className="font-mono text-xs text-slate-400">code {rel.versionCode}</span>
                    {rel.targetBinaryVersion && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                        Para APK {rel.targetBinaryVersion}
                      </span>
                    )}
                    {rel.isMandatory && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        <AlertTriangle className="h-3 w-3" />
                        Obligatoria
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-300">{rel.changelog}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(rel.createdAt).toLocaleString()}
                    </span>
                    <span>{formatBytes(rel.fileSizeBytes)}</span>
                  </div>
                </div>

                {rel.downloadUrl && (
                  <a
                    href={rel.downloadUrl}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Descargar {rel.type === "BINARY" ? ".apk" : ".zip"}</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
