import { Link, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogIn, LogOut, Package, Store } from "lucide-react";
import { clearSession, type AuthSession } from "../services/auth";

interface NavbarProps {
  session: AuthSession | null;
  onSessionChange: (session: AuthSession | null) => void;
}

export function Navbar({ session, onSessionChange }: NavbarProps) {
  const navigate = useNavigate();

  const handleLogout = () => {
    clearSession();
    onSessionChange(null);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Package className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-white">ShipAPK</span>
            <span className="ml-2 hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-block">
              AWS Serverless
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <Store className="h-4 w-4" />
            <span>Tienda</span>
          </Link>

          {session ? (
            <>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-2 text-sm font-medium text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Dashboard</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title={session.email}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 px-3 py-2 text-sm font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <LogIn className="h-4 w-4" />
              <span>Acceso Devs</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
