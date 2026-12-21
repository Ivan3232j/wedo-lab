const $ = selector => document.querySelector(selector);
const order = ['wheel-base','gear-reduction','motor-mount','sensor-mount'];
const mechanisms = catalog.filter(item=>!item.project).sort((a,b)=>
  (order.indexOf(a.id)+1 || 100) - (order.indexOf(b.id)+1 || 100));
const tints = ['#dcf5e8','#fff0d3','#eae5ff','#dceeff','#ffe4df','#e2f5fc','#f0ecff'];
const saved = new Set(JSON.parse(localStorage.getItem('lab-saved') || '[]'));
const modal = $('#modal');
const body = $('#body');
const folder = item => item.lesson ? 'lessons/08/' : 'models/'+encodeURIComponent(item.id)+'/';
const image = (item, index=0) => folder(item)+(item.lesson?'preview.png':index+'.webp');
function count(n, forms) {
  const d = n%10;
  const form = n%100>=11 && n%100<=14 ? 2 : d===1 ? 0 : d>1 && d<5 ? 1 : 2;
  return n+' '+forms[form];
}
const pieces = item => count(item.count,['деталь','детали','деталей']);
const steps = item => count(item.steps,['шаг','шага','шагов']);
function favorite(button,item) {
  const selected = saved.has(item.id);
  button.classList.toggle('on',selected);
  button.setAttribute('aria-pressed',selected);
  button.title = selected ? 'Убрать из избранного' : 'В избранное';
  button.setAttribute('aria-label',button.title+' · '+item.title);
  button.innerHTML = icon('mark');
  button.onclick = () => {
    if (saved.has(item.id)) saved.delete(item.id);
    else saved.add(item.id);
    localStorage.setItem('lab-saved',JSON.stringify([...saved]));
    refresh();
    if (modal.open) favorites();
  };
}
function cards(container, items, empty) {
  container.replaceChildren();
  if (!items.length) container.textContent = empty || '';
  for(const item of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.style.setProperty('--tint', tints[Math.max(0,mechanisms.indexOf(item))%tints.length]);
    card.innerHTML = '<button class="tile"><div class="pic"><img alt="" loading="lazy"></div><div class="cardInfo"><h3></h3><small></small></div></button><button class="save"></button>';
    card.querySelector('img').src = image(item);
    card.querySelector('h3').textContent = item.title.replace(/(\d+) → (\d+)/, '$1 → $2');
    card.querySelector('small').textContent = pieces(item)+' · '+steps(item);
    card.querySelector('.tile').onclick = () => details(item);
    favorite(card.querySelector('.save'),item);
    container.append(card);
  }
}
function openPanel(zoom=false) {
  modal.classList.toggle('zoom',zoom);
  if(!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function favorites() {
  body.innerHTML = '<div class="panel"><h2>Избранное</h2><div class="grid"></div></div>';
  cards(body.querySelector('.grid'),catalog.filter(item=>saved.has(item.id)),'Нажми на закладку рядом с моделью, чтобы сохранить её здесь.');
  openPanel();
}
function details(item) {
  body.innerHTML = `<img class="preview" alt=""><div class="panel"><h2></h2><p></p>
    <div class="actions"><a class="primary" href="${folder(item)}instructions.pdf">${icon('book')} Открыть PDF</a>
    <a class="secondary" href="${folder(item)}instructions.pdf" download>Скачать PDF</a></div>
    <small>${pieces(item)} · ${steps(item)} · ${item.lesson?'Пробная сборка':item.status==='PHYSICAL_VALIDATED'?'Сборка подтверждена преподавателем':'Пройдена цифровая проверка'}</small></div>`;
  body.querySelector('img').src = image(item);
  body.querySelector('h2').textContent = item.title;
  body.querySelector('p').textContent = item.description;
  const panel = body.querySelector('.panel');
  for(const [name,entries] of [['Программа',item.program],['Опыты',item.experiments]]) {
    if(!entries?.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = name;
    const list = document.createElement('ol');
    for(const text of entries) {
      const li = document.createElement('li');
      li.textContent = text;
      list.append(li);
    }
    panel.append(heading,list);
  }
  if(item.program) panel.insertAdjacentHTML('beforeend','<a class="primary" href="programming/index.html">Открыть редактор программ</a>');
  openPanel();
}
function refresh() {
  const query = $('input').value.trim().toLowerCase().replaceAll('ё','е');
  cards($('#cards'),mechanisms.filter(item=>[item.title,item.description].join(' ').toLowerCase().replaceAll('ё','е').includes(query)),'Такого механизма пока нет.');
}
function navigate() {
  const current = location.hash === '#parts' ? '#parts' : '#lessons';
  const lessons = current === '#lessons';
  $('#course').hidden = !lessons;
  $('#parts').hidden = lessons;
  document.querySelectorAll('nav a').forEach(a=>{
    if(a.hash===current) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(location.hash==='#saved') {
    history.replaceState(null,'',location.pathname);
    favorites();
  }
  window.scrollTo(0,0);
}
$('#saved').onclick = favorites;
$('.close').onclick = ()=>modal.close();
modal.onclick = event=>{if(event.target===modal) modal.close()};
$('input').oninput = refresh;
for(let n=1;n<=36;n++) {
  const slot=document.createElement('li');
  slot.innerHTML = `<strong>Урок ${n}</strong><span>Скоро</span>`;
  if(n===8) {
    const crane = {
      lesson:n, title:'Башенный кран', count:93, steps:52,
      description:'Собери лебёдку и узнай, как червячная передача помогает поднимать груз. Приготовь шнур из набора и позови преподавателя для первого запуска.',
      program:['Подключи мотор к порту A. Проверь заправку шнура по последней странице PDF.',
        'Без груза включи мотор на 0,2 секунды при мощности 2 и останови. Проверь направление намотки.',
        'Для спуска смени направление. Останови мотор до того, как петля дойдёт до шкива.']
    };
    slot.className='available';
    slot.innerHTML='<button><strong>Урок 8</strong><img src="lessons/08/preview.png" alt=""><b>Башенный кран</b><span>52 шага · 90 минут →</span></button>';
    slot.firstChild.onclick=()=>details(crane);
  }
  $('#slots').append(slot);
}
window.addEventListener('hashchange',navigate);
navigate();
refresh();
