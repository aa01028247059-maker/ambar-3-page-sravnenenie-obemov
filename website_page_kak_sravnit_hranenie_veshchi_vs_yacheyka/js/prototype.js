/* =============================================
   Только для прототипа — НЕ переносить на сайт.
   Повторяет поведение main.js темы для готовых
   блоков: аккордеон FAQ и видео отзывов.
   ============================================= */

// Аккордеон FAQ — как initFaqAccordion() в main.js сайта
document.querySelectorAll('.faq_items').forEach((list) => {
  const items = list.querySelectorAll('.faq_item');
  items.forEach((item) => {
    item.addEventListener('click', () => {
      const isActive = item.classList.contains('active');
      items.forEach((el) => el.classList.remove('active', 'is-anchored'));
      if (!isActive) item.classList.add('active');
    });
  });
  if (items[0]) items[0].classList.add('active');
});

// Видео отзывов: источник подставляется при первом нажатии,
// как у lazy-video--on-demand темы
document.querySelectorAll('.reviews_slide_video').forEach((box) => {
  const video = box.querySelector('video[data-src]');
  if (!video) return;
  box.addEventListener('click', () => {
    if (!video.src) video.src = video.dataset.src;
    if (video.paused) video.play();
    else video.pause();
  });
  video.addEventListener('play', () => box.classList.add('is-playing'));
  video.addEventListener('pause', () => box.classList.remove('is-playing'));
});
