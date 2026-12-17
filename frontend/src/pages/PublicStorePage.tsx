import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  HardDrive,
  Maximize2,
  Share2,
  Smartphone,
  Sparkles,
  X,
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
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);

  const screenshots = app?.screenshotUrls ?? [];
  const markdownSanitizeSchema = {
    ...defaultSchema,
    attributes: {
      ...defaultSchema.attributes,
      p: [...(defaultSchema.attributes?.p ?? []), "align"],
      div: [...(defaultSchema.attributes?.div ?? []), "align"],
    },
  };

  useEffect(() => {
    if (lightboxIdx === null || screenshots.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIdx(null);
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % screenshots.length));
      } else if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev - 1 + screenshots.length) % screenshots.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIdx, screenshots.length]);

  const scrollGallery = (direction: "left" | "right") => {
    if (!galleryRef.current) return;
    const offset = direction === "left" ? -320 : 320;
    galleryRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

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

      {/* Screenshots Gallery & Slider */}
      {screenshots.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              Capturas de pantalla ({screenshots.length})
            </h2>
            {screenshots.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollGallery("left")}
                  aria-label="Capturas anteriores"
                  className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollGallery("right")}
                  aria-label="Siguientes capturas"
                  className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div
            ref={galleryRef}
            className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 scroll-smooth"
          >
            {screenshots.map((url, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group relative shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-emerald-500/60 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <img
                  src={url}
                  alt={`Captura ${idx + 1} de ${app.name}`}
                  className="h-72 w-auto object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="absolute inset-0 flex items-end justify-end bg-gradient-to-t from-slate-950/70 via-transparent to-transparent p-3 opacity-0 transition group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Ampliar</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Description (Markdown) + Benefits */}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 lg:col-span-2">
          <h2 className="text-lg font-bold text-white">Acerca de esta aplicacion</h2>
          <div className="mt-4 text-sm leading-relaxed text-slate-300">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
              components={{
                h1: ({ children }) => (
                  <h3 className="mb-2 mt-5 text-xl font-bold text-white first:mt-0">{children}</h3>
                ),
                h2: ({ children }) => (
                  <h4 className="mb-2 mt-4 text-lg font-bold text-white first:mt-0">{children}</h4>
                ),
                h3: ({ children }) => (
                  <h5 className="mb-1.5 mt-3 text-base font-semibold text-emerald-300 first:mt-0">
                    {children}
                  </h5>
                ),
                p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                ul: ({ children }) => (
                  <ul className="mb-3 list-disc space-y-1.5 pl-5 text-slate-300">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="mb-3 list-decimal space-y-1.5 pl-5 text-slate-300">{children}</ol>
                ),
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                strong: ({ children }) => (
                  <strong className="font-semibold text-white">{children}</strong>
                ),
                em: ({ children }) => <em className="italic text-slate-200">{children}</em>,
                blockquote: ({ children }) => (
                  <blockquote className="my-3 border-l-2 border-emerald-500 pl-4 italic text-slate-400">
                    {children}
                  </blockquote>
                ),
                code: ({ children, className }) => {
                  const isBlock = Boolean(className);
                  return isBlock ? (
                    <code className="block overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                      {children}
                    </code>
                  ) : (
                    <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-emerald-300">
                      {children}
                    </code>
                  );
                },
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
                  >
                    {children}
                  </a>
                ),
                hr: () => <hr className="my-4 border-slate-800" />,
              }}
            >
              {app.longDescription ||
                app.shortDescription ||
                "El desarrollador aun no ha agregado una descripcion detallada."}
            </ReactMarkdown>
          </div>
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

      {/* Screenshot Lightbox Slider Modal */}
      {lightboxIdx !== null && screenshots[lightboxIdx] && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/95 p-4 backdrop-blur-md sm:p-6"
          onClick={() => setLightboxIdx(null)}
        >
          {/* Top bar */}
          <div
            className="flex w-full max-w-5xl items-center justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-300">
              {app.name} — Captura {lightboxIdx + 1} de {screenshots.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Cerrar visor"
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 transition hover:border-slate-700 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Main Image + Prev/Next */}
          <div
            className="relative my-4 flex w-full max-w-5xl flex-1 items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {screenshots.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((lightboxIdx - 1 + screenshots.length) % screenshots.length)
                }
                aria-label="Captura anterior"
                className="absolute left-0 z-10 rounded-full border border-slate-700 bg-slate-900/90 p-3 text-white shadow-xl transition hover:border-emerald-500 hover:bg-slate-800 sm:left-2"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={screenshots[lightboxIdx]}
              alt={`Captura ${lightboxIdx + 1} de ${app.name}`}
              className="max-h-[70vh] max-w-full rounded-2xl border border-slate-800 object-contain shadow-2xl"
            />

            {screenshots.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % screenshots.length)}
                aria-label="Siguiente captura"
                className="absolute right-0 z-10 rounded-full border border-slate-700 bg-slate-900/90 p-3 text-white shadow-xl transition hover:border-emerald-500 hover:bg-slate-800 sm:right-2"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Thumbnail strip */}
          {screenshots.length > 1 && (
            <div
              className="flex max-w-full gap-2.5 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 p-2"
              onClick={(e) => e.stopPropagation()}
            >
              {screenshots.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className={`shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    idx === lightboxIdx
                      ? "border-emerald-400 opacity-100"
                      : "border-transparent opacity-50 hover:opacity-85"
                  }`}
                >
                  <img
                    src={url}
                    alt={`Miniatura ${idx + 1}`}
                    className="h-14 w-auto object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
