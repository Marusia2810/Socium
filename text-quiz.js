/* SOCIUM text recognition practice: independent author and title answers. */
(()=>{
'use strict';
const data=window.SOCIUM_TEXT_QUIZ_DATA;
if(!Array.isArray(data)||!data.length)return;
const priorRender=render;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const exams={oct:'29.10–04.11.2026',nov:'27.11–03.12.2026'};
let deck=[],idx=0,score=0,misses=[],choice=null,answered=false,filter='all',mode='options',correct=[false,false],given=['',''],session=false;
const shuffle=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const distinct=(items,key)=>[...new Map(items.map(x=>[x[key],x])).values()];
function optionsFor(q,key){
 // Prioritize plausible same-author works and works from the same exam.
 const others=data.filter(x=>x[key]!==q[key]);
 const priority=key==='title'?shuffle(others.filter(x=>x.author===q.author)):[];
 const same=shuffle(others.filter(x=>x.exam===q.exam));
 const pool=distinct([...priority,...same,...shuffle(others)],key).slice(0,3);
 return shuffle([q,...pool]).map(x=>x[key]);
}
function start(items){
 deck=shuffle(items||data.filter(x=>filter==='all'||x.exam===filter));idx=0;score=0;misses=[];answered=false;choice=null;session=true;draw();
}
function renderPage(){
 document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='practice'));
 document.getElementById('nav')?.classList.remove('open');
 shell('PRACTICE / TEXTS','Угадай автора и текст','Тренируй узнавание произведений из списков обязательного чтения к зачётам.',
 '<div class="socium-textquiz" id="socium-textquiz"><div class="tq-top"><button class="gloss-ticket-button" data-page="practice">← К практике</button><span>35 произведений из двух зачётов</span></div><div class="tq-controls content-card"><label>Список текстов<select id="tq-filter"><option value="all">Все тексты (35)</option><option value="oct">29.10–04.11 (17)</option><option value="nov">27.11–03.12 (18)</option></select></label><label>Режим<select id="tq-mode"><option value="options">С вариантами ответа</option><option value="recall">Без вариантов · самопроверка</option></select></label><button class="action" id="tq-restart" type="button">Начать заново</button></div><div id="tq-stage"></div></div>');
 const root=document.getElementById('socium-textquiz');
 root.querySelector('#tq-filter').value=filter;root.querySelector('#tq-mode').value=mode;
 root.addEventListener('change',e=>{
  if(e.target.id==='tq-filter'){filter=e.target.value;start();return}
  if(e.target.id==='tq-mode'){mode=e.target.value;start();return}
  if(!answered&&e.target.matches('input[type=radio]')){const form=root.querySelector('#tq-answer-form');const button=form?.querySelector('[type=submit]');if(button)button.disabled=!(form.querySelector('[name=author]:checked')&&form.querySelector('[name=title]:checked'))}
 });
 root.addEventListener('submit',e=>{
  if(e.target.id!=='tq-answer-form')return;e.preventDefault();if(answered||!deck[idx])return;
  const values=new FormData(e.target);given=[String(values.get('author')||'').trim(),String(values.get('title')||'').trim()];
  if(mode==='options'&&given.some(x=>!x))return;
  if(mode==='options'){const q=deck[idx];correct=[given[0]===q.author,given[1]===q.title];window.SOCIUM_VOSHIKI?.award('text',correct.flatMap((ok,i)=>ok?[data.indexOf(q)+':'+i]:[]))}else correct=[false,false];
  answered=true;draw(true);
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  switch(b.id){
   case 'tq-restart':start();break;
   case 'tq-skip':if(!answered&&deck[idx]){given=['',''];correct=[false,false];answered=true;draw(true)}break;
   case 'tq-next':if(answered){if(mode==='recall'){correct=[!!root.querySelector('#tq-self-author')?.checked,!!root.querySelector('#tq-self-title')?.checked]}score+=Number(correct[0])+Number(correct[1]);if(!correct.every(Boolean))misses.push(deck[idx]);idx++;answered=false;choice=null;draw(true)}break;
   case 'tq-retry':if(misses.length)start(misses);break;
   case 'tq-all':start();break;
  }
 });
 if(!session)start();else draw();
}
function radio(name,label,options){return '<fieldset class="tq-options"><legend>'+label+'</legend>'+options.map(v=>'<label class="tq-option"><input type="radio" name="'+name+'" value="'+esc(v)+'"><span>'+esc(v)+'</span></label>').join('')+'</fieldset>'}
function draw(focus=false){
 const stage=document.getElementById('tq-stage');if(!stage)return;
 const q=deck[idx];
 if(!q){
  const max=deck.length*2,pct=max?Math.round(score/max*100):0;
  stage.innerHTML='<section class="content-card tq-result" tabindex="-1"><h2>Тренировка завершена</h2><p class="tq-score">'+score+' / '+max+' баллов · '+pct+'%</p><p>'+ (misses.length?'Повтори '+misses.length+' произведений, где допустил ошибку.':'Все авторы и названия определены верно!')+'</p><div class="tq-actions">'+(misses.length?'<button class="action" id="tq-retry">Повторить ошибки</button>':'')+'<button class="gloss-ticket-button" id="tq-all">Новая тренировка</button></div>'+(misses.length?'<div class="tq-misses"><h3>Повторить</h3>'+misses.map(x=>'<p><strong>'+esc(x.author)+'</strong> — '+esc(x.title)+'</p>').join('')+'</div>':'')+'</section>';
  if(focus)stage.querySelector('.tq-result')?.focus();return;
 }
 if(!choice)choice={authors:optionsFor(q,'author'),titles:optionsFor(q,'title')};
 const progress=Math.round(idx/deck.length*100);
 const question='<div class="tq-progress"><span>Задание '+(idx+1)+' из '+deck.length+'</span><span>Баллы: '+score+' / '+(deck.length*2)+'</span></div><div class="progress-track"><div class="progress-fill" style="width:'+progress+'%"></div></div><article class="tq-prompt"><span class="tq-label">Учебный пересказ · '+exams[q.exam]+'</span><p>'+esc(q.prompt)+'</p></article>';
 let body;
 if(!answered){
  const fields=mode==='options'?'<div class="tq-answer-grid">'+radio('author','Кто автор?',choice.authors)+radio('title','Как называется произведение?',choice.titles)+'</div>':'<div class="tq-answer-grid tq-recall"><label>Автор<input name="author" placeholder="Напиши автора" maxlength="160" autocomplete="off"></label><label>Название<input name="title" placeholder="Напиши название" maxlength="160" autocomplete="off"></label></div>';
  body='<form id="tq-answer-form">'+fields+'<div class="tq-actions"><button type="submit" class="action" '+(mode==='options'?'disabled':'')+'>'+(mode==='options'?'Проверить ответ':'Сверить с ответом')+'</button><button type="button" class="gloss-ticket-button" id="tq-skip">Не знаю · показать ответ</button></div></form>';
 }else{
  const resultLine=(label,value,answer,ok)=>'<div class="tq-answer-line"><span>'+label+'</span><strong>'+esc(answer)+'</strong>'+(value?'<small>Твой ответ: '+esc(value)+'</small>':'')+(mode==='options'?'<small class="tq-'+(ok?'good':'bad')+'">'+(ok?'Верно':'Неверно')+'</small>':'')+'</div>';
  body='<section class="tq-feedback" tabindex="-1" aria-live="polite"><h3>'+(mode==='options'?(correct.every(Boolean)?'Отлично, оба ответа верны!':correct.some(Boolean)?'Один ответ верный':'Правильный ответ'):'Сравни с правильным ответом')+'</h3>'+resultLine('Автор',given[0],q.author,correct[0])+resultLine('Произведение',given[1],q.title,correct[1])+'<p class="tq-explain"><strong>Почему:</strong> '+esc(q.why)+'</p><p class="tq-source"><strong>Читать к зачёту:</strong> '+esc(q.portion)+'</p>'+(mode==='recall'?'<div class="tq-self"><label><input id="tq-self-author" type="checkbox"> Я правильно назвал автора</label><label><input id="tq-self-title" type="checkbox"> Я правильно назвал произведение</label></div>':'')+'</section><div class="tq-actions"><button type="button" class="action" id="tq-next">'+(idx===deck.length-1?'Показать результат':'Следующее задание →')+'</button></div>';
 }
 stage.innerHTML='<section class="content-card tq-card" tabindex="-1">'+question+body+'</section>';
 if(focus)stage.querySelector(answered?'.tq-feedback':'.tq-card')?.focus();
}
render=function(page){if(page==='text-quiz')return renderPage();return priorRender(page)};
window.SOCIUM_TEXT_QUIZ={count:data.length};
})();
