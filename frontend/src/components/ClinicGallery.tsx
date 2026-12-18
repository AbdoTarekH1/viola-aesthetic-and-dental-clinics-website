import { ExternalLink, ImageOff, Instagram, X } from 'lucide-react';
import { useState } from 'react';
import { CLINIC_GALLERY_ITEMS } from '../data/clinicMedia';
import { CLINIC_INFO } from '../data/clinicSeed';
import { getGalleryText, useLanguage } from '../i18n/clinicI18n';

interface ClinicGalleryProps {
  onBookVisit: () => void;
}

export function ClinicGallery({ onBookVisit }: ClinicGalleryProps) {
  const { lang, isRtl } = useLanguage();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeId, setActiveId] = useState<string | null>(null);

  const t =
    lang === 'ar'
      ? {
          eyebrow: 'معرض العيادة',
          heading: 'من حساب العيادة على إنستغرام.',
          lead: 'منشورات مختارة من حساب العيادة على إنستغرام.',
          followBtn: 'تابع',
          cta: 'احجز استشارة',
          closeModal: 'إغلاق المعاينة',
        }
      : {
          eyebrow: 'Clinic Gallery',
          heading: "From the clinic's Instagram.",
          lead: "Selected posts from the clinic's own Instagram account.",
          followBtn: 'Follow',
          cta: 'Schedule a consultation',
          closeModal: 'Close preview',
        };

  const activeItem = activeId
    ? CLINIC_GALLERY_ITEMS.find((item) => item.id === activeId) ?? null
    : null;
  const activeText = activeItem ? getGalleryText(activeItem, lang) : null;

  return (
    <section id="gallery" className="py-10 lg:py-14 border-b border-[#E8E2F0] bg-[#FCFBFE]">
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs sm:text-sm font-medium text-[#5D3780]">
              {t.eyebrow} · <span dir="ltr">{CLINIC_INFO.instagramHandle}</span>
            </p>
            <h2
              className="mt-1.5 font-display text-2xl lg:text-3xl font-semibold tracking-tight text-[#1E142A]"
              style={{ textWrap: 'balance' }}
            >
              {t.heading}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#4D4559]">{t.lead}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={onBookVisit}
              className="rounded-lg bg-[#F3EEF8] px-3.5 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#4C2A6A] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {t.cta}
            </button>
            <a
              href={CLINIC_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-3.5 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F8F5FB] transition-colors whitespace-nowrap"
            >
              <Instagram className="h-3.5 w-3.5" />
              <span>
                {t.followBtn} <span dir="ltr">{CLINIC_INFO.instagramHandle}</span>
              </span>
              <ExternalLink className={`h-3 w-3 ${isRtl ? '-scale-x-100' : ''}`} />
            </a>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {CLINIC_GALLERY_ITEMS.map((item) => {
            const text = getGalleryText(item, lang);
            const hasError = Boolean(failedImages[item.id]);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className="group text-start flex flex-col rounded-xl border border-[#E6E0EE] bg-white overflow-hidden hover:border-[#CBBCE0] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5F2F9] flex items-center justify-center">
                  {hasError ? (
                    <div className="flex flex-col items-center justify-center gap-1 p-3 text-center text-[#7A6E8C]">
                      <ImageOff className="h-5 w-5" />
                      <span className="text-[11px] font-medium line-clamp-2">{text.title}</span>
                    </div>
                  ) : (
                    <img
                      src={item.image}
                      alt={text.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={`h-full w-full ${
                        item.fit === 'cover'
                          ? 'object-cover object-center'
                          : 'object-contain p-1.5'
                      } transition-transform duration-200 group-hover:scale-[1.03]`}
                    />
                  )}
                </div>
                <div className="p-2.5 sm:p-3">
                  <div className="text-[11px] font-medium text-[#5D3780] truncate">
                    {text.category}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#1E142A] line-clamp-1">
                    {text.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeItem && activeText && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeText.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E142A]/60 p-4 backdrop-blur-xs"
          onClick={() => setActiveId(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#E6E0EE] bg-white overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] w-full bg-[#F5F2F9] flex items-center justify-center overflow-hidden">
              {failedImages[activeItem.id] ? (
                <div className="flex flex-col items-center gap-2 p-6 text-[#6B617A]">
                  <ImageOff className="h-8 w-8" />
                  <span className="text-sm font-medium">{activeText.title}</span>
                </div>
              ) : (
                <img
                  src={activeItem.image}
                  alt={activeText.title}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full ${
                    activeItem.fit === 'cover' ? 'object-cover' : 'object-contain p-2'
                  }`}
                />
              )}
            </div>
            <div className="p-5 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#5D3780]">
                    {activeText.category}
                  </div>
                  <h3 className="text-base font-semibold text-[#1E142A]">
                    {activeText.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  aria-label={t.closeModal}
                  className="rounded-lg border border-[#E2DAE9] p-1.5 text-[#4D4559] hover:bg-[#F3EEF8] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-[#4D4559]">
                {activeText.caption}
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(null);
                    onBookVisit();
                  }}
                  className="rounded-lg bg-[#4C2A6A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3B1F54] cursor-pointer"
                >
                  {t.cta}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

