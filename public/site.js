/* Viola Clinics: page behaviour.
 * Two things only: the shade guide, and one reveal on section entry.
 * Everything reads with scripting off, because the card defaults to A1 in HTML. */

const SHADES_EN = {
  A1: { group: 'Group A · reddish brown', note: 'The lightest step. Reaching it depends on enamel, not the lamp.' },
  A2: { group: 'Group A · reddish brown', note: 'The usual starting point for front teeth.' },
  A3: { group: 'Group A · reddish brown', note: 'Warmer. Coffee and tea pull the shade this way.' },
  'A3.5': { group: 'Group A · reddish brown', note: 'The half step between A3 and A4.' },
  A4: { group: 'Group A · reddish brown', note: 'Darkest of the reddish-brown range.' },
  B1: { group: 'Group B · reddish yellow', note: 'As light as A1, with a warmer cast.' },
  B2: { group: 'Group B · reddish yellow', note: 'A common match for restorations.' },
  B3: { group: 'Group B · reddish yellow', note: 'Warmer still. One shade out shows at once.' },
  B4: { group: 'Group B · reddish yellow', note: 'Darkest of the B range, and the most yellow.' },
  C1: { group: 'Group C · grey', note: 'The grey range, common where enamel thins.' },
  C2: { group: 'Group C · grey', note: 'Grey with more depth. Slower to whiten.' },
  C3: { group: 'Group C · grey', note: 'Deeper grey, usually from under the enamel.' },
  C4: { group: 'Group C · grey', note: 'The darkest grey on the guide.' },
  D2: { group: 'Group D · reddish grey', note: 'The in-between range, the hardest to match.' },
  D3: { group: 'Group D · reddish grey', note: 'A mixed cast that rewards measuring over guessing.' },
  D4: { group: 'Group D · reddish grey', note: 'The end of the guide. Past it, the answer is a restoration.' },
};

const SHADES_AR = {
  A1: { group: 'المجموعة A · بني محمرّ', note: 'أفتح درجة في الدليل. الوصول إليها يعتمد على المينا.' },
  A2: { group: 'المجموعة A · بني محمرّ', note: 'نقطة البداية المعتادة للأسنان الأمامية.' },
  A3: { group: 'المجموعة A · بني محمرّ', note: 'أدفأ. القهوة والشاي يجرّان الدرجة إلى هنا.' },
  'A3.5': { group: 'المجموعة A · بني محمرّ', note: 'نصف درجة بين A3 وA4.' },
  A4: { group: 'المجموعة A · بني محمرّ', note: 'أغمق درجة في المجموعة الحمراء البنية.' },
  B1: { group: 'المجموعة B · أصفر محمرّ', note: 'بنفس فتح A1 مع مسحة أدفأ.' },
  B2: { group: 'المجموعة B · أصفر محمرّ', note: 'درجة شائعة لمطابقة الحشوات.' },
  B3: { group: 'المجموعة B · أصفر محمرّ', note: 'أدفأ. فرق درجة واحدة يظهر فورًا.' },
  B4: { group: 'المجموعة B · أصفر محمرّ', note: 'أغمق درجات مجموعة B وأكثرها صفرة.' },
  C1: { group: 'المجموعة C · رمادي', note: 'المجموعة الرمادية، شائعة عند رقة المينا.' },
  C2: { group: 'المجموعة C · رمادي', note: 'رمادي أعمق، ويستجيب أبطأ للتبييض.' },
  C3: { group: 'المجموعة C · رمادي', note: 'رمادي داكن، غالبًا من تحت المينا.' },
  C4: { group: 'المجموعة C · رمادي', note: 'أغمق رمادي في الدليل.' },
  D2: { group: 'المجموعة D · رمادي محمرّ', note: 'المجموعة المختلطة، وأصعبها في المطابقة.' },
  D3: { group: 'المجموعة D · رمادي محمرّ', note: 'لون مختلط يحتاج قياسًا لا تخمينًا.' },
  D4: { group: 'المجموعة D · رمادي محمرّ', note: 'نهاية الدليل. بعدها الحل ترميم وليس تبييضًا.' },
};

const SHADES = document.documentElement.lang === 'ar' ? SHADES_AR : SHADES_EN;

const rail = document.querySelector('[data-shade-rail]');

if (rail) {
  const code = document.querySelector('[data-shade-code]');
  const group = document.querySelector('[data-shade-group]');
  const note = document.querySelector('[data-shade-note]');

  const render = (value) => {
    const shade = SHADES[value];
    if (!shade) return;
    code.textContent = value;
    group.textContent = shade.group;
    note.textContent = shade.note;
  };

  rail.addEventListener('change', (event) => {
    if (event.target.name === 'shade') render(event.target.value);
  });

  const checked = rail.querySelector('input:checked');
  if (checked) render(checked.value);
}

/* One reveal, transform and opacity only, and only when motion is welcome.
 * The hidden state hangs off a class this script adds, so nothing is invisible
 * to a reader without JavaScript. */
const revealables = document.querySelectorAll('.reveal');

if (revealables.length && 'IntersectionObserver' in window) {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('js-reveal');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
    );
    revealables.forEach((node) => observer.observe(node));
  }
}
