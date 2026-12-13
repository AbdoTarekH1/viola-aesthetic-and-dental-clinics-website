/**
 * Seed data for Viola Clinics.
 *
 * Hours are the clinic's real stated hours: Saturday–Thursday 14:30–22:30, Friday closed.
 * Treatment durations are provisional planning values and should be replaced with the
 * clinic's own scheduling rules before the system is used with real patients.
 *
 * Dr. Lama, her service list, and the implants, skin tag removal and plasma services were added
 * after the clinic's Google reviews named them. Her service list and durations are demo data like
 * the durations above; the clinic confirmed she is entered as "Dr. Lama" with no surname.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const OPEN = 14 * 60 + 30; // 14:30
const CLOSE = 22 * 60 + 30; // 22:30
const WEEKDAYS_OPEN = [0, 1, 2, 3, 4, 6]; // Sunday–Thursday, Saturday. Friday (5) closed.

const STAFF_PASSWORD = 'ViolaStaff2026!';
const PATIENT_PASSWORD = 'ViolaPatient2026!';

const doctors = [
  {
    slug: 'khaled-mourad',
    fullName: 'Dr. Khaled Mourad',
    email: 'khaled.mourad@violaclinics.eg',
    title: 'Periodontist & Cosmetic Dentist',
    specialty: 'Periodontics',
    focusEn: 'Gum health, cosmetic dentistry, Hollywood smile',
    focusAr: 'صحة اللثة، طب الأسنان التجميلي، هوليوود سمايل',
    bioEn:
      'Treats the foundation first: gum health, then the smile built on it. Consults on periodontal treatment, whitening and veneer work.',
    bioAr:
      'يبدأ العلاج من الأساس: صحة اللثة أولاً، ثم الابتسامة المبنية عليها. استشارات في علاج اللثة والتبييض والفينير.',
    services: ['check-up', 'scaling-polish', 'gum-treatment', 'whitening', 'bonding', 'hollywood-smile', 'implants'],
  },
  {
    slug: 'omar-galal',
    fullName: 'Dr. Omar Galal',
    email: 'omar.galal@violaclinics.eg',
    title: 'Cosmetic Dentist',
    specialty: 'Cosmetic Dentistry',
    focusEn: 'Whitening, bonding, smile design',
    focusAr: 'التبييض، الحشو التجميلي، تصميم الابتسامة',
    bioEn: 'Works on the visible result: shade, shape and proportion, with the least invasive option that gets there.',
    bioAr: 'يركّز على النتيجة الظاهرة: اللون والشكل والتناسق، بأقل تدخل ممكن.',
    services: ['check-up', 'whitening', 'bonding', 'hollywood-smile', 'kids'],
  },
  {
    slug: 'lama',
    fullName: 'Dr. Lama',
    email: 'lama@violaclinics.eg',
    title: 'Dentist',
    specialty: 'General Dentistry',
    focusEn: 'Check-ups, cleaning, fillings, children',
    focusAr: 'الفحص، التنظيف، الحشو، أسنان الأطفال',
    bioEn:
      'Takes the general dental appointments: examination and cleaning first, then the smallest intervention that solves the problem.',
    bioAr:
      'تتولى مواعيد الأسنان العامة: الفحص والتنظيف أولاً، ثم أقل تدخل ممكن يحل المشكلة.',
    services: ['check-up', 'scaling-polish', 'whitening', 'bonding', 'kids'],
  },
  {
    slug: 'alaa-al-khawaga',
    fullName: 'Dr. Alaa Al Khawaga',
    email: 'alaa.alkhawaga@violaclinics.eg',
    title: 'Orthodontist',
    specialty: 'Orthodontics',
    focusEn: 'Braces, clear aligners, bite correction',
    focusAr: 'التقويم المعدني، التقويم الشفاف، تصحيح الإطباق',
    bioEn:
      'Assesses alignment and bite before anything cosmetic is planned. Straight teeth are a functional decision before they are a visual one.',
    bioAr:
      'يقوم بتقييم انتظام الأسنان والإطباق قبل أي خطة تجميلية. انتظام الأسنان قرار وظيفي قبل أن يكون شكلياً.',
    services: ['ortho-assessment', 'clear-aligners', 'braces-adjustment'],
  },
  {
    slug: 'youmna-al-khawaga',
    fullName: 'Dr. Youmna Al Khawaga',
    email: 'youmna.alkhawaga@violaclinics.eg',
    title: 'Aesthetic Medicine Specialist',
    specialty: 'Aesthetic Medicine',
    focusEn: 'Injectables, skin boosters, body contouring',
    focusAr: 'الحقن التجميلي، سكين بوستر، نحت الجسم',
    bioEn:
      'Every aesthetic plan starts with an assessment: skin condition, history and what the treatment can realistically change.',
    bioAr:
      'كل خطة تجميلية تبدأ بتقييم: حالة البشرة والتاريخ الطبي وما يمكن أن يغيّره العلاج فعلياً.',
    services: [
      'skin-assessment',
      'skin-booster',
      'botox',
      'filler',
      'collagen',
      'body-contouring',
      'skin-tag-removal',
      'plasma',
    ],
  },
  {
    slug: 'logyen-al-khawaga',
    fullName: 'Dr. Logyen Al Khawaga',
    email: 'logyen.alkhawaga@violaclinics.eg',
    title: 'Facial Aesthetic Specialist',
    specialty: 'Facial Aesthetics',
    focusEn: 'Fractional laser, peeling, laser hair removal',
    focusAr: 'الليزر الفراكشنال، التقشير، إزالة الشعر بالليزر',
    bioEn:
      'Matches the treatment to the skin in front of her rather than to a package — peeling, laser and fractional laser do different things.',
    bioAr:
      'تختار العلاج حسب حالة البشرة لا حسب باقة جاهزة — التقشير والليزر والليزر الفراكشنال لكل منها دور مختلف.',
    services: ['skin-assessment', 'chemical-peel', 'fractional-laser', 'laser-hair'],
  },
];

const services = [
  // Dental
  {
    slug: 'check-up',
    category: 'DENTAL',
    durationMinutes: 30,
    sortOrder: 1,
    nameEn: 'Dental check-up',
    nameAr: 'فحص وتشخيص الأسنان',
    descriptionEn: 'Examination, X-ray review where needed, and a written plan before treatment starts.',
    descriptionAr: 'فحص شامل ومراجعة الأشعة عند الحاجة وخطة علاج مكتوبة قبل البدء.',
  },
  {
    slug: 'scaling-polish',
    category: 'DENTAL',
    durationMinutes: 45,
    sortOrder: 2,
    nameEn: 'Scaling & polishing',
    nameAr: 'تنظيف وتلميع الأسنان',
    descriptionEn: 'Removes plaque and calculus above and below the gum line, then polishes the surface.',
    descriptionAr: 'إزالة الجير والرواسب فوق وتحت خط اللثة ثم تلميع سطح الأسنان.',
  },
  {
    slug: 'whitening',
    category: 'DENTAL',
    durationMinutes: 60,
    sortOrder: 3,
    nameEn: 'Professional whitening',
    nameAr: 'تبييض الأسنان',
    descriptionEn: 'In-clinic whitening under supervision, with a shade check before and after.',
    descriptionAr: 'تبييض داخل العيادة تحت إشراف الطبيب مع مقارنة درجة اللون قبل وبعد.',
  },
  {
    slug: 'hollywood-smile',
    category: 'DENTAL',
    durationMinutes: 90,
    sortOrder: 4,
    nameEn: 'Hollywood smile & veneers',
    nameAr: 'هوليوود سمايل والفينير',
    descriptionEn: 'Assessment for veneers or full smile design, including what the enamel can support.',
    descriptionAr: 'تقييم الفينير أو تصميم الابتسامة الكامل، بما يتضمنه من حدود ما تتحمله طبقة المينا.',
  },
  {
    slug: 'bonding',
    category: 'DENTAL',
    durationMinutes: 60,
    sortOrder: 5,
    nameEn: 'Composite bonding & fillings',
    nameAr: 'الحشو التجميلي',
    descriptionEn: 'Repairs chips, gaps and decay with tooth-coloured composite.',
    descriptionAr: 'إصلاح الكسور والفراغات والتسوس بحشو بلون الأسنان.',
  },
  {
    slug: 'gum-treatment',
    category: 'DENTAL',
    durationMinutes: 45,
    sortOrder: 6,
    nameEn: 'Gum treatment',
    nameAr: 'علاج اللثة',
    descriptionEn: 'For bleeding, swelling and recession: periodontal assessment and treatment.',
    descriptionAr: 'لعلاج النزيف والتورم وانحسار اللثة: تقييم وعلاج periodontal.',
  },
  {
    slug: 'kids',
    category: 'DENTAL',
    durationMinutes: 30,
    sortOrder: 7,
    nameEn: "Children's dentistry",
    nameAr: 'أسنان الأطفال',
    descriptionEn: 'First check-ups, fluoride and sealants, delivered at the child‘s pace.',
    descriptionAr: 'فحص أول وفلورايد وحشوات وقائية، بوتيرة تناسب الطفل.',
  },
  // Orthodontics
  {
    slug: 'ortho-assessment',
    category: 'ORTHODONTICS',
    durationMinutes: 30,
    sortOrder: 8,
    nameEn: 'Orthodontic assessment',
    nameAr: 'استشارة تقويم الأسنان',
    descriptionEn: 'Records, bite analysis and an honest recommendation: aligners, braces or nothing yet.',
    descriptionAr: 'أشعة وتحليل الإطباق وتوصية صريحة: تقويم شفاف أو معدني أو الانتظار.',
  },
  {
    slug: 'clear-aligners',
    category: 'ORTHODONTICS',
    durationMinutes: 45,
    sortOrder: 9,
    nameEn: 'Clear aligners',
    nameAr: 'التقويم الشفاف',
    descriptionEn: 'Digital planning, tray fitting and progress checks.',
    descriptionAr: 'تخطيط رقمي وتركيب القوالب ومتابعة التقدم.',
  },
  {
    slug: 'braces-adjustment',
    category: 'ORTHODONTICS',
    durationMinutes: 20,
    sortOrder: 10,
    nameEn: 'Braces adjustment',
    nameAr: 'متابعة التقويم',
    descriptionEn: 'Scheduled wire change and progress review for patients already in treatment.',
    descriptionAr: 'تغيير السلك ومراجعة التقدم للمرضى الموجودين في العلاج.',
  },
  // Aesthetics
  {
    slug: 'skin-assessment',
    category: 'AESTHETICS',
    durationMinutes: 30,
    sortOrder: 11,
    nameEn: 'Skin assessment',
    nameAr: 'تقييم البشرة',
    descriptionEn: 'Skin analysis and a plan. No treatment is booked before this conversation.',
    descriptionAr: 'تحليل البشرة وخطة علاج. لا يتم حجز أي جلسة قبل هذه المقابلة.',
  },
  {
    slug: 'chemical-peel',
    category: 'AESTHETICS',
    durationMinutes: 45,
    sortOrder: 12,
    nameEn: 'Chemical peeling',
    nameAr: 'التقشير الكيميائي',
    descriptionEn: 'Controlled exfoliation for texture and pigmentation, selected by skin type and depth.',
    descriptionAr: 'تقشير محكوم لتحسين الملمس والتصبغات، يُختار حسب نوع البشرة والعمق المطلوب.',
  },
  {
    slug: 'fractional-laser',
    category: 'AESTHETICS',
    durationMinutes: 60,
    sortOrder: 13,
    nameEn: 'Fractional laser',
    nameAr: 'الليزر الفراكشنال',
    descriptionEn: 'Collagen stimulation for texture and scars. Not suitable for every skin type — assessed first.',
    descriptionAr: 'تحفيز الكولاجين لتحسين الملمس وآثار الحبوب. لا يناسب كل أنواع البشرة — يتم التقييم أولاً.',
  },
  {
    slug: 'skin-booster',
    category: 'AESTHETICS',
    durationMinutes: 45,
    sortOrder: 14,
    nameEn: 'Skin booster',
    nameAr: 'سكين بوستر',
    descriptionEn: 'Hydration and glow at the skin surface, without changing facial volume.',
    descriptionAr: 'ترطيب وإشراق لسطح البشرة دون تغيير حجم الوجه.',
  },
  {
    slug: 'collagen',
    category: 'AESTHETICS',
    durationMinutes: 45,
    sortOrder: 15,
    nameEn: 'Collagen biostimulator',
    nameAr: 'محفز الكولاجين',
    descriptionEn: 'Gradual, over-months improvement in firmness rather than an instant change.',
    descriptionAr: 'تحسين تدريجي على مدى شهور في مرونة البشرة بدلاً من تغيير فوري.',
  },
  {
    slug: 'botox',
    category: 'AESTHETICS',
    durationMinutes: 30,
    sortOrder: 16,
    nameEn: 'Botox',
    nameAr: 'البوتوكس',
    descriptionEn: 'Expression-line assessment and conservative dosing, reviewed at follow-up.',
    descriptionAr: 'تقييم خطوط التعبير وجرعات متحفظة مع مراجعة في المتابعة.',
  },
  {
    slug: 'filler',
    category: 'AESTHETICS',
    durationMinutes: 45,
    sortOrder: 17,
    nameEn: 'Dermal filler',
    nameAr: 'الفيلر',
    descriptionEn: 'Volume replacement planned around facial proportions, not a standard template.',
    descriptionAr: 'تعويض الحجم بناءً على تناسب الوجه وليس قالباً جاهزاً.',
  },
  {
    slug: 'body-contouring',
    category: 'AESTHETICS',
    durationMinutes: 60,
    sortOrder: 18,
    nameEn: 'Body contouring',
    nameAr: 'نحت الجسم',
    descriptionEn: 'Non-surgical contouring, planned across sessions with measurements recorded.',
    descriptionAr: 'نحت بدون جراحة، بخطة على عدة جلسات مع تسجيل القياسات.',
  },
  {
    slug: 'laser-hair',
    category: 'AESTHETICS',
    durationMinutes: 30,
    sortOrder: 19,
    nameEn: 'Laser hair removal',
    nameAr: 'إزالة الشعر بالليزر',
    descriptionEn: 'Settings by skin type and area, with a patch test before the first full session.',
    descriptionAr: 'إعدادات حسب نوع البشرة والمنطقة، مع اختبار على منطقة صغيرة قبل أول جلسة كاملة.',
  },
  {
    slug: 'implants',
    category: 'DENTAL',
    durationMinutes: 90,
    sortOrder: 20,
    nameEn: 'Dental implants',
    nameAr: 'زراعة الأسنان',
    descriptionEn: 'Replaces a missing tooth: the bone and gum are assessed first, then the implant and the crown on it.',
    descriptionAr: 'تعويض سن مفقود: يتم تقييم العظم واللثة أولاً، ثم الزرعة والتاج فوقها.',
  },
  {
    slug: 'skin-tag-removal',
    category: 'AESTHETICS',
    durationMinutes: 30,
    sortOrder: 21,
    nameEn: 'Skin tag removal',
    nameAr: 'إزالة الزوائد الجلدية',
    descriptionEn: 'Removal of skin tags and small raised lesions, after the skin has been looked at.',
    descriptionAr: 'إزالة الزوائد الجلدية والنتوءات الصغيرة بعد فحص البشرة.',
  },
  {
    slug: 'plasma',
    category: 'AESTHETICS',
    durationMinutes: 45,
    sortOrder: 22,
    nameEn: 'Plasma',
    nameAr: 'البلازما',
    descriptionEn: 'Plasma sessions for skin quality. The protocol and the number of sessions are set in person.',
    descriptionAr: 'جلسات بلازما لتحسين جودة البشرة. البروتوكول وعدد الجلسات يُحددان في العيادة.',
  },
];

async function main() {
  const staffHash = await bcrypt.hash(STAFF_PASSWORD, 12);
  const patientHash = await bcrypt.hash(PATIENT_PASSWORD, 12);

  // Clinic opening hours
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const open = WEEKDAYS_OPEN.includes(weekday);
    await prisma.clinicHours.upsert({
      where: { weekday },
      update: { openMinute: OPEN, closeMinute: CLOSE, closed: !open },
      create: { weekday, openMinute: OPEN, closeMinute: CLOSE, closed: !open },
    });
  }

  // Treatments
  const serviceIds = new Map();
  for (const service of services) {
    const { slug, ...data } = service;
    const row = await prisma.service.upsert({
      where: { slug },
      update: data,
      create: { slug, ...data },
    });
    serviceIds.set(slug, row.id);
  }

  // Doctors and their treatment lists
  for (const [index, doctor] of doctors.entries()) {
    const { slug, email, fullName, services: serviceSlugs, ...profile } = doctor;

    const user = await prisma.user.upsert({
      where: { email },
      update: { fullName, role: 'DOCTOR' },
      create: { email, fullName, role: 'DOCTOR', passwordHash: staffHash },
    });

    const row = await prisma.doctor.upsert({
      where: { slug },
      update: { ...profile, sortOrder: index, active: true, userId: user.id },
      create: { ...profile, slug, sortOrder: index, userId: user.id },
    });

    await prisma.doctorService.deleteMany({ where: { doctorId: row.id } });
    await prisma.doctorService.createMany({
      data: serviceSlugs.map((serviceSlug) => ({
        doctorId: row.id,
        serviceId: serviceIds.get(serviceSlug),
      })),
      skipDuplicates: true,
    });

    await prisma.doctorSchedule.deleteMany({ where: { doctorId: row.id } });
    await prisma.doctorSchedule.createMany({
      data: WEEKDAYS_OPEN.map((weekday) => ({
        doctorId: row.id,
        weekday,
        startMinute: OPEN,
        endMinute: CLOSE,
      })),
      skipDuplicates: true,
    });
  }

  // Demo accounts for the three journeys
  const demoAccounts = [
    {
      email: 'patient@demo.violaclinics.eg',
      fullName: 'Nour Hassan',
      role: 'PATIENT',
      passwordHash: patientHash,
      phone: '+201015550123',
    },
    {
      email: 'reception@violaclinics.eg',
      fullName: 'Mariam Adel',
      role: 'RECEPTION',
      passwordHash: staffHash,
      phone: '+201115299925',
    },
    {
      email: 'admin@violaclinics.eg',
      fullName: 'Clinic Administrator',
      role: 'ADMIN',
      passwordHash: staffHash,
      phone: '+201115299925',
    },
  ];

  for (const account of demoAccounts) {
    await prisma.user.upsert({
      where: { email: account.email },
      update: { fullName: account.fullName, role: account.role },
      create: account,
    });
  }

  console.log(`Seeded ${services.length} treatments, ${doctors.length} doctors, clinic hours and demo accounts.`);
  console.log(`Staff password: ${STAFF_PASSWORD}`);
  console.log(`Patient demo: patient@demo.violaclinics.eg / ${PATIENT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
