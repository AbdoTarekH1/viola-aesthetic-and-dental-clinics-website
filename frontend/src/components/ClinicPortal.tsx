import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Search,
  Shield,
  User,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CLINIC_INFO, getCairoDateIso } from '../data/clinicSeed';
import {
  getAppointmentStatusText,
  getDoctorText,
  getReminderStatusText,
  getRoleLabel,
  getServiceText,
  localizePersonName,
  translateServiceError,
  useLanguage,
} from '../i18n/clinicI18n';
import { ApiError, apiClient } from '../services/apiClient';
import type {
  AppointmentRecord,
  AppointmentStatus,
  AuthorizedEmrPatient,
  AvailabilitySlot,
  ClinicHoursDay,
  ClinicalRecordEntry,
  DoctorProfile,
  StaffReminderRecord,
  TreatmentService,
  UserAccount,
} from '../types/clinic';
import {
  buildWhatsAppBookingUrl,
  canRoleAccessEmr,
  formatTimeDisplay,
  getDayOfWeekFromIsoDate,
  isValidClinicPhone,
  maskPhoneForPrivacy,
  sortAppointmentsChronologically,
} from '../utils/scheduling';

interface ClinicPortalProps {
  activeUser: UserAccount | null;
  authLoading: boolean;
  services: TreatmentService[];
  doctors: DoctorProfile[];
  clinicHours: ClinicHoursDay[];
  appointments: AppointmentRecord[];
  appointmentsLoading: boolean;
  appointmentsError: string | null;
  onAuthUser: (user: UserAccount) => void;
  onSignOut: () => Promise<void> | void;
  onRefreshAppointments: () => void;
  onAppointmentUpdated: (appointment: AppointmentRecord) => void;
  onGoToBooking: () => void;
}

const STATUS_BADGE_CLASSES: Record<AppointmentStatus, string> = {
  PENDING: 'text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]',
  CONFIRMED: 'text-[#15803D] bg-[#DCFCE7] border-[#BBF7D0]',
  COMPLETED: 'text-[#4C2A6A] bg-[#EFE8F6] border-[#DDD0EB]',
  CANCELLED: 'text-[#991B1B] bg-[#FEE2E2] border-[#FECACA]',
  NO_SHOW: 'text-[#4D4559] bg-[#F3EEF8] border-[#D7CEE2]',
};

function formatRecordedAt(iso: string, lang: 'en' | 'ar'): string {
  const dateObj = new Date(iso);
  if (Number.isNaN(dateObj.getTime())) return iso;
  return dateObj.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getEndpointPendingNote(err: unknown, lang: 'en' | 'ar'): string {
  const isAr = lang === 'ar';
  if (err instanceof ApiError && err.status === 404) {
    return isAr
      ? 'هذا المسار غير متاح حالياً على خادم العيادة (404). يرجى التحقق من إتاحة الخدمة أو المحاولة لاحقاً.'
      : 'This workspace service is not yet active on the clinic server (404).';
  }
  const msg = err instanceof Error ? err.message : 'Unable to complete request.';
  return translateServiceError(msg, lang);
}

export function ClinicPortal({
  activeUser,
  authLoading,
  services,
  doctors,
  clinicHours,
  appointments,
  appointmentsLoading,
  appointmentsError,
  onAuthUser,
  onSignOut,
  onRefreshAppointments,
  onAppointmentUpdated,
  onGoToBooking,
}: ClinicPortalProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  // Authentication form state (cookie-backed Sign In / Register)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Shared portal feedback
  const [busyAppointmentId, setBusyAppointmentId] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string>('');
  const [errorFeedback, setErrorFeedback] = useState<string>('');

  // Patient portal view tabs
  const [patientTab, setPatientTab] = useState<'appointments' | 'details_history'>(
    'appointments',
  );

  // Doctor state (schedule + EMR)
  const [doctorTab, setDoctorTab] = useState<'schedule' | 'emr'>('schedule');
  const [doctorAppointments, setDoctorAppointments] = useState<AppointmentRecord[]>([]);
  const [doctorScheduleLoading, setDoctorScheduleLoading] = useState(false);
  const [doctorScheduleError, setDoctorScheduleError] = useState<string | null>(null);

  const [emrPatients, setEmrPatients] = useState<AuthorizedEmrPatient[]>([]);
  const [emrPatientsLoading, setEmrPatientsLoading] = useState(false);
  const [emrPatientsError, setEmrPatientsError] = useState<string | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [emrRecords, setEmrRecords] = useState<ClinicalRecordEntry[]>([]);
  const [emrRecordsLoading, setEmrRecordsLoading] = useState(false);
  const [emrRecordsError, setEmrRecordsError] = useState<string | null>(null);
  const [linkedAppointmentId, setLinkedAppointmentId] = useState<string>('');
  const [diagnosis, setDiagnosis] = useState('');
  const [procedurePerformed, setProcedurePerformed] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [aftercareNotes, setAftercareNotes] = useState('');
  const [emrSubmitting, setEmrSubmitting] = useState(false);

  // Reception & Admin state (calendar + reschedule + reminders)
  const [receptionTab, setReceptionTab] = useState<'calendar' | 'reminders'>('calendar');
  const [staffAppointments, setStaffAppointments] = useState<AppointmentRecord[]>([]);
  const [staffCalendarLoading, setStaffCalendarLoading] = useState(false);
  const [staffCalendarError, setStaffCalendarError] = useState<string | null>(null);
  const [filterDoctorId, setFilterDoctorId] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(() => getCairoDateIso(1));
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailabilitySlot[]>([]);
  const [rescheduleSlotsLoading, setRescheduleSlotsLoading] = useState(false);
  const [rescheduleSlotsError, setRescheduleSlotsError] = useState<string | null>(null);
  const [selectedRescheduleStart, setSelectedRescheduleStart] = useState<string>('');
  const [rescheduling, setRescheduling] = useState(false);

  const [staffReminders, setStaffReminders] = useState<StaffReminderRecord[]>([]);
  const [staffRemindersLoading, setStaffRemindersLoading] = useState(false);
  const [staffRemindersError, setStaffRemindersError] = useState<string | null>(null);

  const isDoctor = Boolean(activeUser && canRoleAccessEmr(activeUser.role));
  const isReceptionOrAdmin = Boolean(
    activeUser && (activeUser.role === 'RECEPTION' || activeUser.role === 'ADMIN'),
  );

  const sortedPatientAppointments = useMemo(
    () => sortAppointmentsChronologically(appointments),
    [appointments],
  );

  const activePatientAppointments = useMemo(
    () =>
      sortedPatientAppointments.filter(
        (a) => a.status === 'PENDING' || a.status === 'CONFIRMED',
      ),
    [sortedPatientAppointments],
  );

  const patientVisitHistory = useMemo(
    () =>
      sortedPatientAppointments.filter(
        (a) =>
          a.status === 'COMPLETED' ||
          a.status === 'CANCELLED' ||
          a.status === 'NO_SHOW',
      ),
    [sortedPatientAppointments],
  );

  const sortedDoctorAppointments = useMemo(
    () => sortAppointmentsChronologically(doctorAppointments),
    [doctorAppointments],
  );

  const sortedStaffAppointments = useMemo(
    () => sortAppointmentsChronologically(staffAppointments),
    [staffAppointments],
  );

  const showToast = (msg: string) => {
    setErrorFeedback('');
    setStatusFeedback(msg);
  };

  const showError = (msg: string) => {
    setStatusFeedback('');
    setErrorFeedback(translateServiceError(msg, lang));
  };

  // Load Doctor schedule & authorized EMR patients
  const loadDoctorSchedule = useCallback(
    async (signal?: AbortSignal) => {
      if (!isDoctor) return;
      setDoctorScheduleLoading(true);
      setDoctorScheduleError(null);
      try {
        const res = await apiClient.getDoctorAppointments(signal);
        if (!signal?.aborted) {
          setDoctorAppointments(res.appointments);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setDoctorAppointments([]);
        setDoctorScheduleError(getEndpointPendingNote(err, lang));
      } finally {
        if (!signal?.aborted) setDoctorScheduleLoading(false);
      }
    },
    [isDoctor, lang],
  );

  const loadEmrPatients = useCallback(
    async (signal?: AbortSignal) => {
      if (!isDoctor) return;
      setEmrPatientsLoading(true);
      setEmrPatientsError(null);
      try {
        const res = await apiClient.getAuthorizedEmrPatients(signal);
        if (!signal?.aborted) {
          setEmrPatients(res.patients);
          setSelectedPatientId((prev) =>
            prev && res.patients.some((p) => p.id === prev)
              ? prev
              : res.patients[0]?.id ?? '',
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setEmrPatients([]);
        setEmrPatientsError(getEndpointPendingNote(err, lang));
      } finally {
        if (!signal?.aborted) setEmrPatientsLoading(false);
      }
    },
    [isDoctor, lang],
  );

  const activeEmrPatient = useMemo(
    () => emrPatients.find((p) => p.id === selectedPatientId) ?? emrPatients[0] ?? null,
    [emrPatients, selectedPatientId],
  );

  const loadPatientEmrRecords = useCallback(
    async (patientId: string, signal?: AbortSignal) => {
      if (!isDoctor || !patientId) {
        setEmrRecords([]);
        return;
      }
      setEmrRecordsLoading(true);
      setEmrRecordsError(null);
      try {
        const res = await apiClient.getPatientEmrRecords(patientId, signal);
        if (!signal?.aborted) {
          setEmrRecords(res.records);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setEmrRecords([]);
        setEmrRecordsError(getEndpointPendingNote(err, lang));
      } finally {
        if (!signal?.aborted) setEmrRecordsLoading(false);
      }
    },
    [isDoctor, lang],
  );

  // Load Reception master calendar & reminders
  const loadStaffCalendar = useCallback(
    async (signal?: AbortSignal) => {
      if (!isReceptionOrAdmin) return;
      setStaffCalendarLoading(true);
      setStaffCalendarError(null);
      try {
        const res = await apiClient.getStaffAppointments(undefined, signal);
        if (!signal?.aborted) {
          setStaffAppointments(res.appointments);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setStaffAppointments([]);
        setStaffCalendarError(getEndpointPendingNote(err, lang));
      } finally {
        if (!signal?.aborted) setStaffCalendarLoading(false);
      }
    },
    [isReceptionOrAdmin, lang],
  );

  const loadStaffReminders = useCallback(
    async (signal?: AbortSignal) => {
      if (!isReceptionOrAdmin) return;
      setStaffRemindersLoading(true);
      setStaffRemindersError(null);
      try {
        const res = await apiClient.getStaffReminders(signal);
        if (!signal?.aborted) {
          setStaffReminders(res.reminders);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setStaffReminders([]);
        setStaffRemindersError(getEndpointPendingNote(err, lang));
      } finally {
        if (!signal?.aborted) setStaffRemindersLoading(false);
      }
    },
    [isReceptionOrAdmin, lang],
  );

  useEffect(() => {
    if (!isDoctor) {
      setDoctorAppointments([]);
      setEmrPatients([]);
      setEmrRecords([]);
      return;
    }
    const controller = new AbortController();
    void loadDoctorSchedule(controller.signal);
    void loadEmrPatients(controller.signal);
    return () => controller.abort();
  }, [isDoctor, loadDoctorSchedule, loadEmrPatients]);

  useEffect(() => {
    if (!isDoctor || !activeEmrPatient) {
      setEmrRecords([]);
      return;
    }
    const controller = new AbortController();
    void loadPatientEmrRecords(activeEmrPatient.id, controller.signal);
    return () => controller.abort();
  }, [isDoctor, activeEmrPatient, loadPatientEmrRecords]);

  useEffect(() => {
    if (!isReceptionOrAdmin) {
      setStaffAppointments([]);
      setStaffReminders([]);
      return;
    }
    const controller = new AbortController();
    void loadStaffCalendar(controller.signal);
    void loadStaffReminders(controller.signal);
    return () => controller.abort();
  }, [isReceptionOrAdmin, loadStaffCalendar, loadStaffReminders]);

  // Live availability fetch when Reception opens Reschedule for an appointment
  const rescheduleTarget = useMemo(
    () => staffAppointments.find((a) => a.id === rescheduleTargetId) ?? null,
    [staffAppointments, rescheduleTargetId],
  );

  useEffect(() => {
    if (!isReceptionOrAdmin || !rescheduleTarget || !rescheduleDate) {
      setRescheduleSlots([]);
      setRescheduleSlotsError(null);
      return;
    }
    const docId = rescheduleTarget.doctor?.id;
    const srvId = rescheduleTarget.service?.id;
    if (!docId || !srvId) {
      setRescheduleSlots([]);
      return;
    }

    const controller = new AbortController();
    setRescheduleSlotsLoading(true);
    setRescheduleSlotsError(null);
    apiClient
      .getAvailability(docId, srvId, rescheduleDate, controller.signal, rescheduleTarget.id)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRescheduleSlots(res.slots);
          setSelectedRescheduleStart((prev) =>
            prev && res.slots.some((s) => s.start === prev) ? prev : '',
          );
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setRescheduleSlots([]);
        setRescheduleSlotsError(
          translateServiceError(
            err instanceof Error ? err.message : 'Unable to load available time slots.',
            lang,
          ),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setRescheduleSlotsLoading(false);
      });

    return () => controller.abort();
  }, [isReceptionOrAdmin, rescheduleTarget, rescheduleDate, lang]);

  // Auth form handler
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorFeedback('');
    setStatusFeedback('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      showError(
        isAr ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Please enter a valid email address.',
      );
      return;
    }

    if (authMode === 'register') {
      if (fullName.trim().length < 2) {
        showError(
          isAr ? 'أدخل الاسم الكامل (حرفان على الأقل).' : 'Please enter your full name.',
        );
        return;
      }
      if (phone.trim() && !isValidClinicPhone(phone.trim())) {
        showError(
          isAr
            ? 'أدخل رقم هاتف مصري صحيح (مثال: 01133829940 أو +201133829940).'
            : 'Enter a valid Egyptian mobile number (e.g. 01133829940 or +201133829940).',
        );
        return;
      }
      if (password.length < 8) {
        showError(
          isAr
            ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
            : 'Password must be at least 8 characters long.',
        );
        return;
      }
    } else if (!password) {
      showError(isAr ? 'أدخل كلمة المرور.' : 'Please enter your password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res =
        authMode === 'register'
          ? await apiClient.register({
              fullName: fullName.trim(),
              email: trimmedEmail,
              password,
              phone: phone.trim() || undefined,
              preferredLanguage: lang,
            })
          : await apiClient.login({
              email: trimmedEmail,
              password,
            });
      onAuthUser(res.user);
      setPassword('');
      setErrorFeedback('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذر إتمام عملية تسجيل الدخول.'
            : 'Authentication request failed.';
      showError(msg);
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Patient actions
  const handleToggleReminder = async (apt: AppointmentRecord) => {
    setBusyAppointmentId(apt.id);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      const res = await apiClient.updateReminderConsent(apt.id, {
        reminderConsent: !apt.reminderConsent,
        contactPhone: apt.contactPhone ?? activeUser?.phone ?? undefined,
      });
      onAppointmentUpdated(res.appointment);
      showToast(
        res.appointment.reminderConsent
          ? isAr
            ? `تم تفعيل تذكيرات الزيارة للموعد ${apt.reference}.`
            : `Visit reminders enabled for ${apt.reference}.`
          : isAr
            ? `تم إيقاف تذكيرات الزيارة للموعد ${apt.reference}.`
            : `Visit reminders paused for ${apt.reference}.`,
      );
    } catch (err) {
      showError(
        err instanceof Error ? err.message : 'Could not update reminder preference.',
      );
    } finally {
      setBusyAppointmentId(null);
    }
  };

  const handleCancelAppointment = async (apt: AppointmentRecord) => {
    setBusyAppointmentId(apt.id);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      const res = await apiClient.cancelAppointment(apt.id);
      onAppointmentUpdated(res.appointment);
      showToast(
        isAr
          ? `تم إلغاء الموعد ${apt.reference}.`
          : `Appointment ${apt.reference} cancelled.`,
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not cancel appointment.');
    } finally {
      setBusyAppointmentId(null);
    }
  };

  // Doctor & Reception operational status updates
  const handleStaffStatusUpdate = async (
    apt: AppointmentRecord,
    nextStatus: Extract<AppointmentStatus, 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'>,
  ) => {
    setBusyAppointmentId(apt.id);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      const res = await apiClient.updateAppointmentStatus(apt.id, nextStatus);
      const updated = res.appointment;
      setDoctorAppointments((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a)),
      );
      setStaffAppointments((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a)),
      );
      showToast(
        isAr
          ? `تم تحديث حالة الموعد ${apt.reference} إلى ${getAppointmentStatusText(nextStatus, lang)}.`
          : `Updated ${apt.reference} status to ${getAppointmentStatusText(nextStatus, lang)}.`,
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not update visit status.');
    } finally {
      setBusyAppointmentId(null);
    }
  };

  // Doctor EMR creation
  const handleEmrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmrPatient) return;

    if (diagnosis.trim().length < 2 || procedurePerformed.trim().length < 2) {
      showError(
        isAr
          ? 'يلزم إدخال التشخيص والإجراء الطبي المنفذ (حرفان على الأقل).'
          : 'Diagnosis and procedure performed are required (minimum 2 characters).',
      );
      return;
    }

    setEmrSubmitting(true);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      const res = await apiClient.createEmrRecord({
        patientId: activeEmrPatient.id,
        appointmentId: linkedAppointmentId || undefined,
        diagnosis: diagnosis.trim(),
        procedure: procedurePerformed.trim(),
        plan: treatmentPlan.trim() || undefined,
        aftercare: aftercareNotes.trim() || undefined,
      });

      setEmrRecords((prev) => [res.record, ...prev]);
      if (linkedAppointmentId) {
        setDoctorAppointments((prev) =>
          prev.map((a) =>
            a.id === linkedAppointmentId ? { ...a, status: 'COMPLETED' } : a,
          ),
        );
      }

      setDiagnosis('');
      setProcedurePerformed('');
      setTreatmentPlan('');
      setAftercareNotes('');
      setLinkedAppointmentId('');

      showToast(
        isAr
          ? `تم تسجيل القيد الطبي للمريض ${activeEmrPatient.fullName}.`
          : `Clinical entry saved for ${activeEmrPatient.fullName}.`,
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not save clinical entry.');
    } finally {
      setEmrSubmitting(false);
    }
  };

  // Reception reschedule confirmation
  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !selectedRescheduleStart) {
      showError(
        isAr
          ? 'اختر وقتاً متاحاً قبل تأكيد إعادة الجدولة.'
          : 'Select an available time slot to reschedule.',
      );
      return;
    }
    setRescheduling(true);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      const res = await apiClient.rescheduleAppointment(
        rescheduleTarget.id,
        selectedRescheduleStart,
      );
      const updated = res.appointment;
      setStaffAppointments((prev) =>
        prev.map((a) => (a.id === updated.id ? updated : a)),
      );
      void loadStaffReminders();
      showToast(
        isAr
          ? `تم إعادة جدولة الموعد ${updated.reference} إلى ${updated.localDate} الساعة ${formatTimeDisplay(updated.localTime, lang)}.`
          : `Rescheduled ${updated.reference} to ${updated.localDate} at ${formatTimeDisplay(updated.localTime, lang)}.`,
      );
      setRescheduleTargetId(null);
      setSelectedRescheduleStart('');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Could not reschedule appointment.');
    } finally {
      setRescheduling(false);
    }
  };

  const handleLogoutClick = async () => {
    setSigningOut(true);
    setErrorFeedback('');
    setStatusFeedback('');
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  const receptionFilteredAppointments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sortedStaffAppointments.filter((apt) => {
      const matchesDoc =
        filterDoctorId === 'ALL' || apt.doctor?.id === filterDoctorId;
      const matchesStatus = filterStatus === 'ALL' || apt.status === filterStatus;
      const patientName = (apt.patient?.fullName ?? '').toLowerCase();
      const refCode = apt.reference.toLowerCase();
      const matchesQuery = !q || patientName.includes(q) || refCode.includes(q);
      return matchesDoc && matchesStatus && matchesQuery;
    });
  }, [sortedStaffAppointments, filterDoctorId, filterStatus, searchTerm]);

  const minRescheduleDate = getCairoDateIso(0);
  const rescheduleDateIsClosed = useMemo(() => {
    if (!rescheduleDate || clinicHours.length === 0) return false;
    try {
      const weekday = getDayOfWeekFromIsoDate(rescheduleDate);
      return clinicHours.some((h) => h.weekday === weekday && h.closed);
    } catch {
      return false;
    }
  }, [rescheduleDate, clinicHours]);

  // Loading session state
  if (!activeUser && authLoading) {
    return (
      <section className="py-20 bg-[#FCFBFE] min-h-[75vh]">
        <div className="mx-auto max-w-[680px] px-6 text-center">
          <div className="rounded-xl border border-[#E2DAE9] bg-white p-10 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
            <Loader2 className="h-5 w-5 animate-spin text-[#4C2A6A]" />
            <span>
              {isAr ? 'جاري التحقق من جلسة العيادة...' : 'Checking clinic session...'}
            </span>
          </div>
        </div>
      </section>
    );
  }

  // Cookie-authenticated Sign In / Register screen (explicitly optional for patients)
  if (!activeUser) {
    return (
      <section className="py-10 lg:py-16 bg-[#FCFBFE] min-h-[75vh]">
        <div className="mx-auto max-w-[1040px] px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-4">
            <p className="text-xs sm:text-sm font-medium text-[#5D3780]">
              {isAr ? 'حساب المريض اختياري بالكامل' : 'Optional Patient Account'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1E142A]">
              {isAr ? 'بوابة المرضى والعيادة.' : 'Patient & Clinic Portal.'}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[#4D4559]">
              {isAr
                ? 'الحجز عبر الهاتف وواتساب متاح دون إنشاء حساب. الحساب اختياري لإدارة بياناتك الشخصية وحجوزاتك وتفضيلات التذكير.'
                : 'Phone and WhatsApp booking works without an account. An optional portal account lets you review your saved details, appointments, and reminder preferences.'}
            </p>

            <div className="rounded-xl border border-[#E3DBE9] bg-white p-4 sm:p-5 space-y-2.5 text-xs text-[#5B5268]">
              <div className="font-semibold text-[#1E142A] text-sm">
                {isAr ? 'ماذا يتيح لك الحساب الاختياري؟' : 'What your optional portal account stores'}
              </div>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed">
                <li>
                  {isAr
                    ? 'بياناتك الشخصية ورقم التواصل المحفوظ'
                    : 'Personal profile details and saved contact number'}
                </li>
                <li>
                  {isAr
                    ? 'سجل الحجوزات القادمة والسابقة'
                    : 'Current and past appointment records'}
                </li>
                <li>
                  {isAr
                    ? 'تفضيل تذكير الزيارة'
                    : 'Visit reminder preference'}
                </li>
              </ul>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onGoToBooking}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-[#FCFBFE] px-3.5 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F3EEF8] transition-colors cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {isAr ? 'احجز بدون حساب عبر واتساب' : 'Book via Phone & WhatsApp without an Account'}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-[#E2DAE9] bg-white p-6 lg:p-8">
            <div className="flex items-center justify-between gap-2 pb-5 border-b border-[#EFEAF5]">
              <h2 className="font-sans text-lg font-semibold text-[#1E142A]">
                {authMode === 'login'
                  ? isAr
                    ? 'تسجيل الدخول'
                    : 'Sign In'
                  : isAr
                    ? 'إنشاء حساب مريض جديد'
                    : 'Create Patient Account'}
              </h2>
              <div className="inline-flex rounded-lg bg-[#F3EEF8] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setErrorFeedback('');
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-white text-[#28143A] shadow-xs'
                      : 'text-[#5B5268]'
                  }`}
                >
                  {isAr ? 'دخول' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setErrorFeedback('');
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-white text-[#28143A] shadow-xs'
                      : 'text-[#5B5268]'
                  }`}
                >
                  {isAr ? 'حساب جديد' : 'Register'}
                </button>
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4" noValidate>
              {authMode === 'register' && (
                <div>
                  <label
                    htmlFor="portal-full-name"
                    className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                  >
                    {isAr ? 'الاسم الكامل' : 'Full Name'}
                  </label>
                  <input
                    id="portal-full-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isAr ? 'مثال: سلمى حسن' : 'e.g. Salma Hassan'}
                    className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="portal-email"
                  className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                >
                  {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <input
                  id="portal-email"
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                />
              </div>

              {authMode === 'register' && (
                <div>
                  <label
                    htmlFor="portal-phone"
                    className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                  >
                    {isAr ? 'رقم الموبايل (اختياري)' : 'Mobile Number (Optional)'}
                  </label>
                  <input
                    id="portal-phone"
                    type="tel"
                    dir="ltr"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={isAr ? '01133829940 أو +201133829940' : '01133829940 or +201133829940'}
                    className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="portal-password"
                  className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                >
                  {isAr ? 'كلمة المرور' : 'Password'}
                </label>
                <input
                  id="portal-password"
                  type="password"
                  dir="ltr"
                  autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    authMode === 'register'
                      ? isAr
                        ? '8 أحرف على الأقل'
                        : 'Min 8 characters'
                      : '••••••••'
                  }
                  className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                />
              </div>

              {errorFeedback && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{errorFeedback}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#4C2A6A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3B1F54] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {authSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {authMode === 'login'
                  ? isAr
                    ? authSubmitting
                      ? 'جاري تسجيل الدخول...'
                      : 'دخول إلى البوابة'
                    : authSubmitting
                      ? 'Signing In...'
                      : 'Sign In to Portal'
                  : isAr
                    ? authSubmitting
                      ? 'جاري إنشاء الحساب...'
                      : 'إنشاء حساب المريض'
                    : authSubmitting
                      ? 'Creating Account...'
                      : 'Register Patient Account'}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-10 lg:py-12 bg-[#F8F6FB] min-h-[82vh]">
      <div className="mx-auto max-w-[1240px] px-6">
        {/* Workspace Header */}
        <div className="rounded-xl border border-[#E3DBE9] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-lg bg-[#EFE8F6] text-[#4C2A6A] flex items-center justify-center font-semibold text-sm shrink-0">
              {isDoctor ? (
                <ClipboardList className="h-5 w-5" />
              ) : isReceptionOrAdmin ? (
                <CalendarClock className="h-5 w-5" />
              ) : (
                <User className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#5D3780]">
                <span>
                  {activeUser.role === 'PATIENT'
                    ? isAr
                      ? 'بوابة المريض'
                      : 'Patient Portal'
                    : isDoctor
                      ? isAr
                        ? 'مساحة عمل الطبيب السريرية'
                        : 'Doctor Clinical Workspace'
                      : isAr
                        ? 'مساحة عمل الاستقبال والعمليات'
                        : 'Reception & Operations Workspace'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getRoleLabel(activeUser.role, lang)}</span>
              </div>
              <h1 className="text-xl font-semibold text-[#1E142A]">
                {localizePersonName(activeUser.fullName, lang)}
              </h1>
              <div dir="ltr" className="text-xs font-mono text-[#6B617A] w-fit">
                {activeUser.email}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onGoToBooking}
              className="rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2 text-xs font-medium text-[#4C2A6A] hover:bg-[#F8F5FB] cursor-pointer whitespace-nowrap"
            >
              {isAr ? 'حجز موعد جديد' : 'Book Appointment'}
            </button>

            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleLogoutClick()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              {isAr ? 'تسجيل الخروج' : 'Sign Out'}
            </button>
          </div>
        </div>

        {/* Feedback Banners */}
        {statusFeedback && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusFeedback}
            </span>
            <button
              type="button"
              onClick={() => setStatusFeedback('')}
              className="text-xs font-medium underline cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Dismiss'}
            </button>
          </div>
        )}

        {errorFeedback && (
          <div
            role="alert"
            className="mt-4 flex items-center justify-between rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorFeedback}
            </span>
            <button
              type="button"
              onClick={() => setErrorFeedback('')}
              className="text-xs font-medium underline cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* ================= PATIENT VIEW ================= */}
        {activeUser.role === 'PATIENT' && (
          <div className="mt-6 space-y-5">
            {/* Patient Workspace Sub-Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap sm:inline-flex w-full sm:w-auto rounded-lg border border-[#E2DAE9] bg-white p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setPatientTab('appointments')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    patientTab === 'appointments'
                      ? 'bg-[#4C2A6A] text-white'
                      : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                  <span>{isAr ? 'الحجوزات والتذكيرات' : 'Reservations & Reminders'}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">
                    ({activePatientAppointments.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPatientTab('details_history')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    patientTab === 'details_history'
                      ? 'bg-[#4C2A6A] text-white'
                      : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                  }`}
                >
                  <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                  <span>{isAr ? 'بياناتي وسجل الزيارات' : 'Details & Visit History'}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">
                    ({patientVisitHistory.length})
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={appointmentsLoading}
                  onClick={() => {
                    onRefreshAppointments();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      appointmentsLoading ? 'animate-spin' : ''
                    }`}
                  />
                  {isAr ? 'تحديث' : 'Refresh'}
                </button>
                <button
                  type="button"
                  onClick={onGoToBooking}
                  className="rounded-lg bg-[#4C2A6A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3B1F54] cursor-pointer whitespace-nowrap"
                >
                  {isAr ? 'حجز زيارة جديدة' : 'New Booking'}
                </button>
              </div>
            </div>

            {patientTab === 'appointments' ? (
              <div className="rounded-xl border border-[#E3DBE9] bg-white p-5 sm:p-6">
                <div className="pb-4 border-b border-[#EFEAF5]">
                  <h2 className="font-sans text-lg sm:text-xl font-semibold text-[#1E142A]">
                    {isAr ? 'مواعيدي' : 'My Appointments'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5B5268] mt-0.5">
                    {isAr
                      ? 'راجع زياراتك القادمة، أو أرسل تفاصيل الحجز عبر واتساب، أو عدّل تفضيل تذكير الزيارة.'
                      : 'Review upcoming visits, share booking details on WhatsApp, or update your visit reminder preference.'}
                  </p>
                </div>

                {appointmentsLoading ? (
                  <div className="py-10 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                    <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                    <span>
                      {isAr ? 'جاري تحميل مواعيدك...' : 'Loading your reservations...'}
                    </span>
                  </div>
                ) : appointmentsError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      {translateServiceError(appointmentsError, lang)}
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshAppointments}
                      className="rounded border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      {isAr ? 'إعادة المحاولة' : 'Retry'}
                    </button>
                  </div>
                ) : sortedPatientAppointments.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm font-medium text-[#1E142A]">
                      {isAr ? 'لا توجد حجوزات مسجلة في حسابك بعد.' : 'No reservations recorded on this account yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={onGoToBooking}
                      className="mt-3 rounded-lg bg-[#4C2A6A] px-4 py-2 text-xs font-medium text-white cursor-pointer"
                    >
                      {isAr ? 'احجز عبر واتساب الآن' : 'Book a Visit Now'}
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-[#EFEAF5]">
                    {sortedPatientAppointments.map((apt) => {
                      const fallbackService = services.find((s) => s.id === apt.service?.id);
                      const fallbackDoctor = doctors.find((d) => d.id === apt.doctor?.id);
                      const serviceName = apt.service
                        ? isAr
                          ? apt.service.nameAr || apt.service.nameEn
                          : apt.service.nameEn
                        : fallbackService
                          ? getServiceText(fallbackService, lang).name
                          : '';
                      const doctorName = apt.doctor?.name
                        ? localizePersonName(apt.doctor.name, lang)
                        : fallbackDoctor
                          ? getDoctorText(fallbackDoctor, lang).name
                          : '';
                      const latestReminder = apt.reminders?.[0];
                      const canModify =
                        apt.status === 'PENDING' || apt.status === 'CONFIRMED';
                      const isBusy = busyAppointmentId === apt.id;
                      const waUrl = buildWhatsAppBookingUrl({
                        clinicWhatsappPhone: CLINIC_INFO.whatsappNumber,
                        lang,
                        patientName: activeUser.fullName,
                        patientPhone: apt.contactPhone ?? activeUser.phone ?? '',
                        serviceName,
                        doctorName,
                        date: apt.localDate,
                        timeLabel: formatTimeDisplay(apt.localTime, lang),
                        reference: apt.reference,
                        reminderConsent: apt.reminderConsent,
                      });

                      return (
                        <div
                          key={apt.id}
                          className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2.5 text-xs">
                              <span
                                dir="ltr"
                                className="font-mono font-semibold text-[#4C2A6A] tabular-nums"
                              >
                                {apt.reference}
                              </span>
                              <span
                                className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASSES[apt.status]}`}
                              >
                                {getAppointmentStatusText(apt.status, lang)}
                              </span>
                              <span
                                className={`${
                                  isAr ? 'font-sans' : 'font-mono'
                                } text-[#5B5268] tabular-nums`}
                              >
                                <span dir="ltr" className="font-mono">
                                  {apt.localDate}
                                </span>{' '}
                                · {formatTimeDisplay(apt.localTime, lang)} –{' '}
                                {formatTimeDisplay(apt.endTime, lang)}
                              </span>
                            </div>

                            <div className="text-base font-semibold text-[#1E142A]">
                              {serviceName}
                            </div>

                            <div className="text-xs text-[#6B617A] flex flex-wrap items-center gap-2">
                              {doctorName && (
                                <span>
                                  {isAr ? 'مع ' : 'With '}
                                  {doctorName}
                                </span>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>
                                {isAr ? 'تذكير الزيارة: ' : 'Visit Reminder: '}
                                <span className="font-medium text-[#1E142A]">
                                  {latestReminder
                                    ? getReminderStatusText(latestReminder.status, lang)
                                    : apt.reminderConsent
                                      ? isAr
                                        ? 'مجدول (قبل 24 ساعة)'
                                        : 'Scheduled (24h prior)'
                                      : isAr
                                        ? 'متوقف'
                                        : 'Paused'}
                                </span>
                              </span>
                              {apt.contactPhone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span dir="ltr" className="font-mono tabular-nums">
                                    {maskPhoneForPrivacy(apt.contactPhone)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-xs font-medium text-[#166534] hover:bg-[#DCFCE7] whitespace-nowrap"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              {isAr ? 'واتساب' : 'WhatsApp'}
                            </a>

                            {canModify && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleReminder(apt)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  {apt.reminderConsent
                                    ? isAr
                                      ? 'إيقاف التذكير'
                                      : 'Mute Reminder'
                                    : isAr
                                      ? 'تفعيل التذكير'
                                      : 'Enable Reminder'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleCancelAppointment(apt)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  {isAr ? 'إلغاء' : 'Cancel'}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {/* 1. Patient Personal Details */}
                <div className="rounded-xl border border-[#E3DBE9] bg-white p-5 sm:p-6">
                  <h2 className="font-sans text-lg font-semibold text-[#1E142A] pb-3 border-b border-[#EFEAF5]">
                    {isAr ? 'البيانات الشخصية' : 'Patient Personal Details'}
                  </h2>
                  <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                    <div>
                      <dt className="text-xs text-[#6B617A]">{isAr ? 'الاسم الكامل' : 'Full Name'}</dt>
                      <dd className="mt-1 font-medium text-[#1E142A]">
                        {localizePersonName(activeUser.fullName, lang)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#6B617A]">{isAr ? 'رقم الموبايل' : 'Mobile Number'}</dt>
                      <dd dir="ltr" className="mt-1 font-mono text-[#1E142A] tabular-nums w-fit">
                        {activeUser.phone || (isAr ? 'غير مسجل' : 'Not saved')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#6B617A]">{isAr ? 'البريد الإلكتروني' : 'Email'}</dt>
                      <dd dir="ltr" className="mt-1 font-mono text-xs text-[#1E142A] w-fit">
                        {activeUser.email}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#6B617A]">{isAr ? 'لغة التواصل' : 'Preferred Language'}</dt>
                      <dd className="mt-1 font-medium text-[#1E142A]">
                        {activeUser.preferredLanguage === 'ar'
                          ? isAr
                            ? 'العربية'
                            : 'Arabic'
                          : isAr
                            ? 'الإنجليزية'
                            : 'English'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* 2. Visit History */}
                <div className="rounded-xl border border-[#E3DBE9] bg-white p-5 sm:p-6">
                  <h2 className="font-sans text-lg font-semibold text-[#1E142A] pb-3 border-b border-[#EFEAF5]">
                    {isAr ? 'سجل الزيارات السابقة' : 'Visit History'}
                  </h2>

                  {patientVisitHistory.length === 0 ? (
                    <p className="py-8 text-center text-sm text-[#6B617A]">
                      {isAr
                        ? 'لا توجد زيارات مكتملة أو سابقة في السجل بعد.'
                        : 'No completed or past visits recorded yet.'}
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[#EFEAF5]">
                      {patientVisitHistory.map((apt) => {
                        const srvName = apt.service
                          ? isAr
                            ? apt.service.nameAr || apt.service.nameEn
                            : apt.service.nameEn
                          : '';
                        const docName = apt.doctor?.name
                          ? localizePersonName(apt.doctor.name, lang)
                          : '';
                        return (
                          <div
                            key={apt.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                          >
                            <div>
                              <div className="font-medium text-[#1E142A]">{srvName}</div>
                              <div className="text-xs text-[#6B617A]">
                                {docName} ·{' '}
                                <span dir="ltr" className="font-mono">
                                  {apt.localDate}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium w-fit ${STATUS_BADGE_CLASSES[apt.status]}`}
                            >
                              {getAppointmentStatusText(apt.status, lang)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#E3DBE9] bg-white p-4 sm:p-5 flex items-start gap-3 text-xs text-[#5B5268]">
              <Lock className="h-4 w-4 text-[#4C2A6A] shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? 'الملاحظات السريرية الداخلية متاحة حصراً للطبيب المعالج أثناء الزيارة.'
                  : 'Internal clinical notes remain restricted to your treating doctor during clinical review.'}
              </span>
            </div>
          </div>
        )}

        {/* ================= DOCTOR VIEW ================= */}
        {isDoctor && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-3 rounded-xl border border-[#E3DBE9] bg-white p-3 space-y-1">
              <button
                type="button"
                onClick={() => setDoctorTab('schedule')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  doctorTab === 'schedule'
                    ? 'bg-[#4C2A6A] text-white'
                    : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <CalendarClock className="h-4 w-4 shrink-0" />
                  <span>{isAr ? 'جدولي' : 'My Schedule'}</span>
                </span>
                <span className="text-xs opacity-80 tabular-nums">
                  {doctorAppointments.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorTab('emr')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  doctorTab === 'emr'
                    ? 'bg-[#4C2A6A] text-white'
                    : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>{isAr ? 'السجل الطبي الإلكتروني' : 'Authorized EMR'}</span>
                </span>
                <span className="text-xs opacity-80 tabular-nums">
                  {emrPatients.length}
                </span>
              </button>
            </aside>

            <div className="lg:col-span-9 space-y-6">
              {doctorTab === 'schedule' && (
                <div className="rounded-xl border border-[#E3DBE9] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFEAF5]">
                    <div>
                      <h2 className="font-sans text-xl font-semibold text-[#1E142A]">
                        {isAr ? 'جدول المواعيد المسندة' : 'Assigned Appointment Schedule'}
                      </h2>
                      <p className="text-sm text-[#5B5268] mt-1">
                        {isAr
                          ? 'اعتماد إتمام الزيارات أو فتح السجل السريري للمرضى المصرح بهم.'
                          : 'Mark completed visits or open an authorized patient’s clinical timeline.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={doctorScheduleLoading}
                      onClick={() => void loadDoctorSchedule()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${doctorScheduleLoading ? 'animate-spin' : ''}`}
                      />
                      {isAr ? 'تحديث' : 'Refresh'}
                    </button>
                  </div>

                  {doctorScheduleLoading ? (
                    <div className="py-12 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                      <span>
                        {isAr ? 'جاري تحميل جدول الطبيب...' : 'Loading doctor schedule...'}
                      </span>
                    </div>
                  ) : doctorScheduleError ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {doctorScheduleError}
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadDoctorSchedule()}
                        className="rounded border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        {isAr ? 'إعادة المحاولة' : 'Retry'}
                      </button>
                    </div>
                  ) : sortedDoctorAppointments.length === 0 ? (
                    <p className="py-10 text-center text-sm text-[#6B617A]">
                      {isAr
                        ? 'لا توجد مواعيد مسندة إلى جدولك حالياً.'
                        : 'No appointments assigned to your schedule yet.'}
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-[#EFEAF5]">
                      {sortedDoctorAppointments.map((apt) => {
                        const srvName = apt.service
                          ? isAr
                            ? apt.service.nameAr || apt.service.nameEn
                            : apt.service.nameEn
                          : '';
                        const patientName = apt.patient?.fullName ?? (isAr ? 'مريض' : 'Patient');
                        const isBusy = busyAppointmentId === apt.id;
                        const canMark =
                          apt.status === 'CONFIRMED' || apt.status === 'PENDING';

                        return (
                          <div
                            key={apt.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                <span
                                  className={`${
                                    isAr ? 'font-sans' : 'font-mono'
                                  } font-semibold text-[#4C2A6A] tabular-nums`}
                                >
                                  <span dir="ltr" className="font-mono">
                                    {apt.localDate}
                                  </span>{' '}
                                  · {formatTimeDisplay(apt.localTime, lang)}
                                </span>
                                <span
                                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASSES[apt.status]}`}
                                >
                                  {getAppointmentStatusText(apt.status, lang)}
                                </span>
                                <span
                                  dir="ltr"
                                  className="font-mono text-[#847994] tabular-nums"
                                >
                                  {apt.reference}
                                </span>
                              </div>
                              <div className="text-base font-semibold text-[#1E142A]">
                                {patientName}
                                {srvName ? ` — ${srvName}` : ''}
                              </div>
                              {(apt.patient?.phone || apt.contactPhone) && (
                                <div
                                  dir="ltr"
                                  className="text-xs font-mono text-[#6B617A] tabular-nums w-fit"
                                >
                                  {maskPhoneForPrivacy(
                                    (apt.patient?.phone ?? apt.contactPhone)!,
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {canMark && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleStaffStatusUpdate(apt, 'COMPLETED')
                                    }
                                    className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                  >
                                    {isAr ? 'إتمام الزيارة' : 'Mark Completed'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleStaffStatusUpdate(apt, 'NO_SHOW')
                                    }
                                    className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                  >
                                    {isAr ? 'لم يحضر' : 'No Show'}
                                  </button>
                                </>
                              )}
                              {apt.patient?.id && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPatientId(apt.patient!.id);
                                    setLinkedAppointmentId(apt.id);
                                    setDoctorTab('emr');
                                  }}
                                  className="rounded-lg bg-[#4C2A6A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3B1F54] cursor-pointer whitespace-nowrap"
                                >
                                  {isAr ? 'فتح السجل الطبي' : 'Open EMR'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {doctorTab === 'emr' && (
                <div className="space-y-6">
                  {/* Authorized Patient Selector */}
                  <div className="rounded-xl border border-[#E3DBE9] bg-white p-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-sans text-xl font-semibold text-[#1E142A]">
                          {isAr
                            ? 'السجل الطبي الإلكتروني للمريض المصرح به'
                            : 'Authorized Patient Electronic Medical Record'}
                        </h2>
                        <p className="text-xs text-[#6B617A] mt-0.5">
                          {isAr
                            ? 'مقيد حصراً بالمرضى المصرح لك بعلاجهم.'
                            : 'Scoped strictly to patients you are authorized to treat.'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 sm:w-72">
                        <label htmlFor="emr-patient-select" className="sr-only">
                          {isAr ? 'اختر مريضاً مصرحاً به' : 'Select authorized patient'}
                        </label>
                        <select
                          id="emr-patient-select"
                          disabled={emrPatientsLoading || emrPatients.length === 0}
                          value={activeEmrPatient?.id ?? ''}
                          onChange={(e) => {
                            setSelectedPatientId(e.target.value);
                            setLinkedAppointmentId('');
                          }}
                          className="w-full rounded-lg border border-[#D7CEE2] bg-[#FCFBFE] px-3 py-2 text-sm font-medium text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none disabled:opacity-60"
                        >
                          {emrPatients.length === 0 ? (
                            <option value="">
                              {isAr ? 'لا يوجد مرضى مصرح بهم' : 'No authorized patients'}
                            </option>
                          ) : (
                            emrPatients.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.fullName}
                                {p.phone ? ` (${maskPhoneForPrivacy(p.phone)})` : ''}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          disabled={emrPatientsLoading}
                          onClick={() => void loadEmrPatients()}
                          aria-label={isAr ? 'تحديث قائمة المرضى' : 'Refresh authorized patients'}
                          className="rounded-lg border border-[#D7CEE2] bg-white p-2 text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer shrink-0"
                        >
                          <RefreshCw
                            className={`h-4 w-4 ${emrPatientsLoading ? 'animate-spin' : ''}`}
                          />
                        </button>
                      </div>
                    </div>

                    {emrPatientsError ? (
                      <div
                        role="alert"
                        className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          {emrPatientsError}
                        </span>
                      </div>
                    ) : (
                      activeEmrPatient && (
                        <div className="mt-4 pt-4 border-t border-[#EFEAF5] flex flex-wrap gap-6 text-xs text-[#5B5268] tabular-nums">
                          <span>
                            {isAr ? 'المريض:' : 'Patient:'}{' '}
                            <strong className="text-[#1E142A]">
                              {activeEmrPatient.fullName}
                            </strong>
                          </span>
                          {activeEmrPatient.phone && (
                            <span>
                              {isAr ? 'الهاتف:' : 'Phone:'}{' '}
                              <span dir="ltr" className="font-mono">
                                {maskPhoneForPrivacy(activeEmrPatient.phone)}
                              </span>
                            </span>
                          )}
                          <span>
                            {isAr ? 'السجلات:' : 'Entries:'} {emrRecords.length}
                          </span>
                        </div>
                      )
                    )}
                  </div>

                  {/* Add Clinical Entry Form */}
                  {activeEmrPatient && (
                    <form
                      onSubmit={handleEmrSubmit}
                      className="rounded-xl border border-[#E3DBE9] bg-white p-6 space-y-4"
                    >
                      <h3 className="text-base font-semibold text-[#1E142A]">
                        {isAr
                          ? `إضافة قيد سريري مؤرخ للمريض ${activeEmrPatient.fullName}`
                          : `Add Dated Clinical Entry for ${activeEmrPatient.fullName}`}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="emr-diagnosis"
                            className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                          >
                            {isAr ? 'التشخيص *' : 'Diagnosis *'}
                          </label>
                          <textarea
                            id="emr-diagnosis"
                            rows={2}
                            value={diagnosis}
                            onChange={(e) => setDiagnosis(e.target.value)}
                            placeholder={
                              isAr
                                ? 'مثال: تكلس خفيف بالمينا على السن #12 و #22'
                                : 'e.g. Mild enamel decalcification on #12, #22'
                            }
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="emr-procedure"
                            className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                          >
                            {isAr ? 'الإجراء المنفذ *' : 'Procedure Performed *'}
                          </label>
                          <textarea
                            id="emr-procedure"
                            rows={2}
                            value={procedurePerformed}
                            onChange={(e) => setProcedurePerformed(e.target.value)}
                            placeholder={
                              isAr
                                ? 'مثال: مسح رقمي داخل الفم وتجربة نموذج الفينير'
                                : 'e.g. Digital intraoral scan & mock-up veneer trial'
                            }
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="emr-plan"
                            className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                          >
                            {isAr ? 'خطة العلاج' : 'Treatment Plan'}
                          </label>
                          <textarea
                            id="emr-plan"
                            rows={2}
                            value={treatmentPlan}
                            onChange={(e) => setTreatmentPlan(e.target.value)}
                            placeholder={
                              isAr
                                ? 'مثال: تثبيت القشور الخزفية النهائية خلال 10 أيام'
                                : 'e.g. Proceed to final ceramic bonding in 10 days'
                            }
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="emr-aftercare"
                            className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                          >
                            {isAr ? 'تعليمات ما بعد الإجراء' : 'Aftercare Notes'}
                          </label>
                          <textarea
                            id="emr-aftercare"
                            rows={2}
                            value={aftercareNotes}
                            onChange={(e) => setAftercareNotes(e.target.value)}
                            placeholder={
                              isAr
                                ? 'مثال: استخدام فرشاة ناعمة وتجنب المشروبات الملونة 48 ساعة'
                                : 'e.g. Soft brush hygiene; avoid staining beverages 48h'
                            }
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                        <div className="flex items-center gap-2 text-xs">
                          <label htmlFor="emr-link-apt" className="text-[#5B5268]">
                            {isAr ? 'ربط وإتمام الزيارة:' : 'Link & complete visit:'}
                          </label>
                          <select
                            id="emr-link-apt"
                            value={linkedAppointmentId}
                            onChange={(e) => setLinkedAppointmentId(e.target.value)}
                            className="rounded-lg border border-[#D7CEE2] bg-white px-2.5 py-1.5 text-xs text-[#1E142A]"
                          >
                            <option value="">
                              {isAr ? 'ملاحظة سريرية مستقلة' : 'Standalone clinical note'}
                            </option>
                            {sortedDoctorAppointments
                              .filter(
                                (a) =>
                                  a.patient?.id === activeEmrPatient.id &&
                                  a.status !== 'CANCELLED',
                              )
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.reference} ({a.localDate}{' '}
                                  {formatTimeDisplay(a.localTime, lang)})
                                </option>
                              ))}
                          </select>
                        </div>

                        <button
                          type="submit"
                          disabled={emrSubmitting}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#4C2A6A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3B1F54] disabled:opacity-60 cursor-pointer"
                        >
                          {emrSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                          {isAr ? 'حفظ القيد السريري' : 'Save Clinical Entry'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Chronological Clinical History Timeline */}
                  <div className="rounded-xl border border-[#E3DBE9] bg-white p-6">
                    <h3 className="text-base font-semibold text-[#1E142A] mb-4">
                      {isAr ? 'السجل الزمني للتاريخ الطبي' : 'Clinical History Timeline'}
                    </h3>
                    {emrRecordsLoading ? (
                      <div className="py-8 flex items-center justify-center gap-2.5 text-sm text-[#5B5268]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                        <span>
                          {isAr
                            ? 'جاري تحميل السجلات السريرية...'
                            : 'Loading clinical timeline...'}
                        </span>
                      </div>
                    ) : emrRecordsError ? (
                      <div
                        role="alert"
                        className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]"
                      >
                        {emrRecordsError}
                      </div>
                    ) : emrRecords.length === 0 ? (
                      <p className="text-sm text-[#6B617A]">
                        {isAr
                          ? 'لم تُسجل قيود سريرية سابقة لهذا المريض بعد.'
                          : 'No prior clinical entries recorded for this patient yet.'}
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {emrRecords.map((entry) => {
                          const docName =
                            entry.doctor?.user?.fullName ??
                            entry.doctor?.name ??
                            activeUser.fullName;
                          return (
                            <article
                              key={entry.id}
                              className="rounded-lg border border-[#E6E0EE] bg-[#FCFBFE] p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B617A] pb-2 border-b border-[#EFEAF5]">
                                <span className="font-semibold text-[#4C2A6A]">
                                  {localizePersonName(docName, lang)}
                                </span>
                                <span className="tabular-nums">
                                  {formatRecordedAt(entry.recordedAt, lang)}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm pt-1">
                                <div>
                                  <div className="text-xs font-medium text-[#847994]">
                                    {isAr ? 'التشخيص' : 'Diagnosis'}
                                  </div>
                                  <p className="text-[#1E142A] mt-0.5">{entry.diagnosis}</p>
                                </div>
                                <div>
                                  <div className="text-xs font-medium text-[#847994]">
                                    {isAr ? 'الإجراء المنفذ' : 'Procedure Performed'}
                                  </div>
                                  <p className="text-[#1E142A] mt-0.5">{entry.procedure}</p>
                                </div>
                                {entry.plan && (
                                  <div>
                                    <div className="text-xs font-medium text-[#847994]">
                                      {isAr ? 'خطة العلاج' : 'Treatment Plan'}
                                    </div>
                                    <p className="text-[#1E142A] mt-0.5">{entry.plan}</p>
                                  </div>
                                )}
                                {entry.aftercare && (
                                  <div>
                                    <div className="text-xs font-medium text-[#847994]">
                                      {isAr ? 'تعليمات ما بعد الإجراء' : 'Aftercare Notes'}
                                    </div>
                                    <p className="text-[#1E142A] mt-0.5">{entry.aftercare}</p>
                                  </div>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= RECEPTION / ADMIN VIEW ================= */}
        {isReceptionOrAdmin && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-3 rounded-xl border border-[#E3DBE9] bg-white p-3 space-y-1">
              <button
                type="button"
                onClick={() => setReceptionTab('calendar')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  receptionTab === 'calendar'
                    ? 'bg-[#4C2A6A] text-white'
                    : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Users className="h-4 w-4 shrink-0" />
                  <span>{isAr ? 'تقويم العيادة' : 'Clinic Calendar'}</span>
                </span>
                <span className="text-xs opacity-80 tabular-nums">
                  {staffAppointments.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setReceptionTab('reminders')}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  receptionTab === 'reminders'
                    ? 'bg-[#4C2A6A] text-white'
                    : 'text-[#4D4559] hover:bg-[#F8F5FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Bell className="h-4 w-4 shrink-0" />
                  <span>{isAr ? 'تذكيرات الزيارة' : 'Visit Reminders'}</span>
                </span>
                <span className="text-xs opacity-80 tabular-nums">
                  {staffReminders.length}
                </span>
              </button>
            </aside>

            <div className="lg:col-span-9 space-y-6">
              {receptionTab === 'calendar' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#E3DBE9] bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFEAF5]">
                      <div>
                        <h2 className="font-sans text-xl font-semibold text-[#1E142A]">
                          {isAr ? 'التقويم الرئيسي للعيادة' : 'Master Clinic Calendar'}
                        </h2>
                        <p className="text-sm text-[#5B5268]">
                          {isAr
                            ? 'إدارة مواعيد الأطباء، وتأكيد أو إعادة جدولة الزيارات عبر قاعدة البيانات.'
                            : 'Manage specialist appointments, confirm visits, and reschedule live clinic slots.'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={staffCalendarLoading}
                          onClick={() => void loadStaffCalendar()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              staffCalendarLoading ? 'animate-spin' : ''
                            }`}
                          />
                          {isAr ? 'تحديث' : 'Refresh'}
                        </button>
                        <button
                          type="button"
                          onClick={onGoToBooking}
                          className="rounded-lg bg-[#4C2A6A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B1F54] cursor-pointer whitespace-nowrap"
                        >
                          {isAr ? 'حجز جديد' : 'New Booking'}
                        </button>
                      </div>
                    </div>

                    {/* Filters */}
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="reception-filter-doc" className="sr-only">
                          {isAr ? 'تصفية حسب الطبيب' : 'Filter by doctor'}
                        </label>
                        <select
                          id="reception-filter-doc"
                          value={filterDoctorId}
                          onChange={(e) => setFilterDoctorId(e.target.value)}
                          className="w-full rounded-lg border border-[#D7CEE2] bg-[#FCFBFE] px-3 py-2 text-xs font-medium text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                        >
                          <option value="ALL">
                            {isAr ? 'جميع الأطباء' : 'All Specialists'}
                          </option>
                          {doctors.map((d) => (
                            <option key={d.id} value={d.id}>
                              {getDoctorText(d, lang).name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="reception-filter-status" className="sr-only">
                          {isAr ? 'تصفية حسب الحالة' : 'Filter by status'}
                        </label>
                        <select
                          id="reception-filter-status"
                          value={filterStatus}
                          onChange={(e) => setFilterStatus(e.target.value)}
                          className="w-full rounded-lg border border-[#D7CEE2] bg-[#FCFBFE] px-3 py-2 text-xs font-medium text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                        >
                          <option value="ALL">
                            {isAr ? 'جميع الحالات' : 'All Statuses'}
                          </option>
                          {(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as AppointmentStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {getAppointmentStatusText(st, lang)}
                              </option>
                            ),
                          )}
                        </select>
                      </div>

                      <div className="relative">
                        <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#847994]" />
                        <input
                          type="search"
                          aria-label={isAr ? 'بحث في المواعيد' : 'Search appointments'}
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder={
                            isAr ? 'بحث بالاسم أو الرقم المرجعي...' : 'Search patient or reference...'
                          }
                          className="w-full rounded-lg border border-[#D7CEE2] bg-white ps-8 pe-3 py-2 text-xs text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Appointments List */}
                    {staffCalendarLoading ? (
                      <div className="py-12 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                        <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                        <span>
                          {isAr
                            ? 'جاري تحميل تقويم العيادة...'
                            : 'Loading master clinic calendar...'}
                        </span>
                      </div>
                    ) : staffCalendarError ? (
                      <div
                        role="alert"
                        className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          {staffCalendarError}
                        </span>
                        <button
                          type="button"
                          onClick={() => void loadStaffCalendar()}
                          className="rounded border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          {isAr ? 'إعادة المحاولة' : 'Retry'}
                        </button>
                      </div>
                    ) : receptionFilteredAppointments.length === 0 ? (
                      <p className="py-10 text-center text-sm text-[#6B617A]">
                        {isAr
                          ? 'لا توجد مواعيد مطابقة للفلاتر الحالية.'
                          : 'No appointments match the selected filters.'}
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-[#EFEAF5]">
                        {receptionFilteredAppointments.map((apt) => {
                          const docName = apt.doctor?.name
                            ? localizePersonName(apt.doctor.name, lang)
                            : '';
                          const srvName = apt.service
                            ? isAr
                              ? apt.service.nameAr || apt.service.nameEn
                              : apt.service.nameEn
                            : '';
                          const patientName =
                            apt.patient?.fullName ?? (isAr ? 'مريض' : 'Patient');
                          const isBusy = busyAppointmentId === apt.id;
                          const isReschedulingThis = rescheduleTargetId === apt.id;
                          const canModify =
                            apt.status === 'PENDING' || apt.status === 'CONFIRMED';

                          return (
                            <div key={apt.id} className="py-4 space-y-3">
                              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                                    <span
                                      dir="ltr"
                                      className="font-mono font-semibold text-[#4C2A6A] tabular-nums"
                                    >
                                      {apt.reference}
                                    </span>
                                    <span
                                      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE_CLASSES[apt.status]}`}
                                    >
                                      {getAppointmentStatusText(apt.status, lang)}
                                    </span>
                                    <span
                                      className={`${
                                        isAr ? 'font-sans' : 'font-mono'
                                      } text-[#5B5268] tabular-nums`}
                                    >
                                      <span dir="ltr" className="font-mono">
                                        {apt.localDate}
                                      </span>{' '}
                                      · {formatTimeDisplay(apt.localTime, lang)} –{' '}
                                      {formatTimeDisplay(apt.endTime, lang)}
                                    </span>
                                  </div>

                                  <div className="text-base font-semibold text-[#1E142A]">
                                    {patientName}
                                    {srvName ? ` — ${srvName}` : ''}
                                  </div>

                                  <div className="text-xs text-[#6B617A] flex flex-wrap items-center gap-2">
                                    {docName && <span>{docName}</span>}
                                    {(apt.contactPhone || apt.patient?.phone) && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span
                                          dir="ltr"
                                          className="font-mono tabular-nums"
                                        >
                                          {maskPhoneForPrivacy(
                                            (apt.contactPhone ?? apt.patient?.phone)!,
                                          )}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {canModify && (
                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {apt.status === 'PENDING' && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleStaffStatusUpdate(apt, 'CONFIRMED')
                                        }
                                        className="rounded-lg bg-[#4C2A6A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3B1F54] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                      >
                                        {isAr ? 'تأكيد' : 'Confirm'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        if (isReschedulingThis) {
                                          setRescheduleTargetId(null);
                                          setSelectedRescheduleStart('');
                                        } else {
                                          setRescheduleTargetId(apt.id);
                                          setRescheduleDate(apt.localDate || getCairoDateIso(1));
                                          setSelectedRescheduleStart('');
                                        }
                                      }}
                                      className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] cursor-pointer whitespace-nowrap"
                                    >
                                      {isReschedulingThis
                                        ? isAr
                                          ? 'إغلاق'
                                          : 'Close'
                                        : isAr
                                          ? 'إعادة جدولة'
                                          : 'Reschedule'}
                                    </button>
                                    {apt.status === 'CONFIRMED' && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleStaffStatusUpdate(apt, 'NO_SHOW')
                                        }
                                        className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] cursor-pointer whitespace-nowrap"
                                      >
                                        {isAr ? 'لم يحضر' : 'No Show'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleStaffStatusUpdate(apt, 'CANCELLED')
                                      }
                                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                    >
                                      {isAr ? 'إلغاء' : 'Cancel'}
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Inline Live Server Reschedule Picker */}
                              {isReschedulingThis && (
                                <div className="rounded-lg border border-[#DDD0EB] bg-[#FCFBFE] p-4 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <span className="text-xs font-semibold text-[#28143A]">
                                      {isAr
                                        ? `اختر موعداً متاحاً جديداً للحجز ${apt.reference}`
                                        : `Select new live slot for ${apt.reference}`}
                                    </span>
                                    <input
                                      type="date"
                                      aria-label={
                                        isAr
                                          ? 'اختر تاريخ إعادة الجدولة'
                                          : 'Select reschedule date'
                                      }
                                      dir="ltr"
                                      min={minRescheduleDate}
                                      value={rescheduleDate}
                                      onChange={(e) => {
                                        setRescheduleDate(e.target.value);
                                        setSelectedRescheduleStart('');
                                      }}
                                      className="rounded-lg border border-[#D7CEE2] bg-white px-2.5 py-1 text-xs font-mono tabular-nums"
                                    />
                                  </div>

                                  {rescheduleSlotsLoading ? (
                                    <div className="flex items-center gap-2 text-xs text-[#5B5268] py-2">
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4C2A6A]" />
                                      <span>
                                        {isAr
                                          ? 'جاري جلب المواعيد المتاحة...'
                                          : 'Loading open slots...'}
                                      </span>
                                    </div>
                                  ) : rescheduleSlotsError ? (
                                    <p className="text-xs text-[#991B1B]">
                                      {rescheduleSlotsError}
                                    </p>
                                  ) : rescheduleSlots.length === 0 ? (
                                    <p className="text-xs text-[#6B617A]">
                                      {rescheduleDateIsClosed
                                        ? isAr
                                          ? 'العيادة مغلقة في هذا اليوم. اختر تاريخاً آخر.'
                                          : 'Clinic is closed on this day. Pick another date.'
                                        : isAr
                                          ? 'لا توجد أوقات متاحة في هذا التاريخ.'
                                          : 'No open slots on this date.'}
                                    </p>
                                  ) : (
                                    <div className="flex flex-wrap gap-2">
                                      {rescheduleSlots.map((slot) => {
                                        const selected =
                                          selectedRescheduleStart === slot.start;
                                        return (
                                          <button
                                            key={slot.start}
                                            type="button"
                                            onClick={() =>
                                              setSelectedRescheduleStart(slot.start)
                                            }
                                            className={`rounded-md border px-2.5 py-1.5 text-xs tabular-nums cursor-pointer ${
                                              selected
                                                ? 'border-[#4C2A6A] bg-[#4C2A6A] text-white'
                                                : 'border-[#D7CEE2] bg-white text-[#1E142A] hover:border-[#4C2A6A]'
                                            }`}
                                          >
                                            {formatTimeDisplay(slot.label, lang)}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}

                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      disabled={!selectedRescheduleStart || rescheduling}
                                      onClick={() => void handleConfirmReschedule()}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C2A6A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3B1F54] disabled:opacity-50 cursor-pointer"
                                    >
                                      {rescheduling && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      {isAr ? 'حفظ الموعد الجديد' : 'Confirm New Slot'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#E3DBE9] bg-white p-5 flex items-start gap-3 text-xs text-[#5B5268]">
                    <Shield className="h-4 w-4 text-[#4C2A6A] shrink-0 mt-0.5" />
                    <span>
                      {isAr
                        ? 'فصل الصلاحيات السريرية: يقتصر دور الاستقبال والإدارة على الجدولة والتذكيرات دون أي وصول إلى السجل الطبي الإلكتروني (EMR).'
                        : 'Access isolation enforced: Reception and Admin roles manage scheduling and reminders only, with zero access to Electronic Medical Records (EMR).'}
                    </span>
                  </div>
                </div>
              )}

              {receptionTab === 'reminders' && (
                <div className="rounded-xl border border-[#E3DBE9] bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFEAF5]">
                    <div>
                      <h2 className="font-sans text-xl font-semibold text-[#1E142A]">
                        {isAr ? 'قائمة تذكيرات الزيارة' : 'Visit Reminder Queue'}
                      </h2>
                      <p className="text-sm text-[#5B5268]">
                        {isAr
                          ? 'تتضمن سجلات التذكير التاريخ والوقت والموقع فقط دون أي تفاصيل طبية، وتُدار عبر الخادم.'
                          : 'Reminder records include appointment date, time, and location only—never clinical notes. Delivery runs on the server sweep.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={staffRemindersLoading}
                        onClick={() => void loadStaffReminders()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            staffRemindersLoading ? 'animate-spin' : ''
                          }`}
                        />
                        {isAr ? 'تحديث' : 'Refresh'}
                      </button>
                      <a
                        href={CLINIC_INFO.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] whitespace-nowrap"
                      >
                        {isAr ? 'فتح واتساب العيادة' : 'Open WhatsApp Desk'}
                      </a>
                    </div>
                  </div>

                  {staffRemindersLoading ? (
                    <div className="py-12 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                      <span>
                        {isAr ? 'جاري تحميل سجل التذكيرات...' : 'Loading reminder logs...'}
                      </span>
                    </div>
                  ) : staffRemindersError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {staffRemindersError}
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadStaffReminders()}
                        className="rounded border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        {isAr ? 'إعادة المحاولة' : 'Retry'}
                      </button>
                    </div>
                  ) : staffReminders.length === 0 ? (
                    <p className="py-10 text-center text-sm text-[#6B617A]">
                      {isAr
                        ? 'لا توجد تذكيرات مسجلة في قاعدة البيانات بعد.'
                        : 'No reminder records in the database yet.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EFEAF5]">
                      {staffReminders.map((rem) => {
                        const patientName =
                          rem.appointment?.patient?.fullName ??
                          rem.appointment?.patientName ??
                          '';
                        const contactPhone =
                          rem.appointment?.contactPhone ??
                          rem.appointment?.patient?.phone ??
                          null;
                        const statusClass =
                          rem.status === 'SENT'
                            ? 'text-[#15803D] bg-[#DCFCE7] border-[#BBF7D0]'
                            : rem.status === 'FAILED'
                              ? 'text-[#991B1B] bg-[#FEE2E2] border-[#FECACA]'
                              : rem.status === 'SKIPPED'
                                ? 'text-[#4D4559] bg-[#F3EEF8] border-[#D7CEE2]'
                                : 'text-[#B45309] bg-[#FEF3C7] border-[#FDE68A]';

                        return (
                          <div
                            key={rem.id}
                            className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2.5">
                                {rem.appointment?.reference && (
                                  <span
                                    dir="ltr"
                                    className="font-mono font-semibold text-[#4C2A6A]"
                                  >
                                    {rem.appointment.reference}
                                  </span>
                                )}
                                <span
                                  className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${statusClass}`}
                                >
                                  {getReminderStatusText(rem.status, lang)}
                                </span>
                                <span className="text-[#5B5268] tabular-nums">
                                  {isAr ? 'موعد الإرسال:' : 'Scheduled:'}{' '}
                                  {formatRecordedAt(rem.scheduledFor, lang)}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#1E142A]">
                                <span>
                                  {patientName || (isAr ? 'حجز موعد' : 'Appointment Visit')}
                                </span>
                                {contactPhone && (
                                  <span
                                    dir="ltr"
                                    className="font-mono text-xs text-[#6B617A] tabular-nums"
                                  >
                                    {maskPhoneForPrivacy(contactPhone)}
                                  </span>
                                )}
                              </div>
                              {rem.error && (
                                <p className="text-[11px] text-[#991B1B]">{rem.error}</p>
                              )}
                            </div>

                            {rem.sentAt && (
                              <span className="text-[11px] text-[#6B617A] tabular-nums shrink-0">
                                {isAr ? 'أُرسل:' : 'Sent:'}{' '}
                                {formatRecordedAt(rem.sentAt, lang)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
