import { ArrowRight, CalendarCheck, MapPin, MessageCircle } from 'lucide-react';
import { CLINIC_BRAND_MEDIA } from '../data/clinicMedia';
import { CLINIC_INFO } from '../data/clinicSeed';
import { getClinicText, useLanguage } from '../i18n/clinicI18n';

interface HeroSectionProps {
  clinicHoursLabel?: string | null;
  serviceCount?: number;
  onStartBooking: () => void;
  onExploreTreatments: () => void;
  onOpenPortal: () => void;
}

export function HeroSection({
  clinicHoursLabel,
  serviceCount,
  onStartBooking,
  onExploreTreatments,
  onOpenPortal,
}: HeroSectionProps) {
  const { lang, isRtl } = useLanguage();
  const clinicText = getClinicText(lang, clinicHoursLabel);

  const treatmentsStatValue =
    typeof serviceCount === 'number' && serviceCount > 0
      ? lang === 'ar'
        ? `${serviceCount} علاجاً`
        : `${serviceCount} Treatments`
      : lang === 'ar'
        ? 'الأسنان والتجميل'
        : 'Dental & Aesthetics';

  const t =
    lang === 'ar'
      ? {
          h1: 'دقة طب الأسنان وتجميل الوجه، بمواعيد مصممة حولك.',
          lead: `استكشف خدمات الأسنان والتقويم والزراعة والتجميل في ${clinicText.fullName}. تحقق من مواعيد الأطباء المتاحة، احجز زيارتك، وأدر تفضيلات مواعيدك عبر منصة عيادة موحدة.`,
          ctaBook: 'تحقق من المواعيد المتاحة',
          ctaBrowse: 'تصفح العلاجات',
          ctaPortal: 'بوابة المرضى والطاقم',
          waPrefix: 'واتساب',
          stats: [
            {
              label: 'التخصصات السريرية',
              value: treatmentsStatValue,
              sub: 'الأسنان والتقويم والليزر',
            },
            {
              label: 'جدولة ديناميكية',
              value: 'مواعيد حية مباشرة',
              sub: 'تُحسب من ساعات العيادة وشفتات الطبيب',
            },
            {
              label: 'تذكيرات الزيارة',
              value: 'تذكيرات اختيارية',
              sub: 'مجدولة قبل الموعد بـ 24 ساعة دون تفاصيل طبية',
            },
            {
              label: 'السجلات الطبية',
              value: 'سجل طبي للأطباء فقط',
              sub: 'عزل تام للصلاحيات وحماية التاريخ المرضي',
            },
          ],
        }
      : {
          h1: 'Dental precision and facial aesthetics, scheduled around you.',
          lead: `Explore dental, orthodontic, implant and aesthetic care at ${clinicText.fullName}. Check specialist availability, reserve your visit, and manage your appointment preferences from one connected clinic platform.`,
          ctaBook: 'Check Live Availability',
          ctaBrowse: 'Browse Treatments',
          ctaPortal: 'Staff & Patient Portal',
          waPrefix: 'WhatsApp',
          stats: [
            {
              label: 'Clinical Disciplines',
              value: treatmentsStatValue,
              sub: 'Dental, orthodontic & aesthetic care',
            },
            {
              label: 'Dynamic Scheduling',
              value: 'Live Server Slots',
              sub: 'Calculated from clinic hours & doctor shifts',
            },
            {
              label: 'Visit Reminders',
              value: 'Opt-In Reminders',
              sub: 'Scheduled 24h before the visit, no clinical details',
            },
            {
              label: 'Clinical Records',
              value: 'Doctor-Only EMR',
              sub: 'Role-isolated patient treatment timelines',
            },
          ],
        };

  return (
    <section id="top" className="border-b border-[#E8E2F0] bg-[#FCFBFE]">
      <div className="mx-auto max-w-[1240px] px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Editorial Value Proposition */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-[#5D3780] tabular-nums">
                {clinicText.neighborhood} · {clinicText.hoursLabel}
              </p>

              <h1
                className="mt-4 font-display font-semibold tracking-tight text-[#1E142A] leading-[1.1]"
                style={{
                  fontSize: 'clamp(2.2rem, 4vw, 3.7rem)',
                  textWrap: 'balance',
                }}
              >
                {t.h1}
              </h1>

              <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[#4D4559]">
                {t.lead}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartBooking}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#4C2A6A] px-6 py-3 text-sm font-medium text-white hover:bg-[#3B1F54] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {t.ctaBook}
                </button>
                <button
                  type="button"
                  onClick={onExploreTreatments}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-5 py-3 text-sm font-medium text-[#28143A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.ctaBrowse}
                  <ArrowRight className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-sm font-medium text-[#4C2A6A] hover:underline underline-offset-4 px-2 py-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.ctaPortal}
                </button>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E8E2F0] flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-[#4D4559]">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#4C2A6A]" />
                {clinicText.address}
              </span>
              <a
                href={CLINIC_INFO.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 tabular-nums hover:text-[#4C2A6A] transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-[#4C2A6A]" />
                <span>{t.waPrefix}</span>
                <span aria-hidden="true">·</span>
                <span dir="ltr">{CLINIC_INFO.whatsappNumber}</span>
              </a>
            </div>
          </div>

          {/* Right: Real Clinic Instagram Showcase */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="grid grid-cols-12 gap-4 items-end">
              <div className="col-span-8 overflow-hidden rounded-xl border border-[#E2DAE9] bg-white">
                <div className="aspect-[4/5] w-full overflow-hidden bg-[#F3EEF8]">
                  <img
                    src={CLINIC_BRAND_MEDIA.heroPrimary}
                    alt={
                      lang === 'ar'
                        ? 'من منشورات عيادات فيولا على إنستغرام'
                        : "From Viola Clinics' Instagram posts"
                    }
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="col-span-4 flex flex-col gap-4">
                <div className="overflow-hidden rounded-xl border border-[#E2DAE9] bg-[#5D4294]">
                  <div className="aspect-square w-full overflow-hidden">
                    <img
                      src={CLINIC_BRAND_MEDIA.logoSquare}
                      alt={
                        lang === 'ar'
                          ? 'شعار عيادات فيولا الرسمي'
                          : 'Viola Clinics official brand emblem'
                      }
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-[#E2DAE9] bg-white">
                  <div className="aspect-[4/5] w-full overflow-hidden bg-[#F8F5FB]">
                    <img
                      src={CLINIC_BRAND_MEDIA.heroSecondary}
                      alt={
                        lang === 'ar'
                          ? 'من منشورات عيادات فيولا على إنستغرام'
                          : "From Viola Clinics' Instagram posts"
                      }
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Clinic Overview Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-[#E6E0EE] rounded-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E6E0EE]">
          {t.stats.map((stat) => (
            <div key={stat.label} className="p-5">
              <div className="text-xs font-medium text-[#6B617A]">{stat.label}</div>
              <div className="mt-1.5 text-xl font-semibold text-[#1E142A] tabular-nums">
                {stat.value}
              </div>
              <div className="mt-1 text-xs text-[#5B5268]">{stat.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

