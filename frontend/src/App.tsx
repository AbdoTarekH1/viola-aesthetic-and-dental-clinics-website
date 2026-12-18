import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BookingScheduler } from './components/BookingScheduler';
import { ClinicGallery } from './components/ClinicGallery';
import { ClinicPortal } from './components/ClinicPortal';
import { DoctorsSection } from './components/DoctorsSection';
import { Footer } from './components/Footer';
import { Header, type ActivePage } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { LocationSection } from './components/LocationSection';
import { TreatmentCatalog } from './components/TreatmentCatalog';
import {
  formatClinicHoursSummary,
  translateServiceError,
  useLanguage,
} from './i18n/clinicI18n';
import { ApiError, apiClient } from './services/apiClient';
import type {
  AppointmentRecord,
  ClinicHoursDay,
  DoctorProfile,
  TreatmentService,
  UserAccount,
} from './types/clinic';

function resolveInitialPage(): ActivePage {
  const hash = window.location.hash;
  if (hash === '#portal') return 'portal';
  if (hash === '#treatments-page') return 'treatments';
  if (hash === '#doctors-page') return 'doctors';
  return 'public';
}

export default function App() {
  const { lang } = useLanguage();

  const [activePage, setActivePage] = useState<ActivePage>(resolveInitialPage);
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);

  // Public catalog from OpenCode REST API
  const [services, setServices] = useState<TreatmentService[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [clinicHours, setClinicHours] = useState<ClinicHoursDay[]>([]);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Cookie-based authenticated session & user appointments
  const [activeUser, setActiveUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState<boolean>(false);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);

  // Booking selection state
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [servicesRes, doctorsRes, hoursRes] = await Promise.all([
        apiClient.getServices(undefined, signal),
        apiClient.getDoctors(undefined, signal),
        apiClient.getClinicHours(signal),
      ]);
      if (signal?.aborted) return;

      const nextServices = servicesRes.services ?? [];
      const nextDoctors = doctorsRes.doctors ?? [];
      const nextHours = hoursRes.hours ?? [];

      setServices(nextServices);
      setDoctors(nextDoctors);
      setClinicHours(nextHours);

      setSelectedServiceId((prev) =>
        prev && nextServices.some((s) => s.id === prev)
          ? prev
          : nextServices[0]?.id ?? '',
      );
      setSelectedDoctorId((prev) =>
        prev && nextDoctors.some((d) => d.id === prev)
          ? prev
          : nextDoctors[0]?.id ?? '',
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setCatalogError(
        err instanceof Error
          ? err.message
          : 'Unable to load clinic services and specialists from the server.',
      );
    } finally {
      if (!signal?.aborted) {
        setCatalogLoading(false);
      }
    }
  }, []);

  const loadSession = useCallback(async (signal?: AbortSignal) => {
    setAuthLoading(true);
    try {
      const res = await apiClient.me(signal);
      if (!signal?.aborted) {
        setActiveUser(res.user);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof ApiError && err.status === 401) {
        setActiveUser(null);
      } else {
        setActiveUser(null);
      }
    } finally {
      if (!signal?.aborted) {
        setAuthLoading(false);
      }
    }
  }, []);

  const refreshAppointments = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeUser || activeUser.role !== 'PATIENT') {
        setAppointments([]);
        setAppointmentsError(null);
        return;
      }

      setAppointmentsLoading(true);
      setAppointmentsError(null);
      try {
        const res = await apiClient.getMyAppointments(signal);
        if (!signal?.aborted) {
          setAppointments(res.appointments);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && err.status === 401) {
          setActiveUser(null);
          setAppointments([]);
          return;
        }
        setAppointmentsError(
          err instanceof Error ? err.message : 'Could not load your appointments.',
        );
      } finally {
        if (!signal?.aborted) {
          setAppointmentsLoading(false);
        }
      }
    },
    [activeUser],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalog(controller.signal);
    void loadSession(controller.signal);
    return () => controller.abort();
  }, [loadCatalog, loadSession]);

  useEffect(() => {
    if (!activeUser || activeUser.role !== 'PATIENT') {
      setAppointments([]);
      setAppointmentsError(null);
      setAppointmentsLoading(false);
      return;
    }
    const controller = new AbortController();
    void refreshAppointments(controller.signal);
    return () => controller.abort();
  }, [activeUser, refreshAppointments]);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === '#portal') {
        setActivePage('portal');
      } else if (hash === '#treatments-page') {
        setActivePage('treatments');
      } else if (hash === '#doctors-page') {
        setActivePage('doctors');
      } else {
        setActivePage('public');
        const targetId = hash.startsWith('#') && hash.length > 1 ? hash.slice(1) : null;
        if (targetId && targetId !== 'top') {
          setPendingScrollId(targetId);
        }
      }
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (activePage === 'public' && pendingScrollId) {
      const el = document.getElementById(pendingScrollId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollId(null);
    }
  }, [activePage, pendingScrollId]);

  const handleNavigatePage = (page: ActivePage, sectionId?: string) => {
    setActivePage(page);
    if (page === 'portal') {
      if (window.location.hash !== '#portal') {
        window.history.pushState(null, '', '#portal');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (page === 'treatments') {
      if (window.location.hash !== '#treatments-page') {
        window.history.pushState(null, '', '#treatments-page');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (page === 'doctors') {
      if (window.location.hash !== '#doctors-page') {
        window.history.pushState(null, '', '#doctors-page');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const nextHash = sectionId ? `#${sectionId}` : '#top';
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      if (sectionId === 'top' || !sectionId) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setPendingScrollId(sectionId);
      }
    }
  };

  const handleSelectTreatment = (serviceId: string, preferredDoctorId?: string) => {
    setSelectedServiceId(serviceId);
    if (preferredDoctorId) {
      setSelectedDoctorId(preferredDoctorId);
    }
    handleNavigatePage('public', 'book');
  };

  const handleBookWithDoctor = (doctorId: string, defaultServiceId?: string) => {
    if (defaultServiceId) {
      setSelectedServiceId(defaultServiceId);
    }
    setSelectedDoctorId(doctorId);
    handleNavigatePage('public', 'book');
  };

  const handleAppointmentCreated = (appointment: AppointmentRecord) => {
    setAppointments((prev) => [appointment, ...prev.filter((a) => a.id !== appointment.id)]);
  };

  const handleAppointmentUpdated = (updated: AppointmentRecord) => {
    setAppointments((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
  };

  const handleSignOut = async () => {
    try {
      await apiClient.logout();
    } catch {
      // Clear local session state even if cookie was already expired
    } finally {
      setActiveUser(null);
      setAppointments([]);
      setAppointmentsError(null);
    }
  };

  const clinicHoursLabel = formatClinicHoursSummary(clinicHours, lang);

  const offlineNoticeBanner = catalogError ? (
    <div className="border-b border-[#E8E2F0] bg-[#FFFBEB]">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs sm:text-sm text-[#92400E]">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B45309]" />
          <span>{translateServiceError(catalogError, lang)}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            void loadCatalog();
            void loadSession();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {lang === 'ar' ? 'إعادة المحاولة' : 'Retry Connection'}
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FCFBFE] text-[#1A1622]">
      <Header activePage={activePage} onNavigatePage={handleNavigatePage} />

      <main className="flex-1">
        {activePage === 'public' ? (
          <>
            <HeroSection
              clinicHoursLabel={clinicHoursLabel}
              serviceCount={services.length}
              onStartBooking={() => handleNavigatePage('public', 'book')}
              onExploreTreatments={() => handleNavigatePage('treatments')}
              onOpenPortal={() => handleNavigatePage('portal')}
            />

            {offlineNoticeBanner}

            <TreatmentCatalog
              mode="preview"
              services={services}
              doctors={doctors}
              loading={catalogLoading}
              offline={Boolean(catalogError)}
              onRetry={() => {
                void loadCatalog();
                void loadSession();
              }}
              onSelectTreatment={handleSelectTreatment}
              onViewAllTreatments={() => handleNavigatePage('treatments')}
            />

            <DoctorsSection
              mode="preview"
              doctors={doctors}
              services={services}
              loading={catalogLoading}
              offline={Boolean(catalogError)}
              onRetry={() => void loadCatalog()}
              onBookWithDoctor={handleBookWithDoctor}
              onViewAllDoctors={() => handleNavigatePage('doctors')}
            />

            <ClinicGallery onBookVisit={() => handleNavigatePage('public', 'book')} />

            <BookingScheduler
              services={services}
              doctors={doctors}
              clinicHours={clinicHours}
              catalogLoading={catalogLoading}
              catalogOffline={Boolean(catalogError)}
              activeUser={activeUser}
              selectedServiceId={selectedServiceId}
              selectedDoctorId={selectedDoctorId}
              onSelectServiceId={setSelectedServiceId}
              onSelectDoctorId={setSelectedDoctorId}
              onAppointmentCreated={handleAppointmentCreated}
              onAppointmentUpdated={handleAppointmentUpdated}
              onOpenPortal={() => handleNavigatePage('portal')}
            />

            <LocationSection clinicHoursLabel={clinicHoursLabel} />
          </>
        ) : activePage === 'treatments' ? (
          <>
            {offlineNoticeBanner}
            <TreatmentCatalog
              mode="full"
              services={services}
              doctors={doctors}
              loading={catalogLoading}
              offline={Boolean(catalogError)}
              onRetry={() => {
                void loadCatalog();
                void loadSession();
              }}
              onSelectTreatment={handleSelectTreatment}
              onBackHome={() => handleNavigatePage('public', 'top')}
            />
          </>
        ) : activePage === 'doctors' ? (
          <>
            {offlineNoticeBanner}
            <DoctorsSection
              mode="full"
              doctors={doctors}
              services={services}
              loading={catalogLoading}
              offline={Boolean(catalogError)}
              onRetry={() => void loadCatalog()}
              onBookWithDoctor={handleBookWithDoctor}
              onBackHome={() => handleNavigatePage('public', 'top')}
            />
          </>
        ) : (
          <ClinicPortal
            activeUser={activeUser}
            authLoading={authLoading}
            services={services}
            doctors={doctors}
            clinicHours={clinicHours}
            appointments={appointments}
            appointmentsLoading={appointmentsLoading}
            appointmentsError={appointmentsError}
            onAuthUser={setActiveUser}
            onSignOut={handleSignOut}
            onRefreshAppointments={() => void refreshAppointments()}
            onAppointmentUpdated={handleAppointmentUpdated}
            onGoToBooking={() => handleNavigatePage('public', 'book')}
          />
        )}
      </main>

      <Footer clinicHoursLabel={clinicHoursLabel} onNavigatePage={handleNavigatePage} />
    </div>
  );
}
