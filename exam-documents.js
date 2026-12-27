(function(){
  'use strict';
  const examIds=new Set(['sep2026','octearly2026','oct2026','nov2026','dec2026']);
  const oldRender=render;
  let account={}, job=0, objectUrl=null;
  function clear(){
    job++;
    if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}
  }
  function el(tag,text,cls){
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  }
  const eligible=()=>account.client&&account.phase==='member'&&account.id&&!account.recovery;
  function link(label,url,filename){
    const a=el('a',label,'account-outline');
    a.href=url;
    a.style.display='inline-block';
    a.style.textDecoration='none';
    if(filename)a.download=filename;
    else {a.target='_blank';a.rel='noopener noreferrer';}
    return a;
  }
  async function fill(card,id){
    clear();
    const run=job;
    card.replaceChildren(el('h3','Исходный файл зачёта'));
    const status=el('p','','small-label');status.setAttribute('role','status');
    card.append(status);
    if(!eligible()){
      status.textContent=account.phase==='loading'?'Проверяем вход…':'Войдите в аккаунт SOCIUM, чтобы открыть оригинальный PDF.';
      return;
    }
    status.textContent='Загружаем оригинальный PDF…';
    try{
      const {data,error}=await account.client.from('socium_exam_documents')
        .select('filename,size_bytes,pages,content_base64').eq('exam_id',id).maybeSingle();
      if(run!==job||!card.isConnected||!eligible())return;
      if(error||!data)throw Error('Document unavailable');
      const raw=atob(data.content_base64);
      if(raw.length!==data.size_bytes||!raw.startsWith('%PDF-'))throw Error('Invalid PDF');
      const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
      objectUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      status.className='';
      status.textContent=data.filename+' · '+data.pages+' стр. · '+Math.round(data.size_bytes/1024)+' КБ';
      status.style.overflowWrap='anywhere';
      const actions=el('div','','exam-block-menu');
      actions.append(link('Открыть PDF ↗',objectUrl),link('Скачать PDF ↓',objectUrl,data.filename));
      card.append(actions);
    }catch{
      if(run!==job||!card.isConnected)return;
      status.textContent='Не удалось загрузить PDF. Попробуйте ещё раз.';
      const retry=el('button','Повторить','account-outline');
      retry.type='button';retry.addEventListener('click',()=>void fill(card,id));
      card.append(retry);
    }
  }
  function currentCard(){return document.querySelector('[data-exam-original-document]');}
  window.SOCIUM_EXAM_DOCUMENTS={setAccount(state){
    const changed=account.client!==state.client||account.phase!==state.phase||account.id!==state.id||account.recovery!==state.recovery;
    account=state;
    if(!changed)return;
    const card=currentCard();
    if(card)void fill(card,card.dataset.examOriginalDocument);
    else clear();
  }};
  render=function(page){
    clear();
    const result=oldRender(page);
    const id=typeof page==='string'&&page.startsWith('exam-')?page.slice(5):'';
    const container=examIds.has(id)?document.querySelector('.socium-exams'):null;
    if(container){
      const card=el('section','','content-card');
      card.dataset.examOriginalDocument=id;
      card.style.marginBlock='16px 24px';
      const back=container.querySelector('.exam-back');
      if(back)back.after(card);else container.prepend(card);
      void fill(card,id);
    }
    return result;
  };
})();
