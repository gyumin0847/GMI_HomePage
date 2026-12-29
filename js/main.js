// ===== 설정 =====
const SLIDE_INTERVAL = 5000; // 슬라이드가 바뀌는 시간 (밀리초, 5000 = 5초)

// ===== 헤더 / 메뉴 =====
const header = document.getElementById("header");
const gnb = document.getElementById("gnb");
const menuBtn = document.getElementById("menuBtn");
const isMobile = () => window.matchMedia("(max-width: 1024px)").matches;

// 스크롤하면 헤더를 흰색으로 (always-solid 가 있으면 항상 흰색: 404.html)
const onScroll = () => header.classList.toggle("solid", header.classList.contains("always-solid") || window.scrollY > 10);
window.addEventListener("scroll", onScroll);
onScroll();

// PC: 메뉴에 마우스를 올리면 하위 메뉴 전체 펼침
gnb.addEventListener("mouseenter", () => { if (!isMobile()) header.classList.add("open"); });
header.addEventListener("mouseleave", () => header.classList.remove("open"));
gnb.addEventListener("focusin", () => { if (!isMobile()) header.classList.add("open"); });
header.addEventListener("focusout", (e) => { if (!header.contains(e.relatedTarget)) header.classList.remove("open"); });

// 모바일: 햄버거 버튼으로 전체 화면 메뉴 열기, 메뉴 누르면 하위 메뉴 펼치기
function setMobileMenu(open) {
  header.classList.toggle("mobile-open", open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
  document.body.style.overflow = open ? "hidden" : "";
}
menuBtn.addEventListener("click", () => setMobileMenu(!header.classList.contains("mobile-open")));
document.querySelectorAll(".gnb-list > li > a").forEach((a) => {
  a.addEventListener("click", (e) => {
    if (!isMobile()) return;
    e.preventDefault();
    const li = a.parentElement;
    document.querySelectorAll(".gnb-list > li.expanded").forEach((x) => { if (x !== li) x.classList.remove("expanded"); });
    li.classList.toggle("expanded");
  });
});
// 하위 메뉴를 누르면 메뉴 닫기
document.querySelectorAll(".sub a").forEach((a) => {
  a.addEventListener("click", () => { setMobileMenu(false); header.classList.remove("open"); });
});
// 모바일 메뉴를 연 채로 화면이 PC 크기가 되면 닫기 (스크롤 잠김 방지)
window.matchMedia("(max-width: 1024px)").addEventListener("change", (e) => { if (!e.matches) setMobileMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { setMobileMenu(false); header.classList.remove("open"); }
});

// 아직 페이지가 없는 링크(href="#")는 눌러도 맨 위로 튀지 않게
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href="#"]');
  if (a) e.preventDefault();
});

// ===== 메인 슬라이드 (메인 페이지에만 있음) =====
// SLIDE_INTERVAL 마다 자동으로 넘어감. 휴대폰은 밀어서 넘기기도 가능.
const hero = document.getElementById("hero");
if (hero) {
  const slides = document.querySelectorAll(".slide");
  let current = 0;
  let timer = null;
  let paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // 움직임 줄이기 설정이면 멈춘 채로 시작

  // 슬라이드 조작: 이전 / 번호 / 다음 / 멈춤
  const ctrl = document.createElement("div");
  ctrl.className = "inner hero-ctrl";
  ctrl.innerHTML = `
    <button type="button" class="hc-prev" aria-label="이전 사진"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
    <p class="hc-count"><b></b> / ${slides.length}</p>
    <button type="button" class="hc-next" aria-label="다음 사진"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg></button>
    <button type="button" class="hc-play"><svg viewBox="0 0 24 24"><path class="i-pause" d="M9 6v12M15 6v12" /><path class="i-play" d="M9 6l9 6-9 6z" /></svg></button>`;
  hero.append(ctrl);
  const playBtn = ctrl.querySelector(".hc-play");
  const markPaused = () => {
    playBtn.classList.toggle("is-paused", paused);
    playBtn.setAttribute("aria-label", paused ? "자동 넘김 시작" : "자동 넘김 멈춤");
  };
  markPaused();
  ctrl.querySelector(".hc-prev").addEventListener("click", () => goTo(current - 1));
  ctrl.querySelector(".hc-next").addEventListener("click", () => goTo(current + 1));
  playBtn.addEventListener("click", () => { paused = !paused; markPaused(); restart(); });

  // data-bg에 적힌 사진을 배경으로 넣기
  slides.forEach((slide) => {
    const bg = document.createElement("div");
    bg.className = "slide-bg";
    if (slide.dataset.bg) bg.style.backgroundImage = `url("${slide.dataset.bg}")`;
    slide.prepend(bg);
  });

  function goTo(index) {
    slides[current].classList.remove("active");
    current = (index + slides.length) % slides.length;
    slides[current].classList.add("active");
    ctrl.querySelector(".hc-count b").textContent = current + 1;
    restart();
  }

  function restart() {
    clearTimeout(timer);
    if (!document.hidden && !paused) timer = setTimeout(() => goTo(current + 1), SLIDE_INTERVAL);
  }

  document.addEventListener("visibilitychange", restart);

  // 휴대폰에서 좌우로 밀어서 넘기기
  let startX = null;
  hero.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 50) goTo(current + (dx < 0 ? 1 : -1));
    startX = null;
  });

  goTo(0);
}

// ===== 소개 페이지 목차 탭: 지금 보고 있는 영역 표시 =====
const tabLinks = document.querySelectorAll(".sub-tabs:not(.gallery-filter):not(.notice-cats) a");
if (tabLinks.length) {
  const targets = [...tabLinks].map((a) => document.querySelector(a.getAttribute("href")));
  const markTab = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let idx = 0;
    targets.forEach((t, i) => { if (t && t.offsetTop <= y) idx = i; });
    tabLinks.forEach((a, i) => a.classList.toggle("on", i === idx));
  };
  window.addEventListener("scroll", markTab, { passive: true });
  markTab();
}

// ===== 프로그램 페이지: 주소에 프로그램이 적혀 있으면(programs.html#forum) 펼쳐서 보여주기 =====
if (document.querySelector("details.prog")) {
  const openFromHash = () => {
    const el = document.getElementById(location.hash.slice(1));
    if (el && el.matches("details.prog")) el.open = true;
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
}

// ===== 포토갤러리: 분류 탭 =====
const filterLinks = document.querySelectorAll(".gallery-filter a");
if (filterLinks.length) {
  const albums = document.querySelectorAll(".album");
  const applyFilter = () => {
    const h = location.hash.slice(1);
    const cat = ["field", "school", "forum", "event"].includes(h) ? h : "all";
    albums.forEach((a) => { a.hidden = cat !== "all" && a.dataset.cat !== cat; });
    // 보이는 앨범이 없는 연도는 제목과 바로가기까지 숨김
    document.querySelectorAll(".year-group").forEach((g) => {
      g.hidden = !g.querySelector(".album:not([hidden])");
      const link = document.querySelector(`.year-nav a[href="#${g.id}"]`);
      if (link) link.hidden = g.hidden;
    });
    filterLinks.forEach((l) => l.classList.toggle("on", l.dataset.filter === cat));
  };
  filterLinks.forEach((l) => l.addEventListener("click", (e) => {
    e.preventDefault();
    history.replaceState(null, "", l.dataset.filter === "all" ? location.pathname : "#" + l.dataset.filter);
    applyFilter();
    document.querySelector(".gallery-page").scrollIntoView({ behavior: "smooth" });
  }));
  window.addEventListener("hashchange", applyFilter);
  applyFilter();

  // 연도 바로가기: 분류 선택은 유지한 채 해당 연도로 이동
  document.querySelectorAll(".year-nav a").forEach((l) => l.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelector(l.getAttribute("href")).scrollIntoView({ behavior: "smooth" });
  }));
}

// ===== 포토갤러리: 사진 크게 보기 =====
const lightbox = document.getElementById("lightbox");
if (lightbox) {
  const lbImg = lightbox.querySelector("img");
  let list = [];
  let idx = 0;
  const show = (i) => {
    idx = (i + list.length) % list.length;
    const a = list[idx];
    lbImg.src = a.getAttribute("href");
    lbImg.alt = a.querySelector("img").alt;
    lightbox.querySelector(".lb-title").textContent = a.closest(".album").querySelector("h3").textContent;
    lightbox.querySelector(".lb-cap").textContent = a.dataset.caption || "";
    lightbox.querySelector(".lb-count").textContent = `${idx + 1} / ${list.length}`;
  };
  const close = () => { lightbox.hidden = true; document.body.style.overflow = ""; lbImg.src = ""; };
  document.querySelectorAll(".album-grid a").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    list = [...a.closest(".album-grid").querySelectorAll("a")];
    show(list.indexOf(a));
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }));
  lightbox.querySelector(".lb-close").addEventListener("click", close);
  lightbox.querySelector(".lb-prev").addEventListener("click", () => show(idx - 1));
  lightbox.querySelector(".lb-next").addEventListener("click", () => show(idx + 1));
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) close(); });
  document.addEventListener("keydown", (e) => {
    if (lightbox.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(idx - 1);
    if (e.key === "ArrowRight") show(idx + 1);
  });
  let sx = null;
  lightbox.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    sx = null;
  });
}

