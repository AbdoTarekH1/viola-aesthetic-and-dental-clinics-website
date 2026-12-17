import alignerImg from '../assets/images/aligner.webp';
import beautyUpgradeImg from '../assets/images/beauty-upgrade.webp';
import beforeAfterImg from '../assets/images/before-after.webp';
import confidentSmileImg from '../assets/images/confident-smile.webp';
import dentalExpertiseImg from '../assets/images/dental-expertise.webp';
import dentalImplantsImg from '../assets/images/dental-implants.webp';
import latteStainsImg from '../assets/images/img1.webp';
import lipsBotoxImg from '../assets/images/lips-botox.webp';
import littleTeethImg from '../assets/images/little-teeth.webp';
import skinAssessmentImg from '../assets/images/skin-assessment.webp';
import skinFixImg from '../assets/images/skin-fix.webp';
import skinAntiAgingImg from '../assets/images/skin-fixing-remove-agging.webp';
import smileHealthImg from '../assets/images/smile-health.webp';
import teethWhiteningImg from '../assets/images/teeth-whitning.webp';
import healthySmileTipsImg from '../assets/images/tips-healthy-smile-woman.webp';
import veneersImg from '../assets/images/veneers.webp';
import familyDentistImg from '../assets/images/viola-for-family.webp';
import violaPurpleLogoImg from '../assets/images/viola-purple-logo.webp';
import whiteningBeforeAfterImg from '../assets/images/whitening-before-after.webp';

export const CLINIC_BRAND_MEDIA = {
  headerIcon: '/icons/icon-192.png',
  logoSquare: violaPurpleLogoImg,
  heroPrimary: familyDentistImg,
  heroSecondary: confidentSmileImg,
  beautyShowcase: beautyUpgradeImg,
};

export const SERVICE_IMAGES: Record<string, string> = {
  // OpenCode PostgreSQL/Prisma service slugs
  'hollywood-smile': veneersImg,
  whitening: teethWhiteningImg,
  bonding: latteStainsImg,
  'check-up': familyDentistImg,
  'scaling-polish': confidentSmileImg,
  'gum-treatment': smileHealthImg,
  kids: littleTeethImg,
  implants: dentalImplantsImg,
  'ortho-assessment': healthySmileTipsImg,
  'clear-aligners': alignerImg,
  'braces-adjustment': healthySmileTipsImg,
  'skin-assessment': skinAssessmentImg,
  'chemical-peel': skinAntiAgingImg,
  'fractional-laser': skinAntiAgingImg,
  'skin-booster': beautyUpgradeImg,
  collagen: skinAntiAgingImg,
  botox: lipsBotoxImg,
  filler: lipsBotoxImg,
  'body-contouring': beautyUpgradeImg,
  'laser-hair': skinFixImg,
  'skin-tag-removal': skinFixImg,
  plasma: skinAntiAgingImg,
};

export function getServiceImage(slugOrId: string, category?: string): string {
  if (SERVICE_IMAGES[slugOrId]) {
    return SERVICE_IMAGES[slugOrId];
  }
  if (category === 'ORTHODONTICS') return alignerImg;
  if (category === 'AESTHETICS') return skinFixImg;
  return familyDentistImg;
}

export const CLINIC_GALLERY_ITEMS = [
  {
    id: 'gal-family',
    title: 'Family & Restorative Dentistry',
    category: 'Dental Care',
    caption: "From the clinic's own Instagram posts.",
    image: familyDentistImg,
    fit: 'contain' as const,
  },
  {
    id: 'gal-whitening-case',
    title: 'Teeth Whitening',
    category: 'Cosmetic Dentistry',
    caption: "Whitening before-and-after image from the clinic's own posts.",
    image: whiteningBeforeAfterImg,
    fit: 'cover' as const,
  },
  {
    id: 'gal-implants',
    title: 'Dental Implants',
    category: 'Dental Care',
    caption: "From the clinic's own Instagram posts.",
    image: dentalImplantsImg,
    fit: 'contain' as const,
  },
  {
    id: 'gal-beauty',
    title: 'Non-Surgical Facial Aesthetics',
    category: 'Laser & Aesthetics',
    caption: "From the clinic's own Instagram posts.",
    image: beautyUpgradeImg,
    fit: 'contain' as const,
  },
  {
    id: 'gal-smile-health',
    title: 'Smile Health',
    category: 'Dental Care',
    caption: "From the clinic's own Instagram posts.",
    image: smileHealthImg,
    fit: 'contain' as const,
  },
  {
    id: 'gal-aligners',
    title: 'Clear Aligners',
    category: 'Orthodontics',
    caption: "From the clinic's own Instagram posts.",
    image: alignerImg,
    fit: 'contain' as const,
  },
  {
    id: 'gal-dental-care',
    title: 'Dental Care',
    category: 'Dental Care',
    caption: "From the clinic's own Instagram posts.",
    image: dentalExpertiseImg,
    fit: 'cover' as const,
  },
  {
    id: 'gal-before-after',
    title: 'Before & After',
    category: 'Facial Aesthetics',
    caption: "Before-and-after image from the clinic's own posts.",
    image: beforeAfterImg,
    fit: 'cover' as const,
  },
  {
    id: 'gal-skin-assessment',
    title: 'Skin Assessment',
    category: 'Laser & Aesthetics',
    caption: "From the clinic's own Instagram posts.",
    image: skinAssessmentImg,
    fit: 'cover' as const,
  },
];
