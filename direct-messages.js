/* Private conversation UI. Server-side row policies enforce every operation. */
(() => {
 'use strict';
 const pane=document.getElementById('socium-chat-direct-pane');
 if(!pane)return;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 let account={client:null,phase:'loading',id:null,role:null,recovery:false},open=false,epoch=0,view=0,timer=null,flight=null,busy=false;
 let people=[],peer=null,screen='list',query='',rows=[],reported=new Set(),draft='',status='',notice='',error=false,signature='',unread={},readFlight=null;
 let savedPage=0,savedTotal=0;const savedPageSize=80;
 const permitted=()=>account.phase==='member'&&!!account.id&&!!account.client&&!account.recovery;
 const active=()=>open&&permitted();
 const mod=()=>['super_admin','admin','moderator'].includes(account.role);
 const current=(run,turn,id)=>active()&&epoch===run&&view===turn&&account.id===id;
 const stamp=x=>{const d=new Date(x);return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d)};
 const stop=()=>{if(timer!==null){clearInterval(timer);timer=null}};
 const start=()=>{stop();if(active())timer=setInterval(()=>{if(!document.hidden)void refresh()},6000)};
 function updateNotice(text,isError=false){notice=text;error=isError;const el=pane.querySelector('[data-dm-notice]');if(el){el.textContent=text;el.hidden=!text;el.classList.toggle('error',isError)}}
 function updateStatus(text){status=text;const el=pane.querySelector('[data-dm-status]');if(el)el.textContent=text}
 function controls(){
  const send=pane.querySelector('[data-dm-send]'),input=pane.querySelector('[data-dm-input]'),count=pane.querySelector('[data-dm-count]');
  if(send)send.disabled=busy||!draft.trim()||!!peer?.blocked;
  if(input)input.disabled=busy||!!peer?.blocked;
  if(count)count.textContent=draft.length+' / 5000';
  pane.querySelectorAll('button[data-dm-action="block"],button[data-dm-action="report"],button[data-dm-action="delete-saved"]').forEach(b=>b.disabled=busy);
 }
 function reset(){savedPage=0;savedTotal=0;view++;flight=null;readFlight=null;busy=false;peer=null;screen='list';query='';rows=[];reported=new Set();draft='';status='';notice='';error=false;signature=''}
 function setAccount(next){
  const changed=next.client!==account.client||next.id!==account.id||next.phase!==account.phase||next.role!==account.role||!!next.recovery!==!!account.recovery;
  account=next;if(!changed)return;
  epoch++;stop();people=[];unread={};reset();pane.innerHTML='';
  if(active()){draw();void refresh();start()}
 }
 function setOpen(next){if(open===!!next)return;open=!!next;stop();view++;flight=null;readFlight=null;busy=false;
  if(active()){draw();void refresh();start()}else{pane.innerHTML='';draft='';notice='';rows=[];reported=new Set();signature=''}
 }
 function setUnread(next){next=next&&typeof next==='object'?next:{};if(JSON.stringify(next)===JSON.stringify(unread))return;unread=next;if(active()&&screen==='list'){const list=pane.querySelector('[data-dm-list]');if(list)list.innerHTML=listMarkup()}}
 function unreadCount(id){const n=Number(unread[id]);return Number.isSafeInteger(n)&&n>0?n:0}
 function unreadMarkup(id){const n=unreadCount(id);return n?'<span class="socium-unread-badge" aria-label="'+n+' непрочитанных">'+(n>99?'99+':n)+'</span>':''}
 async function markDirect(){
  const log=pane.querySelector('[data-dm-messages]');
  if(!active()||document.hidden||screen!=='conversation'||!peer||readFlight||!log||log.scrollHeight-log.scrollTop-log.clientHeight>=70)return;
  const last=[...rows].reverse().find(m=>m.recipient_id===account.id&&!m.read_at);if(!last)return;
  const run=epoch,turn=view,user=account.id,target=peer.id,t={};readFlight=t;
  try{const {data,error}=await account.client.rpc('socium_dm_mark_read',{p_peer:target,p_message:last.id});
   if(!current(run,turn,user)||error||!data)return;
   for(const m of rows)if(m.recipient_id===user&&!m.read_at&&new Date(m.created_at)<=new Date(last.created_at))m.read_at=data;
   void window.SOCIUM_CHAT?.refreshNotifications?.();
  }catch{}finally{if(readFlight===t)readFlight=null}
 }
 const feedback=()=>'<p class="socium-dm-notice'+(error?' error':'')+'" data-dm-notice role="status"'+(notice?'':' hidden')+'>'+esc(notice)+'</p>';
 function listMarkup(){
  const filtered=people.filter(p=>String(p.display_name||'').toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));
  const saved='<button class="socium-dm-person socium-dm-saved" type="button" data-dm-action="saved"><span class="socium-dm-avatar" aria-hidden="true">★</span><span class="socium-dm-person-text"><strong>Избранное</strong><span>Сообщения самому себе</span></span><span aria-hidden="true">›</span></button>';
  return saved+(filtered.length?filtered.map(p=>'<button class="socium-dm-person" type="button" data-dm-peer="'+esc(p.id)+'"><span class="socium-dm-avatar" aria-hidden="true">'+esc((p.display_name||'У').trim().slice(0,1).toUpperCase())+'</span><span class="socium-dm-person-text"><strong>'+esc(p.display_name||'Участник')+'</strong><span>'+esc(p.blocked?'Заблокирован':p.last_message_at?'Последнее сообщение · '+stamp(p.last_message_at):'Начать диалог')+'</span></span>'+unreadMarkup(p.id)+'<span aria-hidden="true">›</span></button>').join(''):'<p class="socium-chat-empty">'+(query?'Участники не найдены.':'Пока нет других участников с подтверждённым аккаунтом.')+'</p>');
 }
 function messageMarkup(){
  if(screen==='saved')return rows.length?rows.map(m=>'<article class="socium-chat-message own"><div class="socium-chat-message-meta"><strong>Вы</strong><time datetime="'+esc(m.created_at)+'">'+esc(stamp(m.created_at))+'</time></div><p>'+esc(m.body)+'</p><div class="socium-chat-message-actions"><button type="button" data-dm-action="delete-saved" data-dm-message="'+esc(m.id)+'">Удалить</button></div></article>').join(''):'<p class="socium-chat-empty">Сохрани здесь полезные заметки, ссылки и сообщения.</p>';
  return rows.length?rows.map(m=>{const own=m.sender_id===account.id,flag=reported.has(m.id);
   return '<article class="socium-chat-message'+(own?' own':'')+'"><div class="socium-chat-message-meta"><strong>'+esc(own?'Вы':peer?.display_name||'Участник')+'</strong><time datetime="'+esc(m.created_at)+'">'+esc(stamp(m.created_at))+'</time></div><p>'+esc(m.body)+'</p>'+(own?'<div class="socium-dm-receipt'+(m.read_at?' read':'')+'">'+(m.read_at?'✓✓ Прочитано · '+esc(stamp(m.read_at)):'✓ Нет отметки о прочтении')+'</div>':'')+(!own?'<div class="socium-chat-message-actions">'+(flag?'<span class="socium-chat-reported">Жалоба отправлена</span>':'<button type="button" data-dm-action="report" data-dm-message="'+esc(m.id)+'">Пожаловаться</button>')+'</div>':'')+'</article>';
  }).join(''):'<p class="socium-chat-empty">Сообщений пока нет. Начни учебное обсуждение.</p>';
 }
 function draw(){
  if(!active())return;
  if(screen==='list'){
   pane.innerHTML='<div class="socium-dm-bar"><div><h3>Личные сообщения</h3><span data-dm-status>'+esc(status||'Выбери собеседника')+'</span></div><button type="button" data-dm-action="refresh">Обновить</button></div><div class="socium-dm-search"><label for="socium-dm-search">Поиск участника</label><input id="socium-dm-search" data-dm-search placeholder="Имя участника" value="'+esc(query)+'" maxlength="80"></div><div class="socium-dm-list" data-dm-list>'+listMarkup()+'</div>'+feedback()+(mod()?'<button class="socium-dm-report-link" type="button" data-dm-action="moderation">Жалобы на личные сообщения</button>':'')+'<p class="socium-chat-rule">Доступ только у собеседников. Не делись адресами, контактами и паролями.</p>';
  } else if(screen==='saved'){
   pane.innerHTML='<div class="socium-dm-bar"><button type="button" data-dm-action="back">‹ Назад</button><div class="socium-dm-peer-heading"><h3>★ Избранное</h3><span data-dm-status>Сообщения самому себе</span></div></div><div class="socium-dm-saved-pages" data-saved-pages hidden><button type="button" data-dm-action="saved-older">← Ранее</button><span data-saved-page></span><button type="button" data-dm-action="saved-newer">Новее →</button></div><div class="socium-dm-messages" data-dm-messages role="log" aria-label="Избранное" aria-live="polite">'+messageMarkup()+'</div>'+feedback()+'<form class="socium-dm-form" data-dm-form><label for="socium-dm-input">Заметка или сообщение</label><textarea id="socium-dm-input" data-dm-input rows="3" maxlength="5000" required placeholder="Напиши себе…">'+esc(draft)+'</textarea><div class="socium-chat-send-row"><span data-dm-count>0 / 5000</span><button type="submit" data-dm-send>Сохранить</button></div></form><p class="socium-chat-rule">Избранное видно только тебе в твоём аккаунте.</p>';
   controls();updateSavedPages();
  } else if(screen==='conversation'&&peer){
   pane.innerHTML='<div class="socium-dm-bar"><button type="button" data-dm-action="back" aria-label="Вернуться к участникам">‹ Назад</button><div class="socium-dm-peer-heading"><h3>'+esc(peer.display_name||'Участник')+'</h3><span data-dm-status>'+esc(status||'Личный диалог')+'</span></div><button type="button" data-dm-action="block">'+(peer.blocked?'Разблокировать':'Блокировать')+'</button></div><div class="socium-dm-messages" data-dm-messages role="log" aria-label="Личные сообщения" aria-live="polite">'+messageMarkup()+'</div>'+feedback()+'<form class="socium-dm-form" data-dm-form><label for="socium-dm-input">Сообщение</label><textarea id="socium-dm-input" data-dm-input rows="2" maxlength="5000" required placeholder="'+(peer.blocked?'Собеседник заблокирован':'Напиши сообщение…')+'">'+esc(draft)+'</textarea><div class="socium-chat-send-row"><span data-dm-count>0 / 5000</span><button type="submit" data-dm-send>Отправить</button></div></form><p class="socium-chat-rule">Жалоба передаёт модератору только выбранное сообщение.</p>';
   const log=pane.querySelector('[data-dm-messages]');if(log)log.scrollTop=log.scrollHeight;controls();
  } else if(screen==='moderation'&&mod()){
   pane.innerHTML='<div class="socium-dm-bar"><button type="button" data-dm-action="back">‹ Назад</button><h3>Жалобы</h3><button type="button" data-dm-action="refresh">Обновить</button></div><div class="socium-dm-list" data-dm-reports><p class="socium-chat-empty">Загружаем жалобы…</p></div>'+feedback()+'<p class="socium-chat-rule">Видны только сообщения, на которые участники пожаловались.</p>';
  }
 }
 function updateSavedPages(){
  const slot=pane.querySelector('[data-saved-pages]');if(!slot)return;
  const pages=Math.max(1,Math.ceil(savedTotal/savedPageSize));
  slot.hidden=pages<=1;slot.querySelector('[data-saved-page]').textContent=(savedPage+1)+' / '+pages;
  slot.querySelector('[data-dm-action="saved-older"]').disabled=savedPage+1>=pages;
  slot.querySelector('[data-dm-action="saved-newer"]').disabled=savedPage===0;
 }
 function updateMessages(){
  const log=pane.querySelector('[data-dm-messages]');if(!log)return;
  const next=JSON.stringify([rows,[...reported].sort()]);
  if(signature===next){void markDirect();return;}
  const bottom=!signature||log.scrollHeight-log.scrollTop-log.clientHeight<70,top=log.scrollTop;
  signature=next;log.innerHTML=messageMarkup();log.scrollTop=bottom?log.scrollHeight:top;controls();void markDirect();
 }
 async function refresh(){
  if(!active()||document.hidden||flight)return;
  const run=epoch,turn=view,user=account.id,client=account.client,token={};flight=token;
  try{
   if(screen==='list'){
    const {data,error}=await client.rpc('socium_dm_directory');
    if(!current(run,turn,user))return;
    if(error||!Array.isArray(data))throw Error('directory');
    people=data.filter(p=>uuid.test(p.id));const slot=pane.querySelector('[data-dm-list]');if(slot)slot.innerHTML=listMarkup();updateStatus(people.length?'Выбери собеседника':'Нет доступных участников');
   }else if(screen==='saved'){
    const offset=savedPage*savedPageSize;
    const {data,error,count}=await client.from('socium_saved_messages').select('id,body,created_at',{count:'exact'}).eq('user_id',user).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+savedPageSize-1);
    if(!current(run,turn,user))return;
    if(error||!Array.isArray(data))throw Error('saved');
    savedTotal=Number.isInteger(count)?count:data.length;
    if(savedPage>0&&offset>=savedTotal){savedPage=Math.max(0,Math.ceil(savedTotal/savedPageSize)-1);flight=null;void refresh();return;}
    rows=data.slice().reverse();reported=new Set();updateMessages();updateSavedPages();updateStatus('Сообщения самому себе');
   }else if(screen==='conversation'&&peer){
    const target=peer.id;
    const {data,error}=await client.from('socium_dm_messages').select('id,sender_id,recipient_id,body,created_at,read_at').or('and(sender_id.eq.'+user+',recipient_id.eq.'+target+'),and(sender_id.eq.'+target+',recipient_id.eq.'+user+')').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(80);
    if(!current(run,turn,user))return;
    if(error||!Array.isArray(data))throw Error('messages');
    rows=data.slice().reverse();
    if(rows.length){
     const result=await client.from('socium_dm_reports').select('message_id').eq('reporter_id',user).in('message_id',rows.map(m=>m.id));
     if(!current(run,turn,user))return;
     if(!result.error&&Array.isArray(result.data))reported=new Set(result.data.map(x=>x.message_id));
    }else reported=new Set();
    updateMessages();updateStatus(rows.length>=80?'Последние 80 сообщений':'Личный диалог');
   }else if(screen==='moderation'&&mod()){
    const {data,error}=await client.from('socium_dm_reports').select('sender_name,reporter_name,reported_body,message_created_at,created_at').order('created_at',{ascending:false}).limit(80);
    if(!current(run,turn,user))return;
    if(error||!Array.isArray(data))throw Error('reports');
    const slot=pane.querySelector('[data-dm-reports]');if(slot)slot.innerHTML=data.length?data.map(r=>'<article class="socium-dm-report"><strong>'+esc(r.sender_name)+'</strong><span>Жалоба от '+esc(r.reporter_name)+' · '+esc(stamp(r.created_at))+'</span><p>'+esc(r.reported_body)+'</p><small>Сообщение: '+esc(stamp(r.message_created_at))+'</small></article>').join(''):'<p class="socium-chat-empty">Жалоб пока нет.</p>';
   }
  }catch{if(current(run,turn,user)){updateStatus('Не удалось обновить');updateNotice('Не удалось загрузить данные. Попробуй ещё раз.',true)}}
  finally{if(flight===token)flight=null}
 }
 function changeScreen(next,person=null){if(busy)return;savedPage=0;savedTotal=0;view++;flight=null;readFlight=null;screen=next;peer=person;rows=[];reported=new Set();draft='';status='';notice='';error=false;signature='';draw();void refresh()}
 pane.addEventListener('input',e=>{
  if(e.target.matches('[data-dm-search]')){query=e.target.value;const list=pane.querySelector('[data-dm-list]');if(list)list.innerHTML=listMarkup()}
  else if(e.target.matches('[data-dm-input]')){draft=e.target.value;controls()}
 });
 pane.addEventListener('submit',async e=>{
  if(!e.target.matches('[data-dm-form]'))return;e.preventDefault();
  const body=draft.trim(),saving=screen==='saved';if(!active()||busy||(!saving&&(screen!=='conversation'||!peer||peer.blocked))||!body||body.length>5000)return;
  busy=true;controls();updateNotice('');const run=epoch,turn=view,user=account.id,client=account.client,target=peer?.id;
  try{
   const {error}=saving?await client.from('socium_saved_messages').insert({body}):await client.from('socium_dm_messages').insert({recipient_id:target,body});
   if(!current(run,turn,user))return;
   if(error){if(saving){updateNotice('Не удалось сохранить сообщение. Попробуй ещё раз.',true);return;}updateNotice(error.message?.includes('dm_rate_limit')?'Подожди секунду перед следующим сообщением.':'Не удалось отправить сообщение. Возможно, участник недоступен или заблокировал переписку.',true);return}
   draft='';const input=pane.querySelector('[data-dm-input]');if(input)input.value='';if(saving){savedPage=0;signature='';}updateNotice(saving?'Сохранено в избранном.':'Сообщение отправлено.');flight=null;void refresh();
  }catch{if(current(run,turn,user))updateNotice('Не удалось отправить сообщение.',true)}
  finally{if(current(run,turn,user)){busy=false;controls()}}
 });
 pane.addEventListener('click',async e=>{
  const btn=e.target.closest('button');if(!btn||!active())return;
  if(btn.dataset.dmPeer){const person=people.find(p=>p.id===btn.dataset.dmPeer);if(person)changeScreen('conversation',person);return}
  const action=btn.dataset.dmAction;if(!action)return;
  if(action==='back'){changeScreen('list');return}
  if(action==='saved'){changeScreen('saved');return}
  if(screen==='saved'){
   if(busy)return;
   if(action==='saved-older'||action==='saved-newer'){
    const next=savedPage+(action==='saved-older'?1:-1);if(next<0||next*savedPageSize>=savedTotal)return;
    savedPage=next;view++;flight=null;signature='';rows=[];updateMessages();updateSavedPages();void refresh();return;
   }
   if(action==='delete-saved'){
    const id=btn.dataset.dmMessage;if(!rows.some(m=>m.id===id)||!window.confirm('Удалить сообщение из избранного?'))return;
    const run=epoch,turn=view,user=account.id;busy=true;controls();
    try{const {error}=await account.client.from('socium_saved_messages').delete().eq('user_id',user).eq('id',id);if(!current(run,turn,user))return;if(error)throw Error('delete');flight=null;void refresh();updateNotice('Сообщение удалено.');}
    catch{if(current(run,turn,user))updateNotice('Не удалось удалить сообщение.',true);}
    finally{if(current(run,turn,user)){busy=false;controls();}}return;
   }
  }
  if(action==='refresh'){void refresh();return}
  if(action==='moderation'&&mod()){changeScreen('moderation');return}
  if(busy||screen!=='conversation'||!peer)return;
  const target=peer.id,run=epoch,turn=view,user=account.id,client=account.client;
  if(action==='block'){
   const unblock=peer.blocked;
   if(!window.confirm(unblock?'Разблокировать личную переписку?':'Заблокировать переписку с этим участником? Новые сообщения в обоих направлениях будут недоступны.'))return;
   busy=true;controls();
   try{
    const result=unblock?await client.from('socium_dm_blocks').delete().eq('blocker_id',user).eq('blocked_id',target):await client.from('socium_dm_blocks').insert({blocked_id:target});
    if(!current(run,turn,user))return;
    if(result.error&&result.error.code!=='23505')throw Error('block');
    peer={...peer,blocked:!unblock};people=people.map(p=>p.id===target?peer:p);busy=false;notice=unblock?'Переписка разблокирована.':'Переписка заблокирована.';error=false;draw();
   }catch{if(current(run,turn,user))updateNotice('Не удалось изменить блокировку.',true)}
   finally{if(current(run,turn,user)){busy=false;controls()}}
  }else if(action==='report'){
   const id=btn.dataset.dmMessage,row=rows.find(m=>m.id===id&&m.recipient_id===user);if(!row||reported.has(id))return;
   if(!window.confirm('Передать только это сообщение модераторам?'))return;
   busy=true;controls();
   try{
    const {error}=await client.from('socium_dm_reports').insert({message_id:id});
    if(!current(run,turn,user))return;
    if(error&&error.code!=='23505')throw Error('report');
    reported.add(id);updateMessages();updateNotice('Жалоба отправлена модераторам.');
   }catch{if(current(run,turn,user))updateNotice('Не удалось отправить жалобу.',true)}
   finally{if(current(run,turn,user)){busy=false;controls()}}
  }
 });
 pane.addEventListener('scroll',e=>{if(e.target.matches?.('[data-dm-messages]'))void markDirect()},true);
 document.addEventListener('visibilitychange',()=>{if(active()&&!document.hidden)void refresh()});
 window.SOCIUM_DM={setAccount,setOpen,setUnread};
})();
