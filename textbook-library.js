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
,
    {"id":"lecture-politology","subject":"Политология","author":"Видеолекции","title":"Курс лекций по политологии","edition":"Дополнительные материалы · VK","description":"Курс лекций для подготовки по политологии.","topics":"Политология","access":"Переход к плейлисту ВКонтакте","links":[{"label":"Смотреть курс","url":"https://vk.com/video/playlist/-140355142_140"}],"kind":"lecture"},
    {"id":"lecture-sociology","subject":"Социология","author":"Видеолекции","title":"Курс лекций по социологии","edition":"Дополнительные материалы · VK","description":"Лекции для подготовки по социологии.","topics":"Социология","access":"Переход к плейлисту ВКонтакте","links":[{"label":"Смотреть лекции","url":"https://vk.com/video/playlist/-140355142_72"}],"kind":"lecture"},
    {"id":"lecture-culture","subject":"Культурология","author":"Курс Куренного","title":"Культурология","edition":"Дополнительные материалы · VK","description":"Курс лекций Куренного. Дополнительно рекомендуется разбирать задания прошлых лет.","topics":"Культурология","access":"Переход к плейлисту ВКонтакте","links":[{"label":"Смотреть курс","url":"https://vk.com/video/playlist/-140355142_74"}],"kind":"lecture"},
    {"id":"lecture-philosophy","subject":"Философия","author":"Курс ВШЭ","title":"Курс лекций по философии","edition":"Дополнительные материалы · VK","description":"Подборка материалов курса ВШЭ, полезная также для подготовки к ААТ.","topics":"Философия, ААТ, история общественной мысли","access":"16 материалов в исходной последовательности","links":[{"label":"Материал 1","url":"https://vk.com/wall-140355142_7267"},{"label":"Материал 2","url":"https://vk.com/wall-140355142_7288"},{"label":"Материал 3","url":"https://vk.com/wall-140355142_7318"},{"label":"Материал 4","url":"https://vk.com/wall-140355142_7352"},{"label":"Материал 5","url":"https://vk.com/wall-140355142_7366"},{"label":"Материал 6","url":"https://vk.com/wall-140355142_7421"},{"label":"Материал 7","url":"https://vk.com/wall-140355142_7439"},{"label":"Материал 8","url":"https://vk.com/wall-140355142_7544"},{"label":"Материал 9","url":"https://vk.com/wall-140355142_7563"},{"label":"Материал 10","url":"https://vk.com/wall-140355142_7607"},{"label":"Материал 11","url":"https://vk.com/wall-140355142_7622"},{"label":"Материал 12","url":"https://vk.com/wall-140355142_7627"},{"label":"Материал 13","url":"https://vk.com/wall-140355142_7629"},{"label":"Материал 14","url":"https://vk.com/wall-140355142_7632"},{"label":"Материал 15","url":"https://vk.com/wall-140355142_7643"},{"label":"Материал 16","url":"https://vk.com/wall-140355142_7646"}],"kind":"lecture"}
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
    function groups(items){
      return disciplines.map(subject=>{
        const subset=items.filter(b=>b.subject===subject);
        return subset.length?'<section class="textbook-section"><h2 class="textbook-section-title">'+clean(subject)+'</h2><div class="content-grid textbook-grid">'+subset.map(card).join('')+'</div></section>':'';
      }).join('');
    }
    const textbooks=matches.filter(b=>b.kind!=='lecture'),lectures=matches.filter(b=>b.kind==='lecture');
    list.innerHTML=matches.length?groups(textbooks)+(lectures.length?'<section class="textbook-lecture-section"><h2 class="textbook-lecture-heading">Дополнительные материалы и курсы лекций</h2>'+groups(lectures)+'</section>':''):'<p class="empty">Ничего не найдено. Попробуй другое название, автора или дисциплину.</p>';
  }
  function renderCatalogue() {
    document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page==='library'));
    document.getElementById('nav')?.classList.remove('open');
    shell('04 / LIBRARY','Библиотека','Учебники, пособия и дополнительные курсы для подготовки к олимпиадам.',
      '<div class="textbook-controls"><label>Поиск по библиотеке<input id="textbook-search" type="search" placeholder="Автор, название или тема"></label><label>Дисциплина<select id="textbook-discipline"><option value="">Все дисциплины</option>'+disciplines.map(subject=>'<option value="'+clean(subject)+'">'+clean(subject)+'</option>').join('')+'</select></label></div>'+
      '<p id="textbook-count" class="textbook-count" aria-live="polite"></p><div id="textbook-results"></div>');
    document.getElementById('textbook-search').addEventListener('input',updateCatalogue);
    document.getElementById('textbook-discipline').addEventListener('change',updateCatalogue);
    updateCatalogue();
  }
  // Wrap before accounts.js so profile/session navigation continues to be managed there.
  render = function(page) { if(page==='library')return renderCatalogue();return baseRender(page); };
})();
