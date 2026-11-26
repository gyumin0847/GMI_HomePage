// =========================================================
// 공지사항: 목록 / 글 보기 / 관리자 글쓰기
// 공지는 /api/notices (Vercel 서버)에서 불러옵니다.
// 서버를 못 쓰는 경우(VS Code에서 미리보기 등)에는 data/notices.json 을 대신 보여줍니다.
// =========================================================
(() => {
  const API = "/api/notices";
  const FALLBACK = "data/notices.json";
  const PAGE_SIZE = 10;     // 한 페이지에 보이는 글 수
  const HOME_COUNT = 5;     // 메인 페이지에 보이는 글 수
  const PW_KEY = "gmi-notice-pw";
  const LINK_RE = /^(https?:\/\/|[\w-]+\.html)[^\s<>"'`]*$/i;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (d) => String(d || "").replace(/-/g, ".");
  const sortNotices = (list) => list.slice().sort((a, b) =>
    (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
    String(b.date).localeCompare(String(a.date)) ||
    (b.createdAt || 0) - (a.createdAt || 0));
  const noticeUrl = (id) => `notice.html?id=${encodeURIComponent(id)}`;
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  // 본문: 줄바꿈 유지 + 주소는 자동으로 링크
  function renderBody(text) {
    return String(text || "").split(/\n{2,}/).map((para) => {
      const html = esc(para)
        .replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`)
        .replace(/\n/g, "<br />");
      return `<p>${html}</p>`;
    }).join("");
  }

  let state = { notices: [], online: false, writable: false };

  async function loadNotices() {
    try {
      const r = await fetch(API, { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const data = await r.json();
      state = { notices: sortNotices(data.notices || []), online: true, writable: Boolean(data.writable) };
    } catch {
      const r = await fetch(FALLBACK, { cache: "no-store" });
      state = { notices: sortNotices(await r.json()), online: false, writable: false };
    }
    return state.notices;
  }

  function itemHtml(n) {
    return `<li${n.pinned ? ' class="pinned"' : ""}><a href="${noticeUrl(n.id)}">
      <span class="tag">${n.pinned ? "중요" : esc(n.category)}</span>
      <span class="b-title">${esc(n.title)}</span>
      <time datetime="${esc(n.date)}">${fmtDate(n.date)}</time></a></li>`;
  }

  // ----- 메인 페이지: 최신 공지 5개 -----
  const homeList = document.querySelector("#notice .board-list");
  if (homeList && !document.getElementById("noticePage")) {
    loadNotices().then((list) => {
      if (list.length) homeList.innerHTML = list.slice(0, HOME_COUNT).map(itemHtml).join("");
    }).catch(() => { /* 불러오지 못하면 HTML에 적힌 목록을 그대로 둠 */ });
    return;
  }

  const page = document.getElementById("noticePage");
  if (!page) return;

  const params = new URLSearchParams(location.search);
  const listBox = document.getElementById("noticeList");
  const viewBox = document.getElementById("noticeView");
  const itemsEl = document.getElementById("noticeItems");
  const pagerEl = document.getElementById("noticePager");
  const countEl = document.getElementById("noticeCount");
  const catsEl = document.getElementById("noticeCats");
  const adminBar = document.getElementById("adminBar");
  const adminOpen = document.getElementById("adminOpen");

  const getPw = () => { try { return sessionStorage.getItem(PW_KEY) || ""; } catch { return ""; } };
  const setPw = (v) => { try { v ? sessionStorage.setItem(PW_KEY, v) : sessionStorage.removeItem(PW_KEY); } catch { /* 저장 불가 */ } };
  const isAdmin = () => Boolean(getPw());

  async function post(payload) {
    const r = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, password: payload.password ?? getPw() }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) setPw("");
    if (!r.ok) throw Object.assign(new Error(data.error || "요청을 처리하지 못했어요."), { status: r.status });
    return data;
  }

  // ----- 목록 -----
  function renderList() {
    const cat = params.get("cat") || "";
    const all = state.notices;
    const list = cat ? all.filter((n) => n.category === cat) : all;
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const current = Math.min(pages, Math.max(1, parseInt(params.get("page"), 10) || 1));
    const link = (c, p) => {
      const q = new URLSearchParams();
      if (c) q.set("cat", c);
      if (p > 1) q.set("page", p);
      const s = q.toString();
      return `notice.html${s ? "?" + s : ""}`;
    };

    // 분류 탭: 글이 있는 분류만
    const cats = [...new Set(all.map((n) => n.category))];
    catsEl.innerHTML = [`<a href="${link("", 1)}"${cat ? "" : ' class="on"'}>전체</a>`]
      .concat(cats.map((c) => `<a href="${link(c, 1)}"${c === cat ? ' class="on"' : ""}>${esc(c)}</a>`)).join("");

    countEl.innerHTML = `${cat ? esc(cat) : "전체"} <b>${list.length}</b>건`;
    const slice = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
    itemsEl.innerHTML = slice.length ? slice.map(itemHtml).join("") : '<li class="board-empty">등록된 글이 없어요.</li>';

    if (pages > 1) {
      let html = current > 1 ? `<a href="${link(cat, current - 1)}" aria-label="이전 페이지">‹</a>` : "";
      for (let p = 1; p <= pages; p++) html += p === current ? `<b aria-current="page">${p}</b>` : `<a href="${link(cat, p)}">${p}</a>`;
      if (current < pages) html += `<a href="${link(cat, current + 1)}" aria-label="다음 페이지">›</a>`;
      pagerEl.innerHTML = html;
    } else pagerEl.innerHTML = "";
  }

  // ----- 글 보기 -----
  function renderView(id) {
    const list = state.notices;
    const i = list.findIndex((n) => n.id === id);
    const n = list[i];
    listBox.hidden = true;
    viewBox.hidden = false;
    catsEl.closest("nav").hidden = true;
    if (!n) {
      viewBox.innerHTML = '<p class="board-empty">글을 찾을 수 없어요. 지워졌거나 주소가 잘못되었을 수 있어요.</p><div class="notice-view-foot"><a class="btn-list" href="notice.html">목록</a></div>';
      return;
    }
    document.title = `${n.title} | 공지사항 | 한동 글로벌 사명원`;
    const newer = list[i - 1];
    const older = list[i + 1];
    const safeLink = n.link && LINK_RE.test(n.link) ? n.link : "";
    const external = /^https?:/i.test(safeLink);
    viewBox.innerHTML = `
      <header class="notice-view-head">
        <span class="tag">${esc(n.category)}</span>
        <h2>${esc(n.title)}</h2>
        <time datetime="${esc(n.date)}">${fmtDate(n.date)}</time>
      </header>
      <div class="notice-view-body">${renderBody(n.body)}</div>
      ${safeLink ? `<a class="btn btn-line notice-view-link" href="${esc(safeLink)}"${external ? ' target="_blank" rel="noopener"' : ""}>${esc(n.linkLabel || "자세히 보기")}</a>` : ""}
      <ul class="notice-view-nav">
        <li><span>이전글</span>${older ? `<a href="${noticeUrl(older.id)}">${esc(older.title)}</a>` : "<em>이전 글이 없어요</em>"}</li>
        <li><span>다음글</span>${newer ? `<a href="${noticeUrl(newer.id)}">${esc(newer.title)}</a>` : "<em>다음 글이 없어요</em>"}</li>
      </ul>
      <div class="notice-view-foot">
        <a class="btn-list" href="notice.html">목록</a>
        <div class="admin-only">
          <button type="button" class="btn-small" data-edit="${esc(n.id)}">수정</button>
          <button type="button" class="btn-small danger" data-delete="${esc(n.id)}">삭제</button>
        </div>
      </div>`;
  }

  // ----- 관리자 -----
  const loginDlg = document.getElementById("loginDialog");
  const loginForm = document.getElementById("loginForm");
  const loginMsg = document.getElementById("loginMsg");
  const editDlg = document.getElementById("editDialog");
  const editForm = document.getElementById("editForm");
  const editMsg = document.getElementById("editMsg");

  function updateAdminUi() {
    page.classList.toggle("is-admin", isAdmin());
    adminBar.hidden = !isAdmin();
    adminOpen.hidden = isAdmin();
  }

  function openLogin() {
    loginForm.reset();
    loginMsg.textContent = state.online ? "" : "글쓰기는 온라인 사이트(gmihomepage.vercel.app)에서만 할 수 있어요.";
    loginDlg.showModal();
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pw = loginForm.password.value;
    const btn = loginForm.querySelector("[type=submit]");
    btn.disabled = true;
    loginMsg.textContent = "확인하는 중…";
    try {
      await post({ action: "login", password: pw });
      setPw(pw);
      loginDlg.close();
      updateAdminUi();
    } catch (err) {
      loginMsg.textContent = state.online || err.status ? err.message : "온라인 사이트(gmihomepage.vercel.app)에서만 글을 올릴 수 있어요.";
    } finally {
      btn.disabled = false;
    }
  });

  function openEditor(n) {
    editForm.reset();
    editMsg.textContent = "";
    const f = editForm.elements;
    f.id.value = n ? n.id : "";
    f.category.value = n ? n.category : "공지";
    f.title.value = n ? n.title : "";
    // 날짜가 ‘2025-07’처럼 월까지만 있으면 1일로 보여주고, 그대로 두면 원래 값을 유지
    const d = n ? n.date : today();
    f.date.value = d.length === 7 ? `${d}-01` : d;
    f.date.dataset.orig = d;
    f.body.value = n ? n.body : "";
    f.link.value = n ? n.link || "" : "";
    f.linkLabel.value = n ? n.linkLabel || "" : "";
    f.pinned.checked = Boolean(n && n.pinned);
    document.getElementById("editTitle").textContent = n ? "공지 수정" : "새 공지 쓰기";
    editDlg.showModal();
    f.title.focus();
  }

  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = editForm.elements;
    const orig = f.date.dataset.orig || "";
    const date = orig.length === 7 && f.date.value === `${orig}-01` ? orig : f.date.value;
    const link = f.link.value.trim();
    if (link && !LINK_RE.test(link)) {
      editMsg.textContent = "링크는 https:// 로 시작하는 주소나 gallery.html 같은 사이트 안 주소만 쓸 수 있어요.";
      f.link.focus();
      return;
    }
    const btn = editForm.querySelector("[type=submit]");
    btn.disabled = true;
    editMsg.textContent = "저장하는 중…";
    try {
      const { notice } = await post({
        action: "save",
        notice: {
          id: f.id.value || undefined,
          category: f.category.value,
          title: f.title.value,
          date,
          body: f.body.value,
          link,
          linkLabel: f.linkLabel.value,
          pinned: f.pinned.checked,
        },
      });
      location.href = noticeUrl(notice.id);
    } catch (err) {
      editMsg.textContent = err.message;
      if (err.status === 401) { editDlg.close(); updateAdminUi(); openLogin(); }
    } finally {
      btn.disabled = false;
    }
  });

  page.addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-delete]");
    if (edit) openEditor(state.notices.find((n) => n.id === edit.dataset.edit));
    if (del) {
      const n = state.notices.find((x) => x.id === del.dataset.delete);
      if (!n || !confirm(`‘${n.title}’ 글을 삭제할까요?\n삭제하면 되돌릴 수 없어요.`)) return;
      try {
        await post({ action: "delete", id: n.id });
        location.href = "notice.html";
      } catch (err) {
        alert(err.message);
        if (err.status === 401) { updateAdminUi(); openLogin(); }
      }
    }
  });

  adminOpen.addEventListener("click", openLogin);
  document.getElementById("newNotice").addEventListener("click", () => openEditor(null));
  document.getElementById("adminLogout").addEventListener("click", () => { setPw(""); updateAdminUi(); });
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  // ----- 시작 -----
  updateAdminUi();
  loadNotices().then(() => {
    const id = params.get("id");
    if (id) renderView(id); else renderList();
  }).catch(() => {
    itemsEl.innerHTML = '<li class="board-empty">공지사항을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</li>';
  });
})();
