import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { AppManagePage } from "./pages/AppManagePage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LandingPage } from "./pages/LandingPage";
import { PublicStorePage } from "./pages/PublicStorePage";
import { getStoredSession, type AuthSession } from "./services/auth";

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <Navbar session={session} onSessionChange={setSession} />
        <main>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/store/:slug" element={<PublicStorePage />} />
            <Route
              path="/auth"
              element={
                session ? (
                  <Navigate to="/dashboard" replace />
                ) : (
                  <AuthPage onAuthenticated={setSession} />
                )
              }
            />
            <Route
              path="/dashboard"
              element={
                session ? <DashboardPage session={session} /> : <Navigate to="/auth" replace />
              }
            />
            <Route
              path="/dashboard/apps/:appId"
              element={session ? <AppManagePage /> : <Navigate to="/auth" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
