'use strict';

const ico = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const q = (selector) => document.querySelector(selector);
const qa = (selector) => [...document.querySelectorAll(selector)];
const get = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat('ru-RU');
const cur = (number) => fmt.format(number) + '\u00A0₽';
const plural = (number, words) => words[number % 100 >= 11 && number % 100 <= 14 ? 2 : number % 10 === 1 ? 0 : number % 10 >= 2 && number % 10 <= 4 ? 1 : 2];
const tally = (number, words) => `${number} ${plural(number, words)}`;
const people = ['гость','гостя','гостей'];
const hours = ['час','часа','часов'];
const halls = ['зал','зала','залов'];

// Official published tariffs: neptuntomsk.ru/saunas. Null capacity is deliberately not a bookable result.
const rooms = [
  { id: '5', title: 'Финская сауна № 5', limit: 20, rate: [1800,2200,2500], base: 8, options: ['pool','hamam','billiards'], blurb: 'Бассейн 2,5 × 8 м · хамам · бильярд', note: 'Финская парная, хамам, бассейн 2,5 × 8 м. Есть бильярд, аэрохоккей, теннис и мангал в тёплом помещении.', images: 3 },
  { id: '8', title: 'Финская сауна № 8', limit: 12, rate: [1200,1700,2300], base: 8, options: ['pool','hamam','billiards'], blurb: 'Бассейн с гидромассажем · хамам', note: 'Бассейн 3 × 5 м с гидромассажем, финская парная, хамам и бильярд.', images: 3 },
  { id: '1', title: 'Финская сауна № 1', limit: 15, rate: [1500,1800,2500], base: 8, options: ['pool','billiards'], blurb: 'Бассейн с подныром · бильярд', note: 'Бассейн 2,5 × 4,5 м с подныром, зона застолья у декоративного камина, бильярд и мангал на улице.', images: 3 },
  { id: '2', title: 'Финская сауна № 2', limit: 10, rate: [1200,1400,1500], base: 6, options: ['pool','billiards'], blurb: 'Бассейн с аквариумом · бильярд', note: 'Бассейн 2 × 4 м со встроенным аквариумом, финская парная, бильярд и зона застолья.', images: 3 },
  { id: '6', title: 'Финская сауна № 6', limit: 15, rate: [1400,1800,2100], base: 8, options: ['pool','billiards'], blurb: 'Два уровня · бассейн с водопадом', note: 'Два уровня, две комнаты отдыха, финская парная, бильярд и бассейн 2 × 3 м с гейзером и водопадом.', images: 3 },
  { id: 'mini', title: 'Мини-сауна', limit: 6, rate: [1000,1000,1200], base: 5, options: ['pool'], blurb: 'Бассейн 2,5 × 2,5 м · настольный футбол', note: 'Парная, бассейн 2,5 × 2,5 м, зона застолья, телевизор и настольный футбол.', images: 3 },
  { id: '3', title: 'Финская сауна № 3', limit: 6, rate: [1000,1000,1000], base: 4, options: [], blurb: 'Парная · джакузи и ИК-кабина за доплату', note: 'Финская парная и зона застолья. Джакузи и инфракрасная кабина по отдельному тарифу.', images: 2 },
  { id: '4', title: 'Финская сауна № 4', limit: 6, rate: [800,800,800], base: 4, options: ['billiards'], blurb: 'Финская парная · джакузи · бильярд', note: 'Финская парная, джакузи и бильярд.', images: 2 },
  { id: '7', title: 'Финская сауна № 7', limit: null, rate: [1700,2200,2500], base: 8, options: [], blurb: 'Уточните вместимость у администратора', note: 'На сайте есть фотографии и почасовой прайс, но максимальное число гостей не указано.', images: 3 },
  { id: 'rus', title: 'Русская баня', limit: null, rate: [2800,2800,2800], base: 10, options: ['pool','hamam','billiards'], blurb: 'Русская парная · хамам · бассейн 5 × 3 м', note: 'Русская парная, хамам, бассейн 5 × 3 м, бильярд, мангал и две комнаты отдыха. В базовый тариф входят простыни и посуда.', images: 3 }
];

const nGuests = get('guests');
const nHours = get('hours');
const period = get('period');
const state = { guests: 6, hours: 2, period: 0, filters: new Set(), expanded: false, sort: false };
const roomList = get('room-list');
const dialog = get('room-dialog');
const roomImage = get('room-image');
let activeRoom = null;
let photoIndex = 0;
let returnFocus = null;
let dragX = 0;
const money = (room) => {
  const basis = room.rate[state.period];
  const extra = Math.max(0, state.guests - room.base) * 100;
  const hourly = basis + extra;
  return { basis, extra, hourly, total: hourly * state.hours };
};
const capacity = (room) => room.limit ? `До ${room.limit} человек` : 'Вместимость уточняется';
const periodLabels = ['пн–чт до 17:00','пн–чт после 17:00','пт–вс'];

function card(room, idx) {
  const cost = money(room);
  const number = Number(room.id) ? `№ ${room.id.padStart(2,'0')}` : room.id === 'mini' ? 'Мини' : 'Русская';
  return `<article class="room-card" style="--order:${idx}" data-room-card="${room.id}">
    <figure><img src="./assets/${room.id}-1.webp" width="760" height="496" loading="lazy" decoding="async" alt="Интерьер: ${room.title}"><span class="room-number micro">${number}</span></figure>
    <div class="room-body">
      <span class="room-kicker">${ico('people')} ${capacity(room)}</span>
      <h3>${room.title}</h3>
      <p class="room-features">${room.blurb}</p>
      <div class="room-card-end">
        <div><strong>${room.limit ? cur(cost.total) : cur(cost.basis) + ' / ч'}</strong><small>${room.limit ? 'за ' + tally(state.hours, hours) + ' · ' + cur(cost.hourly) + '/ч' : 'базовый тариф до ' + room.base + ' гостей'}</small></div>
        <button class="icon-btn open-room" type="button" aria-label="Подробнее: ${room.title}" data-room="${room.id}">${ico('arrow')}</button>
      </div>
    </div>
  </article>`;
}
function readNumber(input, defaultValue) {
  const v = Number(input.value);
  const n = Math.round(v);
  return input.value && Number.isFinite(n) ? Math.min(Number(input.max),Math.max(Number(input.min),n)) : defaultValue;
}
function render() {
  const matches = rooms.filter((room) => room.limit && state.guests <= room.limit && [...state.filters].every((f) => room.options.includes(f)));
  if (state.sort) matches.sort((a,b) => money(a).total - money(b).total);
  const visible = state.expanded ? matches : matches.slice(0,6);
  get('result-count').textContent = matches.length ? `${tally(matches.length, halls)} · ${tally(state.guests, people)} · ${tally(state.hours, hours)}` : 'Нет залов под эти условия';
  roomList.classList.toggle('two', visible.length === 2);
  roomList.innerHTML = visible.length ? visible.map(card).join('') : `<p class="empty">Снимите часть фильтров или измените число гостей. Для залов с непроверенной вместимостью уточните условия у администратора.</p>`;
  get('unknown-rooms').innerHTML = rooms.filter((room) => !room.limit).map(card).join('');
  const more = get('more');
  more.hidden = matches.length <= 6;
  more.innerHTML = (state.expanded ? 'Свернуть список ' : `Показать ещё ${matches.length-6} `) + ico('down');
  more.setAttribute('aria-expanded', String(state.expanded));
  more.setAttribute('aria-controls','room-list');
  qa('[data-step]').forEach((btn) => {
    const [key, delta] = btn.dataset.step.split(':');
    const input = key === 'guests' ? nGuests : nHours;
    btn.disabled = (delta === '1' ? state[key] >= Number(input.max) : state[key] <= Number(input.min));
  });
  qa('[data-filter]').forEach((b) => b.setAttribute('aria-pressed',String(state.filters.has(b.dataset.filter))));
}
function syncInputs() {
  nGuests.value = state.guests;
  nHours.value = state.hours;
  period.value = state.period;
}
function changeField(key, input, finalize = false) {
  if (!input.value && !finalize) return;
  const val = readNumber(input,state[key]);
  if (finalize) input.value = val;
  if (val === state[key]) return;
  state[key] = val; changed();
}
function changed() { state.sort = true; state.expanded = false; render(); }
function demo() {
  state.guests = 12; state.hours = 3; state.period = 2; state.filters = new Set(['pool','hamam']);
  syncInputs(); changed();
}
[[nGuests,'guests'],[nHours,'hours']].forEach(([el,key]) => {
  el.addEventListener('input', () => changeField(key,el));
  el.addEventListener('change', () => changeField(key,el,true));
  el.addEventListener('blur', () => changeField(key,el,true));
});
qa('[data-step]').forEach((b) => b.addEventListener('click', () => {
  const [key,delta] = b.dataset.step.split(':');
  state[key] += Number(delta);
  syncInputs(); changed();
}));
period.addEventListener('change', () => { state.period = Number(period.value); changed(); });
qa('[data-filter]').forEach((b) => b.addEventListener('click', () => {
  const f = b.dataset.filter;
  if (state.filters.has(f)) state.filters.delete(f); else state.filters.add(f);
  changed();
}));
get('more').addEventListener('click', () => { state.expanded = !state.expanded; render(); });
get('example').addEventListener('click',demo);
get('reset').addEventListener('click', () => {
  Object.assign(state,{guests: 6,hours: 2,period: 0,filters: new Set(),expanded: false,sort: false});
  syncInputs();
  render();
});

function showPhoto(change = 0) {
  if (!activeRoom) return;
  photoIndex = (photoIndex + change + activeRoom.images) % activeRoom.images;
  roomImage.classList.remove('swap');
  roomImage.src = `./assets/${activeRoom.id}-${photoIndex+1}.webp`;
  roomImage.alt = `Интерьер: ${activeRoom.title}, фото ${photoIndex+1}`;
  if (change) requestAnimationFrame(() => roomImage.classList.add('swap'));
  get('photo-count').textContent = `${photoIndex+1} / ${activeRoom.images}`;
}
function openRoom(room, source) {
  if (dialog.open) return;
  activeRoom = room; photoIndex = 0; returnFocus = source || null;
  get('room-label').textContent = capacity(room);
  get('room-title').textContent = room.title;
  get('room-info').innerHTML = `<p>${room.note}</p>`;
  const cost = money(room);
  const breakdown = cost.extra ? `${cur(cost.basis)} + ${cur(cost.extra)} за доп. гостей в час` : `${cur(cost.basis)} в час, без доплат за гостей`;
  get('room-cost').innerHTML = room.limit ? `<strong>${cur(cost.total)}</strong><span>${tally(state.guests,people)} · ${tally(state.hours,hours)} · ${periodLabels[state.period]} · ${breakdown}. Без скидок и доп. услуг. Для визита на стыке тарифов уточните сумму.</span>` : `<strong>${cur(cost.basis)} / ч</strong><span>${periodLabels[state.period]} · базовый тариф до ${room.base} гостей. Вместимость и итог уточняются.</span>`;
  get('request-panel').hidden = true;
  get('copy-status').textContent = '';
  showPhoto();
  dialog.showModal();
  dialog.scrollTop = 0;
  document.body.classList.add('dialog-open');
}
for (const el of [roomList,get('unknown-rooms')]) el.addEventListener('click', (e) => {
  const target = e.target.closest('[data-room-card]');
  if (target) {
    const room = rooms.find((r) => r.id === target.dataset.roomCard);
    if (room) openRoom(room,target.querySelector('[data-room]'));
  }
});
q('.dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  document.body.classList.remove('dialog-open');
  activeRoom = null;
  if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
});
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
get('prev-photo').addEventListener('click', () => showPhoto(-1));
get('next-photo').addEventListener('click', () => showPhoto(1));
dialog.addEventListener('keydown', (event) => {
  if (event.target.closest('textarea')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showPhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
roomImage.addEventListener('touchstart', event => { dragX = event.changedTouches[0].clientX; },{passive:true});
roomImage.addEventListener('touchend', event => {
  const dx = event.changedTouches[0].clientX - dragX;
  if (Math.abs(dx) >= 55) showPhoto(dx > 0 ? -1 : 1);
},{passive:true});
get('build-request').addEventListener('click', () => {
  if (!activeRoom) return;
  const subtotal = activeRoom.limit ? ` В демо получилось ${cur(money(activeRoom).total)} без дополнительных услуг.` : ' Подскажите, сколько человек вмещает зал и сколько будет стоить визит?';
  const area = get('request-text');
  area.value = `Здравствуйте! Интересует зал «${activeRoom.title}»: ${tally(state.guests,people)}, ${tally(state.hours,hours)}, ${periodLabels[state.period]}. Дата и время: [указать].${subtotal} Подскажите, свободен ли зал и какая будет итоговая стоимость?`;
  get('request-panel').hidden = false;
  get('copy-status').textContent = '';
  area.focus();
});
get('copy-request').addEventListener('click', async () => {
  const area = get('request-text');
  const status = get('copy-status');
  try {
    await navigator.clipboard.writeText(area.value);
    status.textContent = 'Текст скопирован.';
  } catch {
    area.focus(); area.select();
    const copied = document.execCommand('copy');
    status.textContent = copied ? 'Текст скопирован.' : 'Текст выделен, его можно скопировать вручную.';
  }
});

const familyRates = {
  weekday: [
    ['09:00–12:30',300,220,270],
    ['12:30–15:30',380,270,270],
    ['15:30–22:00',450,270,450]
  ],
  weekend: [
    ['09:00–10:30',400,300,300],
    ['10:30–22:00',500,300,500]
  ]
};
qa('[data-family]').forEach((tab) => tab.addEventListener('click', () => {
  const key = tab.dataset.family;
  qa('[data-family]').forEach((b) => b.setAttribute('aria-pressed',String(b===tab)));
  get('family-price').innerHTML = `<table class="rate-table"><caption class="sr-only">${key === 'weekday' ? 'Будние тарифы' : 'Тарифы в выходные и праздники'} за первый час</caption><thead><tr><th scope="col">Время</th><th scope="col">Взрослые</th><th scope="col">Дети 3–12</th><th scope="col">Льготный</th></tr></thead><tbody>${familyRates[key].map(([time,...values]) => `<tr><th scope="row">${time}</th>${values.map((p) => `<td>${cur(p)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}));

const nav = get('navigation');
const navToggle = get('nav-toggle');
function navOpen(open) {
  nav.classList.toggle('open',open);
  navToggle.setAttribute('aria-expanded',String(open));
  navToggle.setAttribute('aria-label',open ? 'Закрыть меню' : 'Открыть меню');
  navToggle.innerHTML = ico(open ? 'close' : 'menu');
}
navToggle.addEventListener('click', () => navOpen(!nav.classList.contains('open')));
nav.querySelectorAll('a').forEach((a) => a.addEventListener('click',() => navOpen(false)));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { navOpen(false); navToggle.focus(); }
});

const prefersLess = matchMedia('(prefers-reduced-motion: reduce)');
const motionButton = get('motion-toggle');
const setMotion = (on) => {
  document.documentElement.dataset.motion = on ? 'on' : 'off';
  motionButton.innerHTML = ico(on ? 'pause' : 'play');
  motionButton.setAttribute('aria-label',on ? 'Приостановить анимации' : 'Включить анимации');
  motionButton.title = on ? 'Приостановить анимации' : 'Включить анимации';
  motionButton.setAttribute('aria-pressed',String(!on));
};
motionButton.hidden = prefersLess.matches;
prefersLess.addEventListener?.('change', (event) => { motionButton.hidden = event.matches; if (event.matches) setMotion(false); });
motionButton.addEventListener('click',() => setMotion(document.documentElement.dataset.motion !== 'on'));
if ('IntersectionObserver' in window && !prefersLess.matches) {
  document.documentElement.classList.add('js-reveal');
  const reveal = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('seen');
      reveal.unobserve(entry.target);
    }
  },{threshold:.12});
  qa('[data-reveal]').forEach((el) => reveal.observe(el));
}
if (new URLSearchParams(location.search).get('primer') === '12') demo(); else render();
