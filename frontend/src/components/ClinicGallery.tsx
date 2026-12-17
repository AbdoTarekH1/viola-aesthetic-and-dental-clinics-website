import { ExternalLink, Instagram } from 'lucide-react';
import { CLINIC_GALLERY_ITEMS } from '../data/clinicMedia';
import { CLINIC_INFO } from '../data/clinicSeed';
import { getGalleryText, useLanguage } from '../i18n/clinicI18n';

interface ClinicGalleryProps {
  onBookVisit: () => void;
}

export function ClinicGallery({ onBookVisit }: ClinicGalleryProps) {
  const { lang, isRtl } = useLanguage();

  const t =
    lang === 'ar'
      ? {
          eyebrow: 'معرض العيادة',
          heading: 'من حساب العيادة على إنستغرام.',
          lead: 'منشورات مختارة من حساب العيادة على إنستغرام.',
          followBtn: 'تابع',
          cta: 'احجز استشارة',
          arrow: '←',
        }
      : {
          eyebrow: 'Clinic Gallery',
          heading: "From the clinic's Instagram.",
          lead: "Selected posts from the clinic's own Instagram account.",
          followBtn: 'Follow',
          cta: 'Schedule a consultation',
          arrow: '→',
        };

  return (
    <section className="py-16 lg:py-20 border-b border-[#E8E2F0] bg-[#FCFBFE]">
      <div className="mx-auto max-w-[1240px] px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#5D3780]">
              {t.eyebrow} · <span dir="ltr">{CLINIC_INFO.instagramHandle}</span>
            </p>
            <h2
              className="mt-2 font-display text-3xl lg:text-4xl font-semibold tracking-tight text-[#1E142A]"
              style={{ textWrap: 'balance' }}
            >
              {t.heading}
            </h2>
            <p className="mt-2.5 text-base text-[#4D4559]">{t.lead}</p>
          </div>

          <a
            href={CLINIC_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-[#D7CEE2] bg-white px-4 py-2.5 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <Instagram className="h-4 w-4" />
            <span>
              {t.followBtn} <span dir="ltr">{CLINIC_INFO.instagramHandle}</span>
            </span>
            <ExternalLink className={`h-3.5 w-3.5 ${isRtl ? '-scale-x-100' : ''}`} />
          </a>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CLINIC_GALLERY_ITEMS.map((item) => {
            const text = getGalleryText(item, lang);
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#E6E0EE] bg-white overflow-hidden"
              >
                <div>
                  <div className="aspect-[4/5] w-full overflow-hidden bg-white">
                    <img
                      src={item.image}
                      alt={text.title}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full ${
                        item.fit === 'cover' ? 'object-cover object-center' : 'object-contain p-1'
                      }`}
                    />
                  </div>
                  <div className="p-5">
                    <div className="text-xs font-medium text-[#5D3780]">{text.category}</div>
                    <h3 className="mt-1 text-base font-semibold text-[#1E142A]">
                      {text.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4D4559]">
                      {text.caption}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={onBookVisit}
                    className="text-xs font-semibold text-[#4C2A6A] hover:underline underline-offset-4 cursor-pointer"
                  >
                    {t.cta} {t.arrow}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

