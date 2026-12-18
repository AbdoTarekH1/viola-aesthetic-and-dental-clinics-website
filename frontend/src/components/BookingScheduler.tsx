import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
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
import {
  buildWhatsAppBookingUrl,
  formatTimeDisplay,
  getDayOfWeekFromIsoDate,
  isValidClinicPhone,
} from '../utils/scheduling';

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
  onAppointmentCreated: (appointment: AppointmentRecord) => void;
  onAppointmentUpdated: (appointment: AppointmentRecord) => void;
  onOpenPortal: () => void;
}

interface OfflineCategoryChoice {
  id: string;
  en: string;
  ar: string;
}

const DIRECT_WA_SERVICE_OPTIONS: OfflineCategoryChoice[] = [
  { id: 'dental-consult', en: 'Check-up or Scaling & Polishing', ar: 'فحص الأسنان أو التنظيف والتلميع' },
  { id: 'whitening', en: 'Whitening or Hollywood Smile & Veneers', ar: 'تبييض الأسنان أو هوليوود سمايل والفينير' },
  { id: 'aligners', en: 'Orthodontic Assessment or Clear Aligners', ar: 'استشارة تقويم الأسنان أو التقويم الشفاف' },
  { id: 'skin', en: 'Skin Assessment or Skin Booster', ar: 'تقييم البشرة أو السكين بوستر' },
  { id: 'laser', en: 'Fractional Laser or Laser Hair Removal', ar: 'الليزر الفراكشنال أو إزالة الشعر بالليزر' },
];

const PREFERRED_TIME_WINDOWS = [
  { id: 'afternoon', en: '2:30 PM – 6:00 PM', ar: '2:30 م – 6:00 م' },
  { id: 'evening', en: '6:00 PM – 9:00 PM', ar: '6:00 م – 9:00 م' },
  { id: 'late', en: '9:00 PM – 10:30 PM', ar: '9:00 م – 10:30 م' },
];

interface WhatsAppReservationSummary {
  patientName: string;
  patientPhone: string;
  serviceName: string;
  doctorName?: string;
  date: string;
  timeLabel: string;
  reminderConsent: boolean;
  whatsappUrl: string;
  recordedBooking: AppointmentRecord | null;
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

  // Offline / direct inquiry selectors when server catalog is unavailable
  const [offlineServiceId, setOfflineServiceId] = useState<string>(DIRECT_WA_SERVICE_OPTIONS[0].id);
  const [offlineWindowId, setOfflineWindowId] = useState<string>(PREFERRED_TIME_WINDOWS[0].id);

  // Phone-first patient details (no account / email / password required)
  const [patientName, setPatientName] = useState<string>(activeUser?.fullName ?? '');
  const [phoneInput, setPhoneInput] = useState<string>(activeUser?.phone ?? '');
  const [whatsappConsent, setWhatsappConsent] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [togglingReminder, setTogglingReminder] = useState<boolean>(false);
  const [reservationSummary, setReservationSummary] =
    useState<WhatsAppReservationSummary | null>(null);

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
    if (activeUser?.fullName && !patientName.trim()) {
      setPatientName(activeUser.fullName);
    }
    if (activeUser?.phone && !phoneInput.trim()) {
      setPhoneInput(activeUser.phone);
    }
  }, [activeUser, patientName, phoneInput]);

  // Fetch live availability slots from REST API when catalog is online
  useEffect(() => {
    if (catalogOffline || !activeDoctor || !selectedService || !selectedDate) {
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
  }, [catalogOffline, activeDoctor, selectedService, selectedDate, slotsRefreshTick]);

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

  const offlineServiceOption = useMemo(
    () =>
      DIRECT_WA_SERVICE_OPTIONS.find((item) => item.id === offlineServiceId) ??
      DIRECT_WA_SERVICE_OPTIONS[0],
    [offlineServiceId],
  );

  const offlineWindowOption = useMemo(
    () =>
      PREFERRED_TIME_WINDOWS.find((item) => item.id === offlineWindowId) ??
      PREFERRED_TIME_WINDOWS[0],
    [offlineWindowId],
  );

  const minDate = getCairoDateIso(0);
  const selectedServiceText = selectedService ? getServiceText(selectedService, lang) : null;
  const activeDoctorText = activeDoctor ? getDoctorText(activeDoctor, lang) : null;

  const isDirectOfflineMode = catalogOffline || (!catalogLoading && services.length === 0);

  const summaryServiceName = isDirectOfflineMode
    ? isAr
      ? offlineServiceOption.ar
      : offlineServiceOption.en
    : selectedServiceText?.name ?? (isAr ? 'استشارة علاجية' : 'Clinical Consultation');

  const summaryDoctorName = isDirectOfflineMode
    ? isAr
      ? 'الطبيب المختص المتاح'
      : 'Available Clinic Specialist'
    : activeDoctorText?.name;

  const summaryTimeLabel = isDirectOfflineMode
    ? isAr
      ? offlineWindowOption.ar
      : offlineWindowOption.en
    : selectedSlot
      ? formatTimeDisplay(selectedSlot.label, lang)
      : '';

  const refreshSlots = useCallback(() => {
    setSlotsRefreshTick((n) => n + 1);
  }, []);

  const handleServiceChange = (nextServiceId: string) => {
    onSelectServiceId(nextServiceId);
    setSelectedSlotStart('');
    setFormError('');
    setReservationSummary(null);
  };

  const handleDoctorChange = (nextDoctorId: string) => {
    onSelectDoctorId(nextDoctorId);
    setSelectedSlotStart('');
    setFormError('');
    setReservationSummary(null);
  };

  const buildSummaryObject = (
    trimmedName: string,
    trimmedPhone: string,
    recordedBooking: AppointmentRecord | null,
  ): WhatsAppReservationSummary => {
    const resolvedDate = recordedBooking?.localDate ?? selectedSlot?.date ?? selectedDate;
    const resolvedTime = recordedBooking
      ? formatTimeDisplay(recordedBooking.localTime, lang)
      : summaryTimeLabel;
    const resolvedService = recordedBooking?.service
      ? isAr
        ? recordedBooking.service.nameAr || recordedBooking.service.nameEn
        : recordedBooking.service.nameEn
      : summaryServiceName;
    const resolvedDoctor = recordedBooking?.doctor?.name
      ? localizePersonName(recordedBooking.doctor.name, lang)
      : summaryDoctorName;

    const whatsappUrl = buildWhatsAppBookingUrl({
      clinicWhatsappPhone: CLINIC_INFO.whatsappNumber,
      lang,
      patientName: trimmedName,
      patientPhone: trimmedPhone,
      serviceName: resolvedService,
      doctorName: resolvedDoctor,
      date: resolvedDate,
      timeLabel: resolvedTime,
      reference: recordedBooking?.reference,
      reminderConsent: recordedBooking ? recordedBooking.reminderConsent : whatsappConsent,
    });

    return {
      patientName: trimmedName,
      patientPhone: trimmedPhone,
      serviceName: resolvedService,
      doctorName: resolvedDoctor,
      date: resolvedDate,
      timeLabel: resolvedTime,
      reminderConsent: recordedBooking ? recordedBooking.reminderConsent : whatsappConsent,
      whatsappUrl,
      recordedBooking,
    };
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedName = (activeUser?.fullName || patientName).trim();
    if (trimmedName.length < 2) {
      setFormError(
        isAr
          ? 'يرجى إدخال الاسم الكامل (حرفان على الأقل).'
          : 'Please enter your full name (at least 2 characters).',
      );
      return;
    }

    const trimmedPhone = phoneInput.trim();
    if (!trimmedPhone || !isValidClinicPhone(trimmedPhone)) {
      setFormError(
        isAr
          ? 'رقم الموبايل مطلوب. أدخل رقماً مصرياً صحيحاً (مثال: 01133829940 أو +201133829940).'
          : 'Mobile phone is required. Enter a valid Egyptian mobile number (e.g. 01133829940 or +201133829940).',
      );
      return;
    }

    // Direct WhatsApp booking path when backend catalog is offline or slots aren't loaded from server
    if (isDirectOfflineMode || !selectedService || !activeDoctor) {
      setReservationSummary(buildSummaryObject(trimmedName, trimmedPhone, null));
      return;
    }

    if (!selectedSlot) {
      setFormError(
        isAr
          ? 'يرجى اختيار وقت متاح قبل إرسال الحجز.'
          : 'Please select an available time slot before submitting.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const bookingRes = await apiClient.createAppointment({
        doctorId: activeDoctor.id,
        serviceId: selectedService.id,
        startsAt: selectedSlot.start,
        contactPhone: trimmedPhone,
        patientName: trimmedName,
        reminderConsent: whatsappConsent,
      });

      const recorded = bookingRes.appointment;
      setReservationSummary(buildSummaryObject(trimmedName, trimmedPhone, recorded));
      setSelectedSlotStart('');
      onAppointmentCreated(recorded);
      refreshSlots();
    } catch (err) {
      // Only block on real slot conflict; auth-less guest flow or offline route prepares WhatsApp reservation seamlessly
      if (err instanceof ApiError && err.code === 'SLOT_UNAVAILABLE') {
        refreshSlots();
        const rawMsg = err.message || 'That slot is no longer available. Please choose another time.';
        setFormError(translateServiceError(rawMsg, lang));
        return;
      }

      if (
        err instanceof ApiError &&
        (err.status === 401 ||
          err.status === 403 ||
          err.status === 404 ||
          err.code === 'BACKEND_UNAVAILABLE' ||
          err.code === 'NETWORK_ERROR')
      ) {
        setReservationSummary(buildSummaryObject(trimmedName, trimmedPhone, null));
        return;
      }

      const rawMsg =
        err instanceof Error ? err.message : 'Could not complete appointment booking.';
      setFormError(translateServiceError(rawMsg, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleConfirmationReminder = async () => {
    if (!reservationSummary?.recordedBooking) return;
    const booking = reservationSummary.recordedBooking;
    setTogglingReminder(true);
    setFormError('');
    try {
      const res = await apiClient.updateReminderConsent(booking.id, {
        reminderConsent: !booking.reminderConsent,
        contactPhone: booking.contactPhone ?? phoneInput.trim(),
      });
      const updated = res.appointment;
      onAppointmentUpdated(updated);
      setReservationSummary(
        buildSummaryObject(
          reservationSummary.patientName,
          reservationSummary.patientPhone,
          updated,
        ),
      );
    } catch (err) {
      const rawMsg =
        err instanceof Error ? err.message : 'Could not update reminder preference.';
      setFormError(translateServiceError(rawMsg, lang));
    } finally {
      setTogglingReminder(false);
    }
  };

  return (
    <section id="book" className="py-10 lg:py-16 border-b border-[#E8E2F0] bg-white">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs sm:text-sm font-medium text-[#5D3780]">
            {isAr
              ? '03. الحجز السريع عبر الهاتف وواتساب'
              : '03. Fast Appointment Booking via Phone & WhatsApp'}
          </p>
          <h2
            className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
            style={{ textWrap: 'balance' }}
          >
            {isAr
              ? 'احجز موعدك برقم الموبايل وأرسل التفاصيل مباشرة على واتساب.'
              : 'Reserve your clinic visit and send details on WhatsApp.'}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#4D4559]">
            {isAr
              ? 'لا يلزم إنشاء حساب أو بريد إلكتروني للحجز — فقط الاسم ورقم الموبايل لتأكيد الزيارة وتذكيرات المواعيد.'
              : 'No account or email required to book — simply enter your name and mobile number to send your reservation directly on WhatsApp.'}
          </p>
        </div>

        <div className="mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Left: Treatment, Specialist, Date & Slot Selector */}
          <div className="lg:col-span-7 rounded-xl border border-[#E6E0EE] bg-[#FCFBFE] p-4 sm:p-6 space-y-5">
            {catalogLoading ? (
              <div className="py-10 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
                <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
                <span>
                  {isAr ? 'جاري تحميل الخدمات والأطباء...' : 'Loading treatments & specialists...'}
                </span>
              </div>
            ) : isDirectOfflineMode ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="offline-service"
                      className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                    >
                      {isAr ? 'الخدمة المطلوبة' : 'Requested Treatment'}
                    </label>
                    <select
                      id="offline-service"
                      value={offlineServiceId}
                      onChange={(e) => {
                        setOfflineServiceId(e.target.value);
                        setReservationSummary(null);
                      }}
                      className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                    >
                      {DIRECT_WA_SERVICE_OPTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {isAr ? item.ar : item.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="offline-window"
                      className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                    >
                      {isAr ? 'الفترة الزمنية المفضلة' : 'Preferred Time Window'}
                    </label>
                    <select
                      id="offline-window"
                      value={offlineWindowId}
                      onChange={(e) => {
                        setOfflineWindowId(e.target.value);
                        setReservationSummary(null);
                      }}
                      className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                    >
                      {PREFERRED_TIME_WINDOWS.map((win) => (
                        <option key={win.id} value={win.id}>
                          {isAr ? win.ar : win.en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <label
                      htmlFor="booking-date-offline"
                      className="text-xs font-semibold text-[#3D3549]"
                    >
                      {isAr ? 'التاريخ المفضل للزيارة' : 'Preferred Visit Date'}
                    </label>
                    <input
                      id="booking-date-offline"
                      type="date"
                      dir="ltr"
                      min={minDate}
                      value={selectedDate}
                      onChange={(e) => {
                        setSelectedDate(e.target.value);
                        setReservationSummary(null);
                      }}
                      className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2">
                    {upcomingDays.map((day) => {
                      const isSelected = selectedDate === day.iso;
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          onClick={() => {
                            setSelectedDate(day.iso);
                            setReservationSummary(null);
                          }}
                          className={`rounded-lg border px-2 py-2 text-start transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#4C2A6A] bg-[#4C2A6A] text-white'
                              : 'border-[#E2DAE9] bg-white text-[#1E142A] hover:border-[#4C2A6A]/50'
                          }`}
                        >
                          <div className="text-[11px] font-medium opacity-85">{day.dayLabel}</div>
                          <div className="text-xs font-semibold tabular-nums mt-0.5">
                            {day.dateLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : catalogError ? (
              <div
                role="alert"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] flex items-start gap-2.5"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{translateServiceError(catalogError, lang)}</span>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="booking-service"
                      className="block text-xs font-semibold text-[#3D3549] mb-1.5"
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
                      className="block text-xs font-semibold text-[#3D3549] mb-1.5"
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

                {/* 7-Day Date Strip */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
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
                        setReservationSummary(null);
                      }}
                      className="rounded-lg border border-[#D7CEE2] bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2">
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
                            setReservationSummary(null);
                          }}
                          className={`rounded-lg border px-2 py-2 text-start transition-colors cursor-pointer ${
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
                            className={`text-[10px] tabular-nums mt-0.5 ${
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

                {/* Live Server Time Slots */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-[#3D3549]">
                      {isAr ? 'الأوقات المتاحة' : 'Available Time Slots'}
                    </span>
                    <span className="text-xs text-[#6B617A] tabular-nums">
                      {slotsLoading
                        ? isAr
                          ? 'جاري التحقق...'
                          : 'Checking...'
                        : isAr
                          ? `${slots.length} متاح`
                          : `${slots.length} open`}
                    </span>
                  </div>

                  {slotsLoading ? (
                    <div className="rounded-lg border border-[#E6E0EE] bg-white p-5 flex items-center justify-center gap-2.5 text-sm text-[#5B5268]">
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
                    <div className="rounded-lg border border-[#E6E0EE] bg-white p-4 text-xs sm:text-sm text-[#5B5268]">
                      {isAr ? (
                        <>
                          لا توجد مواعيد متاحة في{' '}
                          <span dir="ltr" className="font-mono tabular-nums inline-block">
                            {selectedDate}
                          </span>{' '}
                          مع {activeDoctorText?.name}. اختر يوماً آخر أعلاه.
                        </>
                      ) : (
                        <>
                          No open slots on{' '}
                          <span className="font-mono tabular-nums">{selectedDate}</span> for{' '}
                          {activeDoctorText?.name}. Select another open day above.
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      role="radiogroup"
                      aria-label={isAr ? 'مواعيد الحجز المتاحة' : 'Available appointment time slots'}
                      className="grid grid-cols-3 sm:grid-cols-4 gap-2"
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
                              setReservationSummary(null);
                            }}
                            className={`rounded-lg border px-2.5 py-2 text-xs ${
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

          {/* Right: Phone-First Visit Summary & Direct WhatsApp Submission */}
          <div className="lg:col-span-5 rounded-xl border border-[#E6E0EE] bg-white p-4 sm:p-6">
            {reservationSummary ? (
              <div data-testid="booking-confirmation" className="space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-6 w-6 text-[#15803D] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-medium text-[#15803D]">
                      {reservationSummary.recordedBooking
                        ? isAr
                          ? 'تم حفظ الموعد وتجهيز رسالة واتساب'
                          : 'Appointment Saved & WhatsApp Ready'
                        : isAr
                          ? 'تفاصيل الحجز جاهزة للإرسال'
                          : 'Reservation Ready for WhatsApp'}
                    </p>
                    <h3 className="text-lg font-semibold text-[#1E142A] mt-0.5">
                      {isAr ? 'ملخص تأكيد الحجز' : 'Reservation Summary'}
                    </h3>
                  </div>
                </div>

                <dl className="rounded-lg border border-[#E6E0EE] bg-[#FCFBFE] p-3.5 space-y-2 text-xs sm:text-sm">
                  {reservationSummary.recordedBooking && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6B617A]">{isAr ? 'الرقم المرجعي' : 'Reference'}</dt>
                      <dd dir="ltr" className="font-mono font-semibold text-[#4C2A6A] tabular-nums">
                        {reservationSummary.recordedBooking.reference}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'المريض' : 'Patient'}</dt>
                    <dd className="font-medium text-[#1E142A]">{reservationSummary.patientName}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'رقم الموبايل' : 'Mobile'}</dt>
                    <dd dir="ltr" className="font-mono text-[#1E142A] tabular-nums">
                      {reservationSummary.patientPhone}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'العلاج' : 'Treatment'}</dt>
                    <dd className="font-medium text-[#1E142A] text-end">
                      {reservationSummary.serviceName}
                    </dd>
                  </div>
                  {reservationSummary.doctorName && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6B617A]">{isAr ? 'الطبيب المختص' : 'Specialist'}</dt>
                      <dd className="font-medium text-[#1E142A]">
                        {reservationSummary.doctorName}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">{isAr ? 'التاريخ والوقت' : 'Date & Time'}</dt>
                    <dd className={`${isAr ? 'font-sans' : 'font-mono'} text-[#1E142A] tabular-nums`}>
                      <span dir="ltr" className="font-mono">
                        {reservationSummary.date}
                      </span>{' '}
                      · {reservationSummary.timeLabel}
                    </dd>
                  </div>
                  {reservationSummary.recordedBooking && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#6B617A]">{isAr ? 'الحالة' : 'Status'}</dt>
                      <dd className="font-medium text-[#B45309]">
                        {getAppointmentStatusText(reservationSummary.recordedBooking.status, lang)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#6B617A]">
                      {isAr ? 'تفضيل التذكير' : 'Reminder Preference'}
                    </dt>
                    <dd className="font-medium text-[#1E142A]">
                      {reservationSummary.reminderConsent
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

                <a
                  href={reservationSummary.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="send-whatsapp-booking"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#166534] transition-colors"
                >
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>
                    {isAr ? 'إرسال تفاصيل الحجز على واتساب' : 'Send Reservation Details on WhatsApp'}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>

                <div className="flex flex-wrap items-center gap-2.5">
                  {reservationSummary.recordedBooking && (
                    <button
                      type="button"
                      disabled={togglingReminder}
                      onClick={handleToggleConfirmationReminder}
                      className="rounded-lg border border-[#D7CEE2] px-3 py-2 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] disabled:opacity-60 cursor-pointer"
                    >
                      {togglingReminder
                        ? isAr
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : reservationSummary.reminderConsent
                          ? isAr
                            ? 'إيقاف التذكيرات'
                            : 'Mute Reminders'
                          : isAr
                            ? 'تفعيل التذكيرات'
                            : 'Enable Reminders'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setReservationSummary(null)}
                    className="rounded-lg border border-[#D7CEE2] px-3 py-2 text-xs font-medium text-[#4D4559] hover:bg-[#F8F5FB] cursor-pointer"
                  >
                    {isAr ? 'حجز موعد آخر' : 'Book Another Visit'}
                  </button>

                  {activeUser && (
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="rounded-lg bg-[#4C2A6A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3B1F54] cursor-pointer"
                    >
                      {isAr ? 'عرض في بوابة المريض' : 'Open Patient Portal'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleBookingSubmit} className="space-y-4" noValidate>
                <div className="pb-3.5 border-b border-[#EFEAF5]">
                  <div className="text-xs font-medium text-[#5D3780]">
                    {isAr ? 'ملخص الزيارة' : 'Visit Summary'}
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-semibold text-[#1E142A]">
                    {summaryServiceName}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[#5B5268] tabular-nums">
                    {summaryDoctorName && <span>{summaryDoctorName}</span>}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#4C2A6A] tabular-nums">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span dir="ltr" className="font-mono">
                      {selectedSlot?.date ?? selectedDate}
                    </span>{' '}
                    <span>·</span>{' '}
                    <span>
                      {summaryTimeLabel ||
                        (isAr ? 'اختر وقتاً من القائمة' : 'Select a time slot on the left')}
                    </span>
                  </div>
                </div>

                {/* Signed-in user summary OR Guest Phone-First Fields (No Login/Email required) */}
                {activeUser ? (
                  <div className="rounded-lg border border-[#E6E0EE] bg-[#F8F5FB] px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm">
                      <UserCheck className="h-4 w-4 text-[#4C2A6A]" />
                      <div>
                        <div className="font-medium text-[#1E142A]">
                          {localizePersonName(activeUser.fullName, lang)}
                        </div>
                        <div className="text-[11px] text-[#6B617A]">
                          {getRoleLabel(activeUser.role, lang)}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="booking-patient-name"
                      className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                    >
                      {isAr ? 'الاسم الكامل *' : 'Full Name *'}
                    </label>
                    <input
                      id="booking-patient-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={patientName}
                      onChange={(e) => {
                        setPatientName(e.target.value);
                        setFormError('');
                      }}
                      placeholder={isAr ? 'مثال: سلمى حسن' : 'e.g. Salma Hassan'}
                      className="w-full rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2.5 text-sm text-[#1E142A] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                    />
                  </div>
                )}

                {/* Required Mobile Phone */}
                <div>
                  <label
                    htmlFor="booking-phone"
                    className="block text-xs font-semibold text-[#3D3549] mb-1.5"
                  >
                    {isAr ? 'رقم الموبايل (واتساب) *' : 'Mobile Phone Number (WhatsApp) *'}
                  </label>
                  <input
                    id="booking-phone"
                    type="tel"
                    dir="ltr"
                    required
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
                      ? 'رقم الموبايل مطلوب لإرسال تفاصيل الحجز وتذكيرات الزيارة.'
                      : 'Mobile number is required to send booking details and visit reminders.'}
                  </p>
                </div>

                {/* Reminder Consent */}
                <label className="flex items-start gap-2.5 rounded-lg border border-[#E6E0EE] bg-[#FCFBFE] p-3 cursor-pointer">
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
                    <p className="mt-0.5 text-[11px] text-[#6B617A]">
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
                  disabled={submitting || catalogLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#4C2A6A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#3B1F54] disabled:opacity-60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <MessageSquare className="h-4 w-4 shrink-0" />
                  <span>
                    {isAr
                      ? submitting
                        ? 'جاري تأكيد الحجز...'
                        : 'تأكيد حجز الموعد'
                      : submitting
                        ? 'Submitting Booking...'
                        : 'Confirm Appointment'}
                  </span>
                </button>

                <div className="pt-1 flex flex-col gap-1.5 text-[11px] text-[#6B617A]">
                  <p className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#4C2A6A] shrink-0" />
                    <span>
                      {isAr
                        ? 'لا يلزم تسجيل الدخول للحجز.'
                        : 'No account or login needed to reserve a visit.'}
                    </span>
                  </p>
                  {!activeUser && (
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="text-start font-medium text-[#4C2A6A] hover:underline cursor-pointer w-fit"
                    >
                      {isAr
                        ? 'حساب المريض اختياري — افتح البوابة لعرض السجل وبيانات الحساب'
                        : 'Patient account optional — open Portal for visit history & account details'}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
