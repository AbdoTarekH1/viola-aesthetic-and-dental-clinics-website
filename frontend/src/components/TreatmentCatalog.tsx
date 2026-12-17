import { CalendarPlus, Loader2, RefreshCw, Search } from 'lucide-react';
import { useState } from 'react';
import { getServiceImage } from '../data/clinicMedia';
import {
  getCategoryLabel,
  getDoctorText,
  getServiceText,
  useLanguage,
} from '../i18n/clinicI18n';
import type { DoctorProfile, ServiceCategory, TreatmentService } from '../types/clinic';

interface TreatmentCatalogProps {
  services: TreatmentService[];
  doctors: DoctorProfile[];
  loading?: boolean;
  offline?: boolean;
  onRetry?: () => void;
  onSelectTreatment: (serviceId: string, preferredDoctorId?: string) => void;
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
  loading = false,
  offline = false,
  onRetry,
  onSelectTreatment,
}: TreatmentCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | ServiceCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const { lang } = useLanguage();

  const t =
    lang === 'ar'
      ? {
          eyebrow: '01. دليل العلاجات',
          heading: 'إجراءات متخصصة في طب الأسنان والتجميل الطبي.',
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
        }
      : {
          eyebrow: '01. Treatment Catalog',
          heading: 'Specialized dental and aesthetic procedures.',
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
        };

  const filtered = services.filter((srv) => {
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

  return (
    <section id="treatments" className="py-16 lg:py-20 border-b border-[#E8E2F0] bg-[#FCFBFE]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-[#5D3780]">{t.eyebrow}</p>
            <h2
              className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
              style={{ textWrap: 'balance' }}
            >
              {t.heading}
            </h2>
          </div>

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
        </div>

        {/* Category Segmented Filter Bar */}
        <div
          role="tablist"
          aria-label={t.tabAria}
          className="mt-8 flex flex-wrap items-center gap-2 border-b border-[#E8E2F0] pb-4"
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
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

        {/* Loading, Error, Offline, Empty, and Data States */}
        {loading ? (
          <div className="mt-10 rounded-xl border border-[#E6E0EE] bg-white p-10 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
            <span>{t.loadingText}</span>
          </div>
        ) : offline ? (
          <div className="mt-10 rounded-xl border border-[#E6E0EE] bg-white p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#5B5268]">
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
        ) : services.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E6E0EE] bg-white p-10 text-center text-sm text-[#5B5268]">
            {t.emptyText}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 rounded-xl border border-[#E6E0EE] bg-white p-10 text-center">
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
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((srv) => {
              const eligibleDoctors = doctors.filter((d) =>
                (srv.doctorIds ?? []).includes(d.id) || (d.serviceIds ?? []).includes(srv.id),
              );
              const imageSrc = getServiceImage(srv.slug, srv.category);
              const srvText = getServiceText(srv, lang);

              return (
                <article
                  key={srv.id}
                  className="flex flex-col sm:flex-row gap-5 rounded-xl border border-[#E6E0EE] bg-white p-5 transition-colors hover:border-[#CBBCE0]"
                >
                  <div className="w-full sm:w-44 sm:self-start aspect-[4/5] shrink-0 overflow-hidden rounded-lg border border-[#EFEAF5] bg-white">
                    <img
                      src={imageSrc}
                      alt={srvText.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain p-1"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B617A] tabular-nums">
                        <span className="font-medium text-[#5D3780]">{srvText.category}</span>
                      </div>

                      <h3 className="mt-2 text-lg font-semibold text-[#1E142A]">
                        {srvText.name}
                      </h3>

                      {srvText.summary && (
                        <p className="mt-2 text-sm leading-relaxed text-[#4D4559]">
                          {srvText.summary}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-[#F0ECF5] flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#5B5268] truncate">
                        <span className="text-[#847994]">{t.specialistLabel} </span>
                        {eligibleDoctors.length > 0
                          ? eligibleDoctors
                              .map((d) => getDoctorText(d, lang).name)
                              .join(lang === 'ar' ? '، ' : ', ')
                          : '—'}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectTreatment(srv.id, eligibleDoctors[0]?.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3EEF8] px-3.5 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
