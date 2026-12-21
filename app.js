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
const lessons = {
  8: {title:'Башенный кран',steps:52},
  9: {title:'Кузнечный молот',steps:53}
};
for(let n=1;n<=36;n++) {
  const slot=document.createElement('li');
  slot.innerHTML = `<strong>Урок ${n}</strong><span>Скоро</span>`;
  const lesson = lessons[n];
  if(lesson) {
    const path='lessons/'+String(n).padStart(2,'0')+'/';
    slot.className='available';
    slot.innerHTML=`<a href="${path}"><strong>Урок ${n}</strong><img src="${path}preview.png" alt=""><b>${lesson.title}</b><span>${steps(lesson)} · 90 минут →</span></a>`;
  }
  $('#slots').append(slot);
}
window.addEventListener('hashchange',navigate);
navigate();
refresh();
