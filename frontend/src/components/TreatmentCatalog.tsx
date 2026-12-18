import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getServiceImage } from '../data/clinicMedia';
import {
  getCategoryLabel,
  getDoctorText,
  getServiceText,
  translateServiceError,
  useLanguage,
} from '../i18n/clinicI18n';
import type { DoctorProfile, ServiceCategory, TreatmentService } from '../types/clinic';
import { selectFeaturedTreatments } from '../utils/scheduling';

interface TreatmentCatalogProps {
  services: TreatmentService[];
  doctors: DoctorProfile[];
  mode?: 'preview' | 'full';
  loading?: boolean;
  error?: string | null;
  offline?: boolean;
  onRetry?: () => void;
  onSelectTreatment: (serviceId: string, preferredDoctorId?: string) => void;
  onViewAllTreatments?: () => void;
  onBackHome?: () => void;
}

const CATEGORIES: Array<'ALL' | ServiceCategory> = [
  'ALL',
  'DENTAL',
  'ORTHODONTICS',
  'AESTHETICS',
];

export function TreatmentCatalog({
  services,
  doctors,
  mode = 'full',
  loading = false,
  error = null,
  offline = false,
  onRetry,
  onSelectTreatment,
  onViewAllTreatments,
  onBackHome,
}: TreatmentCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ServiceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const { lang, isRtl } = useLanguage();
  const isPreview = mode === 'preview';

  const t =
    lang === 'ar'
      ? {
          eyebrow: '01. دليل العلاجات',
          heading: 'إجراءات متخصصة في طب الأسنان والتجميل الطبي.',
          lead: isPreview
            ? 'مختارات من خدمات العيادة — تصفّح الدليل الكامل في صفحة العلاجات.'
            : 'تصفّح جميع الخدمات العلاجية في عيادات فيولا، وصفِّ حسب التخصص، واحجز مباشرة.',
          searchLabel: 'ابحث عن العلاج',
          searchPlaceholder: 'ابحث عن فينير، تقويم، ليزر...',
          tabAria: 'تصفية العلاجات حسب التخصص الطبي',
          noMatchPrefix: 'لا توجد علاجات تطابق',
          noMatchHint: 'امسح نص البحث أو تصفح تخصصاً آخر.',
          emptyText: 'لا توجد خدمات علاجية متاحة حالياً في قاعدة البيانات.',
          resetBtn: 'إعادة ضبط الفلتر',
          loadingText: 'جاري تحميل دليل العلاجات من الخادم...',
          retryBtn: 'إعادة المحاولة',
          specialistLabel: 'الطبيب المختص:',
          checkAvail: 'تحقق من المواعيد',
          viewAllBtn:
            services.length > 0
              ? `عرض جميع العلاجات (${services.length})`
              : 'فتح صفحة جميع العلاجات',
          backHome: 'العودة للرئيسية',
          showingCount: (shown: number, total: number) =>
            `عرض ${shown} من أصل ${total} خدمة علاجية`,
        }
      : {
          eyebrow: '01. Treatment Catalog',
          heading: 'Specialized dental and aesthetic procedures.',
          lead: isPreview
            ? 'A selection of treatments from the clinic catalog — browse the full directory on the Treatments page.'
            : 'Browse all clinical services offered at Viola Clinics, filter by department, and reserve directly.',
          searchLabel: 'Search treatments',
          searchPlaceholder: 'Search veneers, aligners, laser...',
          tabAria: 'Filter treatments by clinical category',
          noMatchPrefix: 'No treatments match',
          noMatchHint: 'Clear your search filter or browse another specialty category.',
          emptyText: 'No clinical services are currently returned by the server.',
          resetBtn: 'Reset Filters',
          loadingText: 'Loading treatment catalog from server...',
          retryBtn: 'Retry',
          specialistLabel: 'Specialist:',
          checkAvail: 'Check Availability',
          viewAllBtn:
            services.length > 0
              ? `View All Treatments (${services.length})`
              : 'View All Treatments',
          backHome: 'Back to Home',
          showingCount: (shown: number, total: number) =>
            `Showing ${shown} of ${total} treatments`,
        };

  const featuredServices = useMemo(
    () => selectFeaturedTreatments(services, 6),
    [services],
  );

  const displayedServices = useMemo(() => {
    if (isPreview) {
      return featuredServices;
    }
    return services.filter((srv) => {
      const matchesCategory = selectedCategory === 'ALL' || srv.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const localized = getServiceText(srv, lang);
      const matchesSearch =
        !q ||
        srv.nameEn.toLowerCase().includes(q) ||
        srv.nameAr.toLowerCase().includes(q) ||
        (srv.descriptionEn ?? '').toLowerCase().includes(q) ||
        (srv.descriptionAr ?? '').toLowerCase().includes(q) ||
        localized.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [featuredServices, isPreview, lang, searchQuery, selectedCategory, services]);

  return (
    <section
      id="treatments"
      className={`${
        isPreview ? 'py-10 lg:py-16' : 'py-8 lg:py-12 min-h-[75vh]'
      } border-b border-[#E8E2F0] bg-[#FCFBFE]`}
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
            <h1
              className="mt-1.5 font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
              style={{ textWrap: 'balance' }}
            >
              {t.heading}
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#4D4559]">{t.lead}</p>
          </div>

          {isPreview ? (
            onViewAllTreatments && (
              <button
                type="button"
                onClick={onViewAllTreatments}
                className="inline-flex items-center gap-2 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white hover:border-[#4C2A6A] transition-colors whitespace-nowrap shrink-0 self-start lg:self-auto cursor-pointer"
              >
                <span>{t.viewAllBtn}</span>
                <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
              </button>
            )
          ) : (
            <div className="w-full lg:w-80">
              <label htmlFor="treatment-search" className="sr-only">
                {t.searchLabel}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B617A]" />
                <input
                  id="treatment-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-lg border border-[#DCD3E6] bg-white ps-10 pe-4 py-2.5 text-sm text-[#1E142A] placeholder:text-[#847994] focus:border-[#4C2A6A] focus:outline-none focus:ring-2 focus:ring-[#4C2A6A]/15"
                />
              </div>
            </div>
          )}
        </div>

        {/* Full directory filter bar only on the separate Treatments page */}
        {!isPreview && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2F0] pb-4">
            <div
              role="tablist"
              aria-label={t.tabAria}
              className="flex flex-wrap items-center gap-2"
            >
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#4C2A6A] text-white'
                        : 'bg-[#F3EEF8] text-[#4A3F57] hover:bg-[#EAE1F3] hover:text-[#28143A]'
                    }`}
                  >
                    {getCategoryLabel(category, lang)}
                  </button>
                );
              })}
            </div>
            {services.length > 0 && (
              <span className="text-xs text-[#6B617A] tabular-nums">
                {t.showingCount(displayedServices.length, services.length)}
              </span>
            )}
          </div>
        )}

        {/* Loading, Offline, Error, Empty, and Data States */}
        {loading ? (
          <div className="mt-6 rounded-xl border border-[#E6E0EE] bg-white p-8 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
            <span>{t.loadingText}</span>
          </div>
        ) : offline ? (
          <div className="mt-6 rounded-xl border border-[#E6E0EE] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#5B5268]">
            <span>
              {lang === 'ar'
                ? 'ستظهر قائمة العلاجات تلقائياً عند الاتصال بخادم العيادة.'
                : 'Treatment catalog details will load automatically once connected to the clinic server.'}
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-[#FCFBFE] px-4 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F3EEF8] cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.retryBtn}
              </button>
            )}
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
        ) : services.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E6E0EE] bg-white p-8 text-center text-sm text-[#5B5268]">
            {t.emptyText}
          </div>
        ) : displayedServices.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E6E0EE] bg-white p-8 text-center">
            <p className="text-base font-medium text-[#1E142A]">
              {t.noMatchPrefix} “{searchQuery}”.
            </p>
            <p className="mt-1 text-sm text-[#6B617A]">{t.noMatchHint}</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
              }}
              className="mt-4 rounded-lg border border-[#D7CEE2] px-4 py-2 text-sm font-medium text-[#4C2A6A] hover:bg-[#F8F5FB] cursor-pointer"
            >
              {t.resetBtn}
            </button>
          </div>
        ) : (
          <div
            className={`mt-6 grid grid-cols-1 ${
              isPreview ? 'md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5' : 'lg:grid-cols-2 gap-4 sm:gap-6'
            }`}
          >
            {displayedServices.map((srv) => {
              const eligibleDoctors = doctors.filter(
                (d) =>
                  (srv.doctorIds ?? []).includes(d.id) ||
                  (d.serviceIds ?? []).includes(srv.id),
              );
              const imageSrc = getServiceImage(srv.slug, srv.category);
              const srvText = getServiceText(srv, lang);

              return (
                <article
                  key={srv.id}
                  className={`flex flex-row gap-3.5 sm:gap-4 rounded-xl border border-[#E6E0EE] bg-white ${
                    isPreview ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
                  } transition-colors hover:border-[#CBBCE0]`}
                >
                  <div
                    className={`${
                      isPreview
                        ? 'w-20 h-20 sm:w-24 sm:h-24'
                        : 'w-20 h-24 sm:w-36 sm:h-auto sm:aspect-[4/5]'
                    } shrink-0 self-start overflow-hidden rounded-lg border border-[#EFEAF5] bg-white`}
                  >
                    <img
                      src={imageSrc}
                      alt={srvText.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain p-1"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:text-xs text-[#6B617A] tabular-nums">
                        <span className="font-medium text-[#5D3780] truncate">
                          {srvText.category}
                        </span>
                      </div>

                      <h3 className="mt-1 text-sm sm:text-base font-semibold text-[#1E142A] line-clamp-1">
                        {srvText.name}
                      </h3>

                      {srvText.summary && (
                        <p
                          className={`mt-1 text-xs sm:text-sm leading-snug text-[#4D4559] ${
                            isPreview ? 'line-clamp-2' : 'line-clamp-3 sm:line-clamp-none'
                          }`}
                        >
                          {srvText.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#F0ECF5] flex flex-wrap items-center justify-between gap-2">
                      {!isPreview && (
                        <div className="text-[11px] sm:text-xs text-[#5B5268] truncate max-w-[190px] sm:max-w-xs">
                          <span className="text-[#847994]">{t.specialistLabel} </span>
                          {eligibleDoctors.length > 0
                            ? eligibleDoctors
                                .map((d) => getDoctorText(d, lang).name)
                                .join(lang === 'ar' ? '، ' : ', ')
                            : '—'}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectTreatment(srv.id, eligibleDoctors[0]?.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3EEF8] px-3 py-1.5 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ms-auto"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        {t.checkAvail}
                      </button>
                    </div>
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
