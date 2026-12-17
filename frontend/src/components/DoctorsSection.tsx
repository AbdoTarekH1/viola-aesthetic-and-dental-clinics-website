import { AlertCircle, Calendar, Loader2, RefreshCw } from 'lucide-react';
import {
  getCategoryLabel,
  getDoctorText,
  translateServiceError,
  useLanguage,
} from '../i18n/clinicI18n';
import type { DoctorProfile, TreatmentService } from '../types/clinic';

interface DoctorsSectionProps {
  doctors: DoctorProfile[];
  services: TreatmentService[];
  loading?: boolean;
  error?: string | null;
  offline?: boolean;
  onRetry?: () => void;
  onBookWithDoctor: (doctorId: string, defaultServiceId?: string) => void;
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

export function DoctorsSection({
  doctors,
  services,
  loading = false,
  error = null,
  offline = false,
  onRetry,
  onBookWithDoctor,
}: DoctorsSectionProps) {
  const { lang } = useLanguage();

  const t =
    lang === 'ar'
      ? {
          eyebrow: '02. الأطباء المختصون',
          heading: 'تعرّف على أطباء الأسنان والتجميل في العيادة.',
          lead: 'اطلع على تخصصات الأطباء وأيام العمل والعلاجات المتاحة قبل اختيار الموعد المناسب.',
          scheduleLabel: 'المواعيد:',
          focusLabel: 'التركيز:',
          loadingText: 'جاري تحميل قائمة الأطباء من الخادم...',
          emptyText: 'لا يوجد أطباء متاحون حالياً.',
          retryBtn: 'إعادة المحاولة',
          bookBtn: 'عرض الجدول والحجز',
        }
      : {
          eyebrow: '02. Clinical Specialists',
          heading: "Meet the clinic's dental and aesthetic specialists.",
          lead: 'Inspect specialist focus areas, working days, and supported treatments before choosing a live slot.',
          scheduleLabel: 'Schedule:',
          focusLabel: 'Focus:',
          loadingText: 'Loading clinic specialists from server...',
          emptyText: 'No specialist profiles are currently returned by the server.',
          retryBtn: 'Retry',
          bookBtn: 'View Schedule & Book',
        };

  return (
    <section id="specialists" className="py-16 lg:py-20 border-b border-[#E8E2F0] bg-[#F7F4FA]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#5D3780]">{t.eyebrow}</p>
          <h2
            className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
            style={{ textWrap: 'balance' }}
          >
            {t.heading}
          </h2>
          <p className="mt-3 text-base text-[#4D4559]">{t.lead}</p>
        </div>

        {loading ? (
          <div className="mt-10 rounded-xl border border-[#E3DBE9] bg-white p-10 flex items-center justify-center gap-3 text-sm text-[#5B5268]">
            <Loader2 className="h-4 w-4 animate-spin text-[#4C2A6A]" />
            <span>{t.loadingText}</span>
          </div>
        ) : offline ? (
          <div className="mt-10 rounded-xl border border-[#E3DBE9] bg-white p-8 text-center text-sm text-[#5B5268]">
            {lang === 'ar'
              ? 'ستظهر ملفات الأطباء وساعات العمل بمجرد الاتصال بخادم العيادة.'
              : 'Specialist profiles and clinic working schedules will appear once connected to the clinic server.'}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="mt-10 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-[#991B1B]"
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
          <div className="mt-10 rounded-xl border border-[#E3DBE9] bg-white p-10 text-center text-sm text-[#5B5268]">
            {t.emptyText}
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doc, idx) => {
              const doctorServices = services.filter(
                (s) => (doc.serviceIds ?? []).includes(s.id) || (s.doctorIds ?? []).includes(doc.id),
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
                      className={`relative h-36 bg-gradient-to-br ${toneBg} flex flex-col justify-between p-5 text-white`}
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

                      <div className="mt-4 pt-3 border-t border-[#F0ECF5] space-y-1.5 text-xs text-[#5B5268]">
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
