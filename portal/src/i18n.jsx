import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const COPY = {
  en: {
    'brand.sub': 'Aesthetic & Dental Clinics',
    'nav.back': 'Main site',
    'nav.book': 'Book',
    'nav.appointments': 'My appointments',
    'nav.signout': 'Sign out',
    'nav.lang': 'العربية',

    'auth.signIn': 'Sign in',
    'auth.signInLede': 'Your appointments, in one place.',
    'auth.register': 'Create an account',
    'auth.registerLede': 'So the clinic knows who is coming.',
    'auth.fullName': 'Full name',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.phone': 'Mobile number',
    'auth.phoneHint': 'For the reminder, and for reception. Optional now.',
    'auth.toRegister': 'New here? Create an account',
    'auth.toSignIn': 'Already registered? Sign in',
    'auth.submitIn': 'Sign in',
    'auth.submitUp': 'Create account',
    'auth.working': 'One moment…',

    'book.title': 'Book a visit',
    'book.lede': 'Four steps. Reception confirms the slot.',
    'book.step1': 'Treatment',
    'book.step2': 'Doctor',
    'book.step3': 'Time',
    'book.step4': 'Confirm',
    'book.catAll': 'All',
    'book.catDental': 'Dental',
    'book.catOrtho': 'Orthodontics',
    'book.catAesthetic': 'Aesthetic',
    'book.chooseService': 'What do you need?',
    'book.chooseDoctor': 'Who would you like to see?',
    'book.chooseTime': 'When suits you?',
    'book.duration': '{{n}} min',
    'book.loading': 'Loading…',
    'book.noDoctors': 'No doctor lists this treatment yet. Reception can help.',
    'book.noSlots': 'Nothing free on that day. Try another.',
    'book.closedDay': 'The clinic is closed on Fridays.',
    'book.pickDay': 'Choose a day',
    'book.phone': 'Mobile number',
    'book.phoneHint': 'Egyptian mobile, for example 011 152 999 25.',
    'book.reminder': 'Send a WhatsApp reminder the day before',
    'book.reminderHint': 'One message, 24 hours ahead. Nothing else.',
    'book.summary': 'Your booking',
    'book.summaryService': 'Treatment',
    'book.summaryDoctor': 'Doctor',
    'book.summaryWhen': 'When',
    'book.confirm': 'Confirm booking',
    'book.confirming': 'Booking…',
    'book.back': 'Back',
    'book.continue': 'Continue',
    'book.required': 'Choose one to continue.',

    'done.title': 'You are booked.',
    'done.lede': 'Reception will confirm it during clinic hours.',
    'done.reference': 'Reference',
    'done.mine': 'See my appointments',
    'done.another': 'Book another',

    'mine.title': 'My appointments',
    'mine.lede': 'Upcoming and past, newest first.',
    'mine.empty': 'No appointments yet.',
    'mine.emptyCta': 'Book a visit',
    'mine.cancel': 'Cancel',
    'mine.cancelAsk': 'Cancel this appointment?',
    'mine.cancelYes': 'Yes, cancel',
    'mine.cancelKeep': 'Keep it',
    'mine.reminder': 'WhatsApp reminder',
    'mine.reminderOn': 'On',
    'mine.reminderOff': 'Off',
    'mine.reminderBlocked': 'Only for pending or confirmed visits.',
    'mine.cancelled': 'Cancelled',
    'mine.with': 'with',
    'mine.at': 'at',

    'status.PENDING': 'Pending confirmation',
    'status.CONFIRMED': 'Confirmed',
    'status.CANCELLED': 'Cancelled',
    'status.COMPLETED': 'Completed',
    'status.NO_SHOW': 'No show',

    'common.error': 'That did not go through.',
    'common.retry': 'Try again',
    'common.signInFirst': 'Sign in to book.',
  },
  ar: {
    'brand.sub': 'عيادات التجميل والأسنان',
    'nav.back': 'الموقع',
    'nav.book': 'احجز',
    'nav.appointments': 'مواعيدي',
    'nav.signout': 'خروج',
    'nav.lang': 'English',

    'auth.signIn': 'تسجيل الدخول',
    'auth.signInLede': 'مواعيدك في مكان واحد.',
    'auth.register': 'إنشاء حساب',
    'auth.registerLede': 'حتى تعرف العيادة من سيأتي.',
    'auth.fullName': 'الاسم الكامل',
    'auth.email': 'البريد الإلكتروني',
    'auth.password': 'كلمة المرور',
    'auth.phone': 'رقم الموبايل',
    'auth.phoneHint': 'للتذكير والاستقبال. اختياري الآن.',
    'auth.toRegister': 'أول مرة؟ أنشئ حسابًا',
    'auth.toSignIn': 'لديك حساب؟ سجّل الدخول',
    'auth.submitIn': 'دخول',
    'auth.submitUp': 'إنشاء الحساب',
    'auth.working': 'لحظة…',

    'book.title': 'احجز زيارة',
    'book.lede': 'أربع خطوات. والاستقبال يؤكد الميعاد.',
    'book.step1': 'العلاج',
    'book.step2': 'الطبيب',
    'book.step3': 'الميعاد',
    'book.step4': 'التأكيد',
    'book.catAll': 'الكل',
    'book.catDental': 'الأسنان',
    'book.catOrtho': 'التقويم',
    'book.catAesthetic': 'التجميل',
    'book.chooseService': 'ما الذي تحتاجه؟',
    'book.chooseDoctor': 'من تريد أن تقابل؟',
    'book.chooseTime': 'متى يناسبك؟',
    'book.duration': '{{n}} دقيقة',
    'book.loading': 'جارٍ التحميل…',
    'book.noDoctors': 'لا يوجد طبيب لهذا العلاج بعد. الاستقبال يساعدك.',
    'book.noSlots': 'لا يوجد متاح في هذا اليوم. جرّب يومًا آخر.',
    'book.closedDay': 'العيادة مغلقة يوم الجمعة.',
    'book.pickDay': 'اختر يومًا',
    'book.phone': 'رقم الموبايل',
    'book.phoneHint': 'موبايل مصري، مثال 011 152 999 25.',
    'book.reminder': 'أرسل تذكيرًا على واتساب قبل اليوم',
    'book.reminderHint': 'رسالة واحدة قبل 24 ساعة. لا شيء غيرها.',
    'book.summary': 'حجزك',
    'book.summaryService': 'العلاج',
    'book.summaryDoctor': 'الطبيب',
    'book.summaryWhen': 'الميعاد',
    'book.confirm': 'تأكيد الحجز',
    'book.confirming': 'جارٍ الحجز…',
    'book.back': 'رجوع',
    'book.continue': 'متابعة',
    'book.required': 'اختر واحدًا للمتابعة.',

    'done.title': 'تم الحجز.',
    'done.lede': 'سيؤكده الاستقبال في مواعيد العمل.',
    'done.reference': 'رقم الحجز',
    'done.mine': 'مواعيدي',
    'done.another': 'احجز موعدًا آخر',

    'mine.title': 'مواعيدي',
    'mine.lede': 'القادمة والسابقة، الأحدث أولًا.',
    'mine.empty': 'لا توجد مواعيد بعد.',
    'mine.emptyCta': 'احجز زيارة',
    'mine.cancel': 'إلغاء',
    'mine.cancelAsk': 'تلغي هذا الموعد؟',
    'mine.cancelYes': 'نعم، ألغِ',
    'mine.cancelKeep': 'احتفظ به',
    'mine.reminder': 'تذكير واتساب',
    'mine.reminderOn': 'مفعّل',
    'mine.reminderOff': 'متوقف',
    'mine.reminderBlocked': 'للمواعيد المنتظرة أو المؤكدة فقط.',
    'mine.cancelled': 'ملغى',
    'mine.with': 'مع',
    'mine.at': 'الساعة',

    'status.PENDING': 'بانتظار التأكيد',
    'status.CONFIRMED': 'مؤكد',
    'status.CANCELLED': 'ملغى',
    'status.COMPLETED': 'تم',
    'status.NO_SHOW': 'لم يحضر',

    'common.error': 'لم يتم الأمر.',
    'common.retry': 'حاول مرة أخرى',
    'common.signInFirst': 'سجّل الدخول للحجز.',
  },
};

const STORAGE_KEY = 'viola.portal.lang';

const LangContext = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (saved === 'en' || saved === 'ar') return saved;
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_KEY, lang);
  }, [lang]);

  const setLang = useCallback((next) => setLangState(next), []);

  const value = useMemo(() => {
    const table = COPY[lang];
    const t = (key, vars) => {
      let text = table[key] ?? COPY.en[key] ?? key;
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) {
          text = text.replaceAll(`{{${name}}}`, String(replacement));
        }
      }
      return text;
    };
    return { lang, setLang, t, toggle: () => setLangState(lang === 'ar' ? 'en' : 'ar') };
  }, [lang, setLang]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const context = useContext(LangContext);
  if (!context) throw new Error('useLang must be used inside LangProvider');
  return context;
}

/** Service and doctor names arrive in both languages; pick the current one. */
export function useLocalised() {
  const { lang } = useLang();
  return {
    service: (service) => (lang === 'ar' ? service.nameAr || service.nameEn : service.nameEn),
    doctorFocus: (doctor) => (lang === 'ar' ? doctor.focusAr || doctor.focusEn : doctor.focusEn),
    doctorTitle: (doctor) => doctor.title,
  };
}
