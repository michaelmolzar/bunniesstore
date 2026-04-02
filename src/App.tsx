import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth } from './AuthContext';
import Navbar from './components/Navbar';
import MemberDashboard from './components/MemberDashboard';
import AdminDashboard from './components/AdminDashboard';
import Products from './components/Products';
import FAQ from './components/FAQ';
import OrderHistory from './components/OrderHistory';
import Profile from './components/Profile';
import ErrorBoundary from './components/ErrorBoundary';

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, role, loading } = useAuth();

  if (loading) {
    return <div className="flex justify-center items-center h-screen">Lädt...</div>;
  }

  if (!user) {
    return <Navigate to="/" />;
  }

  if (requireAdmin && role !== 'admin') {
    return <Navigate to="/dashboard" />;
  }

  return <>{children}</>;
};

const Home = () => {
  const { user, login, loginWithEmail, registerWithEmail } = useAuth();
  const [isLoginMode, setIsLoginMode] = React.useState(true);
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  if (user) {
    return <Navigate to="/dashboard" />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLoginMode) {
        await loginWithEmail(email, password);
      } else {
        if (!displayName.trim()) {
          throw new Error('Bitte gib einen Namen ein');
        }
        await registerWithEmail(email, password, displayName);
      }
    } catch (err: any) {
      setError(err.message || 'Ein Fehler ist bei der Authentifizierung aufgetreten');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await login();
    } catch (err: any) {
      setError(err.message || 'Ein Fehler ist bei der Google-Anmeldung aufgetreten');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)] bg-background">
      <div className="max-w-md w-full bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] p-8 text-center border-4 border-primary">
        <div className="flex justify-center mb-6 text-primary gap-2 items-center">
          <img src="https://www.floorballbunnies.at/wp-content/uploads/2024/07/bunnies_wappen_2020-1021x1024.jpg" alt="Floorballbunnies Logo" className="h-24 w-auto border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]" referrerPolicy="no-referrer" />
        </div>
        <h1 className="font-hero text-4xl md:text-5xl leading-tight text-primary mb-6">Floorballbunnies Store</h1>
        <p className="text-gray-800 font-medium mb-8">
          Willkommen auf der automatisierten Bestellplattform. Bitte melde dich an, um deine Bestellung aufzugeben oder bestehende Bestellungen zu verwalten.
        </p>

        {error && (
          <div className="mb-4 bg-accent text-white px-4 py-3 rounded-none text-sm text-left border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mb-6 text-left">
          {!isLoginMode && (
            <div>
              <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-1">Name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3"
                placeholder="MAX MUSTERMANN"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-1">E-Mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3"
              placeholder="DU@BEISPIEL.DE"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-1">Passwort</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-3 px-4 rounded-none font-bold hover:bg-white hover:text-primary transition-colors disabled:opacity-50 border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-y-1 active:translate-x-1"
          >
            {loading ? 'WIRD VERARBEITET...' : (isLoginMode ? 'MIT E-MAIL ANMELDEN' : 'KONTO ERSTELLEN')}
          </button>
        </form>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t-2 border-primary"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-primary font-bold uppercase tracking-wider">Oder weiter mit</span>
          </div>
        </div>

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full bg-white border-2 border-primary text-primary py-3 px-4 rounded-none font-bold hover:bg-highlight transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:shadow-none active:translate-y-1 active:translate-x-1 uppercase"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Google
        </button>

        <div className="mt-6 text-sm text-gray-600">
          {isLoginMode ? "Noch kein Konto? " : "Bereits ein Konto? "}
          <button
            onClick={() => {
              setIsLoginMode(!isLoginMode);
              setError('');
            }}
            className="text-accent hover:text-accent/80 font-medium"
          >
            {isLoginMode ? 'Registrieren' : 'Anmelden'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <Toaster position="top-center" richColors />
          <div className="min-h-screen bg-white">
            <Navbar />
            <main className="container mx-auto px-4 py-8">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route
                  path="/products"
                  element={
                    <ProtectedRoute>
                      <Products />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/faq"
                  element={
                    <ProtectedRoute>
                      <FAQ />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute>
                      <MemberDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/history"
                  element={
                    <ProtectedRoute>
                      <OrderHistory />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </main>
          </div>
        </Router>
      </AuthProvider>
    </ErrorBoundary>
  );
}
