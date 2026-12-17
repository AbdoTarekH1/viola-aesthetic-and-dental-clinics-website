import { ExternalLink, Instagram, MapPin, MessageCircle, Phone } from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicSeed';
import { getClinicText, useLanguage } from '../i18n/clinicI18n';

interface LocationSectionProps {
  clinicHoursLabel?: string | null;
}

export function LocationSection({ clinicHoursLabel }: LocationSectionProps) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const clinic = getClinicText(lang, clinicHoursLabel);

  return (
    <section id="location" className="py-16 lg:py-20 bg-[#F7F4FA]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#E3DBE9] bg-white p-7">
            <div>
              <p className="text-sm font-medium text-[#5D3780]">
                {isAr ? '04. موقع العيادة وقنوات التواصل' : '04. Clinic Location & Channels'}
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#1E142A]">
                {isAr
                  ? 'زوروا عيادات فيولا في القاهرة الجديدة.'
                  : 'Visit Viola Clinics in New Cairo.'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4D4559]">
                {isAr
                  ? 'تقع العيادة في التجمع الأول 9، القاهرة الجديدة. استخدم الخريطة للاتجاهات، أو تواصل مع العيادة هاتفياً أو عبر واتساب.'
                  : 'The clinic is in First Settlement 9, New Cairo. Use the map for directions, or contact the clinic by phone or WhatsApp.'}
              </p>

              <dl className="mt-6 space-y-4 text-sm border-t border-[#F0ECF5] pt-5">
                <div>
                  <dt className="text-xs font-medium text-[#847994]">
                    {isAr ? 'العنوان' : 'Address'}
                  </dt>
                  <dd className="mt-0.5 text-[#1E142A]">{clinic.address}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#847994]">
                    {isAr ? 'ساعات العمل' : 'Clinic Hours'}
                  </dt>
                  <dd className="mt-0.5 text-[#1E142A] tabular-nums">{clinic.hoursLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-[#847994]">
                    {isAr ? 'مكتب الاستقبال وواتساب' : 'Reception & WhatsApp Desk'}
                  </dt>
                  <dd
                    dir="ltr"
                    className="mt-0.5 font-mono text-[#1E142A] tabular-nums w-fit"
                  >
                    {CLINIC_INFO.whatsappNumber}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-8 pt-5 border-t border-[#F0ECF5] flex flex-wrap items-center gap-3">
              <a
                href={CLINIC_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#4C2A6A] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#3B1F54] transition-colors whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5" />
                {isAr ? 'افتح في خرائط جوجل' : 'Open in Google Maps'}
                <ExternalLink className="h-3 w-3" />
              </a>

              <a
                href={CLINIC_INFO.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#4C2A6A]" />
                {isAr ? 'واتساب العيادة' : 'WhatsApp Clinic'}
                <ExternalLink className="h-3 w-3" />
              </a>

              <a
                href={CLINIC_INFO.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap"
              >
                <Instagram className="h-3.5 w-3.5 text-[#4C2A6A]" />
                <span dir="ltr">{CLINIC_INFO.instagramHandle}</span>
              </a>

              <a
                href={CLINIC_INFO.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-medium text-[#28143A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap"
              >
                {isAr ? 'صفحة فيسبوك' : 'Facebook Page'}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[#E3DBE9] bg-white overflow-hidden flex flex-col">
            <div className="flex items-center justify-between gap-2 px-6 py-4 border-b border-[#EFEAF5] bg-[#FCFBFE]">
              <div className="flex items-center gap-2 text-sm font-medium text-[#1E142A]">
                <MapPin className="h-4 w-4 text-[#4C2A6A] shrink-0" />
                <span>{clinic.mapTitle}</span>
              </div>
              <span dir="ltr" className="font-mono text-xs text-[#6B617A] tabular-nums shrink-0">
                {CLINIC_INFO.coordinates}
              </span>
            </div>

            <div className="relative flex-1 min-h-[300px] bg-[#EFEAF5]">
              <iframe
                title={clinic.mapTitle}
                src="https://maps.google.com/maps?q=30.0451812,31.4673419&z=16&output=embed"
                className="h-full w-full min-h-[300px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>

            <div className="px-6 py-3.5 border-t border-[#EFEAF5] bg-[#FCFBFE] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B5268]">
              <span>
                {isAr ? 'الاتجاهات عبر خرائط جوجل' : 'Directions via Google Maps'}
              </span>
              <span
                dir="ltr"
                className="inline-flex items-center gap-1.5 font-mono tabular-nums"
              >
                <Phone className="h-3.5 w-3.5 text-[#4C2A6A]" />
                {CLINIC_INFO.phoneDisplay}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
