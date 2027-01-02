/* Attach independent mini-tests after each existing ticket, without changing its text. */
(() => {
  'use strict';
  const root=document.getElementById('app');
  if(!root||typeof SOCIUM_TICKET_QUIZZES==='undefined')return;
  // Include separately authored exam tickets without changing the existing quizzes.
  Object.assign(SOCIUM_TICKET_QUIZZES, window.SOCIUM_EXAM_QUIZZES || {});
  // Keep attempts in this browser, separated by the verified account.
  const states=new Map(), saveErrors=new Set();
  const scopeFor=state=>!state||['guest','unconfigured'].includes(state.phase)?'guest':state.phase==='member'&&state.id?'member:'+state.id:null;
  let scope=scopeFor(window.SOCIUM_QUIZ_ACCOUNT);
  const storageKey=id=>'socium-ticket-quiz:v1:'+encodeURIComponent(scope)+':'+encodeURIComponent(id);
  const signature=id=>{
    const source=JSON.stringify(SOCIUM_TICKET_QUIZZES[id]);let hash=2166136261;
    for(let i=0;i<source.length;i++)hash=Math.imul(hash^source.charCodeAt(i),16777619);
    return (hash>>>0).toString(36);
  };
  const blank=()=>({answers:[],checked:false});
  function readAttempt(id){
    if(!scope)return blank();
    try{
      const raw=JSON.parse(localStorage.getItem(storageKey(id))||'null');
      if(!raw||raw.v!==1||raw.signature!==signature(id)||!Array.isArray(raw.answers))return blank();
      const questions=SOCIUM_TICKET_QUIZZES[id];
      const answers=questions.map((q,i)=>Number.isInteger(raw.answers[i])&&raw.answers[i]>=0&&raw.answers[i]<q.o.length?raw.answers[i]:null);
      return {answers,checked:raw.checked===true&&answers.every(Number.isInteger)};
    }catch{saveErrors.add(id);return blank();}
  }
  function saveAttempt(id,state){
    if(!scope)return false;
    try{
      localStorage.setItem(storageKey(id),JSON.stringify({v:1,signature:signature(id),answers:state.answers,checked:state.checked}));
      saveErrors.delete(id);return true;
    }catch{saveErrors.add(id);return false;}
  }
  function showSaveStatus(section,id){
    const status=section.querySelector('.ticket-quiz-save-status');
    if(status)status.textContent=saveErrors.has(id)?'Не удалось сохранить ответы на устройстве. Проверь настройки хранилища браузера.':'Ответы сохранены на этом устройстве.';
  }
  function setAccount(account){
    const next=scopeFor(account);
    if(next===scope)return;
    scope=next;states.clear();saveErrors.clear();
    backfillVoshiki();
    root.querySelectorAll('.ticket-mini-quiz').forEach(section=>render(section,section.dataset.quizTicket));
  }
  window.SOCIUM_TICKET_QUIZ_PROGRESS={setAccount};
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const letters=['А','Б','В','Г'];
  const stateFor=id=>{
    if(!states.has(id))states.set(id,readAttempt(id));
    return states.get(id);
  };
  function creditVoshiki(id,state){
    if(!state.checked)return;
    const items=SOCIUM_TICKET_QUIZZES[id].flatMap((q,i)=>state.answers[i]===q.a?[id+':'+i]:[]);
    window.SOCIUM_VOSHIKI?.award('quiz',items);
  }
  let backfillRun=0;
  function backfillVoshiki(){
    const run=++backfillRun,account=scope;
    if(!account?.startsWith('member:'))return;
    const ids=Object.keys(SOCIUM_TICKET_QUIZZES);
    let offset=0;
    function chunk(){
      if(run!==backfillRun||scope!==account)return;
      const end=Math.min(offset+20,ids.length);
      for(;offset<end;offset++)creditVoshiki(ids[offset],stateFor(ids[offset]));
      if(offset<ids.length)setTimeout(chunk,50);
    }
    setTimeout(chunk,50);
  }
  function render(section,id,focusResult=false){
    const questions=SOCIUM_TICKET_QUIZZES[id];
    if(!questions)return;
    if(!scope){
      section.innerHTML='<header class="ticket-quiz-head"><div><h3>Мини-тест по билету</h3><p role="status">Дождись проверки профиля, чтобы открыть свои ответы.</p></div></header>';
      return;
    }
    const state=stateFor(id);
    const score=questions.reduce((sum,q,i)=>sum+(state.answers[i]===q.a?1:0),0);
    section.innerHTML='<header class="ticket-quiz-head"><div><h3>Мини-тест по билету</h3><p>Выбери один правильный ответ в каждом вопросе.</p></div><span class="ticket-quiz-count">'+questions.length+' вопроса</span></header>'+
      '<form class="ticket-quiz-form">'+questions.map((q,i)=>{
        const answer=state.answers[i], correct=state.checked&&answer===q.a;
        return '<fieldset class="ticket-quiz-question"><legend><span class="ticket-quiz-number">'+(i+1)+'.</span> '+esc(q.q)+'</legend>'+
          q.o.map((option,j)=>{
            const selected=answer===j;
            const cls=state.checked?(j===q.a?' is-correct':selected?' is-wrong':''):'';
            const mark=state.checked&&j===q.a?'<span class="ticket-quiz-label">Верный ответ</span>':state.checked&&selected?'<span class="ticket-quiz-label">Твой ответ</span>':'';
            return '<label class="ticket-quiz-option'+cls+'"><input type="radio" name="quiz-'+esc(id)+'-'+i+'" value="'+j+'" data-question="'+i+'"'+(selected?' checked':'')+(state.checked?' disabled':'')+' required><span class="ticket-quiz-letter">'+letters[j]+'.</span><span class="ticket-quiz-option-text">'+esc(option)+mark+'</span></label>';
          }).join('')+(state.checked?'<div class="ticket-quiz-feedback '+(correct?'right':'wrong')+'"><strong>'+ (correct?'Верно!':'Правильный ответ: '+letters[q.a]+'.')+'</strong> '+esc(q.e)+'</div>':'')+'</fieldset>';
      }).join('')+'<div class="ticket-quiz-actions">'+(state.checked?'<div class="ticket-quiz-result" tabindex="-1" role="status"><strong>'+score+' из '+questions.length+'</strong><span>'+ (score===questions.length?'Отлично! Теория усвоена.':score===0?'Повтори теорию и попробуй снова.':'Закрепи вопросы, в которых ошибся.')+'</span></div><button class="ticket-quiz-secondary" type="button" data-quiz-reset>Пройти ещё раз</button>':'<button class="action ticket-quiz-check" type="submit">Проверить ответы</button>')+'</div><p class="ticket-quiz-save-status" role="status" aria-live="polite">'+(saveErrors.has(id)?'Не удалось сохранить ответы на устройстве.':state.answers.some(Number.isInteger)?'Ответы сохранены на этом устройстве.':'')+'</p></form>';
    if(focusResult)section.querySelector('.ticket-quiz-result')?.focus({preventScroll:true});
  }
  function mount(details){
    if(!details?.matches('details.ticket')||!details.open||details.querySelector('.ticket-mini-quiz'))return;
    const id=details.id.replace(/^ticket-/,'');
    if(!Object.prototype.hasOwnProperty.call(SOCIUM_TICKET_QUIZZES,id))return;
    const content=details.querySelector('.ticket-content');
    if(!content)return;
    const container=document.createElement('section');
    container.className='ticket-mini-quiz';
    container.dataset.quizTicket=id;
    container.setAttribute('aria-label','Мини-тест по билету');
    content.appendChild(container);
    render(container,id);
  }
  function mountOpen(){root.querySelectorAll('details.ticket[open]').forEach(mount)}
  root.addEventListener('toggle',event=>mount(event.target),true);
  root.addEventListener('change',event=>{
    const input=event.target;
    if(!input.matches('.ticket-mini-quiz input[data-question]'))return;
    if(!scope)return;
    const section=input.closest('.ticket-mini-quiz'),id=section.dataset.quizTicket,state=stateFor(id);
    const i=Number(input.dataset.question),answer=Number(input.value);
    const question=SOCIUM_TICKET_QUIZZES[id]?.[i];
    if(!state.checked&&question&&Number.isInteger(answer)&&answer>=0&&answer<question.o.length){
      state.answers[i]=answer;saveAttempt(id,state);showSaveStatus(section,id);
    }
  });
  root.addEventListener('submit',event=>{
    const form=event.target;
    if(!form.matches('.ticket-quiz-form'))return;
    event.preventDefault();
    const section=form.closest('.ticket-mini-quiz'),id=section.dataset.quizTicket,state=stateFor(id);
    if(!scope||state.checked)return;
    if(SOCIUM_TICKET_QUIZZES[id].some((q,i)=>!Number.isInteger(state.answers[i])))return;
    state.checked=true;
    saveAttempt(id,state);
    creditVoshiki(id,state);
    render(section,id,true);
  });
  root.addEventListener('click',event=>{
    const btn=event.target.closest('button[data-quiz-reset]');
    if(!btn)return;
    const section=btn.closest('.ticket-mini-quiz'),id=section.dataset.quizTicket;
    if(!scope)return;
    const fresh=blank();
    states.set(id,fresh);saveAttempt(id,fresh);render(section,id);
    section.querySelector('input')?.focus({preventScroll:true});
  });
  // Refresh the displayed attempt if another tab for the same account changes it.
  window.addEventListener('storage',event=>{
    if(!scope)return;
    root.querySelectorAll('.ticket-mini-quiz').forEach(section=>{
      const id=section.dataset.quizTicket;
      if(event.key===null||event.key===storageKey(id)){states.delete(id);saveErrors.delete(id);render(section,id);}
    });
    if(event.key===null)states.clear();
    else for(const id of states.keys())if(event.key===storageKey(id)){states.delete(id);break;}
  });
  // Exclude the quizzes from search and glossary, which continue to use original ticketData.
  new MutationObserver(mountOpen).observe(root,{childList:true});
  mountOpen();
  backfillVoshiki();
})();
