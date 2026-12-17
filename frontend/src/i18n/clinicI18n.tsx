import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  AppointmentStatus,
  ClinicHoursDay,
  DoctorProfile,
  DoctorScheduleSlot,
  ReminderStatus,
  ServiceCategory,
  TreatmentService,
  UserRole,
} from '../types/clinic';
import { formatTimeDisplay } from '../utils/scheduling';

export type AppLanguage = 'en' | 'ar';

const LANG_STORAGE_KEY = 'viola_clinics_lang_v1';

interface LanguageContextValue {
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  isRtl: boolean;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  dir: 'ltr',
  isRtl: false,
  setLang: () => {},
  toggleLang: () => {},
});

function getInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Ignore storage access failure
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(getInitialLanguage);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage access failure
    }
  };

  const toggleLang = () => {
    setLang(lang === 'en' ? 'ar' : 'en');
  };

  useEffect(() => {
    const dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.title =
      lang === 'ar'
        ? 'عيادات فيولا للأسنان والتجميل — إدارة العيادة وحجز المواعيد'
        : 'Viola Aesthetic & Dental Clinics — Clinic Management & Booking';
  }, [lang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir: lang === 'ar' ? 'rtl' : 'ltr',
        isRtl: lang === 'ar',
        setLang,
        toggleLang,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

const CATEGORY_LABELS: Record<ServiceCategory, { en: string; ar: string }> = {
  DENTAL: { en: 'Dental Care', ar: 'طب الأسنان' },
  ORTHODONTICS: { en: 'Orthodontics', ar: 'تقويم الأسنان' },
  AESTHETICS: { en: 'Laser & Aesthetics', ar: 'الليزر والتجميل' },
};

export function getCategoryLabel(
  category: 'ALL' | ServiceCategory,
  lang: AppLanguage,
): string {
  if (category === 'ALL') {
    return lang === 'ar' ? 'جميع العلاجات' : 'All Treatments';
  }
  return CATEGORY_LABELS[category]?.[lang] ?? category;
}

export function getServiceText(srv: TreatmentService, lang: AppLanguage) {
  return {
    name: lang === 'ar' ? srv.nameAr || srv.nameEn : srv.nameEn,
    summary:
      lang === 'ar'
        ? srv.descriptionAr ?? srv.descriptionEn ?? ''
        : srv.descriptionEn ?? srv.descriptionAr ?? '',
    category: getCategoryLabel(srv.category, lang),
  };
}

const DOCTOR_NAME_AR: Record<string, string> = {
  'Dr. Khaled Mourad': 'د. خالد مراد',
  'Dr. Omar Galal': 'د. عمر جلال',
  'Dr. Lama': 'د. لمى',
  'Dr. Alaa Al Khawaga': 'د. آلاء الخواجة',
  'Dr. Youmna Al Khawaga': 'د. يمنى الخواجة',
  'Dr. Logyen Al Khawaga': 'د. لوجين الخواجة',
};

const TITLE_AR: Record<string, string> = {
  'Periodontist & Cosmetic Dentist': 'أخصائي أمراض اللثة وتجميل الأسنان',
  'Cosmetic Dentist': 'طبيب تجميل الأسنان',
  Dentist: 'طبيبة أسنان',
  Orthodontist: 'أخصائي تقويم الأسنان',
  'Aesthetic Medicine Specialist': 'أخصائية الطب التجميلي',
  'Facial Aesthetic Specialist': 'أخصائية تجميل الوجه والبشرة',
};

const WEEKDAY_SHORT: Record<number, { en: string; ar: string }> = {
  0: { en: 'Sun', ar: 'الأحد' },
  1: { en: 'Mon', ar: 'الإثنين' },
  2: { en: 'Tue', ar: 'الثلاثاء' },
  3: { en: 'Wed', ar: 'الأربعاء' },
  4: { en: 'Thu', ar: 'الخميس' },
  5: { en: 'Fri', ar: 'الجمعة' },
  6: { en: 'Sat', ar: 'السبت' },
};

export function formatDoctorSchedule(
  schedule: DoctorScheduleSlot[],
  lang: AppLanguage,
): string {
  if (!schedule || schedule.length === 0) {
    return lang === 'ar' ? 'وفق المواعيد المتاحة' : 'See live availability';
  }
  const days = schedule.map((s) => WEEKDAY_SHORT[s.weekday]?.[lang] ?? '').filter(Boolean);
  const first = schedule[0];
  const sameWindow = schedule.every(
    (s) => s.from === first.from && s.to === first.to,
  );
  if (sameWindow) {
    return `${days.join(lang === 'ar' ? '، ' : ', ')} · ${formatTimeDisplay(
      first.from,
      lang,
    )} – ${formatTimeDisplay(first.to, lang)}`;
  }
  return schedule
    .map(
      (s) =>
        `${WEEKDAY_SHORT[s.weekday]?.[lang] ?? ''}: ${formatTimeDisplay(
          s.from,
          lang,
        )}–${formatTimeDisplay(s.to, lang)}`,
    )
    .join(' · ');
}

export function formatClinicHoursSummary(
  hours: ClinicHoursDay[],
  lang: AppLanguage,
): string | null {
  if (!hours || hours.length === 0) return null;
  const openDays = hours.filter((h) => !h.closed && h.open && h.close);
  if (openDays.length === 0) return null;
  const first = openDays[0];
  const allSame = openDays.every(
    (h) => h.open === first.open && h.close === first.close,
  );
  if (allSame && openDays.length === 6 && hours.find((h) => h.weekday === 5)?.closed) {
    const dayRange = lang === 'ar' ? 'السبت – الخميس' : 'Sat – Thu';
    return `${dayRange} · ${formatTimeDisplay(first.open!, lang)} – ${formatTimeDisplay(
      first.close!,
      lang,
    )}`;
  }
  return `${openDays.length} ${lang === 'ar' ? 'أيام أسبوعياً' : 'days/week'} · ${formatTimeDisplay(
    first.open!,
    lang,
  )} – ${formatTimeDisplay(first.close!, lang)}`;
}

export function localizePersonName(name: string, lang: AppLanguage): string {
  return lang === 'ar' ? (DOCTOR_NAME_AR[name] ?? name) : name;
}

export function getDoctorText(doc: DoctorProfile, lang: AppLanguage) {
  return {
    name: localizePersonName(doc.name, lang),
    title: lang === 'ar' ? (TITLE_AR[doc.title] ?? doc.title) : doc.title,
    specialty:
      lang === 'ar'
        ? (doc.focusAr ?? doc.specialty)
        : (doc.focusEn ?? doc.specialty),
    bio:
      lang === 'ar'
        ? (doc.bioAr ?? doc.bioEn ?? '')
        : (doc.bioEn ?? doc.bioAr ?? ''),
    scheduleLabel: formatDoctorSchedule(doc.schedule, lang),
  };
}

const GALLERY_AR: Record<
  string,
  { title: string; category: string; caption: string }
> = {
  'gal-family': {
    title: 'طب الأسنان العائلي والترميمي',
    category: 'رعاية الأسنان',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-whitening-case': {
    title: 'تبييض الأسنان',
    category: 'تجميل الأسنان',
    caption: 'صورة قبل وبعد لتبييض الأسنان من منشورات العيادة.',
  },
  'gal-implants': {
    title: 'زراعة الأسنان',
    category: 'رعاية الأسنان',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-beauty': {
    title: 'التجميل غير الجراحي للوجه',
    category: 'الليزر والتجميل',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-smile-health': {
    title: 'صحة الابتسامة',
    category: 'رعاية الأسنان',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-aligners': {
    title: 'التقويم الشفاف',
    category: 'تقويم الأسنان',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-dental-care': {
    title: 'رعاية الأسنان',
    category: 'رعاية الأسنان',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
  'gal-before-after': {
    title: 'قبل وبعد',
    category: 'تجميل الوجه',
    caption: 'صورة قبل وبعد من منشورات العيادة.',
  },
  'gal-skin-assessment': {
    title: 'تقييم البشرة',
    category: 'الليزر والتجميل',
    caption: 'من منشورات العيادة على إنستغرام.',
  },
};

export function getGalleryText(
  item: { id: string; title: string; category: string; caption: string },
  lang: AppLanguage,
) {
  if (lang === 'en' || !GALLERY_AR[item.id]) return item;
  return { id: item.id, ...GALLERY_AR[item.id] };
}

export function getClinicText(lang: AppLanguage, dynamicHoursLabel?: string | null) {
  if (lang === 'en') {
    return {
      brandShort: 'Viola Clinics',
      fullName: 'Viola Aesthetic & Dental Clinics',
      neighborhood: 'First Settlement 9, New Cairo',
      address: 'First Settlement 9, New Cairo, Egypt',
      hoursLabel: dynamicHoursLabel ?? 'Hours synced from clinic schedule',
      mapTitle: 'Viola Aesthetic & Dental Clinics — First Settlement 9',
    };
  }
  return {
    brandShort: 'عيادات فيولا',
    fullName: 'عيادات فيولا للأسنان والتجميل',
    neighborhood: 'التجمع الأول 9، القاهرة الجديدة',
    address: 'التجمع الأول 9، القاهرة الجديدة، مصر',
    hoursLabel: dynamicHoursLabel ?? 'مواعيد العمل محدثة من جدول العيادة',
    mapTitle: 'عيادات فيولا للأسنان والتجميل — التجمع الأول 9',
  };
}

export function getAppointmentStatusText(
  status: AppointmentStatus,
  lang: AppLanguage,
): string {
  const map: Record<AppointmentStatus, { en: string; ar: string }> = {
    PENDING: { en: 'Pending', ar: 'قيد الانتظار' },
    CONFIRMED: { en: 'Confirmed', ar: 'مؤكد' },
    COMPLETED: { en: 'Completed', ar: 'مكتمل' },
    CANCELLED: { en: 'Cancelled', ar: 'ملغي' },
    NO_SHOW: { en: 'No Show', ar: 'لم يحضر' },
  };
  return map[status]?.[lang] ?? status;
}

export function getReminderStatusText(
  status: ReminderStatus,
  lang: AppLanguage,
): string {
  const map: Record<ReminderStatus, { en: string; ar: string }> = {
    PENDING: { en: 'Scheduled', ar: 'مجدول' },
    SENT: { en: 'Sent', ar: 'تم الإرسال' },
    FAILED: { en: 'Failed', ar: 'تعذر الإرسال' },
    SKIPPED: { en: 'Skipped', ar: 'تم التخطي' },
  };
  return map[status]?.[lang] ?? status;
}

export function getRoleLabel(role: UserRole, lang: AppLanguage): string {
  const map: Record<UserRole, { en: string; ar: string }> = {
    PATIENT: { en: 'Patient', ar: 'مريض' },
    DOCTOR: { en: 'Doctor', ar: 'طبيب' },
    RECEPTION: { en: 'Reception', ar: 'الاستقبال' },
    ADMIN: { en: 'Admin', ar: 'الإدارة' },
  };
  return map[role]?.[lang] ?? role;
}

export function translateServiceError(msg: string, lang: AppLanguage): string {
  const backendUnavailableRegex =
    /Unable to reach the Viola Clinics backend API|Clinic backend server is currently offline/i;
  if (backendUnavailableRegex.test(msg)) {
    return lang === 'ar'
      ? 'تعذر الاتصال بخادم العيادة حالياً. يُرجى التأكد من تشغيل الخادم والمحاولة مرة أخرى.'
      : 'Unable to connect to the clinic server right now. Start or connect the backend API server and retry.';
  }

  if (lang === 'en') return msg;
  const exactMap: Record<string, string> = {
    'Email or password is incorrect.': 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    'An account with this email already exists.': 'يوجد حساب مسجل بهذا البريد الإلكتروني بالفعل.',
    'Enter a valid mobile number.': 'أدخل رقم هاتف محمول صحيح.',
    'Enter a valid Egyptian mobile number, for example 011 3382 9940 or +201133829940.':
      'أدخل رقم هاتف مصري صحيح (مثال: 01133829940 أو +201133829940).',
    'A valid phone number is required for WhatsApp reminders.':
      'يلزم رقم هاتف صحيح لتفعيل تذكيرات واتساب.',
    'Choose a time in the future.': 'اختر وقتاً في المستقبل.',
    'That slot is no longer available. Please choose another time.':
      'هذا الموعد لم يعد متاحاً. يُرجى اختيار وقت آخر.',
    'That time was just taken. Please pick another slot.':
      'تم حجز هذا الموعد للتو. يُرجى اختيار موعد آخر.',
    'Only a pending or confirmed appointment can be cancelled.':
      'يمكن إلغاء المواعيد قيد الانتظار أو المؤكدة فقط.',
    'This appointment is no longer active.': 'هذا الموعد لم يعد نشطاً.',
    'Please sign in to continue.': 'يُرجى تسجيل الدخول للمتابعة.',
    'The clinic server returned an unexpected response.':
      'أعاد خادم العيادة استجابة غير متوقعة.',
    'Doctor profile not found.': 'لم يتم العثور على ملف الطبيب.',
    'You are not authorized to access this patient record.':
      'غير مصرح لك بالوصول إلى السجل الطبي لهذا المريض.',
    'Doctors may only mark assigned visits Completed or No Show.':
      'يمكن للطبيب فقط تحديد الزيارات المسندة إليه كمكتملة أو لم يحضر.',
    'You do not have access to this resource.': 'ليس لديك صلاحية الوصول إلى هذا المورد.',
    'This area is limited to clinic staff.': 'هذه المساحة مخصصة لطاقم العيادة فقط.',
    'Unknown endpoint.': 'هذا المسار غير متاح حالياً في الخادم الخلفي.',
    'Appointment not found.': 'لم يتم العثور على الموعد المطلوب.',
  };
  return exactMap[msg] ?? msg;
}
