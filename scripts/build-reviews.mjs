/**
 * Renders the Google Maps review register into both reviews pages, and the two
 * quotes each home page carries.
 *
 * The text lives in data/reviews.json, copied verbatim from the export so nothing is
 * retyped by hand. Run after editing that file:  node scripts/build-reviews.mjs
 * The generated markup sits between the reviews:* and home-quotes markers in each page.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const PROSE_OVER = 200; // characters; longer reviews are set as prose, not pull quotes

/* The pair on the home page: one review in the page's own language, one in the other,
 * so both editions carry the same evidence. */
const HOME_AUTHORS = { en: 'Abdullah Khalil', ar: 'Veki Fekry' };

const PAGES = [
  {
    file: 'public/reviews.html',
    homeFile: 'public/index.html',
    homeOrder: ['en', 'ar'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    groups: {
      dental: ['Dental', 'Six that name a dentist.'],
      aesthetic: ['Aesthetic', 'Thirteen of skin, injectables and laser.'],
      clinic: ['The clinic', 'Ten that name the place, no doctor.'],
    },
    rating: (n) => `Rated ${n} out of 5`,
  },
  {
    file: 'public/ar/reviews.html',
    homeFile: 'public/ar/index.html',
    homeOrder: ['ar', 'en'],
    months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    groups: {
      dental: ['الأسنان', 'ستّ تذكر طبيبًا بالاسم.'],
      aesthetic: ['التجميل', 'ثلاث عشرة عن البشرة والحقن والليزر.'],
      clinic: ['العيادة', 'عشر تذكر المكان، لا طبيبًا.'],
    },
    rating: (n) => `تقييم ${n} من 5`,
  },
];

const BRANCH_ORDER = ['dental', 'aesthetic', 'clinic'];

const data = JSON.parse(readFileSync('data/reviews.json', 'utf8'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hasArabic = (s) => /[\u0600-\u06FF]/.test(s);
const indent = (text, width) =>
  text
    .split('\n')
    .map((line) => (line.trim() ? ' '.repeat(width) + line : line))
    .join('\n');
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\uFE0F\u200D\u20E3\s]+$/u;

/* One <p> per paragraph of the original review, each with its own direction so a review
 * that switches language mid-way keeps its emoji and punctuation in order. A line of
 * nothing but pictographs continues the line above it: a paragraph that opens with an
 * emoji reads as an icon rather than as the sentence it belongs to. */
const paragraphs = (text) => {
  const lines = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (lines.length && EMOJI_ONLY.test(line)) lines[lines.length - 1] += ` ${line}`;
    else lines.push(line);
  }
  return lines.map((line) => `<p class="entry__p" dir="auto">${esc(line)}</p>`).join('');
};

function entry(review, number, t, tagName = 'li') {
  const [year, month, day] = review.date.split('-').map(Number);
  const direction = review.lang === 'ar' ? ' dir="rtl"' : '';
  const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
  const tag = review.tag
    ? `<span class="entry__tag"${hasArabic(review.tag) ? ' lang="ar" dir="rtl"' : ''}>${esc(review.tag)}</span>`
    : '';
  const body = paragraphs(review.text);
  const long = review.text.length > PROSE_OVER;
  const quoteClass = `entry__quote${long ? ' entry__quote--long' : ''}`;

  return [
    `<${tagName} class="entry${review.branch === 'one-star' ? ' entry--solo' : ''}">`,
    `  <span class="entry__no" aria-hidden="true">${String(number).padStart(2, '0')}</span>`,
    `  <div class="entry__body">`,
    `    <p class="entry__meta"><time datetime="${review.date}">${day} ${t.months[month - 1]} ${year}</time>` +
      `<span class="stars" role="img" aria-label="${t.rating(review.rating)}"><span aria-hidden="true">${stars}</span></span>${tag}</p>`,
    `    <blockquote class="${quoteClass}" lang="${review.lang}"${direction}>${body}</blockquote>`,
    `    <p class="entry__by"><b>${esc(review.author)}</b>` +
      `${review.badge ? `<span class="entry__badge">${esc(review.badge)}</span>` : ''}</p>`,
    `  </div>`,
    `</${tagName}>`,
  ].join('\n');
}

function group(branch, reviews, number, t) {
  const [title, note] = t.groups[branch];
  const rows = reviews.map((review) => indent(entry(review, ++number.value, t), 4)).join('\n');
  return [
    `<div class="register-group">`,
    `  <div class="register-group__head">`,
    `    <h3 class="register-group__title">${title}</h3>`,
    `    <p class="register-group__note">${note}</p>`,
    `  </div>`,
    `  <ol class="register__list">`,
    rows,
    `  </ol>`,
    `</div>`,
  ].join('\n');
}

const oneStar = data.reviews.filter((review) => review.branch === 'one-star');
if (oneStar.length !== 1) throw new Error(`expected one one-star review, found ${oneStar.length}`);

const total = BRANCH_ORDER.reduce(
  (sum, branch) => sum + data.reviews.filter((review) => review.branch === branch).length,
  oneStar.length,
);

for (const t of PAGES) {
  const number = { value: 0 };

  const groups = BRANCH_ORDER.map((branch) =>
    indent(group(branch, data.reviews.filter((review) => review.branch === branch), number, t), 8),
  ).join('\n');

  const solo = indent(entry(oneStar[0], ++number.value, t, 'div'), 8);

  if (number.value !== total) throw new Error(`numbered ${number.value} entries, expected ${total}`);

  let html = readFileSync(t.file, 'utf8');
  html = block(html, 'reviews:groups', groups, t.file);
  html = block(html, 'reviews:one', solo, t.file);
  writeFileSync(t.file, html, 'utf8');

  const quotes = t.homeOrder
    .map((lang) => {
      const review = data.reviews.find((item) => item.author === HOME_AUTHORS[lang] && item.lang === lang);
      if (!review) throw new Error(`no home quote for ${lang} (${HOME_AUTHORS[lang]})`);
      return indent(homeQuote(review), 8);
    })
    .join('\n');

  let home = readFileSync(t.homeFile, 'utf8');
  home = block(home, 'home-quotes', quotes, t.homeFile);
  writeFileSync(t.homeFile, home, 'utf8');

  console.log(`${t.file}: ${number.value} entries · ${t.homeFile}: ${t.homeOrder.join(' + ')}`);
}

/* A home quote keeps the review's own text and direction, with the author under it so
 * the page never implies we wrote it. Arabic opens with ” and closes with “, so the
 * mark at the right points into the text the way a right-to-left reader expects. */
function homeQuote(review) {
  const text = review.text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => esc(line))
    .join('<br><br>');

  const [open, close] = review.lang === 'ar' ? ['”', '“'] : ['“', '”'];

  return [
    `<figure class="voice" dir="${review.lang === 'ar' ? 'rtl' : 'ltr'}">`,
    `  <blockquote lang="${review.lang}">${open}${text}${close}</blockquote>`,
    `  <figcaption>${esc(review.author)}</figcaption>`,
    `</figure>`,
  ].join('\n');
}

function block(html, name, content, file) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const from = html.indexOf(start);
  let to = html.indexOf(end);
  if (from < 0 || to < 0) throw new Error(`${file}: missing ${name} markers`);
  while (to > 0 && (html[to - 1] === ' ' || html[to - 1] === '\t')) to -= 1;
  return `${html.slice(0, from + start.length)}\n${content}\n${html.slice(to)}`;
}
