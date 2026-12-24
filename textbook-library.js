/* SOCIUM textbook catalogue. Book texts are not copied into the repository.
   The links point to publishers, authors' sites and established libraries. */
(() => {
  'use strict';
  const baseRender = render;
  const books = [
    {
      id:'russell',subject:'История общественной мысли',author:'Бертран Рассел',
      title:'История западной философии',edition:'В 2 томах · АСТ · 2017',
      description:'Философские школы античности и Средневековья, мыслители Нового времени и развитие европейской философии.',
      topics:'Досократики, Платон, Аристотель, схоластика, рационализм, эмпиризм',
      access:'Ознакомительные фрагменты; полный текст по условиям сервиса',
      links:[{label:'Том 1',url:'https://books.yandex.ru/books/istoriya-zapadnoy-filosofii-tom-1-TJ0W7LOo/read-online'},{label:'Том 2',url:'https://books.yandex.ru/books/HwCkfftJ/read-online'},{label:'Издательство',url:'https://ast.ru/book/istoriya-zapadnoy-filosofii-890689/'}]
    },
    {
      id:'heywood',subject:'Политология',author:'Эндрю Хейвуд',
      title:'Политология',edition:'ЮНИТИ-ДАНА · 2005 · 544 с.',
      description:'Систематическое введение в политическую науку: власть, идеологии, демократия, государства и политические институты.',
      topics:'Идеологии, политические режимы, участие, партии, политические системы',
      access:'Электронное издание РГБ (переиздание 2012 года)',
      links:[{label:'Читать в РГБ',url:'https://search.rsl.ru/ru/record/01006527467'},{label:'Каталог издания 2005',url:'https://lib.uib.kz/lib/?e_udc=321.01%28075%29&e_viewdb=EK2'}]
    },
    {
      id:'melville',subject:'Политология',author:'А. Ю. Мельвиль (отв. редактор) и коллектив авторов',
      title:'Политология',edition:'МГИМО · Проспект · 2008 · 618 с.',
      description:'Университетский учебник по теории политики, политической власти, государству, институтам и сравнительной политологии.',
      topics:'Политическая теория, режимы, государство, институты, политические процессы',
      access:'Публикация НИУ ВШЭ со ссылкой на полный текст',
      links:[{label:'Полный текст на странице ВШЭ',url:'https://publications.hse.ru/books/82226937'},{label:'Каталог РГБ',url:'https://search.rsl.ru/ru/record/01004022020'}]
    },
    {
      id:'sorvin',subject:'Социология',author:'К. В. Сорвин, А. А. Сусоколов',
      title:'Человек в обществе',subtitle:'Система социологических понятий в кратком изложении',edition:'5-е изд. · Русская панорама · 2015 · 432 с.',
      description:'Пособие по основным социологическим категориям с ориентацией на подготовку к олимпиадам и ЕГЭ.',
      topics:'Социализация, нормы, группы, институты, стратификация, мобильность',
      access:'Описание, демонстрационный файл и отдельные главы',
      links:[{label:'Издание 2015 на ВШЭ',url:'https://publications.hse.ru/books/160236422'},{label:'Главы издания 2005',url:'https://publications.hse.ru/books/162077410'}]
    },
    {
      id:'goffman',subject:'Социология',author:'А. Б. Гофман',
      title:'Семь лекций по истории социологии',edition:'Книжный Дом «Университет» · 9-е изд., 2008 · 240 с.',
      description:'История становления социологии, её основные теоретические направления и наследие классиков дисциплины.',
      topics:'Конт, Маркс, Дюркгейм, Парето, классическая социологическая теория',
      access:'Электронная версия у издателя; условия доступа указаны на сайте',
      links:[{label:'Читать у издателя',url:'https://kdu.ru/books/725782/'},{label:'Институт социологии РАН',url:'https://www.isras.ru/index.php?id=808&page_id=1198'}]
    },
    {
      id:'boyko',subject:'Экономика',author:'Мария Бойко',
      title:'Азы экономики',edition:'Книга по Требованию · 2015 · 470 с.',
      description:'Введение в микро- и макроэкономику с объяснениями, графиками и задачами для самостоятельной практики.',
      topics:'Спрос, предложение, эластичность, рынки, ВВП, деньги, инфляция',
      access:'Учебник и ответы к задачам на сайте книги',
      links:[{label:'Читать учебник и задачи',url:'https://azy-economiki.ru/'}]
    }
  ];
  const disciplines = [...new Set(books.map(b=>b.subject))];
  const clean = value => escapeHTML(String(value ?? ''));
  const normalize = value => String(value??'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  function card(book) {
    return '<article class="content-card textbook-card" data-book-id="'+clean(book.id)+'">'+
      '<header><p class="textbook-author">'+clean(book.author)+'</p><h3>'+clean(book.title)+'</h3>'+
      (book.subtitle?'<p class="textbook-subtitle">'+clean(book.subtitle)+'</p>':'')+
      '<p class="textbook-edition">'+clean(book.edition)+'</p></header>'+
      '<p class="textbook-description">'+clean(book.description)+'</p>'+
      '<p class="textbook-topics"><strong>Темы:</strong> '+clean(book.topics)+'</p>'+
      '<div class="textbook-footer"><p class="textbook-access">'+clean(book.access)+'</p>'+
      '<div class="textbook-links">'+book.links.map((link,index)=>'<a class="textbook-link'+(index===0?' textbook-link-primary':'')+'" href="'+clean(link.url)+'" target="_blank" rel="noopener noreferrer">'+clean(link.label)+' <span aria-hidden="true">↗</span></a>').join('')+'</div></div></article>';
  }
  function updateCatalogue() {
    const field = document.getElementById('textbook-search');
    const filter = document.getElementById('textbook-discipline');
    const list = document.getElementById('textbook-results');
    const count = document.getElementById('textbook-count');
    if(!field||!filter||!list||!count)return;
    const tokens = normalize(field.value).split(/\s+/).filter(Boolean);
    const matches=books.filter(book=>{
      const text=normalize([book.author,book.title,book.subtitle,book.edition,book.description,book.topics,book.subject].join(' '));
      return (!filter.value || book.subject===filter.value) && tokens.every(token=>text.includes(token));
    });
    count.textContent='Найдено: '+matches.length+' из '+books.length;
    list.innerHTML=matches.length ? disciplines.map(subject=>{
      const subset=matches.filter(b=>b.subject===subject);
      return subset.length?'<section class="textbook-section"><h2 class="textbook-section-title">'+clean(subject)+'</h2><div class="content-grid textbook-grid">'+subset.map(card).join('')+'</div></section>':'';
    }).join(''):'<p class="empty">Ничего не найдено. Попробуй другое название, автора или дисциплину.</p>';
  }
  function renderCatalogue() {
    document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='library'));
    document.getElementById('nav')?.classList.remove('open');
    shell('04 / LIBRARY','Библиотека','Учебники и пособия, на которые мы опирались при составлении билетов.',
      '<div class="textbook-controls"><label>Поиск по библиотеке<input id="textbook-search" type="search" placeholder="Автор, название или тема"></label><label>Дисциплина<select id="textbook-discipline"><option value="">Все дисциплины</option>'+disciplines.map(subject=>'<option value="'+clean(subject)+'">'+clean(subject)+'</option>').join('')+'</select></label></div>'+
      '<p id="textbook-count" class="textbook-count" aria-live="polite"></p><div id="textbook-results"></div>');
    document.getElementById('textbook-search').addEventListener('input',updateCatalogue);
    document.getElementById('textbook-discipline').addEventListener('change',updateCatalogue);
    updateCatalogue();
  }
  // Wrap before accounts.js so profile/session navigation continues to be managed there.
  render = function(page) { if(page==='library')return renderCatalogue();return baseRender(page); };
})();
