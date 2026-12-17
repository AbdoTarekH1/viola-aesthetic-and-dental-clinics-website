import { CLINIC_INFO } from '../data/clinicSeed';
import { getClinicText, useLanguage } from '../i18n/clinicI18n';
import type { ActivePage } from './Header';

interface FooterProps {
  clinicHoursLabel?: string | null;
  onNavigatePage: (page: ActivePage, sectionId?: string) => void;
}

export function Footer({ clinicHoursLabel, onNavigatePage }: FooterProps) {
  const { lang } = useLanguage();
  const clinicText = getClinicText(lang, clinicHoursLabel);

  const t =
    lang === 'ar'
      ? {
          treatments: 'العلاجات',
          specialists: 'الأطباء',
          book: 'حجز موعد',
          portal: 'بوابة العيادة',
          whatsapp: 'واتساب',
          instagram: 'إنستغرام',
          maps: 'خرائط جوجل',
        }
      : {
          treatments: 'Treatments',
          specialists: 'Specialists',
          book: 'Book Appointment',
          portal: 'Clinic Portal',
          whatsapp: 'WhatsApp',
          instagram: 'Instagram',
          maps: 'Google Maps',
        };

  return (
    <footer className="border-t border-[#E8E2F0] bg-[#FCFBFE] py-10">
      <div className="mx-auto max-w-[1240px] px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="font-display text-xl font-semibold text-[#28143A]">
            {clinicText.fullName}
          </div>
          <p className="mt-1 text-xs text-[#6B617A] tabular-nums">
            {clinicText.neighborhood} · {clinicText.hoursLabel} ·{' '}
            <span dir="ltr">{CLINIC_INFO.whatsappNumber}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5B5268]">
          <button
            type="button"
            onClick={() => onNavigatePage('public', 'treatments')}
            className="hover:text-[#4C2A6A] cursor-pointer"
          >
            {t.treatments}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('public', 'specialists')}
            className="hover:text-[#4C2A6A] cursor-pointer"
          >
            {t.specialists}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('public', 'book')}
            className="hover:text-[#4C2A6A] cursor-pointer"
          >
            {t.book}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('portal')}
            className="hover:text-[#4C2A6A] cursor-pointer"
          >
            {t.portal}
          </button>
          <a
            href={CLINIC_INFO.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#4C2A6A]"
          >
            {t.whatsapp}
          </a>
          <a
            href={CLINIC_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#4C2A6A]"
          >
            {t.instagram}
          </a>
          <a
            href={CLINIC_INFO.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#4C2A6A]"
          >
            {t.maps}
          </a>
        </div>
      </div>
    </footer>
  );
}

