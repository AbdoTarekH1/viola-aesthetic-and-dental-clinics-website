import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CLINIC_INFO, getCairoDateIso } from '../data/clinicSeed';
import {
  getAppointmentStatusText,
  getDoctorText,
  getRoleLabel,
  getServiceText,
  localizePersonName,
  translateServiceError,
  useLanguage,
} from '../i18n/clinicI18n';
import { ApiError, apiClient } from '../services/apiClient';
import type {
  AppointmentRecord,
  AvailabilitySlot,
  ClinicHoursDay,
  DoctorProfile,
  TreatmentService,
  UserAccount,
} from '../types/clinic';
import { formatTimeDisplay, getDayOfWeekFromIsoDate, isValidClinicPhone } from '../utils/scheduling';

interface BookingSchedulerProps {
  services: TreatmentService[];
  doctors: DoctorProfile[];
  clinicHours: ClinicHoursDay[];
  catalogLoading?: boolean;
  catalogError?: string | null;
  catalogOffline?: boolean;
  activeUser: UserAccount | null;
  selectedServiceId: string;
  selectedDoctorId: string;
  onSelectServiceId: (serviceId: string) => void;
  onSelectDoctorId: (doctorId: string) => void;
  onAuthUser: (user: UserAccount) => void;
  onAppointmentCreated: (appointment: AppointmentRecord) => void;
  onAppointmentUpdated: (appointment: AppointmentRecord) => void;
  onOpenPortal: () => void;
}

export function BookingScheduler({
  services,
  doctors,
  clinicHours,
  catalogLoading = false,
  catalogError = null,
  catalogOffline = false,
  activeUser,
  selectedServiceId,
  selectedDoctorId,
  onSelectServiceId,
  onSelectDoctorId,
  onAuthUser,
  onAppointmentCreated,
  onAppointmentUpdated,
  onOpenPortal,
}: BookingSchedulerProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [selectedDate, setSelectedDate] = useState<string>(() => getCairoDateIso(1));
  const [selectedSlotStart, setSelectedSlotStart] = useState<string>('');
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState<boolean>(false);
  const [slotsError, setSlotsError] = useState<string>('');
  const [slotsRefreshTick, setSlotsRefreshTick] = useState<number>(0);

  const [phoneInput, setPhoneInput] = useState<string>(activeUser?.phone ?? '');
  const [whatsappConsent, setWhatsappConsent] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [togglingReminder, setTogglingReminder] = useState<boolean>(false);
  const [confirmedBooking, setConfirmedBooking] = useState<AppointmentRecord | null>(null);

  // Inline authentication when user is not signed in
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? services[0] ?? null,
    [services, selectedServiceId],
  );

  const eligibleDoctors = useMemo(() => {
    if (!selectedService) return [];
    return doctors.filter(
      (d) =>
        (selectedService.doctorIds ?? []).includes(d.id) ||
        (d.serviceIds ?? []).includes(selectedService.id),
    );
  }, [doctors, selectedService]);

  const activeDoctor = useMemo(() => {
    if (eligibleDoctors.length === 0) return null;
    const match = eligibleDoctors.find((d) => d.id === selectedDoctorId);
    return match ?? eligibleDoctors[0];
  }, [eligibleDoctors, selectedDoctorId]);

  useEffect(() => {
    if (activeDoctor && activeDoctor.id !== selectedDoctorId) {
      onSelectDoctorId(activeDoctor.id);
    }
  }, [activeDoctor, selectedDoctorId, onSelectDoctorId]);

  useEffect(() => {
    if (activeUser?.phone && !phoneInput.trim()) {
      setPhoneInput(activeUser.phone);
    }
  }, [activeUser, phoneInput]);

  // Fetch live availability slots from OpenCode REST API
  useEffect(() => {
    if (!activeDoctor || !selectedService || !selectedDate) {
      setSlots([]);
      return;
    }

    const controller = new AbortController();
    setSlotsLoading(true);
    setSlotsError('');

    apiClient
      .getAvailability(activeDoctor.id, selectedService.id, selectedDate, controller.signal)
      .then((res) => {
        setSlots(res.slots);
        setSelectedSlotStart((prev) =>
          prev && res.slots.some((s) => s.start === prev) ? prev : '',
        );
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSlots([]);
        setSlotsError(
          err instanceof Error
            ? err.message
            : 'Unable to load available time slots.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSlotsLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeDoctor, selectedService, selectedDate, slotsRefreshTick]);

  const upcomingDays = useMemo(() => {
    const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
    return Array.from({ length: 7 }, (_, index) => {
      const iso = getCairoDateIso(index);
      const dateObj = new Date(`${iso}T12:00:00Z`);
      const dayLabel = dateObj.toLocaleDateString(locale, {
        weekday: 'short',
        timeZone: 'UTC',
      });
      const dateLabel = dateObj.toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });

      const weekday = getDayOfWeekFromIsoDate(iso);
      const clinicDay = clinicHours.find((h) => h.weekday === weekday);
      const isClinicClosed = clinicDay ? clinicDay.closed : false;
      const doctorWorksDay =
        !activeDoctor || activeDoctor.schedule.length === 0
          ? true
          : activeDoctor.schedule.some((s) => s.weekday === weekday);

      return {
        iso,
        dayLabel,
        dateLabel,
        isOff: isClinicClosed || !doctorWorksDay,
      };
    });
  }, [activeDoctor, clinicHours, lang]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.start === selectedSlotStart) ?? null,
    [slots, selectedSlotStart],
  );

  const minDate = getCairoDateIso(0);
  const selectedServiceText = selectedService ? getServiceText(selectedService, lang) : null;
  const activeDoctorText = activeDoctor ? getDoctorText(activeDoctor, lang) : null;

  const refreshSlots = useCallback(() => {
    setSlotsRefreshTick((n) => n + 1);
  }, []);

  const handleServiceChange = (nextServiceId: string) => {
    onSelectServiceId(nextServiceId);
    setSelectedSlotStart('');
    setFormError('');
    setConfirmedBooking(null);
  };

  const handleDoctorChange = (nextDoctorId: string) => {
    onSelectDoctorId(nextDoctorId);
    setSelectedSlotStart('');
    setFormError('');
    setConfirmedBooking(null);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!selectedService || !activeDoctor) {
      setFormError(
        isAr
          ? 'يُرجى اختيار الخدمة والطبيب المختص أولاً.'
          : 'Please wait for services and specialists to load before booking.',
      );
      return;
    }

    if (!selectedSlot) {
      setFormError(
        isAr
          ? 'يُرجى اختيار موعد متاح قبل تأكيد الحجز.'
          : 'Please select an available time slot before confirming.',
      );
      return;
    }

    const trimmedPhone = phoneInput.trim();
    if (!trimmedPhone || !isValidClinicPhone(trimmedPhone)) {
      setFormError(
        isAr
          ? 'أدخل رقم هاتف مصري صحيح (مثال: 01133829940 أو +201133829940).'
          : 'Enter a valid Egyptian mobile number (e.g. 01133829940 or +201133829940).',
      );
      return;
    }

    if (!activeUser) {
      if (!email.trim() || !email.includes('@')) {
        setFormError(
          isAr ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Please enter a valid email address.',
        );
        return;
      }
      if (authMode === 'register') {
        if (fullName.trim().length < 2) {
          setFormError(
            isAr ? 'أدخل الاسم الكامل (حرفان على الأقل).' : 'Please enter your full name.',
          );
          return;
        }
        if (password.length < 8) {
          setFormError(
            isAr
              ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
              : 'Password must be at least 8 characters long.',
          );
          return;
        }
      } else if (!password) {
        setFormError(isAr ? 'أدخل كلمة المرور.' : 'Please enter your password.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let currentUser = activeUser;
      if (!currentUser) {
        const authRes =
          authMode === 'register'
            ? await apiClient.register({
                fullName: fullName.trim(),
                email: email.trim(),
                password,
                phone: trimmedPhone,
                preferredLanguage: lang,
              })
            : await apiClient.login({
                email: email.trim(),
                password,
              });
        currentUser = authRes.user;
        onAuthUser(currentUser);
      }

      const bookingRes = await apiClient.createAppointment({
        doctorId: activeDoctor.id,
        serviceId: selectedService.id,
        startsAt: selectedSlot.start,
        contactPhone: trimmedPhone,
        reminderConsent: whatsappConsent,
      });

      setConfirmedBooking(bookingRes.appointment);
      setSelectedSlotStart('');
      onAppointmentCreated(bookingRes.appointment);
      refreshSlots();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SLOT_UNAVAILABLE') {
        refreshSlots();
      }
      const rawMsg =
        err instanceof Error ? err.message : 'Could not complete appointment booking.';
      setFormError(translateServiceError(rawMsg, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleConfirmationReminder = async () => {
    if (!confirmedBooking) return;
    setTogglingReminder(true);
    setFormError('');
    try {
      const res = await apiClient.updateReminderConsent(confirmedBooking.id, {
        reminderConsent: !confirmedBooking.reminderConsent,
        contactPhone: confirmedBooking.contactPhone ?? phoneInput.trim(),
      });
      setConfirmedBooking(res.appointment);
      onAppointmentUpdated(res.appointment);
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'Could not update reminder preference.';
      setFormError(translateServiceError(rawMsg, lang));
    } finally {
      setTogglingReminder(false);
    }
  };

  return (
    <section id="book" className="py-16 lg:py-20 border-b border-[#E8E2F0] bg-white">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#5D3780]">
            {isAr
              ? '03. المواعيد المتاحة مباشرة وحجز الزيارة'
              : '03. Live Availability & Appointment Booking'}
          </p>
          <h2
            className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
            style={{ textWrap: 'balance' }}
          >
            {isAr ? 'احجز موعدك المؤكد في العيادة.' : 'Reserve a verified clinic slot.'}
          </h2>
          <p className="mt-3 text-base text-[#4D4559]">
            {isAr
              ? 'تُحسب المواعيد المتاحة من الخادم وفق ساعات العيادة، وجدول الطبيب المختار، والحجوزات النشطة.'
              : 'Available times are calculated live by the server from clinic hours, specialist shifts, and active bookings.'}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Service, Doctor, Date & Dynamic Server Slot Picker */}
          <div className="lg:col-span-7 rounded-xl border border-[#E6E0EE] bg-[#FCFBFE] p-6 lg:p-7 space-y-6">
            {catalogLoading ? (
              <div className="py-12 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                <span>
                  {isAr ? 'جاري تحميل الخدمات والأطباء...' : 'Loading treatments & specialists...'}
                </span>
              </div>
            ) : catalogOffline ? (
              <div className="rounded-lg border border-[#E6E0EE] bg-white p-6 space-y-3 text-sm text-[#4D4559]">
                <p className="font-semibold text-[#1E142A]">
                  {isAr
                    ? 'الحجز المباشر متوقف مؤقتاً لعدم الاتصال بالخادم'
                    : 'Live slot scheduling requires an active clinic server connection'}
                </p>
                <p className="text-xs leading-relaxed text-[#5B5268]">
                  {isAr
                    ? 'تُحمّل المواعيد المتاحة تلقائياً عند الاتصال بخادم العيادة. يمكنك أيضاً التواصل مع العيادة عبر واتساب.'
                    : 'Live availability slots load automatically once the server is reachable. You can also request a visit via clinic WhatsApp.'}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <a
                    href={CLINIC_INFO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#4C2A6A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B1F54] transition-colors"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {isAr ? 'تواصل عبر واتساب العيادة' : 'Book via Clinic WhatsApp'}
                  </a>
                  <span dir="ltr" className="text-xs font-mono text-[#5B5268] tabular-nums">
                    {CLINIC_INFO.phoneDisplay}
                  </span>
                </div>
              </div>
            ) : catalogError || services.length === 0 || doctors.length === 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 text-sm text-[#991B1B] flex items-start gap-2.5"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>
                  {catalogError
                    ? translateServiceError(catalogError, lang)
                    : isAr
                      ? 'تعذر تحميل الخدمات أو الأطباء من الخادم.'
                      : 'Services and specialist profiles must be loaded from the backend before booking.'}
                </span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="booking-service"
                      className="block text-xs font-semibold text-[#3D3549] mb-2"
                    >
                      {isAr ? 'الخدمة العلاجية' : 'Treatment Service'}
                    </label>
                    <select
                      id="booking-service"
                      value={selectedService?.id ?? ''}
                      onChange={(e) => handleServiceChange(e.target.value)}
                      className="w-full rounded-lg border border-[#D7CEE2] bg-white ps-3.5 pe-8 py-2.5 text-sm text-[#1E142A] truncate focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                    >
                      {services.map((srv) => {
                        const srvText = getServiceText(srv, lang);
                        return (
                          <option key={srv.id} value={srv.id}>
                            {srvText.name}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-doctor"
                      className="block text-xs font-semibold text-[#3D3549] mb-2"
                    >
                      {isAr ? 'الطبيب المختص' : 'Specialist'}
                    </label>
                    <select
                      id="booking-doctor"
                      value={activeDoctor?.id ?? ''}
                      onChange={(e) => handleDoctorChange(e.target.value)}
                      className="w-full rounded-lg border border-[#D7CEE2] bg-white ps-3.5 pe-8 py-2.5 text-sm text-[#1E142A] truncate focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                    >
                      {eligibleDoctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {getDoctorText(doc, lang).name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Upcoming 7-Day Quick Date Strip + Exact Date Picker */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                    <label
                      htmlFor="booking-date"
                      className="text-xs font-semibold text-[#3D3549]"
                    >
                      {isAr ? 'التاريخ المفضل' : 'Preferred Date'}
                    </label>
                    <input
                      id="booking-date"
                      type="date"
                      dir="ltr"
                      min={minDate}
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setSelectedSlotStart('');
                        setFormError('');
                        setConfirmedBooking(null);
                      }}
                      className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                    {upcomingDays.map((day) => {
                      const isSelected = selectedDate === day.iso;
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          onClick={() => {
                            setSelectedDate(day.iso);
                            setSelectedSlotStart('');
                            setFormError('');
                            setConfirmedBooking(null);
                          }}
                          className={`rounded-lg border px-2.5 py-2.5 text-start transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#4C2A6A] bg-[#4C2A6A] text-white'
                              : day.isOff
                                ? 'border-[#ECE7F2] bg-[#F5F3F8] text-[#8D839B] hover:border-[#D7CEE2]'
                                : 'border-[#E2DAE9] bg-white text-[#1E142A] hover:border-[#4C2A6A]/50'
                          }`}
                        >
                          <div className="text-[11px] font-medium opacity-85">{day.dayLabel}</div>
                          <div className="text-xs font-semibold tabular-nums mt-0.5">
                            {day.dateLabel}
                          </div>
                          <div
                            className={`text-[11px] tabular-nums mt-1 ${
                              isSelected ? 'text-[#EFE8F6]' : 'text-[#6B617A]'
                            }`}
                          >
                            {day.isOff
                              ? isAr
                                ? 'إجازة'
                                : 'Off'
                              : isSelected && !slotsLoading && !slotsError
                                ? isAr
                                  ? `${slots.length} متاح`
                                  : `${slots.length} open`
                                : isAr
                                  ? 'مفتوح'
                                  : 'Open'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Server Available Time Slots */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-[#3D3549]">
                      {isAr ? 'الأوقات المتاحة' : 'Available Time Slots'}
                    </span>
                    <span className="text-xs text-[#6B617A] tabular-nums">
                      {slotsLoading
                        ? isAr
                          ? 'جاري التحقق...'
                          : 'Checking...'
                        : isAr
                          ? `${slots.length} موعد متاح`
                          : `${slots.length} ${slots.length === 1 ? 'slot' : 'slots'} open`}
                    </span>
                  </div>

                  {slotsLoading ? (
                    <div className="rounded-lg border border-[#E6E0EE] bg-white p-6 flex items-center justify-center gap-2.5 text-sm text-[#5B5268]">
                      <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                      <span>
                        {isAr ? 'جاري جلب المواعيد المتاحة...' : 'Fetching live availability...'}
                      </span>
                    </div>
                  ) : slotsError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {translateServiceError(slotsError, lang)}
                      </span>
                      <button
                        type="button"
                        onClick={refreshSlots}
                        className="inline-flex items-center gap-1 rounded border border-[#FCA5A5] bg-white px-2.5 py-1 font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        {isAr ? 'تحديث' : 'Retry'}
                      </button>
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="rounded-lg border border-[#E6E0EE] bg-white p-5 text-sm text-[#5B5268]">
                      {isAr ? (
                        <>
                          لا توجد مواعيد متاحة في{' '}
                          <span dir="ltr" className="font-mono tabular-nums inline-block">
                            {selectedDate}
                          </span>{' '}
                          مع {activeDoctorText?.name}. اختر يوماً آخر أعلاه (
                          {activeDoctorText?.scheduleLabel}).
                        </>
                      ) : (
                        <>
                          No open slots on{' '}
                          <span className="font-mono tabular-nums">{selectedDate}</span> for{' '}
                          {activeDoctorText?.name}. Select another open day above (
                          {activeDoctorText?.scheduleLabel}).
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      role="radiogroup"
                      aria-label={isAr ? 'مواعيد الحجز المتاحة' : 'Available appointment time slots'}
                      className="grid grid-cols-3 sm:grid-cols-4 gap-2.5"
                    >
                      {slots.map((slot) => {
                        const active = selectedSlotStart === slot.start;
                        return (
                          <button
                            key={slot.start}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              setSelectedSlotStart(slot.start);
                              setFormError('');
                              setConfirmedBooking(null);
                            }}
                            className={`rounded-lg border px-3 py-2.5 text-xs ${
                              isAr ? 'font-sans' : 'font-mono'
                            } font-medium tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-[#4C2A6A] bg-[#4C2A6A] text-white'
                                : 'border-[#DCD3E6] bg-white text-[#1E142A] hover:border-[#4C2A6A] hover:bg-[#F8F5FB]'
                            }`}
                          >
                            {formatTimeDisplay(slot.label, lang)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: Authenticated User / Login / Register & Submit */}
          <div className="lg:col-span-5 rounded-xl border border-[#E6E0EE] bg-white p-6 lg:p-7">
            {confirmedBooking ? (
              <div data-testid="booking-confirmation" className="space-y-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-[#15803D]">
                      {isAr ? 'تم حفظ طلب الموعد بنجاح' : 'Appointment Request Recorded'}
                    </p>
                    <h3 className="text-xl font-semibold text-[#1E142A] mt-0.5">
                      {isAr ? 'تم تأكيد تسجيل الحجز' : 'Booking Confirmed'}
                    </h3>
                  </div>
                </div>

                <dl className="rounded-lg border border-[#E6E0EE] bg-[#FCFBFE] p-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'الرقم المرجعي' : 'Reference'}</dt>
                    <dd dir="ltr" className="font-mono font-semibold text-[#4C2A6A] tabular-nums">
                      {confirmedBooking.reference}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'المريض' : 'Patient'}</dt>
                    <dd className="font-medium text-[#1E142A]">
                      {activeUser?.fullName ?? ''}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'العلاج' : 'Treatment'}</dt>
                    <dd className="font-medium text-[#1E142A] text-end">
                      {confirmedBooking.service
                        ? isAr
                          ? confirmedBooking.service.nameAr
                          : confirmedBooking.service.nameEn
                        : selectedServiceText?.name ?? ''}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'الطبيب المختص' : 'Specialist'}</dt>
                    <dd className="font-medium text-[#1E142A]">
                      {confirmedBooking.doctor?.name
                        ? localizePersonName(confirmedBooking.doctor.name, lang)
                        : activeDoctorText?.name ?? ''}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'التاريخ والوقت' : 'Date & Time'}</dt>
                    <dd className={`${isAr ? 'font-sans' : 'font-mono'} text-[#1E142A] tabular-nums`}>
                      <span dir="ltr" className="font-mono">
                        {confirmedBooking.localDate}
                      </span>{' '}
                      · {formatTimeDisplay(confirmedBooking.localTime, lang)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'حالة الحجز' : 'Booking Status'}</dt>
                    <dd className="font-medium text-[#B45309]">
                      {getAppointmentStatusText(confirmedBooking.status, lang)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'تفضيل التذكير' : 'Reminder Preference'}</dt>
                    <dd className="font-medium text-[#1E142A]">
                      {confirmedBooking.reminderConsent
                        ? isAr
                          ? 'مفعّل (قبل الموعد بـ 24 ساعة)'
                          : 'On (24h prior)'
                        : isAr
                          ? 'غير مفعل'
                          : 'Opted Out'}
                    </dd>
                  </div>
                </dl>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={togglingReminder}
                    onClick={handleToggleConfirmationReminder}
                    className="rounded-lg border border-[#D7CEE2] px-3.5 py-2 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                  >
                    {togglingReminder
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : confirmedBooking.reminderConsent
                        ? isAr
                          ? 'إيقاف التذكيرات'
                          : 'Opt Out of Reminders'
                        : isAr
                          ? 'تفعيل تذكيرات الزيارة'
                          : 'Enable Visit Reminders'}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPortal}
                    className="rounded-lg bg-[#4C2A6A] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B1F54] cursor-pointer"
                  >
                    {isAr ? 'إدارة الحجز من البوابة' : 'Manage in Patient Portal'}
                  </button>

                  <a
                    href={CLINIC_INFO.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-[#D7CEE2] px-3.5 py-2 text-xs font-medium text-[#4C2A6A] hover:bg-[#F8F5FB]"
                  >
                    {isAr ? 'واتساب العيادة' : 'WhatsApp Clinic'} (
                    <span dir="ltr">{CLINIC_INFO.whatsappNumber}</span>)
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-5" noValidate>
                <div className="pb-4 border-b border-[#EFEAF5]">
                  <div className="text-xs font-medium text-[#5D3780]">
                    {isAr ? 'ملخص الزيارة' : 'Visit Summary'}
                  </div>
                  <div className="mt-1 text-lg font-semibold text-[#1E142A]">
                    {selectedServiceText?.name ?? (isAr ? 'اختر خدمة' : 'Select a treatment')}
                  </div>
                  {selectedService && activeDoctorText && (
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#5B5268] tabular-nums">
                      <span>{activeDoctorText.name}</span>
                    </div>
                  )}
                  <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#4C2A6A] tabular-nums">
                    <Calendar className="h-3.5 w-3.5" />
                    {selectedSlot ? (
                      <>
                        <span dir="ltr" className="font-mono">
                          {selectedSlot.date}
                        </span>{' '}
                        {isAr ? 'الساعة' : 'at'} {formatTimeDisplay(selectedSlot.label, lang)}
                      </>
                    ) : (
                      <>
                        <span dir="ltr" className="font-mono">
                          {selectedDate}
                        </span>{' '}
                        · {isAr ? 'اختر وقتاً متاحاً من القائمة' : 'Select a time slot on the left'}
                      </>
                    )}
                  </div>
                </div>

                {/* Cookie-Authenticated Account Section */}
                {activeUser ? (
                  <div className="rounded-lg border border-[#E6E0EE] bg-[#F8F5FB] px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm">
                      <UserCheck className="h-4 w-4 text-[#4C2A6A]" />
                      <div>
                        <div className="font-medium text-[#1E142A]">{activeUser.fullName}</div>
                        <div dir="ltr" className="text-xs text-[#6B617A] w-fit">
                          {activeUser.email}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-[#4C2A6A]">
                      {getRoleLabel(activeUser.role, lang)}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#3D3549]">
                        {isAr ? 'حساب المريض' : 'Patient Account'}
                      </span>
                      <div className="inline-flex rounded-lg bg-[#F3EEF8] p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('login');
                            setFormError('');
                          }}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                            authMode === 'login'
                              ? 'bg-white text-[#28143A] shadow-xs'
                              : 'text-[#5B5268]'
                          }`}
                        >
                          {isAr ? 'تسجيل الدخول' : 'Sign In'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthMode('register');
                            setFormError('');
                          }}
                          className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                            authMode === 'register'
                              ? 'bg-white text-[#28143A] shadow-xs'
                              : 'text-[#5B5268]'
                          }`}
                        >
                          {isAr ? 'حساب جديد' : 'Register'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {authMode === 'register' && (
                        <div>
                          <label
                            htmlFor="booking-reg-name"
                            className="block text-xs font-medium text-[#4D4559] mb-1"
                          >
                            {isAr ? 'الاسم الكامل' : 'Full Name'}
                          </label>
                          <input
                            id="booking-reg-name"
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder={isAr ? 'مثال: سلمى حسن' : 'e.g. Salma Hassan'}
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="booking-auth-email"
                            className="block text-xs font-medium text-[#4D4559] mb-1"
                          >
                            {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                          </label>
                          <input
                            id="booking-auth-email"
                            type="email"
                            dir="ltr"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="patient@example.com"
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="booking-auth-password"
                            className="block text-xs font-medium text-[#4D4559] mb-1"
                          >
                            {isAr ? 'كلمة المرور' : 'Password'}
                          </label>
                          <input
                            id="booking-auth-password"
                            type="password"
                            dir="ltr"
                            autoComplete={
                              authMode === 'register' ? 'new-password' : 'current-password'
                            }
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={
                              authMode === 'register'
                                ? isAr
                                  ? '8 أحرف على الأقل'
                                  : 'Min 8 characters'
                                : '••••••••'
                            }
                            className="w-full rounded-lg border border-[#D7CEE2] px-3 py-2 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Contact Phone */}
                <div>
                  <label
                    htmlFor="booking-phone"
                    className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                  >
                    {isAr ? 'رقم الهاتف للتواصل' : 'Contact Mobile Number'}
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    dir="ltr"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      setFormError('');
                    }}
                    placeholder={
                      isAr ? '01133829940 أو +201133829940' : '01133829940 or +201133829940'
                    }
                    className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#1E142A] text-left focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                  />
                  <p className="mt-1 text-[11px] text-[#6B617A]">
                    {isAr
                      ? 'أدخل رقم موبايل مصري صحيح أو بصيغة دولية (+20) لتأكيد الزيارة والتذكيرات.'
                      : 'Enter an Egyptian mobile number (e.g. 011…) or E.164 (+20…) for visit confirmation & reminders.'}
                  </p>
                </div>

                {/* Reminder Consent */}
                <label className="flex items-start gap-3 rounded-lg border border-[#E6E0EE] bg-[#FCFBFE] p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whatsappConsent}
                    onChange={(e) => setWhatsappConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#C6B9D6] text-[#4C2A6A] focus:ring-[#4C2A6A]"
                  />
                  <div className="text-xs leading-relaxed text-[#4D4559]">
                    <span className="font-semibold text-[#1E142A] inline-flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-[#4C2A6A]" />
                      {isAr
                        ? 'أرغب في استلام تذكير بموعد الزيارة'
                        : 'I would like to receive an appointment reminder'}
                    </span>
                    <p className="mt-0.5 text-[#6B617A]">
                      {isAr
                        ? 'يُحفظ تفضيل التذكير مع حجزك. يُستخدم التاريخ والوقت والموقع فقط — دون أي بيانات طبية.'
                        : 'Your reminder preference is saved with your booking. Only the date, time, and location are used—never clinical notes.'}
                    </p>
                  </div>
                </label>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || catalogLoading || !selectedService || !activeDoctor}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#4C2A6A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3B1F54] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isAr
                    ? submitting
                      ? 'جاري تأكيد الحجز...'
                      : 'تأكيد حجز الموعد'
                    : submitting
                      ? 'Submitting Booking...'
                      : 'Confirm Appointment'}
                </button>

                <p className="flex items-center gap-1.5 text-[11px] text-[#6B617A]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#4C2A6A] shrink-0" />
                  <span>
                    {isAr
                      ? 'حدود الخصوصية: لا تجمع استمارة الحجز العامة أي تشخيصات أو ملاحظات طبية.'
                      : 'Privacy boundary: public booking forms never collect diagnoses or clinical notes.'}
                  </span>
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
