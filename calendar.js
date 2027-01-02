/* SOCIUM shared academic calendar — dates are Moscow calendar days. */
(() => {
 'use strict';
 const root=()=>document.getElementById('socium-calendar');
 const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const knownExams={'sep2026':'7–13 сентября 2026','octearly2026':'9 октября 2026','oct2026':'29 октября — 4 ноября 2026','nov2026':'27 ноября — 3 декабря 2026','dec2026':'29 декабря 2026'};
 // Moscow is UTC+3; an ISO date avoids unsupported Swedish locale formats on Smart TVs.
 const today=()=>new Date(Date.now()+3*60*60*1000).toISOString().slice(0,10);
 const iso=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10);
 const monthParts=()=>[Number(month.slice(0,4)),Number(month.slice(5,7))-1];
 function monthDays(y,m){const offset=(new Date(Date.UTC(y,m,1)).getUTCDay()+6)%7;const count=new Date(Date.UTC(y,m+1,0)).getUTCDate();return [...Array(offset).fill(null),...Array.from({length:count},(_,i)=>iso(y,m,i+1)),...Array((7-(offset+count)%7)%7).fill(null)]}
 const dateLabel=d=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
 const formatRange=e=>e.start_date===e.end_date?dateLabel(e.start_date):dateLabel(e.start_date)+' – '+dateLabel(e.end_date);
 let month=today().slice(0,7),selected=null,account=null,events=[],loading=false,error='',message='',edit=null,showForm=false,busy=false,revision=0;
 const active=()=>account?.phase==='member'&&account.client&&account.id;
 const manager=()=>active()&&['admin','super_admin'].includes(account.role);
 const at=d=>events.filter(e=>e.start_date<=d&&e.end_date>=d);
 const monthEvents=()=>events.filter(e=>e.start_date<=month+'-31'&&e.end_date>=month+'-01');
 const kindLabel=k=>({exam:'Зачёт',shift:'Смена',olympiad:'Олимпиада'}[k]||'Событие');
 const eventValid=e=>e&&['exam','shift','olympiad'].includes(e.kind)&&typeof e.title==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.start_date)&&/^\d{4}-\d{2}-\d{2}$/.test(e.end_date);
 function eventMarkup(e){
  const hasLink=Object.prototype.hasOwnProperty.call(knownExams,e.exam_id);
  return '<li class="cal-event '+e.kind+'"><div class="cal-event-top"><span class="cal-kind">'+kindLabel(e.kind)+'</span><span>'+esc(formatRange(e))+'</span></div><strong>'+esc(e.title)+'</strong><div class="cal-event-actions">'+(hasLink?'<button type="button" class="cal-link" data-cal-exam="'+esc(e.exam_id)+'">К билетам ↗</button>':'')+(manager()?'<button type="button" class="cal-link" data-cal-edit="'+esc(e.id)+'">Изменить</button><button type="button" class="cal-link cal-delete" data-cal-delete="'+esc(e.id)+'">Удалить</button>':'')+'</div></li>';
 }
 function formMarkup(){
  if(!manager()||!showForm)return '';
  const e=events.find(e=>e.id===edit)||{kind:'exam',title:'',start_date:selected||today(),end_date:selected||today(),exam_id:''};
  return '<form id="cal-form" class="cal-form"><h3>'+(edit?'Изменить событие':'Новое событие')+'</h3><div class="cal-form-fields"><label>Тип<select name="kind"><option value="exam"'+(e.kind==='exam'?' selected':'')+'>Зачёт</option><option value="shift"'+(e.kind==='shift'?' selected':'')+'>Смена</option><option value="olympiad"'+(e.kind==='olympiad'?' selected':'')+'>Олимпиада</option></select></label><label>Название<input name="title" maxlength="120" required value="'+esc(e.title)+'"></label><label>Начало<input type="date" name="start_date" required min="2020-01-01" max="2100-12-31" value="'+esc(e.start_date)+'"></label><label>Окончание<input type="date" name="end_date" required min="2020-01-01" max="2100-12-31" value="'+esc(e.end_date)+'"></label><label class="cal-full">Связать с билетами (необязательно)<select name="exam_id"><option value="">Без ссылки</option>'+Object.entries(knownExams).map(([id,title])=>'<option value="'+esc(id)+'"'+(id===e.exam_id?' selected':'')+'>'+esc(title)+'</option>').join('')+'</select></label></div><div class="cal-form-actions"><button class="action" type="submit"'+(busy?' disabled':'')+'>Сохранить</button><button type="button" class="cal-link" data-cal-command="cancel">Отмена</button></div></form>';
 }
 function draw(){
  const target=root();if(!target)return;
  if(!active()){
   target.innerHTML='<div class="cal-heading"><div><p class="eyebrow">РАСПИСАНИЕ</p><h2>Календарь</h2></div></div><p class="cal-empty">'+(account?.phase==='loading'?'Загружаем расписание…':'Войди в профиль, чтобы увидеть расписание зачётов, смен и олимпиад.')+'</p>'+(account?.phase==='loading'?'':'<button type="button" class="cal-link" data-cal-command="login">Войти в профиль ↗</button>');
   return;
  }
  const currentDay=today();
  const [y,m]=monthParts(),name=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m,1)));
  const visible=selected?at(selected):monthEvents();
  const next=events.find(e=>e.end_date>=today());
  target.innerHTML='<div class="cal-heading"><div><p class="eyebrow">РАСПИСАНИЕ</p><h2>Календарь зачётов, смен и олимпиад</h2></div><div class="cal-top-actions">'+(manager()?'<button type="button" class="cal-link" data-cal-command="add">+ Добавить</button>':'')+'<button type="button" class="cal-link" data-cal-command="refresh">Обновить</button></div></div>'+
   (next?'<p class="cal-next">Ближайшее событие: <strong>'+esc(next.title)+'</strong> · '+esc(formatRange(next))+'</p>':'')+
   (loading?'<p role="status" class="cal-status">Обновляем расписание…</p>':'')+(error?'<p role="alert" class="cal-status cal-error">'+esc(error)+'</p>':'')+(message?'<p role="status" class="cal-status">'+esc(message)+'</p>':'')+
   '<div class="cal-layout"><div><div class="cal-month"><button type="button" class="cal-nav" data-cal-command="prev" aria-label="Предыдущий месяц">‹</button><strong>'+esc(name)+'</strong><button type="button" class="cal-nav" data-cal-command="next" aria-label="Следующий месяц">›</button></div><div class="cal-grid">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span class="cal-weekday">'+d+'</span>').join('')+monthDays(y,m).map(d=>{
    if(!d)return '<span class="cal-blank"></span>';
    const kinds=new Set(at(d).map(e=>e.kind));
    return '<button type="button" data-cal-date="'+d+'" aria-label="'+esc(dateLabel(d)+(kinds.size?', '+[...kinds].map(kindLabel).join(', '):''))+'" aria-pressed="'+(selected===d)+'"'+(d===currentDay?' aria-current="date"':'')+' class="cal-day'+(d===currentDay?' cal-today':'')+(selected===d?' cal-selected':'')+'"><span>'+Number(d.slice(8))+'</span><span class="cal-dots">'+(kinds.has('exam')?'<i class="cal-dot exam"></i>':'')+(kinds.has('shift')?'<i class="cal-dot shift"></i>':'')+(kinds.has('olympiad')?'<i class="cal-dot olympiad"></i>':'')+'</span></button>';
   }).join('')+'</div><div class="cal-legend"><span><i class="cal-dot exam"></i> Зачёт</span><span><i class="cal-dot shift"></i> Смена</span><span><i class="cal-dot olympiad"></i> Олимпиада</span><button type="button" class="cal-link" data-cal-command="today">Сегодня</button></div></div><div class="cal-list-panel"><div class="cal-list-heading"><h3>'+(selected?esc(dateLabel(selected)):'События месяца')+'</h3>'+(selected?'<button type="button" class="cal-link" data-cal-command="all">Весь месяц</button>':'')+'</div><ul class="cal-events">'+visible.map(eventMarkup).join('')+'</ul>'+(visible.length?'':'<p class="cal-empty">'+(loading?'Загрузка…':'Нет запланированных событий.')+'</p>')+'</div></div>'+formMarkup();
 }
 async function refresh(){
  if(!active()||loading)return;
  const r=revision;loading=true;error='';draw();
  try{
   const result=await account.client.from('socium_calendar_events').select('id,kind,title,start_date,end_date,exam_id').order('start_date',{ascending:true}).order('title',{ascending:true});
   if(r!==revision)return;
   if(result.error||!Array.isArray(result.data))throw Error('load');
   events=result.data.filter(eventValid);
  }catch{if(r===revision)error='Не удалось загрузить календарь. Попробуй обновить.'}
  finally{if(r===revision){loading=false;draw()}}
 }
 function setAccount(state){
  const same=account?.phase===state.phase&&account?.id===state.id&&account?.role===state.role&&account?.client===state.client;
  account=state;if(same)return;
  revision++;events=[];loading=false;busy=false;error='';message='';edit=null;showForm=false;selected=null;month=today().slice(0,7);draw();if(active())void refresh();
 }
 async function write(payload,id,remove=false){
  if(!manager()||busy||loading)return;
  busy=true;const r=revision;error='';message='';
  try{
   const table=account.client.from('socium_calendar_events');
   const q=remove?table.delete().eq('id',id):id?table.update(payload).eq('id',id):table.insert(payload);
   const result=await q.select('id').single();
   if(r!==revision)return;
   if(result.error||!result.data?.id)throw Error('write');
   message=remove?'Событие удалено.':'Расписание обновлено.';showForm=false;edit=null;
   if(payload){month=payload.start_date.slice(0,7);selected=null;}
   await refresh();
  }catch{if(r===revision){error='Не удалось сохранить изменение. Проверь подключение и повтори.';const status=root()?.querySelector('.cal-status');if(status)status.textContent=error;else{const p=document.createElement('p');p.className='cal-status cal-error';p.role='alert';p.textContent=error;root()?.prepend(p);}}}
  finally{if(r===revision)busy=false;}
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest('button[data-cal-command],button[data-cal-date],button[data-cal-exam],button[data-cal-edit],button[data-cal-delete]');
  if(!button||!root()?.contains(button))return;
  const {calCommand:cmd,calDate:date,calExam:exam,calEdit:editId,calDelete:deleteId}=button.dataset;
  if(cmd==='login'){render('profile');return}
  if(exam&&Object.prototype.hasOwnProperty.call(knownExams,exam)){render('exam-'+exam);return}
  if(!active()||busy)return;
  if(cmd==='prev'||cmd==='next'){const [y,m]=monthParts();month=iso(y,m+(cmd==='prev'?-1:1),1).slice(0,7);selected=null;draw();return;}
  if(cmd==='today'){month=today().slice(0,7);selected=null;}
  else if(cmd==='all')selected=null;
  else if(date)selected=selected===date?null:date;
  else if(cmd==='refresh'){void refresh();return}
  else if(cmd==='add'&&manager()){showForm=true;edit=null;}
  else if(cmd==='cancel'){showForm=false;edit=null;}
  else if(editId&&manager()&&events.some(e=>e.id===editId)){showForm=true;edit=editId;}
  else if(deleteId&&manager()&&events.some(e=>e.id===deleteId)){if(window.confirm('Удалить событие из общего календаря?'))void write(null,deleteId,true);return;}
  draw();if((cmd==='add'||editId)&&showForm)root()?.querySelector('#cal-form input[name=title]')?.focus();
 });
 document.addEventListener('submit',async event=>{
  if(event.target.id!=='cal-form'||!root()?.contains(event.target))return;
  event.preventDefault();if(!manager()||busy||loading)return;
  const data=new FormData(event.target),title=String(data.get('title')||'').trim(),kind=String(data.get('kind')),start_date=String(data.get('start_date')),end_date=String(data.get('end_date')),exam_id=String(data.get('exam_id')||'')||null;
  if(!title||title.length>120||!['exam','shift','olympiad'].includes(kind)||!/^\d{4}-\d{2}-\d{2}$/.test(start_date)||!/^\d{4}-\d{2}-\d{2}$/.test(end_date)||end_date<start_date||(Date.parse(end_date)-Date.parse(start_date))/86400000>366||(exam_id&&!Object.prototype.hasOwnProperty.call(knownExams,exam_id))){window.alert('Проверь название и даты: окончание не должно быть раньше начала.');return;}
  const btn=event.target.querySelector('button[type=submit]');if(btn)btn.disabled=true;
  try{await write({title,kind,start_date,end_date,exam_id},edit);}finally{if(btn?.isConnected)btn.disabled=false;}
 });
 window.SOCIUM_CALENDAR={setAccount};
 draw();
})();