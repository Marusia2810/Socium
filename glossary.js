/* SOCIUM unified glossary. Derived from the definition frames of the original
   ticketData at runtime: no rewriting or duplication of ticket content. */
(() => {
  'use strict';
  const baseRender = render;
  const collator = new Intl.Collator('ru',{sensitivity:'base',numeric:true});
  const letterOrder = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ#';
  const clean = value => escapeHTML(String(value??''));
  const normalize = value => String(value??'').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\u0301/g,'').replace(/\s+/g,' ').trim();
  const termKey = value => normalize(value).replace(/^[«"“]+|[»"”]+$/g,'').trim();
  const alphabetLetter = value => {
    const letter=(termKey(value).match(/[а-яa-z]/iu)||['#'])[0].toLocaleUpperCase('ru');
    return letterOrder.includes(letter)?letter:'#';
  };
  const sortByTerm = (a,b) => {
    const aa=letterOrder.indexOf(alphabetLetter(a.term)),bb=letterOrder.indexOf(alphabetLetter(b.term));
    return aa-bb || collator.compare(termKey(a.term),termKey(b.term)) || a.number-b.number;
  };
  const subjectNames=subjects.map(s=>s.name);
  const indexedTickets=ticketData.map((t,i)=>({id:t.id,number:i+1,subject:t.subject,title:t.title}));
  const ticketById=new Map(indexedTickets.map(t=>[t.id,t]));
  let entries=null, indexedCount=0;
  let mode='alphabet',discipline='',topic='',query='',letter='',pageIndex=0;
  const termsPerPage=55,topicsPerPage=8;

  function collect() {
    if(entries)return entries;
    entries=[];
    // Only the small end frame is parsed. The article itself, including diagrams and
    // photographs, is never copied or changed.
    const template=document.createElement('template');
    for(let i=0;i<ticketData.length;i++){
      const ticket=ticketData[i];
      const match=/<h[23]\b[^>]*>\s*(?:Основные|Ключевые) определения\s*<\/h[23]>/iu.exec(ticket.content);
      if(!match)continue;
      template.innerHTML=ticket.content.slice(match.index+match[0].length);
      let found=0;
      for(const row of template.content.querySelectorAll('li,p')){
        const label=row.firstElementChild;
        if(!label||!['STRONG','B'].includes(label.tagName))continue;
        // The text in the source is preserved. Only the separator immediately
        // following/belonging to the bold term is omitted for layout.
        const term=label.textContent.trim().replace(/[:.：]+$/u,'').trim();
        const clone=row.cloneNode(true);
        clone.firstElementChild.remove();
        const definition=clone.textContent.trim().replace(/^[—–:\-]\s*/u,'');
        if(!term||!definition)continue;
        const meta=indexedTickets[i];
        entries.push({...meta,term,definition,key:termKey(term),
          search:normalize([term,definition,meta.subject,meta.title].join(' '))});
        found++;
      }
      if(found)indexedCount++;
    }
    template.innerHTML='';
    return entries;
  }
  function ticketButton(row,small=false){
    return '<button type="button" class="'+(small?'gloss-source':'gloss-ticket-button')+'" data-gloss-ticket="'+clean(row.id)+'" title="'+clean(row.title)+'">'+(small?'Билет '+row.number:'Открыть билет '+row.number)+' <span aria-hidden="true">↗</span></button>';
  }
  function alphabetGroups(rows){
    const map=new Map();
    for(const row of rows){
      if(!map.has(row.key))map.set(row.key,{term:row.term,number:row.number,variants:new Map()});
      const group=map.get(row.key);
      // Exact repeat of a formulation is shown once, with every original source.
      if(!group.variants.has(row.definition))group.variants.set(row.definition,{definition:row.definition,sources:new Map()});
      const variant=group.variants.get(row.definition);
      variant.sources.set(row.id,row);
    }
    return [...map.values()].sort(sortByTerm);
  }
  function sourceLinks(variant){
    const sources=[...variant.sources.values()].sort((a,b)=>a.number-b.number);
    return '<div class="gloss-sources">'+sources.map(r=>'<span class="gloss-source-wrap"><span>'+clean(r.subject)+'</span>'+ticketButton(r,true)+'</span>').join('')+'</div>';
  }
  function alphabetCard(group){
    return '<article class="gloss-term"><h3>'+clean(group.term)+'</h3>'+
      [...group.variants.values()].map(variant=>'<div class="gloss-variant"><p>'+clean(variant.definition)+'</p>'+sourceLinks(variant)+'</div>').join('')+'</article>';
  }
  function topicGroups(rows){
    const map=new Map();
    for(const row of rows){
      if(!map.has(row.id))map.set(row.id,{...ticketById.get(row.id),entries:[]});
      map.get(row.id).entries.push(row);
    }
    return [...map.values()].sort((a,b)=>a.number-b.number);
  }
  function topicCard(group){
    const rows=[...group.entries].sort(sortByTerm);
    return '<section class="gloss-topic"><header><div><span class="gloss-meta">'+clean(group.subject)+' · БИЛЕТ '+group.number+'</span><h2>'+clean(group.title)+'</h2></div>'+ticketButton(group)+'</header><dl>'+
      rows.map(row=>'<div class="gloss-topic-definition"><dt>'+clean(row.term)+'</dt><dd>'+clean(row.definition)+'</dd></div>').join('')+'</dl></section>';
  }
  function optionsForTopics(){
    return '<option value="">Все темы</option>'+indexedTickets.filter(t=>!discipline||t.subject===discipline).map(t=>'<option value="'+clean(t.id)+'">Билет '+t.number+' · '+clean(t.title)+'</option>').join('');
  }
  function matching(){
    const tokens=normalize(query).split(' ').filter(Boolean);
    return collect().filter(r=>(!discipline||r.subject===discipline)&&(!topic||r.id===topic)&&tokens.every(token=>r.search.includes(token)));
  }
  function pagination(total,size,unit){
    const pages=Math.max(1,Math.ceil(total/size));
    pageIndex=Math.min(pageIndex,pages-1);
    if(pages===1)return '';
    return '<div class="gloss-pagination" aria-label="Страницы результатов">'+
      '<button type="button" data-gloss-page="prev" '+(pageIndex===0?'disabled':'')+'>← Назад</button>'+
      '<span>'+unit+' '+(pageIndex*size+1)+'–'+Math.min((pageIndex+1)*size,total)+' из '+total+'</span>'+
      '<button type="button" data-gloss-page="next" '+(pageIndex===pages-1?'disabled':'')+'>Далее →</button></div>';
  }
  function update(){
    const list=document.getElementById('glossary-results'), alphabet=document.getElementById('glossary-alphabet'), status=document.getElementById('glossary-status');
    if(!list||!alphabet||!status)return;
    const rows=matching(), groups=alphabetGroups(rows);
    if(mode==='alphabet'){
      const available=new Map();
      for(const g of groups){const l=alphabetLetter(g.term);available.set(l,(available.get(l)||0)+1)}
      if(letter&&!available.has(letter))letter='';
      const letters=[...available.keys()].sort((a,b)=>letterOrder.indexOf(a)-letterOrder.indexOf(b));
      alphabet.hidden=false;
      alphabet.innerHTML='<button type="button" data-gloss-letter="" aria-pressed="'+(!letter)+'">Все</button>'+
        letters.map(l=>'<button type="button" data-gloss-letter="'+clean(l)+'" aria-pressed="'+(l===letter)+'" aria-label="'+clean(l)+', терминов: '+available.get(l)+'">'+clean(l)+'</button>').join('');
      const visible=groups.filter(g=>!letter||alphabetLetter(g.term)===letter);
      const visibleRows=letter?rows.filter(r=>alphabetLetter(r.term)===letter):rows;
      status.textContent='Терминов: '+visible.length+' · Формулировок: '+visibleRows.length;
      const nav=pagination(visible.length,termsPerPage,'Термины');
      const current=visible.slice(pageIndex*termsPerPage,(pageIndex+1)*termsPerPage);
      let last='';
      list.innerHTML=current.length?current.map(group=>{
        const l=alphabetLetter(group.term),heading=l!==last?'<h2 class="gloss-letter-heading">'+clean(l)+'</h2>':'';
        last=l;return heading+alphabetCard(group);
      }).join('')+nav:'<p class="empty">Ничего не найдено. Измени запрос или фильтр.</p>';
    }else{
      alphabet.hidden=true;alphabet.innerHTML='';
      const topics=topicGroups(rows);
      status.textContent='Тем: '+topics.length+' · Формулировок: '+rows.length;
      const nav=pagination(topics.length,topicsPerPage,'Темы');
      const current=topics.slice(pageIndex*topicsPerPage,(pageIndex+1)*topicsPerPage);
      let last='';
      list.innerHTML=current.length?current.map(group=>{
        const header=group.subject!==last?'<h2 class="gloss-letter-heading">'+clean(group.subject)+'</h2>':'';
        last=group.subject;return header+topicCard(group);
      }).join('')+nav:'<p class="empty">Ничего не найдено. Измени запрос или фильтр.</p>';
    }
  }
  function openTicket(id){
    const t=ticketById.get(id);
    if(!t)return;
    currentSubject=t.subject;
    render('subject');
    const target=document.getElementById('ticket-'+id);
    if(target){target.open=true;target.scrollIntoView({behavior:'smooth',block:'center'});}
  }
  function renderGlossary(){
    collect();
    document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='glossary'));
    document.getElementById('nav')?.classList.remove('open');
    shell('08 / GLOSSARY','Словарь определений','Все определения из '+indexedCount+' билетов — по алфавиту и по темам.',
      '<div id="glossary-root" class="glossary-root"><div class="gloss-summary">'+
      '<div><strong>'+new Set(entries.map(r=>r.key)).size+'</strong><span>терминов</span></div><div><strong>'+entries.length+'</strong><span>формулировок</span></div><div><strong>'+indexedCount+'</strong><span>билетов</span></div></div>'+
      '<div class="gloss-controls"><div class="gloss-mode" role="group" aria-label="Порядок словаря">'+
      '<button type="button" data-gloss-mode="alphabet" aria-pressed="'+(mode==='alphabet')+'">По алфавиту</button><button type="button" data-gloss-mode="topics" aria-pressed="'+(mode==='topics')+'">По темам</button></div>'+
      '<label>Поиск<input id="glossary-search" type="search" placeholder="Например, легитимность" value="'+clean(query)+'"></label>'+
      '<div class="gloss-filters"><label>Дисциплина<select id="glossary-discipline"><option value="">Все дисциплины</option>'+
      subjectNames.map(s=>'<option value="'+clean(s)+'">'+clean(s)+'</option>').join('')+'</select></label>'+
      '<label>Тема<select id="glossary-topic">'+optionsForTopics()+'</select></label></div>'+
      '<button type="button" id="glossary-reset" class="gloss-reset">Сбросить фильтры</button></div>'+
      '<div id="glossary-alphabet" class="gloss-alphabet" role="group" aria-label="Выбор буквы"></div>'+
      '<p id="glossary-status" class="gloss-status" aria-live="polite"></p><div id="glossary-results"></div></div>');
    const root=document.getElementById('glossary-root');
    const input=document.getElementById('glossary-search'),filter=document.getElementById('glossary-discipline'),topicFilter=document.getElementById('glossary-topic');
    filter.value=discipline;topicFilter.value=topic;
    let timer;
    input.addEventListener('input',()=>{query=input.value;pageIndex=0;letter='';clearTimeout(timer);timer=setTimeout(update,100)});
    filter.addEventListener('change',()=>{discipline=filter.value;topic='';letter='';pageIndex=0;topicFilter.innerHTML=optionsForTopics();update()});
    topicFilter.addEventListener('change',()=>{topic=topicFilter.value;letter='';pageIndex=0;update()});
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if(!b||b.disabled)return;
      if(b.hasAttribute('data-gloss-ticket')){openTicket(b.dataset.glossTicket);return;}
      if(b.hasAttribute('data-gloss-mode')){mode=b.dataset.glossMode;pageIndex=0;letter='';root.querySelectorAll('[data-gloss-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.glossMode===mode)));update();return;}
      if(b.hasAttribute('data-gloss-letter')){letter=b.dataset.glossLetter;pageIndex=0;update();return;}
      if(b.hasAttribute('data-gloss-page')){pageIndex=Math.max(0,pageIndex+(b.dataset.glossPage==='next'?1:-1));update();document.getElementById('glossary-status')?.scrollIntoView({block:'start',behavior:'smooth'});return;}
      if(b.id==='glossary-reset'){discipline=topic=query=letter='';pageIndex=0;input.value='';filter.value='';topicFilter.innerHTML=optionsForTopics();update();}
    });
    update();
  }
  render=function(page){if(page==='glossary')return renderGlossary();return baseRender(page)};
})();
