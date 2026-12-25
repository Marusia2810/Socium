/* Attach independent mini-tests after each existing ticket, without changing its text. */
(() => {
  'use strict';
  const root=document.getElementById('app');
  if(!root||typeof SOCIUM_TICKET_QUIZZES==='undefined')return;
  // Include separately authored exam tickets without changing the existing quizzes.
  Object.assign(SOCIUM_TICKET_QUIZZES, window.SOCIUM_EXAM_QUIZZES || {});
  const states=new Map();
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const letters=['А','Б','В','Г'];
  const stateFor=id=>{
    if(!states.has(id))states.set(id,{answers:[],checked:false});
    return states.get(id);
  };
  function render(section,id,focusResult=false){
    const questions=SOCIUM_TICKET_QUIZZES[id],state=stateFor(id);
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
      }).join('')+'<div class="ticket-quiz-actions">'+(state.checked?'<div class="ticket-quiz-result" tabindex="-1" role="status"><strong>'+score+' из '+questions.length+'</strong><span>'+ (score===questions.length?'Отлично! Теория усвоена.':score===0?'Повтори теорию и попробуй снова.':'Закрепи вопросы, в которых ошибся.')+'</span></div><button class="ticket-quiz-secondary" type="button" data-quiz-reset>Пройти ещё раз</button>':'<button class="action ticket-quiz-check" type="submit">Проверить ответы</button>')+'</div></form>';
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
    const section=input.closest('.ticket-mini-quiz'),state=stateFor(section.dataset.quizTicket);
    if(!state.checked)state.answers[Number(input.dataset.question)]=Number(input.value);
  });
  root.addEventListener('submit',event=>{
    const form=event.target;
    if(!form.matches('.ticket-quiz-form'))return;
    event.preventDefault();
    const section=form.closest('.ticket-mini-quiz'),id=section.dataset.quizTicket,state=stateFor(id);
    if(state.checked)return;
    if(SOCIUM_TICKET_QUIZZES[id].some((q,i)=>!Number.isInteger(state.answers[i])))return;
    state.checked=true;
    render(section,id,true);
  });
  root.addEventListener('click',event=>{
    const btn=event.target.closest('button[data-quiz-reset]');
    if(!btn)return;
    const section=btn.closest('.ticket-mini-quiz'),id=section.dataset.quizTicket;
    states.delete(id);render(section,id);
    section.querySelector('input')?.focus({preventScroll:true});
  });
  // Exclude the quizzes from search and glossary, which continue to use original ticketData.
  new MutationObserver(mountOpen).observe(root,{childList:true});
  mountOpen();
})();
