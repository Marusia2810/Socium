/* SOCIUM invitation-only group chat. Uses the existing Supabase session.
   No contact addresses, credentials, HTML messages, or browser persistence. */
(() => {
  'use strict';
  const root=document.createElement('div');
  root.id='socium-chat-root';
  root.innerHTML=`
    <button id="socium-chat-launcher" type="button" aria-controls="socium-chat-panel" aria-expanded="false"><span aria-hidden="true" class="socium-chat-icon"></span> Чат <span id="socium-chat-total-badge" class="socium-unread-badge" hidden></span></button>
    <aside id="socium-chat-panel" aria-labelledby="socium-chat-heading" hidden>
      <header class="socium-chat-header"><div><h2 id="socium-chat-heading">Чат SOCIUM</h2><p id="socium-chat-subtitle">Чат учеников</p></div><button id="socium-chat-close" type="button" aria-label="Закрыть чат">×</button></header>
      <div id="socium-chat-locked"><h3>Чат для участников</h3><p id="socium-chat-lock-text">Войди в профиль, чтобы общаться с другими участниками.</p><button id="socium-chat-login" type="button">Войти в профиль</button></div>
      <div id="socium-chat-content" hidden>
        <div class="socium-chat-tabs" role="group" aria-label="Вид чата"><button id="socium-chat-group-tab" type="button" aria-pressed="true">Чат учеников <span id="socium-chat-students-badge" class="socium-unread-badge" hidden></span></button><button id="socium-chat-teachers-tab" type="button" aria-pressed="false" hidden>Чат учителей <span id="socium-chat-teachers-badge" class="socium-unread-badge" hidden></span></button><button id="socium-chat-direct-tab" type="button" aria-pressed="false">Личные сообщения <span id="socium-chat-direct-badge" class="socium-unread-badge" hidden></span></button></div>
        <div id="socium-chat-group-pane">
        <div class="socium-chat-tools"><span id="socium-chat-status" role="status">Загрузка…</span><button id="socium-chat-refresh" type="button" aria-label="Обновить сообщения">Обновить</button></div>
        <div id="socium-chat-messages" role="log" aria-label="Последние сообщения" aria-live="polite" tabindex="0"></div>
        <p id="socium-chat-notice" role="status" hidden></p>
        <form id="socium-chat-form"><label for="socium-chat-input">Сообщение</label><textarea id="socium-chat-input" rows="2" maxlength="5000" required placeholder="Напиши сообщение…"></textarea><div class="socium-chat-send-row"><span id="socium-chat-count">0 / 5000</span><button id="socium-chat-send" type="submit">Отправить</button></div></form>
        <p class="socium-chat-rule">Общайся уважительно. Не публикуй личные контакты и пароли.</p>
        </div><div id="socium-chat-direct-pane" hidden></div>
      </div>
    </aside>`;
  document.body.appendChild(root);
  const el=id=>document.getElementById('socium-chat-'+id);
  const panel=el('panel'),launcher=el('launcher'),messages=el('messages'),input=el('input');
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let account={client:null,phase:'loading',id:null,role:null,recovery:false};
  let mode='group',opened=false,epoch=0,timer=null,flight=null,refreshAgain=false,busy=false;
  let rows=[],reported=new Set(),signature='',initialized=false;
  let notifyTimer=null,notifyFlight=null,notifyEpoch=0,notifyAgain=false,roomMark=null,lastMarked=null;
  let unread={students:0,teachers:0,direct:{}};
  const allowed=()=>account.phase==='member'&&!!account.id&&!!account.client&&!account.recovery;
  const moderator=()=>['super_admin','admin','moderator'].includes(account.role);
  const teacher=()=>account.role==='teacher';
  const teacherRoom=()=>teacher()||['super_admin','admin'].includes(account.role);
  const room=()=>mode==='teachers'?'teachers':'students';
  const active=()=>opened&&allowed()&&mode!=='direct';
  function paintMode(){
    const permitted=allowed();
    el('group-tab').hidden=permitted&&teacher();
    el('teachers-tab').hidden=!permitted||!teacherRoom();
    el('direct-tab').hidden=false;
    el('group-pane').hidden=mode==='direct';
    el('direct-pane').hidden=mode!=='direct';
    el('group-tab').setAttribute('aria-pressed',String(mode==='group'));
    el('teachers-tab').setAttribute('aria-pressed',String(mode==='teachers'));
    el('direct-tab').setAttribute('aria-pressed',String(mode==='direct'));
    el('subtitle').textContent=mode==='teachers'?'Закрытый чат учителей и администрации':mode==='direct'?'Личные сообщения':'Общий чат учеников';
    input.placeholder=mode==='teachers'?'Напишите сообщение…':'Напиши сообщение…';
  }
  const sameAccount=(run,user)=>allowed()&&run===epoch&&user===account.id;
  const valid=(run,user)=>active()&&sameAccount(run,user);
  const dateText=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(d)};
  function status(text){el('status').textContent=text}
  function notice(text,error=false){const n=el('notice');n.textContent=text;n.hidden=!text;n.classList.toggle('error',error)}
  function counter(){el('count').textContent=input.value.length+' / 5000';el('send').disabled=!allowed()||busy||!input.value.trim()}
  function count(n){return Number.isSafeInteger(Number(n))&&Number(n)>0?Number(n):0}
  function badge(id,n){const b=el(id);n=count(n);b.hidden=!n;b.textContent=n>99?'99+':String(n);b.setAttribute('aria-label',n+' непрочитанных сообщений')}
  function paintUnread(){const students=teacher()?0:count(unread.students),teachers=teacherRoom()?count(unread.teachers):0,direct=Object.values(unread.direct||{}).reduce((a,b)=>a+count(b),0);badge('students-badge',students);badge('teachers-badge',teachers);badge('direct-badge',direct);badge('total-badge',students+teachers+direct);launcher.setAttribute('aria-label',students+teachers+direct?'Чат: '+(students+teachers+direct)+' непрочитанных сообщений':'Чат');window.SOCIUM_DM?.setUnread?.(unread.direct||{})}
  async function refreshNotifications(){
    if(!allowed()||document.hidden)return;
    if(notifyFlight){notifyAgain=true;return}
    const run=notifyEpoch,user=account.id,client=account.client,t={};notifyFlight=t;
    try{const {data,error}=await client.rpc('socium_chat_notifications');if(notifyEpoch!==run||account.id!==user||!allowed())return;
      if(!error&&data&&typeof data.direct==='object'&&data.direct!==null){unread={students:count(data.students),teachers:count(data.teachers),direct:data.direct};paintUnread()}
    }catch{}finally{if(notifyFlight===t){notifyFlight=null;if(notifyAgain){notifyAgain=false;void refreshNotifications()}}}
  }
  function stopNotifications(){if(notifyTimer!==null)clearInterval(notifyTimer);notifyTimer=null;notifyEpoch++;notifyFlight=null;notifyAgain=false;unread={students:0,teachers:0,direct:{}};paintUnread()}
  function startNotifications(){if(allowed()){void refreshNotifications();notifyTimer=setInterval(()=>void refreshNotifications(),6000)}}
  async function markGroup(){
    if(!active()||document.hidden||!initialized||!rows.length||messages.scrollHeight-messages.scrollTop-messages.clientHeight>=75||roomMark)return;
    const latest=rows[rows.length-1],run=epoch,user=account.id,key=room()+':'+latest.id;
    if(lastMarked===key)return;const t={};roomMark=t;
    try{const result=await account.client.rpc('socium_chat_mark_read',{p_room:room(),p_message:latest.id});
      if(valid(run,user)&&!result.error){lastMarked=key;void refreshNotifications()}
    }catch{}finally{if(roomMark===t)roomMark=null}
  }
  function stopTimer(){if(timer!==null){clearInterval(timer);timer=null}}
  function clearChat(){
    epoch++;flight=null;refreshAgain=false;busy=false;roomMark=null;lastMarked=null;rows=[];reported=new Set();signature='';initialized=false;
    messages.innerHTML='';input.value='';notice('');counter();
  }
  function showState(){
    const permitted=allowed();
    el('locked').hidden=permitted;el('content').hidden=!permitted;paintMode();
    if(!permitted){
      const loading=account.phase==='loading';
      el('lock-text').textContent=loading?'Проверяем защищённую сессию…':account.recovery?'Сначала установи пароль в профиле.':'Войди в приглашённый аккаунт SOCIUM, чтобы общаться с участниками.';
      el('login').hidden=loading;
    }else{
      if(!initialized){status('Загрузка сообщений…');messages.innerHTML='<p class="socium-chat-empty">Загружаем чат…</p>'}
      counter();
    }
  }
  function setAccount(next){
    const changed=next.client!==account.client||next.phase!==account.phase||next.id!==account.id||next.role!==account.role||!!next.recovery!==!!account.recovery;
    if(!changed)return;
    const previous=account;
    account=next;
    if(teacher()&&(previous.id!==next.id||previous.role!==next.role||mode==='group'))mode='teachers';else if(mode==='teachers'&&!teacherRoom())mode='group';
    if(previous.id!==next.id&&!teacher())mode='group';
    paintMode();
    window.SOCIUM_DM?.setAccount(next);
    stopNotifications();startNotifications();stopTimer();
    if(previous.id!==next.id||!allowed()||previous.phase!==next.phase||previous.role!==next.role)clearChat();
    if(opened){showState();startTimer();window.SOCIUM_DM?.setOpen(allowed()&&mode==='direct')}
  }
  function renderRows(force=false){
    const next=JSON.stringify([rows,[...reported].sort()]);
    if(!force&&signature===next&&initialized){void markGroup();return;}
    const bottom=!initialized||messages.scrollHeight-messages.scrollTop-messages.clientHeight<75;
    const oldTop=messages.scrollTop;
    signature=next;initialized=true;
    messages.innerHTML=rows.length?rows.map(row=>{
      const own=row.author_id===account.id,flag=reported.has(row.id);
      const deleteButton=(own||moderator())?'<button type="button" data-chat-delete="'+esc(row.id)+'">Удалить</button>':'';
      const reportButton=own?'':flag?'<span class="socium-chat-reported">'+(moderator()?'Есть жалоба':'Жалоба отправлена')+'</span>':'<button type="button" data-chat-report="'+esc(row.id)+'">Пожаловаться</button>';
      return '<article class="socium-chat-message'+(own?' own':'')+(flag&&moderator()?' flagged':'')+'"><div class="socium-chat-message-meta"><strong>'+esc((String(row.author_name||'').trim()||'Участник')+(own?' (вы)':''))+'</strong><time datetime="'+esc(row.created_at)+'">'+esc(dateText(row.created_at))+'</time></div><p>'+esc(row.body)+'</p><div class="socium-chat-message-actions">'+reportButton+deleteButton+'</div></article>';
    }).join(''):'<p class="socium-chat-empty">Пока сообщений нет. Начни обсуждение учебной темы.</p>';
    if(bottom)messages.scrollTop=messages.scrollHeight;else messages.scrollTop=oldTop;
    void markGroup();
  }
  async function refresh(){
    if(!active()||document.hidden)return;
    if(flight){refreshAgain=true;return}
    const run=epoch,user=account.id,client=account.client,token={};
    flight=token;
    try{
      const {data,error}=await client.from('socium_chat_messages').select('id,author_id,author_name,body,created_at').eq('room',room()).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(80);
      if(!valid(run,user))return;
      if(error||!Array.isArray(data))throw new Error('load');
      const nextRows=data.slice().reverse();
      let nextReports=[];
      if(nextRows.length){
        const result=await client.from('socium_chat_reports').select('message_id').in('message_id',nextRows.map(row=>row.id));
        if(!valid(run,user))return;
        if(!result.error&&Array.isArray(result.data))nextReports=result.data;
        else {rows=nextRows;renderRows();status('Сообщения обновлены; жалобы недоступны');return}
      }
      rows=nextRows;reported=new Set(nextReports.map(row=>row.message_id));renderRows();
      status(rows.length>=80?'Последние 80 сообщений':'Сообщения обновлены');
    }catch{if(valid(run,user))status('Не удалось обновить чат. Повтори попытку.')}
    finally{
      if(flight===token){flight=null;if(refreshAgain){refreshAgain=false;void refresh()}}
    }
  }
  function startTimer(){
    if(active()){
      void refresh();
      timer=setInterval(()=>{if(!document.hidden)void refresh()},6000);
    }
  }
  function open(){
    if(opened)return;
    opened=true;panel.hidden=false;launcher.setAttribute('aria-expanded','true');showState();startTimer();window.SOCIUM_DM?.setOpen(allowed()&&mode==='direct');
    el('close').focus();
  }
  function close(){
    if(!opened)return;
    opened=false;stopTimer();refreshAgain=false;window.SOCIUM_DM?.setOpen(false);
    panel.hidden=true;launcher.setAttribute('aria-expanded','false');launcher.focus();
  }
  function switchMode(next){
    if(mode===next||!allowed()||(next==='teachers'&&!teacherRoom())||(teacher()&&next==='group'))return;
    mode=next;stopTimer();clearChat();paintMode();showState();
    window.SOCIUM_DM?.setOpen(opened&&allowed()&&mode==='direct');
    if(opened&&allowed())startTimer();
  }
  el('group-tab').addEventListener('click',()=>switchMode('group'));
  el('teachers-tab').addEventListener('click',()=>switchMode('teachers'));
  el('direct-tab').addEventListener('click',()=>switchMode('direct'));
  function toggle(){opened?close():open()}
  launcher.addEventListener('click',toggle);
  el('close').addEventListener('click',close);
  el('login').addEventListener('click',()=>{close();render('profile')});
  el('refresh').addEventListener('click',()=>void refresh());
  input.addEventListener('input',counter);
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close()}});
  messages.addEventListener('scroll',()=>void markGroup());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){void refreshNotifications();if(active())void refresh()}});
  el('form').addEventListener('submit',async event=>{
    event.preventDefault();
    const body=input.value.trim();
    if(!active()||busy||!body||body.length>5000)return;
    const run=epoch,user=account.id,client=account.client;
    busy=true;counter();notice('');
    try{
      const {error}=await client.from('socium_chat_messages').insert({body,room:room()});
      if(!sameAccount(run,user))return;
      if(error){notice(error.message?.includes('chat_rate_limit')?'Подожди секунду перед следующим сообщением.':'Не удалось отправить сообщение. Попробуй ещё раз.',true);return}
      if(input.value.trim()===body)input.value='';
      notice('Сообщение отправлено.');void refresh();
    }catch{if(sameAccount(run,user))notice('Не удалось отправить сообщение. Проверь подключение.',true)}
    finally{if(sameAccount(run,user)){busy=false;counter()}}
  });
  messages.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button||!active()||busy)return;
    const id=button.dataset.chatDelete||button.dataset.chatReport;
    const row=rows.find(item=>item.id===id);
    if(!row)return;
    const deleting=!!button.dataset.chatDelete;
    if(deleting&&row.author_id!==account.id&&!moderator())return;
    if(!deleting&&(row.author_id===account.id||reported.has(id)))return;
    if(!window.confirm(deleting?'Удалить это сообщение?':'Отправить жалобу модератору?'))return;
    const run=epoch,user=account.id,client=account.client;
    busy=true;counter();button.disabled=true;notice('');
    try{
      if(deleting){
        const {data,error}=await client.from('socium_chat_messages').delete().eq('id',id).eq('room',room()).select('id');
        if(!sameAccount(run,user))return;
        if(error||!data?.length){notice('Сообщение уже удалено или у тебя нет прав.',true);void refresh();return}
        rows=rows.filter(item=>item.id!==id);reported.delete(id);renderRows(true);notice('Сообщение удалено.');
      }else{
        const {error}=await client.from('socium_chat_reports').insert({message_id:id});
        if(!sameAccount(run,user))return;
        if(error&&error.code!=='23505'){notice('Не удалось отправить жалобу.',true);return}
        reported.add(id);renderRows(true);notice('Жалоба передана модераторам.');
      }
      void refresh();
    }catch{if(sameAccount(run,user))notice('Не удалось выполнить действие.',true)}
    finally{if(sameAccount(run,user)){busy=false;counter();if(button.isConnected)button.disabled=false}}
  });
  // This facade only receives the current account state; DB policies enforce access.
  window.SOCIUM_CHAT={setAccount,toggle,refreshNotifications};
})();
