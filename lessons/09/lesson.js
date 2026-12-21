const one = selector => document.querySelector(selector);
const parts = [
  ['Мотор','Мотор вращает короткую ось. На неё надета маленькая шестерня. Вспомни, что приводило в движение молоты в старой кузнице.'],
  ['Две шестерни','Маленькая шестерня с 8 зубьями вращает большую с 24 зубьями. Большая вращается медленнее. Как думаешь, в какую сторону?'],
  ['Кулачок','На оси большого колеса сидит деталь с голубым выступом. При вращении выступ нажимает на серую дорожку, а затем освобождает её.'],
  ['Рычаг и ось','Две зелёные балки качаются на чёрной оси. Когда короткий конец идёт вниз, длинный поднимается вместе с головкой.'],
  ['Молот и наковальня','Когда кулачок отпускает рычаг, головка под собственным весом опускается к голубым плиткам. Чёрная опора под ними — наковальня.']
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
  'Проследи, оторвался ли кулачок от дорожки после удара. Головка должна опуститься свободно.',
  'Это может быть часть оборота. Если ничего не заедает, повтори короткий пуск с преподавателем. Смотри на голубой выступ.',
  'Нажми «Стоп» и выключи хаб. С преподавателем проверь порт A, крепление мотора и шестерни. При заедании не увеличивай мощность.'
];
const choices=[...document.querySelectorAll('.choices button')];
choices.forEach((el,i)=>el.onclick=()=>{
  choices.forEach(b=>b.setAttribute('aria-pressed',b===el));
  one('.answer').textContent=responses[i];
});
one('.measure').oninput=()=>{
  const [a,b]=[...document.querySelectorAll('.measure input')].map(el=>el.valueAsNumber);
  const result=one('output');
  if (![a,b].every(Number.isFinite)) result.textContent='';
  else if (![a,b].every(Number.isInteger) || a<1 || b<0) result.textContent='Запиши целые числа. Нужен хотя бы один полный оборот.';
  else if (a===b) result.textContent='Совпало! За один полный оборот кулачка молот поднялся один раз.';
  else result.textContent='Числа различаются. Начни и закончи с выступом наверху. Считай только полные обороты и подъёмы. Если рычаг заедает, останови мотор.';
};
