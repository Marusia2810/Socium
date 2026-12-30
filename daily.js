/* Daily assignment. The server alone controls Moscow day, scoring and attempts. */
(()=>{
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let account={},visible=false,revision=0,flight=null,busy=false,data=null,draft=[null,null,null],timer=null,midnight=null;
const permitted=()=>account.phase==='member'&&account.client&&account.id&&!account.recovery;
const active=()=>visible&&permitted();
const root=()=>document.getElementById('socium-daily-root');
const current=(r,id)=>active()&&r===revision&&id===account.id&&!!root();
const dateLabel=d=>new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeZone:'Europe/Moscow'}).format(new Date(d+'T12:00:00Z'));
function stop(){if(timer!==null)clearInterval(timer);if(midnight!==null)clearTimeout(midnight);timer=midnight=null}
function start(){stop();if(active())timer=setInterval(()=>{if(!document.hidden&&!busy)void refresh()},20000);schedule()}
function schedule(){if(midnight!==null)clearTimeout(midnight);midnight=null;if(!active()||!data?.next_at)return;const ms=new Date(data.next_at).getTime()-Date.now();if(Number.isFinite(ms))midnight=setTimeout(()=>{if(!document.hidden&&!busy)void refresh()},ms<=0?20000:Math.max(1000,Math.min(ms+500,86400000)))}
function setAccount(next){const changed=next.id!==account.id||next.phase!==account.phase||next.client!==account.client||!!next.recovery!==!!account.recovery;account=next;if(changed){revision++;flight=null;busy=false;data=null;draft=[null,null,null];stop();if(visible){draw();if(active()){void refresh();start()}}}}
function leave(){visible=false;revision++;flight=null;busy=false;stop();data=null;draft=[null,null,null]}
function renderPage(){visible=true;revision++;flight=null;busy=false;data=null;draft=[null,null,null];draw();if(active()){void refresh();start()}}
function notice(message,error=false){const n=document.getElementById('socium-daily-notice');if(n){n.textContent=message;n.hidden=!message;n.className=error?'account-error':'account-notice'}}
function rankingMarkup(){const rows=data?.ranking||[];return rows.length?'<div class="daily-table-wrap"><table class="daily-table"><thead><tr><th>Место</th><th>Участник</th><th>Баллы</th></tr></thead><tbody>'+rows.map(r=>'<tr'+(r.is_me?' class="daily-own"':'')+'><td>'+esc(r.place)+'</td><td>'+esc(r.name)+(r.is_me?' <span>(ты)</span>':'')+'</td><td>'+esc(r.score)+' / 3</td></tr>').join('')+'</tbody></table></div>':'<p class="daily-empty">Сегодня пока никто не опубликовал результат.</p>'}
function privacyMarkup(){if(!data?.submitted)return '<p class="daily-note">Твой результат скрыт по умолчанию. После выполнения можно по желанию добавить его в общий рейтинг.</p>';return '<p class="daily-note">'+(data.share_ranking?'Твоё имя и баллы видны участникам до конца дня.':'Твой результат виден только тебе на сайте. Можно добровольно показать своё имя и баллы в рейтинге дня.')+'</p><button class="account-outline" type="button" id="daily-privacy"'+(busy?' disabled':'')+'>'+(data.share_ranking?'Скрыть мой результат':'Показать мой результат в рейтинге')+'</button>'}
function updateRanking(){const slot=document.getElementById('daily-ranking');if(slot)slot.innerHTML=rankingMarkup();const privacy=document.getElementById('daily-privacy-slot');if(privacy)privacy.innerHTML=privacyMarkup()}
function questionMarkup(q,i){
 const detail=data.submitted&&Array.isArray(data.details)?data.details.find(d=>d.track===q.track):null;
 if(detail)return '<article class="daily-question"><span class="daily-discipline">'+esc(q.discipline)+' · '+(i+1)+'/3</span><h3>'+esc(q.prompt)+'</h3><div class="daily-result'+(detail.selected===detail.correct?' good':' bad')+'">'+(detail.selected===detail.correct?'Верно':'Неверно')+'</div><p><strong>Твой ответ:</strong> '+esc(q.options[detail.selected])+'</p><p><strong>Правильный ответ:</strong> '+esc(q.options[detail.correct])+'</p><p class="daily-explanation">'+esc(detail.explanation)+'</p></article>';
 return '<fieldset class="daily-question"><legend><span class="daily-discipline">'+esc(q.discipline)+' · '+(i+1)+'/3</span><span class="daily-qtitle">'+esc(q.prompt)+'</span></legend>'+q.options.map((o,j)=>'<label class="daily-option"><input type="radio" name="daily-'+i+'" value="'+j+'"'+(draft[i]===j?' checked':'')+'><span>'+esc(o)+'</span></label>').join('')+'</fieldset>';
}
function draw(){
 if(!visible)return;
 document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='daily'));
 document.getElementById('nav')?.classList.remove('open');
 const title='Задание дня', lead='Три вопроса для всех участников. Новое задание каждый день в 00:00 по Москве.';
 if(!permitted()){shell('DAILY CHALLENGE',title,lead,'<div class="content-card account-card" id="socium-daily-root"><h3>'+(account.phase==='loading'?'Проверяем сессию…':'Войди в профиль, чтобы участвовать')+'</h3><p>Личные результаты скрыты по умолчанию. Участники могут добровольно опубликовать баллы в рейтинге.</p>'+(account.phase==='loading'?'':'<button class="action" data-page="profile">Войти в профиль</button>')+'</div>');return}
 if(!data){shell('DAILY CHALLENGE',title,lead,'<div class="content-card account-card" id="socium-daily-root"><p id="daily-loading" role="status">Загружаем задание…</p><button class="account-outline" id="daily-refresh" type="button">Обновить</button></div>');return}
 const q=data.questions;
 const content='<div class="daily-meta"><span>'+esc(dateLabel(data.day))+'</span><span>3 вопроса · 3 балла</span></div>'+(data.submitted?'<div class="daily-score"><strong>'+esc(data.score)+' / 3</strong><span>Задание выполнено. Следующее в 00:00 по Москве.</span></div>':'')+'<form id="daily-form">'+q.map(questionMarkup).join('')+(!data.submitted?'<p class="daily-note">Одна попытка в день. После отправки ответы изменить нельзя.</p><button class="action" type="submit" id="daily-submit"'+(draft.every(x=>Number.isInteger(x))&&!busy?'':' disabled')+'>Отправить ответы</button>':'')+'</form>';
 shell('DAILY CHALLENGE',title,lead,'<div id="socium-daily-root" class="socium-daily"><section class="content-card account-card daily-task">'+content+'<p id="socium-daily-notice" hidden role="status"></p></section><aside class="content-card account-card daily-ranking"><div class="daily-rank-head"><h2>Рейтинг дня</h2><button class="account-outline" id="daily-refresh" type="button">Обновить</button></div><p class="daily-note">Только участники, которые решили показать результат. При равных баллах — одинаковое место.</p><div id="daily-privacy-slot">'+privacyMarkup()+'</div><div id="daily-ranking" aria-live="polite">'+rankingMarkup()+'</div></aside></div>');
}
function valid(value){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value.day)&&Array.isArray(value.questions)&&value.questions.length===3&&value.questions.every(q=>Array.isArray(q.options)&&q.options.length===4)&&Array.isArray(value.ranking)&&typeof value.share_ranking==='boolean'}
function accept(value){const changed=!data||data.day!==value.day||data.submitted!==value.submitted;if(!data||data.day!==value.day)draft=[null,null,null];data=value;if(value.submitted&&Number.isInteger(value.score)&&value.score>=0&&value.score<=3)window.SOCIUM_VOSHIKI?.award('daily',Array.from({length:value.score},(_,i)=>value.day+':'+i));if(changed)draw();else updateRanking();schedule()}
async function refresh(){
 if(!active()||busy||flight)return;const r=revision,id=account.id,client=account.client,t={};flight=t;
 try{const response=await client.rpc('socium_daily_get');if(!current(r,id)||flight!==t)return;if(response.error||!valid(response.data))throw Error('load');accept(response.data)}
 catch{if(current(r,id)){const label=document.getElementById('daily-loading');if(label)label.textContent='Не удалось загрузить задание. Нажми «Обновить».';else notice('Не удалось обновить рейтинг.',true)}}
 finally{if(flight===t)flight=null}
}
document.addEventListener('change',e=>{
 if(!active()||data?.submitted||busy||!root()?.contains(e.target)||!/^daily-[0-2]$/.test(e.target.name||''))return;
 const i=Number(e.target.name.slice(-1)),v=Number(e.target.value);if(!Number.isInteger(v)||v<0||v>3)return;draft[i]=v;
 const b=document.getElementById('daily-submit');if(b)b.disabled=!draft.every(x=>Number.isInteger(x));
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('#daily-refresh,#daily-privacy');if(!b||!active()||!root()?.contains(b))return;
 if(b.id==='daily-refresh'){void refresh();return}
 if(busy||!data?.submitted)return;
 busy=true;flight=null;b.disabled=true;notice('');
 const r=revision,id=account.id,client=account.client,day=data.day,share=!data.share_ranking;
 try{const response=await client.rpc('socium_daily_set_ranking',{p_day:day,p_share:share});if(!current(r,id))return;
 if(response.error||!valid(response.data)||response.data.share_ranking!==share)throw Error('privacy');
 accept(response.data);notice(share?'Результат опубликован в рейтинге дня.':'Результат скрыт из общего рейтинга.');
 }catch{if(current(r,id))notice('Не удалось изменить видимость результата. Обнови страницу и попробуй снова.',true)}
 finally{if(current(r,id)){busy=false;updateRanking()}}
});
document.addEventListener('submit',async e=>{
 if(e.target.id!=='daily-form'||!root()?.contains(e.target))return;e.preventDefault();
 if(!active()||busy||!data||data.submitted||!draft.every(x=>Number.isInteger(x)))return;
 busy=true;flight=null;const r=revision,id=account.id,client=account.client,day=data.day,answers=[...draft];const b=document.getElementById('daily-submit');if(b)b.disabled=true;notice('');
 try{const response=await client.rpc('socium_daily_submit',{p_day:day,p_answers:answers});if(!current(r,id))return;
 if(response.error){if(response.error.message?.includes('daily_expired')){busy=false;await refresh();notice('Наступил новый день! Ответь на новое задание.');return}throw Error('submit')}
 if(!valid(response.data)||!response.data.submitted)throw Error('response');accept(response.data);notice('Результат сохранён. По умолчанию он не виден другим участникам.');
 }catch{if(current(r,id))notice('Не удалось сохранить результат. Повтори попытку или обнови страницу.',true)}
 finally{if(current(r,id)){busy=false;if(b?.isConnected)b.disabled=false;updateRanking()}}
});
document.addEventListener('visibilitychange',()=>{if(active()&&!document.hidden)void refresh()});
window.SOCIUM_DAILY={setAccount,render:renderPage,leave};
})();
