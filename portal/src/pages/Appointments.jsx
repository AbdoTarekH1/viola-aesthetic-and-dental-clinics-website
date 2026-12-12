import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { formatDate, formatRange } from '../format.js';
import { useLang, useLocalised } from '../i18n.jsx';

function Status({ status, t }) {
  return <span className={`status status--${status.toLowerCase()}`}>{t(`status.${status}`)}</span>;
}

export default function AppointmentsPage() {
  const { t, lang } = useLang();
  const { service: serviceName } = useLocalised();

  const [items, setItems] = useState([]);
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let live = true;
    api
      .mine()
      .then((data) => live && (setItems(data.appointments), setState('ready')))
      .catch(() => live && (setState('error'), setError(t('common.error'))));
    return () => {
      live = false;
    };
  }, [t]);

  async function cancel(id) {
    setBusy(id);
    setError(null);
    try {
      const data = await api.cancel(id);
      setItems((current) => current.map((entry) => (entry.id === id ? { ...entry, ...data.appointment } : entry)));
      setConfirming(null);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(null);
    }
  }

  async function toggleReminder(appointment, next) {
    setBusy(appointment.id);
    setError(null);
    try {
      const data = await api.setReminder(appointment.id, { reminderConsent: next });
      setItems((current) =>
        current.map((entry) =>
          entry.id === appointment.id ? { ...entry, ...data.appointment, reminders: entry.reminders } : entry,
        ),
      );
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mine">
      <header className="mine__head">
        <div>
          <p className="eyebrow">{t('nav.appointments')}</p>
          <h1 className="display">{t('mine.title')}</h1>
        </div>
        <p className="lede">{t('mine.lede')}</p>
      </header>

      {state === 'loading' ? <p className="muted">{t('book.loading')}</p> : null}

      {state === 'error' ? (
        <p className="alert" role="alert">
          {error ?? t('common.error')}
        </p>
      ) : null}

      {state === 'ready' && items.length === 0 ? (
        <div className="empty">
          <p>{t('mine.empty')}</p>
          <Link className="btn btn--primary" to="/book">
            {t('mine.emptyCta')}
          </Link>
        </div>
      ) : null}

      {error && state === 'ready' ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      <ul className="visits">
        {items.map((appointment) => {
          const active = appointment.status === 'PENDING' || appointment.status === 'CONFIRMED';
          const closed = appointment.status === 'CANCELLED';
          return (
            <li key={appointment.id} className={closed ? 'visit is-closed' : 'visit'}>
              <div className="visit__when">
                <span className="visit__date">{formatDate(appointment.localDate, lang)}</span>
                <span className="visit__time" dir="ltr">
                  {formatRange(appointment.localTime, appointment.endTime, lang)}
                </span>
              </div>

              <div className="visit__body">
                <p className="visit__service">{serviceName(appointment.service)}</p>
                <p className="visit__meta">
                  {t('mine.with')} {appointment.doctor?.name} · {appointment.reference}
                </p>
                <Status status={appointment.status} t={t} />

                {active ? (
                  <div className="visit__controls">
                    {confirming === appointment.id ? (
                      <>
                        <span className="visit__ask">{t('mine.cancelAsk')}</span>
                        <button
                          type="button"
                          className="btn btn--danger btn--small"
                          disabled={busy === appointment.id}
                          onClick={() => cancel(appointment.id)}
                        >
                          {t('mine.cancelYes')}
                        </button>
                        <button type="button" className="btn btn--quiet btn--small" onClick={() => setConfirming(null)}>
                          {t('mine.cancelKeep')}
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn--quiet btn--small" onClick={() => setConfirming(appointment.id)}>
                        {t('mine.cancel')}
                      </button>
                    )}

                    <label className="switch switch--tight">
                      <input
                        type="checkbox"
                        checked={appointment.reminderConsent}
                        disabled={busy === appointment.id}
                        onChange={(event) => toggleReminder(appointment, event.target.checked)}
                      />
                      <span className="switch__text">
                        <span className="switch__title">{t('mine.reminder')}</span>
                        <span className="switch__hint">
                          {appointment.reminderConsent ? t('mine.reminderOn') : t('mine.reminderOff')}
                        </span>
                      </span>
                    </label>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {state === 'ready' && items.length > 0 ? (
        <p className="mine__foot">
          <Link className="btn btn--primary" to="/book">
            {t('nav.book')}
          </Link>
          <a className="text-link" href={lang === 'ar' ? 'https://wa.me/201115299925' : 'tel:+201115299925'}>
            {lang === 'ar' ? 'واتساب الاستقبال' : '011 152 999 25'}
          </a>
        </p>
      ) : null}
    </section>
  );
}
