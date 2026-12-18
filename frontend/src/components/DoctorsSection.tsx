import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getCategoryLabel,
  getDoctorText,
  getServiceText,
  translateServiceError,
  useLanguage,
} from '../i18n/clinicI18n';
import type { DoctorProfile, ServiceCategory, TreatmentService } from '../types/clinic';

interface DoctorsSectionProps {
  doctors: DoctorProfile[];
  services: TreatmentService[];
  mode?: 'preview' | 'full';
  loading?: boolean;
  error?: string | null;
  offline?: boolean;
  onRetry?: () => void;
  onBookWithDoctor: (doctorId: string, defaultServiceId?: string) => void;
  onViewAllDoctors?: () => void;
  onBackHome?: () => void;
}

function getDoctorInitials(name: string): string {
  const clean = name
    .replace(/^Dr\.?\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (clean.length === 0) return 'DR';
  if (clean.length === 1) return clean[0].slice(0, 2).toUpperCase();
  return `${clean[0][0]}${clean[clean.length - 1][0]}`.toUpperCase();
}

const TONE_GRADIENTS = [
  'from-[#334155] to-[#1E293B]',
  'from-[#4C2A6A] to-[#2B173D]',
  'from-[#52485E] to-[#2D2636]',
];

const CATEGORIES: Array<'ALL' | ServiceCategory> = [
  'ALL',
  'DENTAL',
  'ORTHODONTICS',
  'AESTHETICS',
];

export function DoctorsSection({
  doctors,
  services,
  mode = 'full',
  loading = false,
  error = null,
  offline = false,
  onRetry,
  onBookWithDoctor,
  onViewAllDoctors,
  onBackHome,
}: DoctorsSectionProps) {
  const { lang, isRtl } = useLanguage();
  const isPreview = mode === 'preview';
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ServiceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const t =
    lang === 'ar'
      ? {
          eyebrow: '02. الأطباء المختصون',
          heading: 'تعرّف على أطباء الأسنان والتجميل في العيادة.',
          lead: isPreview
            ? 'نظرة سريعة على الأطباء والتخصصات — افتح صفحة الأطباء للمزيد من التفاصيل.'
            : 'اطلع على تخصصات الأطباء وأيام العمل والعلاجات المتاحة قبل اختيار الموعد المناسب.',
          scheduleLabel: 'المواعيد:',
          focusLabel: 'التركيز:',
          treatmentsLabel: 'العلاجات:',
          loadingText: 'جاري تحميل قائمة الأطباء من الخادم...',
          emptyText: 'لا يوجد أطباء متاحون حالياً.',
          retryBtn: 'إعادة المحاولة',
          bookBtn: isPreview ? 'احجز' : 'عرض الجدول والحجز',
          viewAllBtn:
            doctors.length > 0
              ? `عرض جميع الأطباء (${doctors.length})`
              : 'فتح صفحة جميع الأطباء',
          backHome: 'العودة للرئيسية',
          searchPlaceholder: 'ابحث عن اسم الطبيب أو التخصص...',
          noMatch: 'لا يوجد أطباء يطابقون خيارات البحث الحالية.',
          resetBtn: 'إعادة ضبط الفلتر',
        }
      : {
          eyebrow: '02. Clinical Specialists',
          heading: "Meet the clinic's dental and aesthetic specialists.",
          lead: isPreview
            ? 'Quick overview of the clinic specialists and departments — open the Specialists page for the full list.'
            : 'Inspect specialist focus areas, working days, and supported treatments before choosing a live slot.',
          scheduleLabel: 'Schedule:',
          focusLabel: 'Focus:',
          treatmentsLabel: 'Treatments:',
          loadingText: 'Loading clinic specialists from server...',
          emptyText: 'No specialist profiles are currently returned by the server.',
          retryBtn: 'Retry',
          bookBtn: isPreview ? 'Book' : 'View Schedule & Book',
          viewAllBtn:
            doctors.length > 0
              ? `View All Specialists (${doctors.length})`
              : 'View All Specialists',
          backHome: 'Back to Home',
          searchPlaceholder: 'Search doctor name or specialty...',
          noMatch: 'No specialists match the selected filters.',
          resetBtn: 'Reset Filters',
        };

  const displayedDoctors = useMemo(() => {
    if (isPreview) {
      return doctors.slice(0, 6);
    }
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const doctorServices = services.filter(
        (s) => (doc.serviceIds ?? []).includes(s.id) || (s.doctorIds ?? []).includes(doc.id),
      );
      const categories =
        doc.serviceCategories && doc.serviceCategories.length > 0
          ? doc.serviceCategories
          : Array.from(new Set(doctorServices.map((s) => s.category)));

      const matchesCategory =
        selectedCategory === 'ALL' || categories.includes(selectedCategory);
      const docText = getDoctorText(doc, lang);
      const matchesQuery =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        docText.name.toLowerCase().includes(q) ||
        docText.title.toLowerCase().includes(q) ||
        docText.specialty.toLowerCase().includes(q) ||
        docText.bio.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [doctors, isPreview, lang, searchQuery, selectedCategory, services]);

  return (
    <section
      id="specialists"
      className={`${
        isPreview ? 'py-10 lg:py-16' : 'py-8 lg:py-12 min-h-[75vh]'
      } border-b border-[#E8E2F0] bg-[#F7F4FA]`}
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {!isPreview && onBackHome && (
          <div className="mb-5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4C2A6A] hover:underline underline-offset-4 cursor-pointer"
            >
              <ArrowLeft className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              {t.backHome}
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:gap-6">
          <div className="max-w-2xl">
            <p className="text-xs sm:text-sm font-medium text-[#5D3780]">{t.eyebrow}</p>
            <h2
              className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
              style={{ textWrap: 'balance' }}
            >
              {t.heading}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#4D4559]">{t.lead}</p>
          </div>

          {isPreview ? (
            onViewAllDoctors && (
              <button
                type="button"
                onClick={onViewAllDoctors}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white hover:border-[#4C2A6A] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
              >
                <span>{t.viewAllBtn}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            )
          ) : (
            <div className="w-full lg:w-80">
              <div className="relative">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B617A]" />
                <input
                  type="search"
                  aria-label={t.searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-lg border border-[#DCD3E6] bg-white ps-10 pe-4 py-2.5 text-sm text-[#1E142A] placeholder:text-[#847994] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                />
              </div>
            </div>
          )}
        </div>

        {!isPreview && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-[#E3DBE9] pb-4">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#4C2A6A] text-white'
                      : 'bg-white text-[#4A3F57] border border-[#E3DBE9] hover:bg-[#EFE8F6]'
                  }`}
                >
                  {getCategoryLabel(cat, lang)}
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="mt-6 rounded-xl border border-[#E3DBE9] bg-white p-8 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
            <span>{t.loadingText}</span>
          </div>
        ) : offline ? (
          <div className="mt-6 rounded-xl border border-[#E3DBE9] bg-white p-6 text-center text-sm text-[#5B5268]">
            {lang === 'ar'
              ? 'ستظهر ملفات الأطباء وساعات العمل بمجرد الاتصال بخادم العيادة.'
              : 'Specialist profiles and clinic working schedules will appear once connected to the clinic server.'}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#991B1B]"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{translateServiceError(error, lang)}</span>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-white px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.retryBtn}
              </button>
            )}
          </div>
        ) : doctors.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E3DBE9] bg-white p-8 text-center text-sm text-[#5B5268]">
            {t.emptyText}
          </div>
        ) : displayedDoctors.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E3DBE9] bg-white p-8 text-center text-sm text-[#5B5268]">
            <p>{t.noMatch}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
              }}
              className="mt-3 rounded-lg border border-[#D7CEE2] px-4 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F8F5FB] cursor-pointer"
            >
              {t.resetBtn}
            </button>
          </div>
        ) : isPreview ? (
          /* Compact Home Preview Grid */
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
            {displayedDoctors.map((doc) => {
              const doctorServices = services.filter(
                (s) =>
                  (doc.serviceIds ?? []).includes(s.id) ||
                  (s.doctorIds ?? []).includes(doc.id),
              );
              const docText = getDoctorText(doc, lang);
              const categories =
                doc.serviceCategories && doc.serviceCategories.length > 0
                  ? doc.serviceCategories
                  : Array.from(new Set(doctorServices.map((s) => s.category)));
              const primaryCategory = categories[0]
                ? getCategoryLabel(categories[0], lang)
                : doc.specialty;

              return (
                <article
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E3DBE9] bg-white p-4 transition-colors hover:border-[#CBBCE0]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-lg bg-[#4C2A6A] text-white flex items-center justify-center font-display text-sm font-semibold shrink-0">
                      {getDoctorInitials(doc.name)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-semibold text-[#1E142A] truncate">
                        {docText.name}
                      </h3>
                      <p className="text-xs font-medium text-[#5D3780] truncate">
                        {docText.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B617A] truncate">
                        {primaryCategory}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onBookWithDoctor(doc.id, doctorServices[0]?.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3EEF8] px-3 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {t.bookBtn}
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          /* Dedicated Full Doctors Directory Page */
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedDoctors.map((doc, idx) => {
              const doctorServices = services.filter(
                (s) =>
                  (doc.serviceIds ?? []).includes(s.id) ||
                  (s.doctorIds ?? []).includes(doc.id),
              );
              const docText = getDoctorText(doc, lang);
              const toneBg = TONE_GRADIENTS[idx % TONE_GRADIENTS.length];
              const categories =
                doc.serviceCategories && doc.serviceCategories.length > 0
                  ? doc.serviceCategories
                  : Array.from(new Set(doctorServices.map((s) => s.category)));
              const categoryBadges = categories
                .map((cat) => getCategoryLabel(cat, lang))
                .join(' · ');

              return (
                <article
                  key={doc.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E3DBE9] bg-white overflow-hidden"
                >
                  <div>
                    <div
                      className={`relative h-32 bg-gradient-to-br ${toneBg} flex flex-col justify-between p-5 text-white`}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#E8DFF2]/90 truncate">
                          {categoryBadges || doc.specialty}
                        </span>
                      </div>
                      <div className="flex items-end justify-between gap-3">
                        <span className="font-display text-4xl font-semibold tracking-tight text-white/95 leading-none">
                          {getDoctorInitials(doc.name)}
                        </span>
                        <span className="text-xs font-medium text-white/85 text-end">
                          {docText.title}
                        </span>
                      </div>
                    </div>

                    <div className="p-5">
                      <h3 className="text-lg font-semibold text-[#1E142A]">
                        {docText.name}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-[#5D3780]">
                        {docText.title}
                      </p>

                      {docText.bio && (
                        <p className="mt-3 text-sm leading-relaxed text-[#4D4559]">
                          {docText.bio}
                        </p>
                      )}

                      <div className="mt-4 pt-3 border-t border-[#F0ECF5] space-y-2 text-xs text-[#5B5268]">
                        {docText.specialty && (
                          <div>
                            <span className="text-[#847994]">{t.focusLabel} </span>
                            <span>{docText.specialty}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-[#847994]">{t.scheduleLabel} </span>
                          <span className="tabular-nums">{docText.scheduleLabel}</span>
                        </div>
                        {doctorServices.length > 0 && (
                          <div>
                            <span className="text-[#847994]">{t.treatmentsLabel} </span>
                            <span>
                              {doctorServices
                                .map((s) => getServiceText(s, lang).name)
                                .join(lang === 'ar' ? '، ' : ', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => onBookWithDoctor(doc.id, doctorServices[0]?.id)}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#D8CFE3] bg-[#FCFBFE] px-4 py-2.5 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white hover:border-[#4C2A6A] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      {t.bookBtn}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
