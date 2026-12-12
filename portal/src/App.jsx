import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { LangProvider, useLang } from './i18n.jsx';
import LoginPage from './pages/Login.jsx';
import BookPage from './pages/Book.jsx';
import AppointmentsPage from './pages/Appointments.jsx';

/* ------------------------------------------------------------------ auth */

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    api
      .me()
      .then((data) => live && setUser(data.user))
      .catch(() => {})
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, []);

  const signIn = useCallback(async (credentials) => {
    const data = await api.login(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (details) => {
    const data = await api.register(details);
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, signIn, register, signOut }), [user, ready, signIn, register, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* ---------------------------------------------------------------- chrome */

function Masthead() {
  const { t, lang, setLang } = useLang();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="masthead">
      <div className="shell masthead__inner">
        <a className="wordmark" href="/">
          <span className="wordmark__name">Viola</span>
          <span className="wordmark__sub">{t('brand.sub')}</span>
        </a>

        <nav className="nav" aria-label="Portal">
          {user ? (
            <>
              <NavLink to="/book">{t('nav.book')}</NavLink>
              <NavLink to="/appointments">{t('nav.appointments')}</NavLink>
            </>
          ) : null}
          <a href="/">{t('nav.back')}</a>
        </nav>

        <div className="masthead__actions">
          <button type="button" className="lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
            {t('nav.lang')}
          </button>
          {user ? (
            <button
              type="button"
              className="btn btn--quiet btn--small"
              onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}
            >
              {t('nav.signout')}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const { lang } = useLang();
  return (
    <footer className="footer">
      <div className="shell footer__inner">
        <p>Banafseg 10, Seven Days Mall, 2nd floor · First Settlement, New Cairo</p>
        <p>
          <a href="tel:+201115299925">011 152 999 25</a>
          <span aria-hidden="true"> · </span>
          <a href="https://wa.me/201115299925">WhatsApp</a>
          <span aria-hidden="true"> · </span>
          <span>{lang === 'ar' ? 'السبت إلى الخميس، 2:30 – 10:30 مساءً' : 'Sat–Thu, 2:30 – 10:30 PM'}</span>
        </p>
      </div>
    </footer>
  );
}

function Gate({ children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="loading" role="status">
        <span className="spinner" aria-hidden="true" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Landing() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  return <Navigate to={user ? '/book' : '/login'} replace />;
}

/* ---------------------------------------------------------------- router */

export default function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <BrowserRouter basename="/app">
          <a className="skip" href="#main">
            Skip to content
          </a>
          <Masthead />
          <main className="shell page" id="main">
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/book"
                element={
                  <Gate>
                    <BookPage />
                  </Gate>
                }
              />
              <Route
                path="/appointments"
                element={
                  <Gate>
                    <AppointmentsPage />
                  </Gate>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </BrowserRouter>
      </AuthProvider>
    </LangProvider>
  );
}
