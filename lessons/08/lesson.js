const one = selector => document.querySelector(selector);
const parts = [
  ['Мотор', 'Белый мотор вращает серую ось. Программа задаёт направление, мощность и время. Какой параметр ты изменишь, чтобы опустить груз?'],
  ['Червяк и шестерня', 'Серая деталь похожа на винт. Её виток толкает зубья большого колеса. Колесо поворачивается медленнее мотора и крутит ось барабана.'],
  ['Барабан лебёдки', 'Между двумя зелёными балками спрятана катушка. Она наматывает шнур, свободная часть становится короче, и груз поднимается.'],
  ['Шкив', 'Голубое колёсико на конце стрелы направляет шнур вниз. Канавка по краю помогает шнуру оставаться на колёсике.'],
  ['Хаб и основание', 'Хаб питает мотор и передаёт команды. Мы поставили его внизу со стороны, противоположной грузу. Его вес помогает крану сохранять равновесие.']
];
let current = 0;
const markers = [...document.querySelectorAll('.map button')];
function show(i) {
  current=i;
  markers.forEach((el,n)=>el.setAttribute('aria-pressed',n===i));
  one('#number').textContent='УЗЕЛ '+(i+1)+' ИЗ 5';
  one('#part').textContent=parts[i][0];
  one('#explain').textContent=parts[i][1];
  one('#next').textContent=i===4?'Сначала ↺':'Дальше →';
}
markers.forEach((el,i)=>{
  el.setAttribute('aria-label',parts[i][0]);
  el.onclick=()=>show(i);
});
one('#next').onclick=()=>show((current+1)%parts.length);
show(0);
function progress(){
  const n=document.querySelectorAll('.checks :checked').length;
  one('#progress').textContent=n===5?'Все пять этапов отмечены. Позови преподавателя для проверки.':'Собрано этапов — '+n+' из 5';
}
one('.checks').onchange=progress;
progress();
const responses=[
  'Запомни это направление для подъёма. Для спуска выбери «влево» и проверь коротким пуском.',
  'Поменяй «вправо» на «влево» и повтори один короткий пуск без груза. Направление зависит от намотки.',
  'Нажми «Стоп» и выключи хаб. Вместе с преподавателем проверь порт A, свободный ход шнура и зацепление шестерни. Не повышай мощность при заклинивании.'
];
const choices=[...document.querySelectorAll('.choices button')];
choices.forEach((el,i)=>el.onclick=()=>{
  choices.forEach(b=>b.setAttribute('aria-pressed',b===el));
  one('.answer').textContent=responses[i];
});
one('.measure').oninput=()=>{
  const [a,b]=[...document.querySelectorAll('.measure input')].map(el=>el.valueAsNumber);
  const diff=Math.round((b-a)*100)/100;
  one('output').textContent= !Number.isFinite(diff)?'':Math.min(a,b)<0?'Введи высоту от нуля.':
    diff===0?'Высота одинаковая. Была ли слабина у шнура?':
    'Во втором опыте груз поднялся на '+Math.abs(diff).toLocaleString('ru')+' мм '+(diff>0?'выше.':'ниже.')+' А что ты ожидал?';
};
