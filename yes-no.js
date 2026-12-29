/* SOCIUM Да/нет — practice, local per-account session. */
(() => {
  'use strict';
  const bank=window.SOCIUM_YN_BANK;
  if(!Array.isArray(bank)||bank.length!==1000)return;
  const before=render, byId=new Map(bank.map(q=>[q.id,q]));
  const categories=[...new Set(bank.map(q=>q.cat))].sort((a,b)=>a.localeCompare(b,'ru'));
  const types=['Теория','Понятия','Задачи'];
  const sizes=[10,20,50,100,1000];
  const esc=v=>escapeHTML(String(v??''));
  const freshPrefs=()=>({cat:'',kind:'',size:20});
  let scope=null,prefs=freshPrefs(),session=null;
  const account=()=>{const x=window.SOCIUM_QUIZ_ACCOUNT;return x?.phase==='member'&&x.id?String(x.id):null};
  const key=id=>'socium-yes-no:v1:'+encodeURIComponent(id);
  const scopeReady=()=>scope!==null&&scope===account()&&document.documentElement.dataset.sociumAccess==='member';
  const eligible=(p)=>bank.filter(q=>(!p.cat||p.cat===q.cat)&&(!p.kind||p.kind===q.kind));
  function normalizedPrefs(raw){
    return {cat:categories.includes(raw?.cat)?raw.cat:'',kind:types.includes(raw?.kind)?raw.kind:'',size:sizes.includes(Number(raw?.size))?Number(raw.size):20};
  }
  function validSession(s){
    if(!s||!Array.isArray(s.deck)||!s.deck.length||s.deck.length>bank.length||
       new Set(s.deck).size!==s.deck.length||!s.deck.every(id=>byId.has(id))||
       !Number.isInteger(s.pos)||s.pos<0||s.pos>s.deck.length||!s.answers||typeof s.answers!=='object')return null;
    const answers={};
    for(let i=0;i<s.deck.length;i++){
      const id=s.deck[i],v=s.answers[id];
      if(i<s.pos&&typeof v!=='boolean')return null;
      if(i<=s.pos&&typeof v==='boolean')answers[id]=v;
    }
    return {deck:[...s.deck],pos:s.pos,answers,label:String(s.label||'Все дисциплины').slice(0,200)};
  }
  function loadScope(){
    const next=account();
    if(next===scope)return;
    scope=next;prefs=freshPrefs();session=null;
    if(!scope)return;
    try{const saved=JSON.parse(localStorage.getItem(key(scope))||'null');prefs=normalizedPrefs(saved?.prefs);session=validSession(saved?.session)}catch{}
  }
  function save(){
    if(!scopeReady())return;
    try{localStorage.setItem(key(scope),JSON.stringify({prefs,session}))}catch{}
  }
  function shuffle(list){
    const deck=[...list];
    for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
    return deck;
  }
  function createSession(ids,label){
    session={deck:shuffle(ids),pos:0,answers:{},label};
    save();
  }
  function startNormal(){
    const pool=eligible(prefs),size=Math.min(prefs.size,pool.length);
    if(!size)return false;
    createSession(shuffle(pool).slice(0,size).map(q=>q.id),[prefs.cat||'Все дисциплины',prefs.kind||'Все форматы'].join(' · '));
    return true;
  }
  function stats(s){
    const entries=Object.entries(s.answers).filter(([id,v])=>s.deck.includes(id)&&typeof v==='boolean');
    const correct=entries.filter(([id,v])=>v===byId.get(id).a).length;
    return {answered:entries.length,correct,wrong:entries.length-correct,errors:entries.filter(([id,v])=>v!==byId.get(id).a).map(([id])=>id)};
  }
  const opts=(arr,current,label,empty)=>'<option value="">'+esc(empty)+'</option>'+arr.map(x=>'<option value="'+esc(x)+'" '+(x===current?'selected':'')+'>'+esc(x)+'</option>').join('');
  function practiceEntry(){
    if(app.querySelector('#socium-yn-entry'))return;
    const lead=app.querySelector('.page-lead');if(!lead)return;
    const entry=document.createElement('section');
    entry.id='socium-yn-entry';entry.className='content-card socium-yn-entry';
    entry.innerHTML='<div><h3>Да / нет</h3><p>1000 олимпиадных тезисов · семь дисциплин · объяснение после каждого ответа</p></div><button class="action" type="button">Начать тренировку →</button>';
    entry.querySelector('button').addEventListener('click',()=>render('yes-no'));
    lead.after(entry);
  }
  function updatePool(){
    const root=document.getElementById('socium-yn');
    if(!root)return;
    const available=eligible(prefs).length;
    const count=root.querySelector('#yn-pool'),start=root.querySelector('[data-yn-action="start"]');
    count.textContent='Доступно: '+available+' заданий';
    start.disabled=available===0;
  }
  function updateStage(focus=false){
    const root=document.getElementById('socium-yn');
    if(!root||!scopeReady()||!session)return;
    const stage=root.querySelector('#yn-stage'),result=stats(session),total=session.deck.length;
    const finished=session.pos===total;
    const pct=Math.round(result.answered/total*100);
    root.querySelector('#yn-session-label').textContent=session.label;
    root.querySelector('#yn-question-progress').textContent=finished?'Тренировка завершена':'Вопрос '+(session.pos+1)+' из '+total;
    root.querySelector('#yn-score').textContent='Верно: '+result.correct+' · Ошибок: '+result.wrong;
    root.querySelector('#yn-progress-fill').style.width=pct+'%';
    root.querySelector('#yn-progress').setAttribute('aria-valuenow',String(pct));
    if(finished){
      const accuracy=Math.round(result.correct/total*100);
      stage.innerHTML='<article class="socium-yn-card yn-result"><h2 tabindex="-1" id="yn-current-heading">Результат тренировки</h2><strong class="yn-big-score">'+result.correct+' / '+total+'</strong><p>'+accuracy+'% правильных ответов</p><p>Ошибок: '+result.wrong+'</p><div class="yn-result-actions"><button type="button" class="action" data-yn-action="start">Новая тренировка</button>'+(result.errors.length?'<button type="button" class="gloss-ticket-button" data-yn-action="errors">Повторить ошибки ('+result.errors.length+')</button>':'')+'</div></article>';
    }else{
      const q=byId.get(session.deck[session.pos]),answer=session.answers[q.id],answered=typeof answer==='boolean',correct=answered&&answer===q.a;
      const btn=(v,name)=>'<button type="button" class="yn-choice'+(answered&&q.a===v?' yn-correct':answered&&answer===v?' yn-wrong':'')+'" data-yn-answer="'+(v?'yes':'no')+'"'+(answered?' disabled':'')+(answered&&answer===v?' aria-pressed="true"':' aria-pressed="false"')+'>'+name+'</button>';
      stage.innerHTML='<article class="socium-yn-card"><div class="yn-category">'+esc(q.cat)+' · '+esc(q.kind)+'</div><h2 class="yn-statement" tabindex="-1" id="yn-current-heading">'+esc(q.q)+'</h2><div class="yn-choices" role="group" aria-label="Выбери ответ">'+btn(true,'Да')+btn(false,'Нет')+'</div>'+
        (answered?'<div class="yn-explanation '+(correct?'yn-ok':'yn-error')+'" role="status"><h3>'+(correct?'Верно!':'Неверно. Правильный ответ: '+(q.a?'Да':'Нет'))+'</h3><p>'+esc(q.e)+'</p><div class="yn-topic">Тема: '+esc(q.topic)+'</div></div><div class="yn-next"><button type="button" class="action" data-yn-action="next">'+(session.pos===total-1?'Показать результат →':'Следующий вопрос →')+'</button></div>':'<p class="yn-hint">Выбери «Да», если утверждение верно, или «Нет», если в нём есть ошибка.</p>')+'</article>';
    }
    if(focus)stage.querySelector('#yn-current-heading')?.focus({preventScroll:true});
  }
  function answer(value){
    if(!scopeReady()||!session||session.pos===session.deck.length)return;
    const id=session.deck[session.pos];if(typeof session.answers[id]==='boolean')return;
    session.answers[id]=value;save();updateStage();
    document.querySelector('#yn-stage [data-yn-action="next"]')?.focus({preventScroll:true});
  }
  function next(){
    if(!scopeReady()||!session||session.pos>=session.deck.length||typeof session.answers[session.deck[session.pos]]!=='boolean')return;
    session.pos++;save();updateStage(true);
  }
  function renderPage(){
    loadScope();
    if(!scopeReady())return render('profile');
    if(!session)startNormal();
    document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='practice'));
    const controls='<div class="yn-controls content-card"><label>Дисциплина<select id="yn-cat">'+opts(categories,prefs.cat,'','Все дисциплины')+'</select></label><label>Тип заданий<select id="yn-kind">'+opts(types,prefs.kind,'','Все форматы')+'</select></label><label>Количество<select id="yn-size">'+sizes.map(n=>'<option value="'+n+'" '+(n===prefs.size?'selected':'')+'>'+(n===1000?'Весь банк':n)+'</option>').join('')+'</select></label><div class="yn-control-actions"><p id="yn-pool"></p><button class="action" type="button" data-yn-action="start">Начать заново</button></div></div>';
    shell('PRACTICE / YES OR NO','Да или нет?','Оцени истинность утверждения. После выбора появятся правильный ответ и объяснение.', '<div id="socium-yn"><div class="yn-top"><button class="gloss-ticket-button" type="button" data-page="practice">← К практике</button><span>1000 заданий · подготовка к ВсОШ</span></div>'+controls+'<div class="yn-progress-wrap"><p id="yn-session-label"></p><div class="yn-progress-meta"><span id="yn-question-progress"></span><span id="yn-score"></span></div><div class="progress-track" id="yn-progress" role="progressbar" aria-label="Прогресс тренировки" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="progress-fill" id="yn-progress-fill"></div></div></div><div id="yn-stage"></div><p class="yn-source">Авторский тренажёр на основе учебных материалов SOCIUM. Формат — <a href="https://reg.olympmo.ru/olymp-stage/tasks-vos-reg-2025" target="_blank" rel="noopener noreferrer">архив регионального этапа «Взлёт»</a>. Не официальный банк олимпиадных заданий.</p></div>');
    const root=document.getElementById('socium-yn');
    root.addEventListener('change',event=>{
      if(!scopeReady())return;
      if(event.target.id==='yn-cat')prefs.cat=event.target.value;
      else if(event.target.id==='yn-kind')prefs.kind=event.target.value;
      else if(event.target.id==='yn-size')prefs.size=Number(event.target.value);
      else return;
      prefs=normalizedPrefs(prefs);save();updatePool();
    });
    root.addEventListener('click',event=>{
      if(!scopeReady())return;
      const choice=event.target.closest('button[data-yn-answer]');
      if(choice&&!choice.disabled){answer(choice.dataset.ynAnswer==='yes');return}
      const b=event.target.closest('button[data-yn-action]');
      if(!b||b.disabled)return;
      if(b.dataset.ynAction==='start'){
        if(!eligible(prefs).length)return;
        if(session&&session.pos<session.deck.length&&stats(session).answered>0&&!window.confirm('Начать новую тренировку? Текущая серия ответов будет заменена.'))return;
        if(startNormal())updateStage(true);
      }else if(b.dataset.ynAction==='next')next();
      else if(b.dataset.ynAction==='errors'&&session){
        const errors=stats(session).errors;if(errors.length){createSession(errors,'Повторение ошибок');updateStage(true)}
      }
    });
    updatePool();updateStage();
  }
  render=function(page){
    if(page==='yes-no')return renderPage();
    const result=before(page);
    if(page==='practice')practiceEntry();
    return result;
  };
})();