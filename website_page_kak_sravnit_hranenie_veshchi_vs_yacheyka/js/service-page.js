/* =============================================
   Амбар — шаблон страницы услуги для физических лиц.
   Один файл на все страницы услуг: настройки страницы — в CONFIG.

   1. Ссылки в личный кабинет с типом услуги
   2. Мобильная нижняя панель
   3. Общая форма сайта «Заказать звонок» (#callback-popup): аналитика — откуда открыли,
      начало заявки и отправка
   4. Боковые колонки: закрепляемые связки «Почему АМБАР» + «Есть вопросы?»
      и «Не нашли ответ?» + «Справочный центр» выше окна
   5. Аналитика (window.dataLayer)

   Подключать с defer. Окно #callback-popup и Fancybox на сайте уже есть — их подключает тема.
   Персональные данные в адреса и аналитику не передаются.
   ============================================= */

// Настройки страницы
const CONFIG = {
  // Код страницы для ссылки помощника (ТЗ «Услуги для физлиц», А2.3): s01…s16
  pageCode: 's17',
  // Вход в кабинет с типом услуги (ТЗ «Хранение мотоциклов», раздел 7).
  // Имена параметров рабочие — согласовать с разработчиком кабинета.
  // Авторизованного посетителя кабинет сам направляет к оформлению
  lkUrl: 'https://newlk.ambar-sklad.ru/login',
  lkParams: { service: 'kak-sravnit-hranenie-veshchi-vs-yacheyka', src: 's17' },
};

const PAGE = document.querySelector('.service_page');

/* ---------- Аналитика ---------- */

// Названия событий — из общего ТЗ (A6: main_cta_click, price_form_open, price_form_submit,
// messenger_click, lk_click, blog_link_click, related_service_click) и ТЗ страницы (раздел 11);
// определений событий в ТЗ нет — сверить с действующей аналитикой
function track(event, params = {}) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(Object.assign({ event, page: CONFIG.pageCode }, params));
}

// Откуда открыта форма — попадёт в событие отправки
let formOpenedFrom = '';

function initAnalytics() {
  // Слушается документ, а не сама страница: мобильная нижняя панель на сайте может стоять вне main
  document.addEventListener('click', (event) => {
    // Переход в кабинет (общее ТЗ, A6): кнопки «Оформить хранение…» и слово «Войти» первого экрана.
    // Кнопка — ещё и основная кнопка своего блока, поэтому вместе с lk_click уходит main_cta_click
    const cabinet = event.target.closest('[data-lk-link], .service_hero_login a');
    if (cabinet) track('lk_click', { placement: cabinet.dataset.place || '' });

    const target = event.target.closest('[data-event]');
    if (!target) return;

    const name = target.dataset.event;
    if (name === 'price_form_open') formOpenedFrom = target.dataset.place || '';

    const params = {};
    if (target.dataset.place) params.placement = target.dataset.place;
    if (target.dataset.channel) params.channel = target.dataset.channel;
    track(name, params);
  });

  // Телефон — в шапке и подвале темы. Окно «Заказать звонок» открывают и кнопки страницы
  // (с местом), и кнопки темы — шапка, подвал (без места): запоминаем последнее открытие
  document.addEventListener('click', (event) => {
    if (event.target.closest('a[href^="tel:"]')) track('phone_click');
    const opener = event.target.closest('a[href="#callback-popup"]');
    if (opener) formOpenedFrom = opener.dataset.place || '';
  });

  // Блок документов появился на экране
  const documents = PAGE.querySelector('[data-service-documents]');
  if (documents && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, instance) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        track('docs_view');
        instance.disconnect();
      }
    }, { threshold: 0.4 });
    observer.observe(documents);
  }
}

/* ---------- 1. Ссылки в кабинет ---------- */

function initCabinetLinks() {
  const url = CONFIG.lkUrl + '?' + new URLSearchParams(CONFIG.lkParams).toString();
  PAGE.querySelectorAll('[data-lk-link]').forEach((link) => {
    link.href = url;
  });
}

/* ---------- 2. Мобильная нижняя панель ---------- */

// Панель появляется, когда первый экран прокручен, и прячется, пока открыто окно
function initStickyPanel() {
  const panel = PAGE.querySelector('[data-service-sticky]');
  const hero = PAGE.querySelector('.service_hero');
  if (!panel || !hero || !('IntersectionObserver' in window)) return;

  const POPUP = '.fancybox__container, .fancybox-container, .cf7_result_popup';
  let pastHero = false;
  let popupOpen = false;

  const update = () => {
    const visible = pastHero && !popupOpen;
    panel.hidden = !visible;
    // Класс на <html> — странице нужен отступ снизу под панель (service-page.css)
    document.documentElement.classList.toggle('service-sticky-visible', visible);
  };

  new IntersectionObserver((entries) => {
    const entry = entries[0];
    pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    update();
  }).observe(hero);

  const checkPopup = () => {
    const open =
      Boolean(document.querySelector(POPUP)) || document.body.classList.contains('cf7-result-open');
    if (open !== popupOpen) {
      popupOpen = open;
      update();
    }
  };
  new MutationObserver(checkPopup).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
  });
}

/* ---------- 3. Общая форма сайта «Заказать звонок» ---------- */

// Своей формы на страницах услуг нет (решение пользователя 08.12.2026): кнопки «Заказать звонок»,
// «Получить расчёт…» и «Задать вопрос» открывают общее окно сайта #callback-popup — одно поле
// телефона. Окно открывает тема по data-fancybox, она же проверяет поле, показывает результат
// и считает цели. Шаблон только передаёт в аналитику, что произошло с окном на этой странице.
// Fancybox переносит окно в свой контейнер, поэтому события слушаются у документа,
// а поле и форма опознаются по id окна выше по дереву
function initCommonForm() {
  const insidePopup = (target) => Boolean(target.closest && target.closest('#callback-popup'));

  // Начало заявки — первое действие в окне
  let started = false;
  const onStart = (event) => {
    if (started || !insidePopup(event.target)) return;
    started = true;
    track('lead_start');
  };
  document.addEventListener('input', onStart);
  document.addEventListener('change', onStart);

  // Успешная отправка — событие Contact Form 7 формы в окне (всплывает до документа);
  // placement — кнопка, которой окно открыли (пусто — кнопка темы: шапка, подвал)
  document.addEventListener('wpcf7mailsent', (event) => {
    if (!insidePopup(event.target)) return;
    track('price_form_submit', { placement: formOpenedFrom });
  });
}

/* ---------- 4. Закрепляемые связки боковых колонок ---------- */

// Две связки: «Почему АМБАР» + «Есть вопросы?» в потоке блоков (едет до конца блока «Что входит
// в хранение») и «Не нашли ответ?» + «Справочный центр» в блоке вопросов (едет до низа последнего
// вопроса) — границу задаёт service-page.css. Связка закрепляется под шапкой. Если связка выше
// окна, при прокрутке вниз она едет с содержанием, пока её низ не подойдёт к низу окна
// на --marg-sticky-bottom, и закрепляется там; при прокрутке вверх — пока верх связки не встанет
// под шапкой. Скрипт меняет только top закрепления; когда связка помещается в окно, top остаётся
// из дизайн-системы. На ширине до 975 px связки не закреплены — скрипт ничего не меняет
function initStickyBundles() {
  PAGE.querySelectorAll('[data-service-split-sticky], [data-service-faq-sticky]').forEach((sticky) => {
    let base = 0;    // top закрепления по дизайн-системе
    let bottom = 0;  // отступ закреплённой снизу связки от низа окна
    let start = 0;   // прокрутка, с которой связка доезжает до top
    let room = 0;    // насколько связка выше окна — столько она может проехать
    let moved = 0;   // сколько уже проехала: 0 — верх под шапкой, room — низ у края окна
    let last = window.scrollY;

    const measure = () => {
      const { position, top } = sticky.style;
      // top из стилей видно без своей записи, положение в потоке — только без закрепления
      sticky.style.top = '';
      const styles = getComputedStyle(sticky);
      sticky.style.position = 'static';
      const box = sticky.getBoundingClientRect();
      sticky.style.position = position;
      sticky.style.top = top;
      if (styles.position !== 'sticky') { // узкий экран: связка не закреплена
        room = 0;
        moved = 0;
        return;
      }
      base = parseFloat(styles.top) || 0;
      bottom = parseFloat(styles.getPropertyValue('--marg-sticky-bottom')) || 0;
      start = box.top + window.scrollY - base;
      room = Math.max(0, box.height + base + bottom - window.innerHeight);
      moved = Math.min(moved, room);
    };

    const update = () => {
      const y = window.scrollY;
      if (y <= start) moved = 0; // связка ещё в потоке — едет с содержанием
      else moved = Math.min(room, y - start, Math.max(0, moved + (y - last)));
      last = y;
      sticky.style.top = moved ? base - moved + 'px' : '';
    };

    let frame = 0;
    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); });
    }, { passive: true });
    window.addEventListener('resize', () => { measure(); update(); });
    window.addEventListener('load', () => { measure(); update(); });
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => { measure(); update(); }).observe(sticky);
    }
    measure();
    update();
  });
}

/* ---------- Запуск ---------- */

if (PAGE) {
  initCabinetLinks();
  initStickyPanel();
  initCommonForm();
  initStickyBundles();
  initAnalytics();
}
