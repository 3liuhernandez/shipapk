import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Package,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { api } from "../services/api";
import type { AuthSession } from "../services/auth";
import type { ShipApp } from "../types";

interface DashboardPageProps {
  session: AuthSession;
}

export function DashboardPage({ session }: DashboardPageProps) {
  const [apps, setApps] = useState<ShipApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [creating, setCreating] = useState(false);

  // One-time revealed API key banner
  const [createdSecret, setCreatedSecret] = useState<{
    app: ShipApp;
    apiKey: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const loadApps = () => {
    setLoading(true);
    api
      .listMyApps()
      .then((res) => setApps(res.apps))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Error cargando apps"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadApps();
  }, []);

  const handleCreateApp = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError("");
    try {
      const res = await api.createApp({
        name: name.trim(),
        shortDescription: shortDescription.trim(),
        ownerName: session.name,
      });
      setCreatedSecret({ app: res.app, apiKey: res.apiKey });
      setApps((prev) => [res.app, ...prev]);
      setName("");
      setShortDescription("");
      setShowCreate(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo crear la app");
    } finally {
      setCreating(false);
    }
  };

  const copyApiKey = async (key: string) => {
    await navigator.clipboard.writeText(key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Developer Portal — {session.email}
          </p>
          <h1 className="mt-1 text-3xl font-bold text-white">Mis Aplicaciones</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva Aplicacion</span>
        </button>
      </div>

      {/* One-time API Key Banner */}
      {createdSecret && (
        <div className="mt-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h2 className="text-sm font-bold text-amber-200">
                  Guarda tu API Key para "{createdSecret.app.name}" — solo se muestra una vez
                </h2>
                <p className="mt-1 text-xs text-amber-200/80">
                  En DynamoDB solo guardamos el hash SHA-256. Copia esta llave para tu app movil:
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <code className="rounded-lg border border-amber-500/30 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300">
                    {createdSecret.apiKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyApiKey(createdSecret.apiKey)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    {copiedKey ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey ? "Copiada" : "Copiar Key"}</span>
                  </button>
                  <Link
                    to={`/dashboard/apps/${createdSecret.app.appId}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Configurar Ficha y Releases
                  </Link>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCreatedSecret(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      )}

      {!loading && apps.length === 0 && (
        <div className="mt-8 rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <Package className="mx-auto h-12 w-12 text-slate-600" />
          <h2 className="mt-4 text-lg font-bold text-white">Todavia no has creado apps</h2>
          <p className="mt-1 text-sm text-slate-400">
            Crea tu primera app para obtener su App ID, su x-api-key aislada y su ficha publica.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            <span>Crear mi primera App</span>
          </button>
        </div>
      )}

      {!loading && apps.length > 0 && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {apps.map((app) => (
            <div
              key={app.appId}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
            >
              <div>
                <div className="flex items-start gap-3.5">
                  {app.iconUrl ? (
                    <img
                      src={app.iconUrl}
                      alt={app.name}
                      className="h-12 w-12 rounded-xl border border-slate-800 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-base font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                      {app.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-bold text-white">{app.name}</h3>
                    <p className="truncate font-mono text-[11px] text-slate-400">{app.appId}</p>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {app.shortDescription || "Sin descripcion corta todavia."}
                </p>

                <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-slate-300">
                    APK: {app.latestBinaryVersion ? `v${app.latestBinaryVersion}` : "Sin subir"}
                  </span>
                  <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-slate-300">
                    OTA: {app.latestOtaVersion || "Sin subir"}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-slate-800 pt-4">
                <Link
                  to={`/dashboard/apps/${app.appId}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Gestionar</span>
                </Link>
                <Link
                  to={`/store/${app.slug}`}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:border-emerald-500/50 hover:bg-emerald-500/10"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Ficha</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create App Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Nueva Aplicacion Android</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateApp} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Nombre de la app *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Mi App Fitness"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Descripcion corta
                </label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="Resumen en una linea para la ficha publica"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {creating ? "Creando..." : "Crear y generar API Key"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
