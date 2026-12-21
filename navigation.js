const paths = {
  box:'M12 2 2.5 7v10l9.5 5 9.5-5V7L12 2Zm0 20V12L2.5 7M12 12l9.5-5M7 4.7l9.5 5',
  gear:'M10 2h4l.6 2.5 2.1.9 2.2-1.3 2.9 2.9-1.3 2.2.9 2.1 2 .5v3l-2.5.6-.9 2.1 1 1.6-2.8 2.8-2.1-1.3-2.1.9-.5 2h-3l-.7-2.5-2.1-.9-2.2 1.3-2.8-2.8L4 16.4l-.9-2.1L1 14v-4l2.5-.6.9-2.1-1.3-2.2L6 2.3l2.1 1.3L10 3Zm5.6 10a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  game:'M8 5h8q4 0 5 5l1 7q-1 5-6-1H8q-5 6-6 1l1-7q1-5 5-5Zm-2 6h4M8 9v4m7-1h.2M18 10h.2',
  mark:'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
  book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2',
  steps:'M2 20h20V4h-7v5H9v5H2Z',
  left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',close:'M6 6l12 12M6 18 18 6',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5'
};
function icon(key) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
{
const header = document.querySelector('.lab-header');
const section = header.dataset.section;
const root = header.dataset.root || (section ? '../' : './');
header.innerHTML = `<div class="wrap bar">
<a class="lab-brand" href="${root}" aria-label="WeDo Lab, главная"><span class="brick"><i></i><i></i><i></i></span>WeDo <em>Lab</em></a>
<nav aria-label="Разделы"><a href="${root}index.html#lessons" data-icon="book">Уроки</a>
<a href="${root}index.html#parts" data-icon="gear">Механизмы</a>
<a href="${root}programming/index.html" data-icon="code">Программирование</a>
<a href="${root}games/index.html" data-icon="game">Игры</a>
</nav>
${section ? '<a class="saved" data-icon="mark" href="' + root + 'index.html#saved">Избранное</a>' : '<button class="saved" data-icon="mark" id="saved">Избранное</button>'}
</div>
`;
if (section) header.querySelector('nav a[href*="'+section+'"]').setAttribute('aria-current','page');
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
}
