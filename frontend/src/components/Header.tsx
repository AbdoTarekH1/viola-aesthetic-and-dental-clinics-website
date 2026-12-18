import { Globe, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { CLINIC_BRAND_MEDIA } from '../data/clinicMedia';
import { getClinicText, useLanguage } from '../i18n/clinicI18n';

export type ActivePage = 'public' | 'treatments' | 'doctors' | 'portal';

interface HeaderProps {
  activePage: ActivePage;
  onNavigatePage: (page: ActivePage, sectionId?: string) => void;
}

export function Header({ activePage, onNavigatePage }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lang, toggleLang } = useLanguage();
  const clinicText = getClinicText(lang);

  const navLabels =
    lang === 'ar'
      ? {
          treatments: 'العلاجات',
          specialists: 'الأطباء',
          availability: 'المواعيد',
          location: 'الموقع',
          portal: 'بوابة العيادة',
          book: 'احجز موعداً',
          mobileBook: 'المواعيد والحجز',
          mobileLocation: 'الموقع والتواصل',
          switchLang: 'English',
          switchAria: 'Switch language to English',
          navAria: 'التنقل الرئيسي',
          mobileNavAria: 'قائمة الجوال',
        }
      : {
          treatments: 'Treatments',
          specialists: 'Specialists',
          availability: 'Availability',
          location: 'Location',
          portal: 'Clinic Portal',
          book: 'Book Appointment',
          mobileBook: 'Availability & Booking',
          mobileLocation: 'Location & Contact',
          switchLang: 'العربية',
          switchAria: 'التبديل إلى اللغة العربية',
          navAria: 'Primary navigation',
          mobileNavAria: 'Mobile navigation',
        };

  const handleNavClick = (page: ActivePage, sectionId?: string) => {
    setMobileMenuOpen(false);
    onNavigatePage(page, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E2F0] bg-[#FCFBFE]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 py-2.5 sm:py-3.5">
        <button
          type="button"
          aria-label={clinicText.brandShort}
          onClick={() => handleNavClick('public', 'top')}
          className="inline-flex items-center gap-2.5 sm:gap-3 whitespace-nowrap shrink-0 text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
        >
          <span className="h-9 w-9 sm:h-10 sm:w-10 overflow-hidden rounded-lg border border-[#E2DAE9] bg-[#5D4294] shrink-0">
            <img
              src={CLINIC_BRAND_MEDIA.headerIcon}
              alt={clinicText.brandShort}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </span>
          <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#28143A]">
            {clinicText.brandShort}
          </span>
        </button>

        <nav
          aria-label={navLabels.navAria}
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4D4559]"
        >
          <button
            type="button"
            onClick={() => handleNavClick('treatments')}
            aria-current={activePage === 'treatments' ? 'page' : undefined}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 ${
              activePage === 'treatments'
                ? 'text-[#4C2A6A] font-semibold underline'
                : 'hover:text-[#4C2A6A] hover:underline'
            }`}
          >
            {navLabels.treatments}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('doctors')}
            aria-current={activePage === 'doctors' ? 'page' : undefined}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 ${
              activePage === 'doctors'
                ? 'text-[#4C2A6A] font-semibold underline'
                : 'hover:text-[#4C2A6A] hover:underline'
            }`}
          >
            {navLabels.specialists}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('public', 'book')}
            className="hover:text-[#4C2A6A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {navLabels.availability}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('public', 'location')}
            className="hover:text-[#4C2A6A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {navLabels.location}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('portal')}
            aria-current={activePage === 'portal' ? 'page' : undefined}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer underline-offset-4 ${
              activePage === 'portal'
                ? 'text-[#4C2A6A] font-semibold underline'
                : 'hover:text-[#4C2A6A] hover:underline'
            }`}
          >
            {navLabels.portal}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleLang}
            aria-label={navLabels.switchAria}
            data-testid="lang-toggle"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CEE2] bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-[#4C2A6A] hover:bg-[#F3EEF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{navLabels.switchLang}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('public', 'book')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#4C2A6A] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#3B1F54] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4C2A6A]"
          >
            {navLabels.book}
          </button>

          <button
            type="button"
            aria-label={
              mobileMenuOpen
                ? lang === 'ar'
                  ? 'إغلاق القائمة'
                  : 'Close navigation menu'
                : lang === 'ar'
                  ? 'فتح القائمة'
                  : 'Open navigation menu'
            }
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[#E2DAE9] p-2 text-[#28143A] hover:bg-[#F3EEF8]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label={navLabels.mobileNavAria}
          className="md:hidden border-t border-[#E8E2F0] bg-[#FCFBFE] px-5 py-3.5 flex flex-col gap-2 text-sm font-medium text-[#3D3549]"
        >
          <button
            type="button"
            onClick={() => handleNavClick('treatments')}
            className="py-2 text-start hover:text-[#4C2A6A]"
          >
            {navLabels.treatments}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('doctors')}
            className="py-2 text-start hover:text-[#4C2A6A]"
          >
            {navLabels.specialists}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('public', 'book')}
            className="py-2 text-start hover:text-[#4C2A6A]"
          >
            {navLabels.mobileBook}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('public', 'location')}
            className="py-2 text-start hover:text-[#4C2A6A]"
          >
            {navLabels.mobileLocation}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('portal')}
            className="py-2 text-start text-[#4C2A6A] font-semibold"
          >
            {navLabels.portal}
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('public', 'book')}
            className="mt-1 inline-flex items-center justify-center rounded-lg bg-[#4C2A6A] px-4 py-2.5 text-sm font-medium text-white"
          >
            {navLabels.book}
          </button>
        </nav>
      )}
    </header>
  );
}

