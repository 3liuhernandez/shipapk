import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Cloud,
  Code2,
  Download,
  ExternalLink,
  KeyRound,
  Package,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { api } from "../services/api";
import type { ShipApp } from "../types";

export function LandingPage() {
  const [apps, setApps] = useState<ShipApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listPublicApps()
      .then((res) => setApps(res.apps))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Error cargando apps"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/40 p-8 sm:p-12">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Cloud className="h-3.5 w-3.5" />
            <span>100% AWS Serverless — S3 Presigned URLs, DynamoDB, Cognito, Lambda</span>
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Distribuye tus APKs y actualizaciones{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              OTA + Binarias
            </span>{" "}
            sin friccion.
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            Publica una ficha profesional tipo Play Store para tu app Android (Flutter o React
            Native), entrega actualizaciones ligeras OTA al instante y notifica rebuilds completos
            de APK con un solo endpoint seguro por aplicacion.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <span>Publicar mi App</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Smartphone className="h-4 w-4" />
              <span>Explorar Tienda</span>
            </a>
            <a
              href="https://github.com/3liuhernandez/shipapk"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/70 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <Code2 className="h-4 w-4" />
              <span>Ver codigo en GitHub</span>
              <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
            </a>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="mt-10 grid gap-4 border-t border-slate-800/80 pt-8 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4">
            <RefreshCw className="h-5 w-5 text-emerald-400" />
            <h3 className="mt-3 text-sm font-semibold text-white">Dual Update API</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Un endpoint agnostico decide automaticamente entre NONE, paquete OTA (.zip) o APK
              completo (BINARY).
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4">
            <Download className="h-5 w-5 text-cyan-400" />
            <h3 className="mt-3 text-sm font-semibold text-white">S3 Presigned URLs</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Subidas y descargas directas con Amazon S3, sin pasar binarios pesados por AWS Lambda.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-950/50 p-4">
            <KeyRound className="h-5 w-5 text-violet-400" />
            <h3 className="mt-3 text-sm font-semibold text-white">Llaves Aisladas por App</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Auth de desarrolladores en Cognito + x-api-key con hash SHA-256 independiente para
              cada aplicacion.
            </p>
          </div>
        </div>
      </section>

      {/* Public Store Catalog */}
      <section id="catalog" className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">Tienda Publica de Apps</h2>
            <p className="mt-1 text-sm text-slate-400">
              Fichas compartibles listas para testers y usuarios Android.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Descargas directas via Amazon S3</span>
          </div>
        </div>

        {loading && (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
              />
            ))}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
            {error}
          </div>
        )}

        {!loading && !error && apps.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
            <Package className="mx-auto h-10 w-10 text-slate-600" />
            <h3 className="mt-3 text-base font-semibold text-white">Aun no hay apps publicadas</h3>
            <p className="mt-1 text-sm text-slate-400">
              Inicia sesion en el Dashboard para crear la primera ficha y subir tu APK.
            </p>
            <Link
              to="/auth"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Crear cuenta de desarrollador
            </Link>
          </div>
        )}

        {!loading && apps.length > 0 && (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {apps.map((app) => (
              <Link
                key={app.appId}
                to={`/store/${app.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:-translate-y-0.5 hover:border-emerald-500/50 hover:bg-slate-900"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    {app.iconUrl ? (
                      <img
                        src={app.iconUrl}
                        alt={app.name}
                        className="h-14 w-14 rounded-2xl border border-slate-800 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-lg font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                        {app.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-base font-bold text-white group-hover:text-emerald-300">
                        {app.name}
                      </h3>
                      <p className="truncate text-xs text-slate-400">por {app.ownerName}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {app.latestBinaryVersion && (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                            APK v{app.latestBinaryVersion}
                          </span>
                        )}
                        {app.latestOtaVersion && (
                          <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
                            OTA {app.latestOtaVersion}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-2 text-sm text-slate-300">
                    {app.shortDescription || "Aplicacion Android distribuida en ShipAPK."}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs font-medium text-emerald-400">
                  <span>Ver ficha y descargar</span>
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
