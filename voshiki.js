/* SOCIUM personal learning points, never redeemable or transferable. */
(()=>{
'use strict';
const table='socium_voshiki_awards',sources=new Set(['quiz','yesno','text','daily']);
let account=null,run=0,busy=false,pending=new Map(),known=new Set(),balance=null,failed=false,retry=null,refreshAgain=false;
const key=(source,item)=>source+':'+item;
const cache=id=>'socium-voshiki-pending:v1:'+id;
function save(){
 if(!account)return;
 try{localStorage.setItem(cache(account.id),JSON.stringify([...pending.values()]));}catch{}
}
function repaint(){
 const value=balance?new Intl.NumberFormat('ru-RU').format(balance.tickets*5+balance.answers):'—';
 document.querySelectorAll('[data-voshiki-balance]').forEach(el=>{if(el.textContent!==value)el.textContent=value});
 document.querySelectorAll('[data-voshiki-tickets]').forEach(el=>{el.textContent=balance?String(balance.tickets*5):'—'});
 document.querySelectorAll('[data-voshiki-answers]').forEach(el=>{el.textContent=balance?String(balance.answers):'—'});
 const status=failed?'Не удалось обновить баланс. Повторим автоматически.':pending.size?'Сохраняем начисления…':balance?'Баллы сохранены в аккаунте.':'Загружаем баланс…';
 document.querySelectorAll('[data-voshiki-status]').forEach(el=>{if(el.textContent!==status)el.textContent=status});
 const bar=document.getElementById('socium-wallet-bar');if(bar)bar.hidden=!account;
}
function setAccount(next){
 const valid=next?.phase==='member'&&!next.recovery&&next.id&&next.client&&next.role!=='teacher';
 const id=valid?String(next.id):null;
 if(id===account?.id){if(id)void flush();return}
 run++;clearTimeout(retry);retry=null;busy=false;refreshAgain=false;balance=null;failed=false;pending=new Map();known=new Set();
 account=id?{id,client:next.client}:null;
 if(account){
 try{for(const r of JSON.parse(localStorage.getItem(cache(id))||'[]'))if(sources.has(r.source)&&typeof r.item_key==='string'&&r.item_key.length>0&&r.item_key.length<=200)pending.set(key(r.source,r.item_key),{user_id:id,source:r.source,item_key:r.item_key})}catch{}
 }
 repaint();if(account)void flush();
}
function award(source,items){
 if(!account||!sources.has(source)||!Array.isArray(items))return;
 let changed=false;
 for(const item of items){const item_key=String(item);if(!item_key||item_key.length>200)continue;const k=key(source,item_key);if(known.has(k)||pending.has(k))continue;pending.set(k,{user_id:account.id,source,item_key});changed=true}
 if(changed){save();repaint();void flush()}
}
async function flush(){
 if(!account)return;
 if(busy){refreshAgain=true;return}
 busy=true;clearTimeout(retry);retry=null;
 const token=run,{id,client}=account;
 const current=()=>run===token&&account?.id===id;
 try{
  while(pending.size){
   const batch=[...pending.values()].slice(0,200);
   const {error}=await client.from(table).upsert(batch,{onConflict:'user_id,source,item_key',ignoreDuplicates:true});
   if(!current())return;if(error)throw error;
   for(const r of batch){const k=key(r.source,r.item_key);pending.delete(k);known.add(k)}
   save();
  }
  const [tickets,answers]=await Promise.all([
   client.from(table).select('item_key',{count:'exact',head:true}).eq('user_id',id).eq('source','ticket'),
   client.from(table).select('item_key',{count:'exact',head:true}).eq('user_id',id).neq('source','ticket')
  ]);
  if(!current())return;
  if(tickets.error||answers.error||tickets.count===null||answers.count===null)throw Error('balance');
  balance={tickets:tickets.count,answers:answers.count};failed=false;
 }catch{if(current()){failed=true;retry=setTimeout(flush,15000)}}
 finally{if(current()){busy=false;repaint();const again=refreshAgain;refreshAgain=false;if(!failed&&(again||pending.size))void flush()}}
}
function profileMarkup(){return '<section class="content-card account-card socium-wallet-card"><div><h3>Мои всошики</h3><p class="socium-wallet-total"><strong data-voshiki-balance>—</strong> <span>всошиков</span></p><p>За билеты: <strong data-voshiki-tickets>—</strong> · За ответы: <strong data-voshiki-answers>—</strong></p></div><div><p>+5 за изученный билет · +1 за правильный ответ. Каждый билет и вопрос засчитываются один раз.</p><p>Это личные учебные баллы, не настоящие деньги или дипломы.</p><p data-voshiki-status role="status"></p></div></section>'}
window.SOCIUM_VOSHIKI={setAccount,award,refresh:flush,profileMarkup,repaint};
document.getElementById('socium-wallet-link')?.addEventListener('click',()=>render('profile'));
window.addEventListener('online',flush);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void flush()});
const root=document.getElementById('app');
if(root)new MutationObserver(repaint).observe(root,{childList:true});
})();