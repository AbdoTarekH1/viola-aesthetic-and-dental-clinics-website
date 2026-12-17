export function getCairoDateIso(daysFromToday = 0): string {
  const target = new Date(Date.now() + daysFromToday * 86_400_000);
  return target.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
}

export const CLINIC_INFO = {
  brandName: 'Viola Clinics',
  fullName: 'Viola Aesthetic & Dental Clinics',
  neighborhood: 'First Settlement 9, New Cairo',
  address: 'First Settlement 9, New Cairo, Egypt',
  phoneDisplay: '+201133829940',
  whatsappNumber: '+201133829940',
  whatsappUrl: 'https://wa.me/message/ET2JFS7ZTY3CI1',
  instagramUrl: 'https://www.instagram.com/violaclinicseg/?hl=en',
  instagramHandle: '@violaclinicseg',
  facebookUrl: 'https://www.facebook.com/p/Viola-Aesthetic-Dental-Clinics-61595126760976/',
  mapsUrl:
    'https://www.google.com/maps/place/Viola_clinic/@30.0451812,31.4673419,17z/data=!3m1!4b1!4m6!3m5!1s0x1458238530c932f9:0xfde60cd7c98c0ef3!8m2!3d30.0451812!4d31.4673419!16s%2Fg%2F11rt__fyp5',
  coordinates: '30.0451° N, 31.4673° E',
};
