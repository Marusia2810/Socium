
const subjects = [
  {name:"Право",desc:"Государство, право и правовые системы",count:18},
  {name:"Экономика",desc:"Экономические процессы и институты",count:24},
  {name:"Социология",desc:"Общество, социальные отношения и группы",count:16},
  {name:"Политология",desc:"Власть, политические системы и идеологии",count:21},
  {name:"Философия",desc:"История мысли и философские концепции",count:19},
  {name:"История",desc:"Исторические процессы и развитие общества",count:14}
];

const tickets = [
  ["Предмет и методы социологии","Социология изучает общество, социальные отношения, институты и закономерности взаимодействия людей."],
  ["Общество как система","Общество — сложная динамическая система взаимосвязанных сфер, институтов и социальных отношений."],
  ["Социальная структура","Социальная структура — совокупность устойчивых связей между социальными группами и общностями."],
  ["Социальная стратификация","Иерархическое разделение общества по доходу, власти, престижу и образованию."],
  ["Социальная мобильность","Перемещение людей и групп между социальными позициями. Бывает вертикальной и горизонтальной."]
];

let completed = JSON.parse(localStorage.getItem("socium-completed") || "[]");
let currentSubject = "Социология";
const app = document.getElementById("app");

function bind() {
  document.querySelectorAll("[data-page]").forEach(b =>
    b.addEventListener("click", () => render(b.dataset.page))
  );
  document.querySelectorAll("[data-open-subject]").forEach(b =>
    b.addEventListener("click", () => {
      currentSubject = b.dataset.openSubject;
      render("subject");
    })
  );
  document.querySelectorAll("[data-complete]").forEach(b =>
    b.addEventListener("click", () => {
      const n = Number(b.dataset.complete);
      completed = completed.includes(n)
        ? completed.filter(x => x !== n)
        : [...completed, n];
      localStorage.setItem("socium-completed", JSON.stringify(completed));
      render("subject");
    })
  );
}

function shell(label, title, lead, body) {
  app.innerHTML = `<section class="page-shell">
    <p class="eyebrow">${label}</p>
    <h1 class="page-title">${title}</h1>
    <p class="page-lead">${lead}</p>${body}</section>`;
  bind();
}

function render(page) {
  document.querySelectorAll(".nav-link").forEach(b =>
    b.classList.toggle("active", b.dataset.page === page)
  );
  document.getElementById("nav").classList.remove("open");

  if (page === "home") {
    location.hash = "";
    location.reload();
    return;
  }

  if (page === "subjects") {
    shell("02 / DISCIPLINES","Дисциплины","Выбери направление для изучения.",`
      <div class="content-grid">${subjects.map((s,i)=>`
        <article class="content-card">
          <span class="small-label">0${i+1} / ${s.count} ТЕМ</span>
          <h3>${s.name}</h3><p>${s.desc}</p>
          <button class="action" data-open-subject="${s.name}">Открыть направление ↗</button>
        </article>`).join("")}</div>`);
  }

  if (page === "subject") {
    shell("DISCIPLINE / STUDY NOTES",currentSubject,
      "Демонстрационные учебные материалы.",`
      <div class="ticket-list">${tickets.map((t,i)=>`
        <details class="ticket">
          <summary>Билет ${String(i+1).padStart(2,"0")} · ${t[0]}</summary>
          <p>${t[1]}</p>
          <button class="action" data-complete="${i}">
            ${completed.includes(i)?"Отметить непройденным":"Отметить изученным"}
          </button>
        </details>`).join("")}</div>`);
  }

  if (page === "exams") {
    shell("03 / EXAMINATION","Зачёты","Подготовка к учебным проверкам.",`
      <div class="content-card"><h3>Обществоведческие дисциплины</h3>
      <p>Билеты, требования и материалы для подготовки.</p>
      <button class="action" data-open-subject="Социология">Открыть билеты ↗</button></div>`);
  }

  if (page === "library") {
    shell("04 / LIBRARY","Библиотека","Единое пространство учебных источников.",`
      <div class="content-grid">
        ${["Учебники и пособия","Научные статьи","Документы PDF","Презентации"].map(x=>`
          <article class="content-card"><h3>${x}</h3>
          <span class="tag">РАЗДЕЛ В РАЗРАБОТКЕ</span></article>`).join("")}
      </div>`);
  }

  if (page === "practice") {
    shell("05 / PRACTICE","Практика","Закрепляй изученный материал.",`
      <div class="content-card"><h3>Карточки терминов</h3>
      <p>Тренировка определений и ключевых понятий.</p>
      <button class="action" data-open-subject="Социология">Перейти к билетам</button></div>`);
  }

  if (page === "profile") {
    shell("06 / PERSONAL SPACE","Мой прогресс","Твоя статистика изучения материалов.",`
      <div class="content-card"><h3>${completed.length} из ${tickets.length} билетов изучено</h3>
      <p>Прогресс пока сохраняется в браузере этого устройства.</p></div>`);
  }
}

document.querySelectorAll(".nav-link").forEach(b =>
  b.addEventListener("click", () => render(b.dataset.page))
);
document.getElementById("menuToggle").addEventListener("click", () =>
  document.getElementById("nav").classList.toggle("open")
);
document.getElementById("homeSubjects").innerHTML = subjects.map((s,i)=>`
  <button class="subject-card" data-open-subject="${s.name}">
    <span class="num">0${i+1} / DISCIPLINE</span>
    <h3>${s.name}</h3><p>${s.desc}</p>
  </button>`).join("");
bind();
document.getElementById("completedCount").textContent =
  String(completed.length).padStart(2,"0");
