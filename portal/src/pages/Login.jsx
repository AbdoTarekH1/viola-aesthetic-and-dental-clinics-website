import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../App.jsx';
import { useLang } from '../i18n.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { t } = useLang();
  const { user, ready, signIn, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const next = location.state?.from ?? '/book';

  const [mode, setMode] = useState('in');
  const [form, setForm] = useState({ fullName: '', email: '', password: '', phone: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) navigate(next, { replace: true });
  }, [ready, user, navigate, next]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      if (mode === 'in') {
        await signIn({ email: form.email.trim(), password: form.password });
      } else {
        if (form.fullName.trim().length < 2) throw new Error('Enter your name as it should appear on the file.');
        if (!EMAIL_PATTERN.test(form.email.trim())) throw new Error('Enter a valid email address.');
        if (form.password.length < 8) throw new Error('Use at least eight characters.');
        await register({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || undefined,
          preferredLanguage: document.documentElement.lang === 'ar' ? 'ar' : 'en',
        });
      }
      navigate(next, { replace: true });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__intro">
        <h1 className="display">{mode === 'in' ? t('auth.signIn') : t('auth.register')}</h1>
        <p className="lede">{mode === 'in' ? t('auth.signInLede') : t('auth.registerLede')}</p>
        <p className="auth__aside">
          <a href="/">{t('nav.back')}</a>
        </p>
      </div>

      <form className="card auth__form" onSubmit={submit} noValidate>
        <div className="tabs" role="tablist" aria-label={t('auth.signIn')}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'in'}
            className={mode === 'in' ? 'tab is-on' : 'tab'}
            onClick={() => setMode('in')}
          >
            {t('auth.signIn')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'up'}
            className={mode === 'up' ? 'tab is-on' : 'tab'}
            onClick={() => setMode('up')}
          >
            {t('auth.register')}
          </button>
        </div>

        {mode === 'up' ? (
          <label className="field">
            <span className="field__label">{t('auth.fullName')}</span>
            <input
              className="field__input"
              name="fullName"
              autoComplete="name"
              value={form.fullName}
              onChange={update('fullName')}
              required
            />
          </label>
        ) : null}

        <label className="field">
          <span className="field__label">{t('auth.email')}</span>
          <input
            className="field__input"
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={update('email')}
            required
          />
        </label>

        <label className="field">
          <span className="field__label">{t('auth.password')}</span>
          <input
            className="field__input"
            type="password"
            name="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            value={form.password}
            onChange={update('password')}
            required
          />
        </label>

        {mode === 'up' ? (
          <label className="field">
            <span className="field__label">{t('auth.phone')}</span>
            <input
              className="field__input"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={update('phone')}
            />
            <span className="field__hint">{t('auth.phoneHint')}</span>
          </label>
        ) : null}

        {error ? (
          <p className="alert" role="alert">
            {error}
          </p>
        ) : null}

        <button className="btn btn--primary btn--block" type="submit" disabled={busy}>
          {busy ? t('auth.working') : mode === 'in' ? t('auth.submitIn') : t('auth.submitUp')}
        </button>

        <button
          type="button"
          className="auth__switch"
          onClick={() => {
            setMode(mode === 'in' ? 'up' : 'in');
            setError(null);
          }}
        >
          {mode === 'in' ? t('auth.toRegister') : t('auth.toSignIn')}
        </button>
      </form>
    </div>
  );
}
