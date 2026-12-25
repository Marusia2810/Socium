/* Private feedback inbox for SOCIUM. Database RLS is authoritative. */
(()=>{
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds={complaint:'Жалоба',suggestion:'Предложение',bug:'Ошибка на сайте'},statuses={new:'Новое',review:'На рассмотрении',resolved:'Рассмотрено'};
const options=(map,selected)=>Object.entries(map).map(([k,v])=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+v+'</option>').join('');
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let account={},visible=false,revision=0,request=0,busy=false,mine=true,filter='all',limit=30;
const allowed=()=>account.phase==='member'&&account.client&&account.id&&!account.recovery;
const mod=()=>['super_admin','admin','moderator'].includes(account.role);
const root=()=>document.getElementById('socium-feedback-root');
const current=(r,id)=>visible&&allowed()&&r===revision&&id===account.id&&!!root();
const date=value=>{let d=new Date(value);return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'}).format(d)};
function notice(msg,err=false){let el=document.getElementById('socium-feedback-notice');if(el){el.textContent=msg;el.classList.toggle('account-error',err);el.classList.toggle('account-notice',!err);el.hidden=!msg}}
function setAccount(next){let changed=next.id!==account.id||next.client!==account.client||next.phase!==account.phase||next.role!==account.role||!!next.recovery!==!!account.recovery;account=next;if(changed){revision++;request++;busy=false;mine=!mod();filter='all';limit=30;if(visible)draw()}}
function leave(){visible=false;revision++;request++;busy=false}
function render(){visible=true;revision++;request++;busy=false;mine=!mod();filter='all';limit=30;draw()}
function draw(){
 if(!visible)return;
 const title='Жалобы и предложения', lead='Сообщи об ошибке, предложи улучшение или обратись к администрации SOCIUM.';
 if(!allowed()){
 const message=account.phase==='loading'?'Проверяем защищённую сессию…':'Войди в приглашённый аккаунт, чтобы отправить обращение.';
 shell('OBRASHCHENIYA',title,lead,'<div class="content-card account-card" id="socium-feedback-root"><p>'+message+'</p>'+(account.phase==='loading'?'':'<button class="action" data-page="profile">Войти в профиль</button>')+'</div>');return;
 }
 shell('FEEDBACK',title,lead,'<div id="socium-feedback-root"><section class="content-card account-card socium-feedback-compose"><h2>Новое обращение</h2><form id="socium-feedback-form" class="account-form"><label>Тип обращения<select name="category" required>'+options(kinds,'suggestion')+'</select></label><label>Тема<input name="subject" required minlength="3" maxlength="120" placeholder="Кратко опиши вопрос"></label><label>Сообщение<textarea name="body" required minlength="10" maxlength="2000" rows="5" placeholder="Расскажи подробнее"></textarea></label><p class="socium-feedback-privacy">Обращение доступно тебе и администрации. Не указывай пароли, адреса или личные контакты.</p><button class="action" type="submit">Отправить обращение</button></form></section><div id="socium-feedback-notice" role="status" hidden></div><section class="content-card account-card socium-feedback-inbox"><div class="socium-feedback-heading"><h2>'+ (mod()?'Обращения участников':'Мои обращения')+'</h2><button class="account-outline" data-feedback-action="refresh">Обновить</button></div><div class="socium-feedback-filters">'+(mod()?'<label>Показывать<select data-feedback-scope><option value="all"'+(!mine?' selected':'')+'>Все обращения</option><option value="mine"'+(mine?' selected':'')+'>Мои обращения</option></select></label>':'')+'<label>Статус<select data-feedback-filter><option value="all">Все статусы</option>'+options(statuses,filter)+'</select></label></div><div id="socium-feedback-list" aria-live="polite"></div><button class="account-outline" data-feedback-action="more" hidden>Показать ещё</button></section></div>');
 void load();
}
function row(x){
 if(!uuid.test(x.id))return '';
 let status=Object.hasOwn(statuses,x.status)?x.status:'new',kind=Object.hasOwn(kinds,x.category)?x.category:'suggestion';
 return '<article class="socium-feedback-item"><div class="socium-feedback-meta"><span>'+kinds[kind]+' · '+esc(date(x.created_at))+'</span><span class="socium-feedback-status '+status+'">'+statuses[status]+'</span></div><h3>'+esc(x.subject)+'</h3>'+(mod()?'<p class="socium-feedback-author">От: '+esc(x.author_name)+'</p>':'')+'<p class="socium-feedback-body">'+esc(x.body)+'</p>'+(x.answer?'<div class="socium-feedback-answer"><strong>Ответ администрации</strong><p>'+esc(x.answer)+'</p></div>':'')+(mod()?'<form class="account-form socium-feedback-handle" data-feedback-id="'+x.id+'"><label>Статус<select name="status">'+options(statuses,status)+'</select></label><label>Ответ участнику<textarea name="answer" maxlength="1000" rows="2" placeholder="Ответ необязателен">'+esc(x.answer)+'</textarea></label><button class="account-outline" type="submit">Сохранить</button></form>':'')+'</article>';
}
async function load(){
 if(!allowed()||!visible||!root())return;
 const r=revision,id=account.id,seq=++request,slot=document.getElementById('socium-feedback-list');
 if(!slot)return;
 slot.innerHTML='<p role="status">Загружаем обращения…</p>';
 try{
 let q=account.client.from('socium_feedback').select('id,author_id,author_name,category,subject,body,status,answer,created_at,updated_at').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(limit+1);
 if(mine||!mod())q=q.eq('author_id',id);
 if(filter!=='all')q=q.eq('status',filter);
 const {data,error}=await q;
 if(!current(r,id)||request!==seq)return;
 if(error||!Array.isArray(data))throw Error('load');
 slot.innerHTML=data.length?data.slice(0,limit).map(row).join(''):'<p class="socium-feedback-empty">Обращений пока нет.</p>';
 const more=root().querySelector('[data-feedback-action="more"]');if(more)more.hidden=data.length<=limit||limit>=900;
 }catch{if(current(r,id)&&request===seq)slot.textContent='Не удалось загрузить обращения. Нажми «Обновить».';
 }
}
document.addEventListener('change',e=>{
 if(!visible||!allowed()||busy||!root()?.contains(e.target))return;
 if(e.target.matches('[data-feedback-scope]'))mine=e.target.value==='mine';
 else if(e.target.matches('[data-feedback-filter]'))filter=Object.hasOwn(statuses,e.target.value)?e.target.value:'all';
 else return;
 limit=30;void load();
});
document.addEventListener('click',e=>{
 let button=e.target.closest('[data-feedback-action]');if(!button||!visible||!allowed()||busy||!root()?.contains(button))return;
 if(button.dataset.feedbackAction==='refresh')void load();
 if(button.dataset.feedbackAction==='more'){limit=Math.min(limit+30,900);void load()}
});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!visible||!root()?.contains(form)||!(form.id==='socium-feedback-form'||form.matches('[data-feedback-id]')))return;
 e.preventDefault();if(!allowed()||busy)return;
 const r=revision,id=account.id,client=account.client,values=new FormData(form),isNew=form.id==='socium-feedback-form',button=form.querySelector('button[type="submit"]');
 let write;
 if(isNew){
 const category=String(values.get('category')),subject=String(values.get('subject')||'').trim(),body=String(values.get('body')||'').trim();
 if(!Object.hasOwn(kinds,category)||subject.length<3||subject.length>120||body.length<10||body.length>2000){notice('Проверь тему и текст обращения.',true);return}
 write=()=>client.from('socium_feedback').insert({category,subject,body});
 }else{
 const target=form.dataset.feedbackId,status=String(values.get('status')),answer=String(values.get('answer')||'').trim();
 if(!mod()||!uuid.test(target)||!Object.hasOwn(statuses,status)||answer.length>1000)return;
 write=()=>client.from('socium_feedback').update({status,answer}).eq('id',target).select('id');
 }
 busy=true;if(button)button.disabled=true;notice('');
 try{
 const result=await write();if(!current(r,id))return;
 if(result.error||(!isNew&&!result.data?.length))throw Error('write');
 if(isNew){form.reset();notice('Обращение отправлено. Статус можно проверить здесь.')}
 else notice('Изменения сохранены.');
 void load();
 }catch{if(current(r,id))notice('Не удалось сохранить обращение. Попробуй ещё раз.',true)}
 finally{if(current(r,id)){busy=false;if(button?.isConnected)button.disabled=false}}
});
window.SOCIUM_FEEDBACK={setAccount,render,leave};
})();
