/* SOCIUM account integration. All passwords and authorization stay in Supabase Auth.
   The 213 ticket bodies, style adapter and search are unchanged. */
(() => {
  'use strict';
  const cfg = window.SOCIUM_AUTH_CONFIG || {};
  const oldRender = render;
  const coreIds = new Set(ticketData.map(t => t.id));
  const examProgress = window.SOCIUM_EXAM_PROGRESS;
  const validIds = new Set([...coreIds,...(examProgress?.ids||[])]);
  const usable = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.url || '') &&
    /^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey || '') &&
    typeof window.supabase?.createClient === 'function';
  // Auth removes the invitation/recovery fragment as it establishes a session.
  const siteUrl = 'https://marusia2810.github.io/Socium/';
  const hashParams = new URLSearchParams(location.hash.slice(1));
  const queryParams = new URLSearchParams(location.search || '');
  let linkType = hashParams.get('type') || queryParams.get('type');
  const linkError = hashParams.has('error') || hashParams.has('error_code') || queryParams.has('error') || queryParams.has('error_code');
  const expiredLinkMessage = 'Ссылка для входа устарела, уже использована или недействительна. Нажми «Получить новую ссылку / Восстановить пароль» и укажи приглашённую почту.';
  let inviteArrival = ['invite','recovery'].includes(linkType);
  let client = usable ? window.supabase.createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
  }) : null;
  let page = (inviteArrival || linkError) ? 'profile' : 'home';
  let phase = client ? 'loading' : 'unconfigured';
  const homeMarkup = app.innerHTML;
  let homeOnScreen = true;
  const hasAccess = () => phase === 'member' && !recovery;
  function updateAccessView() {
    const allowed = hasAccess();
    document.documentElement.dataset.sociumAccess = allowed ? 'member' : 'locked';
    if (!allowed) {
      document.getElementById('nav')?.classList.remove('open');
      const qr = document.getElementById('socium-qr-dialog');
      if (qr?.open) qr.close();
    }
  }
  let member = null, accountId = null, email = '', errorText = linkError ? expiredLinkMessage : '', notice = '', recovery = inviteArrival && !linkError;
  let generation = 0, pending = false, temporaryAccess = null;
  let loadingId=null, sessionPresent=false, loginEmail='';
  let codeFormOpen=false, codeEmail='';
  const guestProgress = () => {
    try { return [...new Set(JSON.parse(localStorage.getItem('socium-completed') || '[]'))].filter(id => validIds.has(id)); }
    catch { return []; }
  };
  const clean = value => escapeHTML(String(value ?? ''));
  const progress = () => [...new Set(completed)].filter(id => validIds.has(id));
  const profileTitle = () => {
    const parts=String(member?.display_name||'').trim().split(/\s+/).filter(Boolean);
    const firstName=member?.role==='teacher'?(parts.length>=3?parts.slice(1).join(' '):parts.join(' ')):(parts[1]||parts[0]||'');
    return firstName&&firstName!=='Участник' ? firstName+', рады снова Вас видеть!' : 'Рады снова Вас видеть!';
  };
  const roleLabel = () => ({super_admin:'ГЛАВНЫЙ АДМИНИСТРАТОР',admin:'АДМИНИСТРАТОР',moderator:'МОДЕРАТОР',teacher:'УЧИТЕЛЬ',member:'УЧАСТНИК'}[member?.role] || 'УЧАСТНИК');
  const canInvite = () => ['super_admin','admin'].includes(member?.role);
  // A browser-specific error in an optional feature must not interrupt verified sign-in.
  function safeFeature(name,callback) {
    try { callback(); } catch(error) { console.warn('SOCIUM feature '+name+' unavailable:',error); }
  }
  const syncChat = () => {
    const state={client,phase,id:accountId,role:member?.role,recovery};
    const quizAccount={phase,id:accountId,client,recovery};
    window.SOCIUM_QUIZ_ACCOUNT=quizAccount;
    for(const name of ['SOCIUM_CHAT','SOCIUM_FEEDBACK','SOCIUM_DAILY','SOCIUM_CALENDAR','SOCIUM_EXAM_DOCUMENTS','SOCIUM_VOSHIKI','SOCIUM_TICKET_QUIZ_PROGRESS']){
      safeFeature(name,()=>window[name]?.setAccount(name==='SOCIUM_TICKET_QUIZ_PROGRESS'?quizAccount:state));
    }
  };
  async function withDeadline(operation,ms=20000){
    let timer;
    try{return await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('profile_timeout')),ms);})]);}
    finally{clearTimeout(timer);}
  }
  const rosterRoles = {super_admin:'Главный администратор',admin:'Администратор',moderator:'Модератор',teacher:'Учитель',member:'Ученик'};
  const rosterStatuses = {joined:'Вход зарегистрирован',temporary:'Ожидает активации',expired:'Временный доступ истёк',activated:'Пароль установлен',confirmed:'Почта подтверждена',accepted:'Приглашение принято',invited:'Ожидает принятия',created:'Аккаунт создан',blocked:'Заблокирован',no_account:'Аккаунт не найден',no_access:'Доступ не выдан'};
  let rosterRequest = 0;
  const rosterSection = () => '<section class="content-card account-card account-roster"><div class="account-roster-heading"><div><h3>Участники и приглашения</h3><p>Список аккаунтов и история отправленных тобой приглашений.</p></div><button type="button" class="account-outline" data-account-action="roster-refresh">Обновить список</button></div><div id="account-roster-slot" aria-live="polite"></div></section>';
  function rosterDate(value) {
    const date=new Date(value);
    return value&&!Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium'}).format(date) : 'Дата неизвестна';
  }
  function rosterRow(row,isInvitation) {
    const status=Object.hasOwn(rosterStatuses,row.status)?row.status:'created';
    const role=Object.hasOwn(rosterRoles,row.role)?rosterRoles[row.role]:'Участник';
    const color=['joined','confirmed','accepted','activated'].includes(status)?'active':['invited','temporary'].includes(status)?'waiting':'neutral';
    return '<li class="account-roster-row"><div class="account-roster-person"><strong>'+clean(row.display_name||row.email||'Участник')+'</strong>'+
      (row.display_name&&row.email?'<span class="account-roster-email">'+clean(row.email)+'</span>':'')+
      '<span class="account-roster-detail">'+clean(role)+(isInvitation?' · Отправлено '+clean(rosterDate(row.sent_at)):'')+'</span></div>'+
      '<span class="account-roster-status '+color+'">'+clean(rosterStatuses[status])+'</span>'+(!isInvitation&&member?.role==='super_admin'&&row.role==='member'&&row.id?'<button type="button" class="account-outline account-teacher-role" data-teacher-id="'+clean(row.id)+'">Назначить учителем</button>':'')+'</li>';
  }
  function rosterMarkup(data) {
    const people=data.participants.filter(row=>row.role!=='teacher'), teachers=data.participants.filter(row=>row.role==='teacher'), invitations=data.invitations;
    return '<div class="account-roster-columns"><div><h4>Ученики и администрация <span>'+people.length+'</span></h4>'+
      (people.length?'<ul class="account-roster-list">'+people.map(row=>rosterRow(row,false)).join('')+'</ul>':'<p class="account-roster-empty">Пока нет других участников.</p>')+
      '</div><div><h4>Учителя <span>'+teachers.length+'</span></h4>'+(teachers.length?'<ul class="account-roster-list">'+teachers.map(row=>rosterRow(row,false)).join('')+'</ul>':'<p class="account-roster-empty">Учителей пока нет.</p>')+'</div><div><h4>Мои приглашения <span>'+invitations.length+'</span></h4>'+
      (invitations.length?'<ul class="account-roster-list">'+invitations.map(row=>rosterRow(row,true)).join('')+'</ul>':'<p class="account-roster-empty">Ты ещё не отправляла приглашения.</p>')+
      '</div></div><p class="account-roster-footnote">Статус определяется по данным аккаунта. Отправка приглашения не гарантирует доставку письма.</p>';
  }
  async function loadRoster() {
    const slot=document.getElementById('account-roster-slot');
    if(!slot||phase!=='member'||page!=='profile'||!canInvite())return;
    const request=++rosterRequest, run=generation, user=accountId;
    const current=()=>request===rosterRequest&&run===generation&&user===accountId&&phase==='member'&&page==='profile'&&canInvite()&&document.getElementById('account-roster-slot')===slot;
    slot.innerHTML='<p class="account-roster-empty" role="status">Загружаем участников и приглашения…</p>';
    slot.setAttribute('aria-busy','true');
    try {
      const {data,error}=await client.functions.invoke('list-participants',{body:{}});
      if(!current())return;
      if(error||!Array.isArray(data?.participants)||!Array.isArray(data?.invitations))throw new Error('directory unavailable');
      slot.innerHTML=rosterMarkup(data);
    } catch {
      if(current())slot.innerHTML='<p class="account-error">Не удалось загрузить список. Нажми «Обновить список», чтобы повторить.</p>';
    } finally {if(current())slot.setAttribute('aria-busy','false');}
  }
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-teacher-id]');
    if(!button||member?.role!=='super_admin'||phase!=='member'||page!=='profile')return;
    if(!window.confirm('Назначить этого участника учителем? Общий чат учеников станет недоступен для этого аккаунта.'))return;
    button.disabled=true;
    const run=generation,user=accountId;
    try{
      const {data,error}=await client.functions.invoke('list-participants',{body:{action:'assign_teacher',user_id:button.dataset.teacherId}});
      if(run!==generation||accountId!==user)return;
      if(error||!data?.success)throw Error('role change');
      await loadRoster();
    }catch{if(run===generation&&accountId===user)window.alert('Не удалось назначить учителя. Попробуйте ещё раз.')}
    finally{if(button.isConnected)button.disabled=false}
  });
  function messages() {
    return '<div class="account-feedback" aria-live="polite">' +
      (errorText ? '<p class="account-error">'+clean(errorText)+'</p>' : '')+
      (notice ? '<p class="account-notice">'+clean(notice)+'</p>' : '')+'</div>';
  }
  function passwordForm() {
    return '<form id="account-password-form" class="account-form"><label>Новый пароль (не менее 12 символов)<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="action" type="submit">Сохранить пароль</button></form>';
  }
  function renderProfile() {
    homeOnScreen = false;
    updateAccessView();
    safeFeature('feedback leave',()=>window.SOCIUM_FEEDBACK?.leave());
    safeFeature('daily leave',()=>window.SOCIUM_DAILY?.leave());
    syncChat();
    if (!client) {
      shell('06 / PERSONAL SPACE','Мой профиль','Система аккаунтов подготовлена, но ещё не подключена.', '<div class="content-card account-card"><h3>Сервер пока не настроен</h3><p>Твой прежний локальный прогресс сохранён. Личные аккаунты станут доступны после подключения защищённой базы данных.</p><div class="progress-track"><div class="progress-fill" style="width:'+guestProgress().filter(id=>coreIds.has(id)).length/213*100+'%"></div></div><p>'+guestProgress().filter(id=>coreIds.has(id)).length+' из 213 билетов изучено на этом устройстве</p></div>');
      return;
    }
    if (phase === 'loading') {
      shell('06 / PERSONAL SPACE','Мой профиль','Проверяем защищённую сессию.', '<div class="content-card account-card" role="status">Загрузка профиля…</div>');
      return;
    }
    if (phase === 'temporary') {
      if(temporaryAccess?.mode==='code'){
        codeFormOpen=true;codeEmail=email;
        shell('06 / PERSONAL SPACE','Активация аккаунта','Вход по одноразовому коду.', '<div class="content-card account-card"><p>Для этого аккаунта выдан одноразовый код. Выйди из текущего сеанса и выбери «Войти по коду».</p><button class="action" data-account-action="logout">Выйти и войти по коду</button></div>');
        return;
      }
      const expired=Date.parse(temporaryAccess?.expires_at)<=Date.now();
      shell('06 / PERSONAL SPACE','Установи свой пароль','Для доступа к личному кабинету замени временный пароль.', '<div class="content-card account-card">'+messages()+(expired?'<p class="account-error">Временный пароль истёк. Попроси администратора выдать новый.</p>':'<form id="account-activate-form" class="account-form"><label>Временный пароль<input type="password" name="temporary_password" autocomplete="current-password" maxlength="128" required></label><label>Новый пароль (от 12 символов)<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><label>Повтори новый пароль<input type="password" name="confirm_password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="action" type="submit">Установить пароль</button></form>')+'<button class="account-outline" data-account-action="logout">Выйти</button></div>');return;
    }
    if (phase==='error' && sessionPresent) {
      shell('06 / PERSONAL SPACE','Подключение к SOCIUM','Сеанс сохранён. Не нужно снова вводить пароль.', '<div class="content-card account-card">'+messages()+'<button class="action" type="button" data-account-action="retry">Повторить подключение</button><button class="account-outline" type="button" data-account-action="logout">Выйти из аккаунта</button></div>');
      return;
    }
    if (recovery) {
      shell('06 / PERSONAL SPACE','Новый пароль','Установи пароль для своего аккаунта.', '<div class="content-card account-card">'+messages()+passwordForm()+'</div>');
      return;
    }
    if (phase !== 'member') {
      const conn = phase === 'error' ? '<button class="action" data-account-action="retry">Повторить подключение</button>' : '';
      shell('06 / PERSONAL SPACE','Вход в SOCIUM','Учебные материалы доступны только зарегистрированным и приглашённым участникам.', '<div class="account-grid"><div class="content-card account-card"><h3>Войти в аккаунт</h3>'+messages()+'<form id="account-login-form" class="account-form"><label>Логин (электронная почта)<input name="email" type="email" autocomplete="username" required maxlength="254" value="'+clean(loginEmail)+'"></label><label>Пароль<input name="password" type="password" autocomplete="current-password" required maxlength="128"></label><button class="action" type="submit">Войти</button></form><button class="account-link" data-account-action="show-reset">Получить новую ссылку / Восстановить пароль</button><div id="account-reset-slot"></div><details class="account-code-form"'+(codeFormOpen?' open':'')+'><summary>Войти по коду</summary><p>Введи четырёхзначный код от администратора и придумай свой пароль. Код действует 30 минут.</p><form id="account-code-form" class="account-form"><label>Электронная почта<input type="email" name="email" autocomplete="username" required maxlength="254" value="'+clean(codeEmail)+'"></label><label>Код доступа<input name="code" type="text" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" autocomplete="one-time-code" placeholder="0000" required></label><label>Новый пароль (от 12 символов)<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><label>Повтори пароль<input type="password" name="confirm_password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button type="submit" class="action">Активировать и войти</button></form></details>'+conn+'</div><aside class="content-card account-card"><h3>Учёба в твоём ритме</h3><p>Отмеченные билеты сохраняются в личном профиле и доступны после входа на другом устройстве. Доступ к профилю выдаёт администратор.</p><div class="account-registration-contact" style="border-top:1px solid var(--line,#d9d3c8);padding-top:14px;margin-top:16px"><h3>Хочешь зарегистрироваться?</h3><p>Для получения доступа напиши администратору в Telegram: <strong>@marusia280</strong>.</p><p>Не отправляй пароли или коды доступа в сообщениях.</p></div><p>После входа откроются все учебные разделы сайта.</p></aside></div>');
      return;
    }
    const ids=progress().filter(id=>coreIds.has(id));
    const grouped=subjects.map((s,i)=>{
      const num=ticketData.filter(t=>t.subject===s.name && ids.includes(t.id)).length;
      return '<div class="account-progress-row"><div><strong>'+clean(s.name)+'</strong><span>'+num+' / '+s.count+'</span></div><div class="progress-track"><div class="progress-fill" style="width:'+num/s.count*100+'%"></div></div></div>';
    }).join('');
    const examGroups=examProgress?.groups(progress())||[];
    const examSection=examGroups.length?'<h3 style="margin-top:24px">Билеты зачётов</h3>'+examGroups.map(g=>'<div class="account-progress-row"><div><strong>'+clean(g.title)+'</strong><span>'+g.count+' / '+g.total+'</span></div><div class="progress-track"><div class="progress-fill" style="width:'+g.count/g.total*100+'%"></div></div></div>').join('')+'<button class="account-link" data-page="exams">К зачётам</button>':'';
    const invitationForm = canInvite() ? '<div class="content-card account-card"><h3>Выдать доступ участнику</h3><p>Создай аккаунт или восстанови доступ без ссылки из письма. Одноразовый четырёхзначный код действует 30 минут. После ввода участник установит свой пароль.</p><form id="account-temp-form" class="account-form"><label>Действие<select name="action" style="width:100%;padding:12px;border:1px solid currentColor;border-radius:4px;background:transparent;color:inherit"><option value="create">Создать аккаунт</option><option value="reset">Восстановить доступ</option></select></label><label>ФИО (для нового аккаунта)<input name="display_name" maxlength="80" autocomplete="off"></label><label>Электронная почта<input type="email" name="email" required maxlength="254" autocomplete="off"></label><button class="action" type="submit">Выдать код доступа</button></form><div id="account-temp-result" aria-live="polite"></div><p>Проверь, что почта принадлежит участнику. Передай код лично и не публикуй его в общем чате: почта не проверяется автоматически. При восстановлении старый пароль перестанет работать, прогресс сохранится.</p><details><summary>Приглашение по ссылке</summary><form id="account-invite-form" class="account-form"><label>ФИО<input name="display_name" required maxlength="80" autocomplete="off"></label><label>Электронная почта<input type="email" name="email" required maxlength="254" autocomplete="off"></label><button class="action" type="submit">Отправить приглашение</button></form></details></div>' : '';
    const importButton = guestProgress().some(id=>!completed.includes(id)) ? '<button class="account-link" data-account-action="import">Перенести отметки с этого устройства</button>' : '';
    shell('06 / PERSONAL SPACE','Мой профиль','Личный кабинет участника SOCIUM.', '<div class="account-profile-head content-card"><div><span class="small-label">'+roleLabel()+'</span><h2>'+clean(profileTitle())+'</h2><p>'+clean(email)+'</p></div><button class="account-outline" data-account-action="logout">Выйти</button></div>'+(member?.role==='teacher'?'':(window.SOCIUM_VOSHIKI?.profileMarkup()||''))+messages()+(member?.role==='teacher'?'<section class="content-card account-card"><h3>Учительский кабинет</h3><p>Вам доступен отдельный чат учителей и администрации. Общий чат учеников закрыт.</p><button class="action" data-page="chat">Открыть чат учителей</button></section>':'')+invitationForm+(canInvite()?rosterSection():'')+'<section class="content-card account-card socium-feedback-profile"><h3>Жалобы и предложения</h3><button class="account-outline" data-page="feedback">'+(canInvite()?'Рассмотреть обращения':'Мои обращения')+'</button></section><div class="account-grid"><div class="content-card account-card"><span class="small-label">ПРОГРЕСС</span><h3>'+ids.length+' из '+ticketData.length+' билетов</h3><div class="progress-track"><div class="progress-fill" style="width:'+ids.length/ticketData.length*100+'%"></div></div><p>Отметки хранятся в '+(member?.role==='teacher'?'Вашем':'твоём')+' аккаунте.</p>'+importButton+grouped+examSection+'<button class="action" data-page="subjects">Продолжить обучение</button><button class="account-link" data-account-action="refresh">Обновить прогресс</button></div><div class="content-card account-card"><h3>Безопасность аккаунта</h3><p>Пароль не хранится на сайте и недоступен другим участникам.</p><button class="account-link" data-account-action="show-password">Изменить пароль</button><div id="account-password-slot"></div>'+(canInvite()?'<p class="account-notice">Только администраторы могут добавлять участников. Также аккаунтами можно управлять в защищённой панели <a href="https://supabase.com/dashboard/project/wmwmygzyckkveqvyuwoz/auth/users" target="_blank" rel="noopener noreferrer">Supabase</a>.</p>':'')+'</div></div>');
    if(canInvite())void loadRoster();
  }
  function rerender() {
    if (!hasAccess()) { renderProfile(); return; }
    const wasLocked = document.documentElement.dataset.sociumAccess !== 'member';
    if (page === 'home' && !homeOnScreen) {
      app.innerHTML = homeMarkup;
      homeOnScreen = true;
      bind();
      document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='home'));
    }
    updateAccessView();
    if (wasLocked && page !== 'home' && page !== 'profile') { syncChat(); render(page); return; }
    syncChat();
    if(page === 'profile') renderProfile();
    else if(page === 'subject') oldRender('subject');
    else if(page==='exams'||page.startsWith('exam-')) examProgress?.refresh();
    else if(page === 'home') { const count=document.getElementById('completedCount'); if(count)count.textContent=String(progress().length).padStart(2,'0'); }
  }
  render = function(next) {
    if (!hasAccess()) { renderProfile(); return; }
    updateAccessView();
    if(next==='chat'&&window.SOCIUM_CHAT){
      document.getElementById('nav')?.classList.remove('open');
      window.SOCIUM_CHAT.toggle();
      return;
    }
    if(next!=='feedback')window.SOCIUM_FEEDBACK?.leave();
    if(next!=='daily')window.SOCIUM_DAILY?.leave();
    page = next;
    if(next==='home'){
      if(!homeOnScreen)rerender();
      else document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='home'));
      document.getElementById('nav')?.classList.remove('open');
      return;
    }
    homeOnScreen=false;
    if(next==='daily'&&window.SOCIUM_DAILY)return window.SOCIUM_DAILY.render();
    if(next==='feedback'&&window.SOCIUM_FEEDBACK){
      document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='feedback'));
      document.getElementById('nav')?.classList.remove('open');
      return window.SOCIUM_FEEDBACK.render();
    }
    if(next==='profile') {
      document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='profile'));
      document.getElementById('nav')?.classList.remove('open');
      return renderProfile();
    }
    return oldRender(next);
  };
  async function loadAccount(session,force=false) {
    const id=session?.user?.id||null;
    // SIGNED_IN can fire repeatedly when browser focus changes. Don't restart an in-flight verification.
    if(!force && id && ((phase==='loading'&&loadingId===id)||(phase==='member'&&accountId===id)))return;
    if(!force && !id && phase==='guest'&&!sessionPresent)return;
    const turn=++generation;
    pending=false;temporaryAccess=null;loadingId=id;sessionPresent=!!id;
    if(!id) {
      if (inviteArrival) { errorText=expiredLinkMessage; inviteArrival=false; linkType=''; }
      phase=client?'guest':'unconfigured'; member=null;accountId=null;email='';recovery=false;
      if(!linkError)page='home';
      completed=guestProgress(); rerender(); return;
    }
    phase='loading'; member=null; accountId=null; email=''; completed=[];
    try {
      rerender();
      // Read-only requests run together; results are not rendered until server identity and role are verified.
      const [verification,profileResult,roleResult,progressResult]=await withDeadline(Promise.all([
        client.auth.getUser(),
        client.from('profiles').select('id,display_name').eq('id',id).maybeSingle(),
        client.from('user_roles').select('role').eq('user_id',id),
        client.from('socium_progress').select('ticket_id').eq('user_id',id)
      ]));
      if(turn!==generation)return;
      const {data:verified,error:verifyError}=verification;
      if(verifyError||verified?.user?.id!==id)throw new Error('session');
      const flag=verified.user.app_metadata?.socium_temp_access;
      if(flag&&typeof flag==='object'){
        temporaryAccess=flag;accountId=id;email=verified.user.email||'';phase='temporary';recovery=false;inviteArrival=false;linkType='';errorText='';notice='';render('profile');return;
      }
      const {data:profile,error:profileError}=profileResult;
      const {data:roles,error:roleError}=roleResult;
      const {data:rows,error:progressError}=progressResult;
      if(profileError||roleError||progressError)throw new Error('network');
      const role=['super_admin','admin','moderator','teacher','member'].find(r=>(roles||[]).some(row=>row.role===r));
      if(!role) {
        recovery=false;
        phase='guest';sessionPresent=false;completed=guestProgress();
        errorText='Этот аккаунт ещё не приглашён в SOCIUM. Обратись к администратору.';
        // Revoke the local session; never present unauthorized data.
        await client.auth.signOut({scope:'local'});
        rerender(); return;
      }
      inviteArrival=false;
      accountId=id;member={display_name:profile?.display_name || 'Участник',role};email=session.user.email||'';
      completed=[...new Set((rows||[]).map(r=>r.ticket_id))].filter(x=>validIds.has(x));
      phase='member';loginEmail='';if(!linkError)errorText='';rerender();
    } catch(error) {
      if(turn!==generation)return;
      phase='error'; member=null;accountId=null;completed=guestProgress();
      errorText=error?.message==='profile_timeout'?'Сервер слишком долго отвечает. Нажми «Повторить подключение» — пароль вводить заново не нужно.':'Не удалось загрузить личный профиль. Попробуй ещё раз.';
      rerender();
    } finally {if(turn===generation)loadingId=null;}
  }
  rerender();
  if(client) {
    setTimeout(()=>{if(phase==='loading'&&generation===0){phase='error';errorText='Не удалось проверить сохранённый сеанс. Нажми «Повторить подключение».';rerender();}},22000);
    client.auth.onAuthStateChange((event,session)=>{
      if(event==='USER_UPDATED')return;
      if(event==='TOKEN_REFRESHED' && !session?.user?.app_metadata?.socium_temp_access && phase==='member')return;
      if(event==='PASSWORD_RECOVERY'||(event==='SIGNED_IN'&&['invite','recovery'].includes(linkType))) { recovery=true;page='profile';linkType=''; }
      if(event==='SIGNED_IN' && phase==='member' && session?.user?.id===accountId)return;
      // Keep every network operation outside the SDK auth callback, even on sign-out.
      setTimeout(()=>loadAccount(session||null,event==='PASSWORD_RECOVERY'||!!session?.user?.app_metadata?.socium_temp_access),0);
    });
  }
  async function changeProgress(id) {
    if(pending||phase!=='member'||!validIds.has(id))return;
    const user=accountId, run=generation, was=completed.includes(id);
    pending=true;
    try {
      const result = was ? await client.from('socium_progress').delete().eq('user_id',user).eq('ticket_id',id)
        : await client.from('socium_progress').upsert({user_id:user,ticket_id:id},{onConflict:'user_id,ticket_id',ignoreDuplicates:true});
      if(run!==generation||accountId!==user)return;
      if(result.error)throw new Error('write rejected');
      completed=was?completed.filter(x=>x!==id):[...new Set([...completed,id])];
      // Retain the current open ticket; don't rerender the long lesson list.
      const button=[...document.querySelectorAll('[data-complete]')].find(x=>x.dataset.complete===id);
      if(button)button.textContent=was?'Отметить изученным':'Отметить непройденным';
      examProgress?.refresh();
      void window.SOCIUM_VOSHIKI?.refresh();
      notice='Прогресс сохранён.';
    } catch {
      if(run!==generation)return;
      window.alert('Не удалось сохранить отметку. Проверь подключение или обнови профиль.');
    } finally { if(run===generation)pending=false; }
  }
  // Existing local marking works for guests; authenticated marks go to the server only.
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-complete]');
    if(!button)return;
    const isExam=button.hasAttribute('data-exam-complete');
    if(isExam&&(!client||phase==='guest'||phase==='unconfigured')){
      event.preventDefault();event.stopImmediatePropagation();
      const id=button.dataset.complete;
      if(!validIds.has(id))return;
      completed=completed.includes(id)?completed.filter(x=>x!==id):[...new Set([...completed,id])];
      try{localStorage.setItem('socium-completed',JSON.stringify(completed));}catch{window.alert('Не удалось сохранить отметку на устройстве.');}
      examProgress?.refresh();
      return;
    }
    if(!client)return;
    if(phase==='member'||phase==='loading'||phase==='error'||phase==='temporary') {
      event.preventDefault();event.stopImmediatePropagation();
      if(phase==='member')void changeProgress(button.dataset.complete);
      else window.alert('Дождись проверки профиля или повтори подключение.');
    }
  },true);
  document.addEventListener('submit',async event=>{
    const form=event.target;if(!client||!['account-login-form','account-code-form','account-reset-form','account-password-form','account-invite-form','account-temp-form','account-activate-form'].includes(form.id))return;
    event.preventDefault();
    if(pending)return;
    pending=true; errorText='';notice='';
    const data=new FormData(form);const submit=form.querySelector('button[type=submit]');if(submit)submit.disabled=true;
    try {
      if(form.id==='account-login-form') {
        loginEmail=String(data.get('email')).trim();
        if(submit)submit.textContent='Входим…';
        const {data:login,error}=await client.auth.signInWithPassword({email:loginEmail,password:String(data.get('password'))});
        if(error) { errorText='Неверный логин или пароль, либо вход временно недоступен.';renderProfile(); }
        else if(login?.session)await loadAccount(login.session);
      } else if(form.id==='account-code-form') {
        if(phase==='member'||phase==='temporary'||phase==='loading')throw new Error('not guest');
        codeFormOpen=true;codeEmail=String(data.get('email')).trim();
        const code=String(data.get('code')),password=String(data.get('password'));
        if(!/^[0-9]{4}$/.test(code)||password.length<12||password.length>128||password!==String(data.get('confirm_password'))){
          errorText='Введи четырёхзначный код и два одинаковых пароля от 12 символов.';renderProfile();return;
        }
        const {data:result,error}=await client.functions.invoke('socium-access-code',{body:{action:'redeem',email:codeEmail,code,password}});
        if(error||!result?.success){errorText='Не удалось активировать аккаунт. Код может быть неверным, просроченным, уже использованным или заблокированным после трёх ошибок. При необходимости попроси новый код.';renderProfile();return;}
        const targetEmail=codeEmail;codeEmail='';codeFormOpen=false;
        notice='Пароль установлен. Аккаунт активирован.';
        const {error:loginError}=await client.auth.signInWithPassword({email:targetEmail,password});
        if(loginError){notice='Пароль установлен. Войди через обычную форму со своим новым паролем.';renderProfile();}
      } else if(form.id==='account-temp-form') {
        if(!canInvite()||phase!=='member'||page!=='profile')throw new Error('not authorized');
        const action=String(data.get('action')), target=String(data.get('email')).trim(), name=String(data.get('display_name')).trim();
        const slot=document.getElementById('account-temp-result'),run=generation,user=accountId;
        if(!slot)return;
        if(action==='create'&&name.length<2){slot.textContent='Укажи ФИО нового участника.';return;}
        if(action==='reset'&&!window.confirm('Восстановить доступ для '+target+'? Старый пароль перестанет действовать.'))return;
        slot.textContent='Создаём код…';
        const {data:result,error}=await client.functions.invoke('socium-access-code',{body:{action,email:target,display_name:name}});
        if(run!==generation||accountId!==user||!canInvite()||page!=='profile'||document.getElementById('account-temp-result')!==slot)return;
        if(error||!result?.success||!/^[0-9]{4}$/.test(result.entry_code||'')){slot.textContent='Не удалось выдать код. Проверь почту. Для существующего аккаунта выбери «Восстановить доступ».';return;}
        const msg='SOCIUM\nСайт: '+siteUrl+'\nЭлектронная почта: '+result.email+'\nКод доступа: '+result.entry_code+'\nДействует 30 минут. Открой «Мой профиль» → «Войти по коду» и установи свой пароль. Не передавай код другим.';
        slot.innerHTML='<p class="account-notice">Готово! Скопируй данные сейчас — после закрытия они больше не будут видны.</p><textarea id="account-temp-copy" readonly rows="6" style="width:100%;box-sizing:border-box"></textarea><button type="button" class="action" data-account-action="copy-temp">Скопировать данные</button> <button type="button" class="account-outline" data-account-action="hide-temp">Скрыть</button>';
        slot.querySelector('textarea').value=msg;void loadRoster();
      } else if(form.id==='account-activate-form'){
        if(phase!=='temporary')throw new Error('not pending');
        const password=String(data.get('password')),temporary_password=String(data.get('temporary_password'));
        if(password!==String(data.get('confirm_password'))||password===temporary_password||password.length<12){errorText='Пароли должны совпадать, быть не короче 12 символов и отличаться от временного.';renderProfile();return;}
        const {data:result,error}=await client.functions.invoke('socium-temporary-access',{body:{action:'activate',password,temporary_password}});
        if(error||!result?.success){errorText='Не удалось установить пароль. Проверь временный пароль и срок действия.';renderProfile();return;}
        notice='Пароль установлен. Войди со своим новым паролем.';
        const {error:outError}=await client.auth.signOut({scope:'local'});
        if(outError){const {data:sessionData}=await client.auth.refreshSession();await loadAccount(sessionData?.session);return;}
        await loadAccount(null);
      } else if(form.id==='account-invite-form') {
        if(!canInvite()||phase!=='member')throw new Error('not authorized');
        const {data:result,error}=await client.functions.invoke('invite-user',{body:{email:String(data.get('email')).trim(),display_name:String(data.get('display_name')).trim(),role:'member'}});
        if(error||!result?.success){errorText='Не удалось отправить приглашение. Проверь почту и настройки отправки писем в Supabase.';renderProfile();return;}
        notice='Приглашение отправлено. Участник задаст пароль самостоятельно.';renderProfile();
      } else if(form.id==='account-reset-form') {
        const {error}=await client.auth.resetPasswordForEmail(String(data.get('email')).trim(),{redirectTo:siteUrl});
        if(error)throw new Error('reset');
        notice='Если аккаунт существует, на указанную почту придёт новая ссылка. Открой последнее письмо на том же устройстве и задай пароль.'; renderProfile();
      } else {
        const password=String(data.get('password'));
        if(phase==='temporary')throw new Error('not activated');
        if(password.length<12)throw new Error('password');
        const {error}=await client.auth.updateUser({password});
        if(error)throw new Error('password');
        recovery=false;inviteArrival=false;linkType='';notice='Пароль сохранён.';page='profile';rerender();
      }
    } catch {errorText='Не удалось выполнить действие. Проверь данные и подключение.';renderProfile();}
    finally {pending=false;if(submit?.isConnected)submit.disabled=false;form.querySelectorAll('input[type=password]').forEach(x=>x.value='');}
  });
  document.addEventListener('click',async event=>{
    const control=event.target.closest('[data-account-action]');if(!control||!client)return;
    const action=control.dataset.accountAction;
    if(action==='copy-temp'||action==='hide-temp'){
      if(!canInvite()||phase!=='member'||page!=='profile')return;
      const field=document.getElementById('account-temp-copy');if(!field)return;
      if(action==='hide-temp'){document.getElementById('account-temp-result').textContent='Данные скрыты.';return;}
      try{await navigator.clipboard.writeText(field.value);control.textContent='Скопировано';}catch{field.focus();field.select();control.textContent='Скопируй выделенный текст';}return;
    }
    if(action==='roster-refresh'){void loadRoster();return;}
    if(action==='show-reset') {
      const slot=document.getElementById('account-reset-slot');if(slot)slot.innerHTML='<form id="account-reset-form" class="account-form"><label>Почта аккаунта<input name="email" type="email" autocomplete="email" required></label><button class="action" type="submit">Отправить письмо</button></form>';
      return;
    }
    if(action==='show-password') {const slot=document.getElementById('account-password-slot');if(slot)slot.innerHTML=passwordForm();return;}
    if(pending)return;
    if(action==='logout') {
      pending=true;const {error}=await client.auth.signOut({scope:'local'});pending=false;
      if(error){errorText='Не удалось завершить сеанс. Попробуй ещё раз.';renderProfile();}
      else await loadAccount(null);
    }
    if(action==='refresh'||action==='retry') {
      try {
        const {data,error}=await withDeadline(client.auth.getSession());
        if(error)throw error;
        await loadAccount(data.session,true);
      } catch {errorText='Не удалось проверить сеанс. Попробуй подключиться снова.';renderProfile();}
      return;
    }
    if(action==='import'&&phase==='member') {
      const user=accountId,run=generation;
      const missing=guestProgress().filter(id=>!completed.includes(id));
      if(!missing.length)return;
      pending=true;
      const {error}=await client.from('socium_progress').upsert(missing.map(ticket_id=>({user_id:user,ticket_id})),{onConflict:'user_id,ticket_id',ignoreDuplicates:true});
      if(run!==generation)return;
      pending=false;
      if(error){errorText='Не удалось перенести отметки. Локальные данные сохранены.';renderProfile();return;}
      notice='Локальные отметки перенесены в аккаунт.';
      const {data}=await client.auth.getSession();await loadAccount(data.session,true);
    }
  });
})();
