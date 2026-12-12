import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, clinicToday, dayOptions } from '../api.js';
import { formatDate, formatRange, formatTime } from '../format.js';
import { useAuth } from '../App.jsx';
import { useLang, useLocalised } from '../i18n.jsx';

const CATEGORIES = [
  { id: '', key: 'book.catAll' },
  { id: 'DENTAL', key: 'book.catDental' },
  { id: 'ORTHODONTICS', key: 'book.catOrtho' },
  { id: 'AESTHETICS', key: 'book.catAesthetic' },
];

function Stepper({ step, labels, onJump }) {
  return (
    <ol className="rail">
      {labels.map((label, index) => {
        const number = index + 1;
        const state = number === step ? 'is-current' : number < step ? 'is-done' : '';
        return (
          <li key={label} className={state}>
            <button type="button" onClick={() => number < step && onJump(number)} disabled={number >= step}>
              <span className="rail__no">{String(number).padStart(2, '0')}</span>
              <span className="rail__label">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export default function BookPage() {
  const { t, lang } = useLang();
  const { service: serviceName, doctorFocus, doctorTitle } = useLocalised();
  const { user } = useAuth();

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState('');
  const [services, setServices] = useState([]);
  const [servicesState, setServicesState] = useState('loading');
  const [service, setService] = useState(null);

  const [doctors, setDoctors] = useState([]);
  const [doctorsState, setDoctorsState] = useState('idle');
  const [doctor, setDoctor] = useState(null);

  const [date, setDate] = useState(clinicToday());
  const [slots, setSlots] = useState([]);
  const [slotsState, setSlotsState] = useState('idle');
  const [slot, setSlot] = useState(null);

  const [phone, setPhone] = useState(user?.phone ?? '');
  const [reminder, setReminder] = useState(Boolean(user?.phone));
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const days = useMemo(() => dayOptions(10), []);
  const availability = useRef(null);

  useEffect(() => {
    let live = true;
    setServicesState('loading');
    api
      .services()
      .then((data) => live && (setServices(data.services), setServicesState('ready')))
      .catch(() => live && setServicesState('error'));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!service) return undefined;
    let live = true;
    setDoctorsState('loading');
    setDoctors([]);
    api
      .doctors(service.id)
      .then((data) => live && (setDoctors(data.doctors), setDoctorsState('ready')))
      .catch(() => live && setDoctorsState('error'));
    return () => {
      live = false;
    };
  }, [service]);

  useEffect(() => {
    if (!doctor || !service || !date) return undefined;

    availability.current?.abort();
    const controller = new AbortController();
    availability.current = controller;

    setSlotsState('loading');
    setSlots([]);
    setSlot(null);
    api
      .availability(doctor.id, service.id, date, controller.signal)
      .then((data) => {
        setSlots(data.slots);
        setSlotsState('ready');
      })
      .catch((problem) => {
        if (problem.name !== 'AbortError') setSlotsState('error');
      });

    return () => controller.abort();
  }, [doctor, service, date]);

  function chooseService(next) {
    setService(next);
    setDoctor(null);
    setSlot(null);
    setStep(2);
  }

  function chooseDoctor(next) {
    setDoctor(next);
    setSlot(null);
    setStep(3);
  }

  function chooseSlot(next) {
    setSlot(next);
    setStep(4);
  }

  async function submit(event) {
    event.preventDefault();
    if (!slot) return;
    setError(null);
    setBooking(true);

    try {
      const data = await api.book({
        doctorId: doctor.id,
        serviceId: service.id,
        startsAt: slot.start,
        contactPhone: phone,
        reminderConsent: reminder,
      });
      setDone(data.appointment);
    } catch (problem) {
      setError(problem.message);
      if (problem.code === 'SLOT_UNAVAILABLE') {
        setStep(3);
        setSlotsState('loading');
        api
          .availability(doctor.id, service.id, date)
          .then((data) => {
            setSlots(data.slots);
            setSlotsState('ready');
          })
          .catch(() => setSlotsState('error'));
      }
    } finally {
      setBooking(false);
    }
  }

  const visibleServices = category ? services.filter((entry) => entry.category === category) : services;
  const labels = [t('book.step1'), t('book.step2'), t('book.step3'), t('book.step4')];

  if (done) {
    return (
      <section className="done">
        <p className="eyebrow">{t('done.reference')}</p>
        <p className="done__reference">{done.reference}</p>
        <h1 className="display">{t('done.title')}</h1>
        <p className="lede">{t('done.lede')}</p>

        <dl className="receipt">
          <div>
            <dt>{t('book.summaryService')}</dt>
            <dd>{serviceName(done.service)}</dd>
          </div>
          <div>
            <dt>{t('book.summaryDoctor')}</dt>
            <dd>{done.doctor?.name}</dd>
          </div>
          <div>
            <dt>{t('book.summaryWhen')}</dt>
            <dd>
              {formatDate(done.localDate, lang)} · <span dir="ltr">{formatRange(done.localTime, done.endTime, lang)}</span>
            </dd>
          </div>
        </dl>

        <div className="done__actions">
          <Link className="btn btn--primary" to="/appointments">
            {t('done.mine')}
          </Link>
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => {
              setDone(null);
              setService(null);
              setDoctor(null);
              setSlot(null);
              setStep(1);
            }}
          >
            {t('done.another')}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="book">
      <aside className="book__rail">
        <p className="eyebrow">{t('book.title')}</p>
        <h1 className="book__title">{t('book.lede')}</h1>
        <Stepper
          step={step}
          labels={labels}
          onJump={(number) => {
            if (number === 1) {
              setService(null);
              setDoctor(null);
              setSlot(null);
            }
            if (number === 2) {
              setDoctor(null);
              setSlot(null);
            }
            if (number === 3) setSlot(null);
            setStep(number);
          }}
        />
      </aside>

      <div className="book__body">
        {step === 1 ? (
          <section aria-labelledby="step1">
            <h2 className="step__title" id="step1">
              {t('book.chooseService')}
            </h2>

            <div className="chips" role="group" aria-label={t('book.step1')}>
              {CATEGORIES.map((entry) => (
                <button
                  key={entry.id || 'all'}
                  type="button"
                  className={category === entry.id ? 'chip is-on' : 'chip'}
                  aria-pressed={category === entry.id}
                  onClick={() => setCategory(entry.id)}
                >
                  {t(entry.key)}
                </button>
              ))}
            </div>

            {servicesState === 'loading' ? <p className="muted">{t('book.loading')}</p> : null}
            {servicesState === 'error' ? <p className="alert">{t('common.error')}</p> : null}

            <ul className="options">
              {visibleServices.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={service?.id === entry.id ? 'option is-on' : 'option'}
                    onClick={() => chooseService(entry)}
                  >
                    <span className="option__name">{serviceName(entry)}</span>
                    <span className="option__meta">{t('book.duration', { n: entry.durationMinutes })}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {step === 2 ? (
          <section aria-labelledby="step2">
            <h2 className="step__title" id="step2">
              {t('book.chooseDoctor')}
            </h2>
            <p className="step__note">
              {serviceName(service)} · {t('book.duration', { n: service.durationMinutes })}
            </p>

            {doctorsState === 'loading' ? <p className="muted">{t('book.loading')}</p> : null}
            {doctorsState === 'ready' && doctors.length === 0 ? <p className="alert">{t('book.noDoctors')}</p> : null}

            <ul className="options">
              {doctors.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={doctor?.id === entry.id ? 'option is-on' : 'option'}
                    onClick={() => chooseDoctor(entry)}
                  >
                    <span className="option__name">{entry.name}</span>
                    <span className="option__meta">{doctorTitle(entry) ?? doctorFocus(entry)}</span>
                  </button>
                </li>
              ))}
            </ul>

            <button type="button" className="btn btn--quiet" onClick={() => setStep(1)}>
              {t('book.back')}
            </button>
          </section>
        ) : null}

        {step === 3 ? (
          <section aria-labelledby="step3">
            <h2 className="step__title" id="step3">
              {t('book.chooseTime')}
            </h2>
            <p className="step__note">
              {doctor.name} · {serviceName(service)}
            </p>

            <div className="days" role="group" aria-label={t('book.pickDay')}>
              {days.map((day) => (
                <button
                  key={day.iso}
                  type="button"
                  className={date === day.iso ? 'day is-on' : 'day'}
                  aria-pressed={date === day.iso}
                  disabled={day.closed}
                  onClick={() => setDate(day.iso)}
                >
                  <span className="day__week">{day.label}</span>
                  <span className="day__num">{day.day}</span>
                </button>
              ))}
            </div>

            <label className="field field--inline">
              <span className="field__label">{t('book.pickDay')}</span>
              <input
                className="field__input"
                type="date"
                value={date}
                min={clinicToday()}
                onChange={(event) => setDate(event.target.value)}
              />
            </label>

            {slotsState === 'loading' ? <p className="muted">{t('book.loading')}</p> : null}
            {slotsState === 'error' ? <p className="alert">{t('common.error')}</p> : null}
            {slotsState === 'ready' && slots.length === 0 ? <p className="alert">{t('book.noSlots')}</p> : null}

            <ul className="slots">
              {slots.map((entry) => (
                <li key={entry.start}>
                  <button
                    type="button"
                    className={slot?.start === entry.start ? 'slot is-on' : 'slot'}
                    onClick={() => chooseSlot(entry)}
                  >
                    <span dir="ltr">{formatTime(entry.label, lang)}</span>
                  </button>
                </li>
              ))}
            </ul>

            <button type="button" className="btn btn--quiet" onClick={() => setStep(2)}>
              {t('book.back')}
            </button>
          </section>
        ) : null}

        {step === 4 && slot ? (
          <section aria-labelledby="step4">
            <h2 className="step__title" id="step4">
              {t('book.summary')}
            </h2>

            <dl className="receipt receipt--inline">
              <div>
                <dt>{t('book.summaryService')}</dt>
                <dd>{serviceName(service)}</dd>
              </div>
              <div>
                <dt>{t('book.summaryDoctor')}</dt>
                <dd>{doctor.name}</dd>
              </div>
              <div>
                <dt>{t('book.summaryWhen')}</dt>
                <dd>
                  {formatDate(slot.date, lang)} · <span dir="ltr">{formatTime(slot.label, lang)}</span>
                </dd>
              </div>
            </dl>

            <form className="confirm" onSubmit={submit} noValidate>
              <label className="field">
                <span className="field__label">{t('book.phone')}</span>
                <input
                  className="field__input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
                <span className="field__hint">{t('book.phoneHint')}</span>
              </label>

              <label className="switch">
                <input type="checkbox" checked={reminder} onChange={(event) => setReminder(event.target.checked)} />
                <span className="switch__text">
                  <span className="switch__title">{t('book.reminder')}</span>
                  <span className="switch__hint">{t('book.reminderHint')}</span>
                </span>
              </label>

              {error ? (
                <p className="alert" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="confirm__actions">
                <button type="submit" className="btn btn--primary" disabled={booking}>
                  {booking ? t('book.confirming') : t('book.confirm')}
                </button>
                <button type="button" className="btn btn--quiet" onClick={() => setStep(3)} disabled={booking}>
                  {t('book.back')}
                </button>
              </div>
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}
