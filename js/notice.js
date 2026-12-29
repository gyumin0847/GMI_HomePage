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
  const HOME_POSTERS = 2;   // 메인 페이지에 보이는 포스터 수
  const NEW_DAYS = 7;       // 등록 후 이 기간 동안 N 표시
  const WRITER = "GMI";     // 작성자 표시
  const PW_KEY = "gmi-notice-pw";
  const LINK_RE = /^(https?:\/\/|[\w-]+\.html)[^\s<>"'`]*$/i;
  const APPLY_RE = /^https?:\/\/[^\s<>"'`]+$/i; // 신청 링크 (네이버폼·구글폼 등)
  const ATTACH_RE = /^(\/api\/notices\?img=[a-f0-9]{24}|(?:images|files)\/notices\/[\w.\-]+)$/;
  const IMAGE_MAX = 1800;   // 올릴 때 이미지 긴 변을 이 크기로 줄임
  const CLIP = '<svg class="bbs-clip" viewBox="0 0 24 24" role="img" aria-label="첨부파일"><path d="M20.5 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" /></svg>';
  const attachmentsOf = (n) => (Array.isArray(n.attachments) ? n.attachments : []).filter((a) => a && ATTACH_RE.test(a.url));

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
  const isNew = (n) => n.date.length === 10 && (Date.now() - new Date(n.date + "T00:00:00").getTime()) < NEW_DAYS * 864e5;

  // 모집 글 상태: 마감 체크 또는 마감일이 지나면 ‘마감’, 마감일까지는 ‘모집 중’ (한국 시간 기준)
  // 둘 다 없으면 알 수 없으므로 표시하지 않음
  const todayKst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  function statusBadge(n) {
    if (n.category !== "모집" || (!n.closed && !n.deadline)) return "";
    return n.closed || n.deadline < todayKst()
      ? '<span class="recruit is-closed">마감</span>'
      : '<span class="recruit is-open">모집 중</span>';
  }

  // 본문: 줄바꿈 유지 + 주소는 자동으로 링크
  function renderBody(text) {
    return String(text || "").split(/\n{2,}/).map((para) => {
      const html = esc(para)
        .replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}" target="_blank" rel="noopener">${url}</a>`)
        .replace(/\n/g, "<br />");
      return `<p>${html}</p>`;
    }).join("");
  }

  let state = { notices: [], online: false };

  async function loadNotices() {
    try {
      const r = await fetch(API, { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const data = await r.json();
      state = { notices: sortNotices(data.notices || []), online: true };
    } catch {
      const r = await fetch(FALLBACK, { cache: "no-store" });
      state = { notices: sortNotices(await r.json()), online: false };
    }
    return state.notices;
  }

  // ----- 메인 페이지: 포스터가 붙은 최신 글 (세로 포스터만, 가로 배너는 건너뜀) -----
  async function renderHomePosters(list) {
    const box = document.getElementById("homePosters");
    if (!box) return;
    const isPortrait = (src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalHeight > img.naturalWidth);
      img.onerror = () => resolve(false);
      img.src = src;
    });
    const picked = [];
    for (const n of list) {
      const poster = attachmentsOf(n).find((a) => a.type === "image");
      if (poster && await isPortrait(poster.url)) picked.push({ n, src: poster.url });
      if (picked.length === HOME_POSTERS) break;
    }
    if (picked.length < HOME_POSTERS) return;
    box.innerHTML = picked.map(({ n, src }) => `<li><a href="${noticeUrl(n.id)}">
      <img src="${esc(src)}" alt="" />
      <p>${statusBadge(n)}${esc(n.title)}</p></a></li>`).join("");
  }

  // ----- 메인 페이지: 최신 공지 5개 -----
  const homeList = document.querySelector("#notice .board-list");
  if (homeList && !document.getElementById("noticePage")) {
    loadNotices().then((list) => {
      if (!list.length) return;
      homeList.innerHTML = list.slice(0, HOME_COUNT).map((n) => `<li><a href="${noticeUrl(n.id)}">
        <span class="tag">${esc(n.category)}</span>${statusBadge(n)}
        <span class="b-title">${esc(n.title)}</span>
        <time datetime="${esc(n.date)}">${fmtDate(n.date)}</time></a></li>`).join("");
      renderHomePosters(list);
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
  const searchForm = listBox.querySelector(".bbs-search");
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
    if (!r.ok) throw Object.assign(new Error(data.error || "요청을 처리하지 못했습니다."), { status: r.status });
    return data;
  }

  // ----- 목록 -----
  function renderList() {
    const cat = params.get("cat") || "";
    const q = (params.get("q") || "").trim();
    const field = params.get("field") === "all" ? "all" : "title";
    searchForm.q.value = q;
    searchForm.field.value = field;

    let list = state.notices;
    if (cat) list = list.filter((n) => n.category === cat);
    if (q) {
      const k = q.toLowerCase();
      list = list.filter((n) => (n.title + (field === "all" ? "\n" + n.body : "")).toLowerCase().includes(k));
    }
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const current = Math.min(pages, Math.max(1, parseInt(params.get("page"), 10) || 1));
    const link = (p) => {
      const u = new URLSearchParams();
      if (cat) u.set("cat", cat);
      if (q) { u.set("field", field); u.set("q", q); }
      if (p > 1) u.set("page", p);
      const s = u.toString();
      return `notice.html${s ? "?" + s : ""}`;
    };

    countEl.innerHTML = `${cat ? esc(cat) : "전체"} <b>${list.length}</b>건${pages > 1 ? ` <span>(${current}/${pages} 페이지)</span>` : ""}`;

    // 번호: 고정 공지는 ‘공지’, 나머지는 최신 글이 가장 큰 번호
    const normal = list.filter((n) => !n.pinned);
    const slice = list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
    itemsEl.innerHTML = slice.length ? slice.map((n) => {
      const num = n.pinned ? '<span class="bbs-notice">공지</span>' : normal.length - normal.indexOf(n);
      return `<tr${n.pinned ? ' class="is-pinned"' : ""}>
        <td class="c-num">${num}</td>
        <td class="c-title">${statusBadge(n)}<a href="${noticeUrl(n.id)}"><span class="bbs-cat">[${esc(n.category)}]</span> ${esc(n.title)}</a>${attachmentsOf(n).length ? CLIP : ""}${isNew(n) ? '<i class="bbs-new" title="새 글">N</i>' : ""}</td>
        <td class="c-writer">${WRITER}</td>
        <td class="c-date">${fmtDate(n.date)}</td>
      </tr>`;
    }).join("") : `<tr><td colspan="4" class="bbs-empty">${q ? "검색 결과가 없습니다." : "등록된 게시물이 없습니다."}</td></tr>`;

    if (pages > 1) {
      let html = current > 1 ? `<a href="${link(current - 1)}" aria-label="이전 페이지">‹</a>` : "";
      for (let p = 1; p <= pages; p++) html += p === current ? `<b aria-current="page">${p}</b>` : `<a href="${link(p)}">${p}</a>`;
      if (current < pages) html += `<a href="${link(current + 1)}" aria-label="다음 페이지">›</a>`;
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
    if (!n) {
      viewBox.innerHTML = '<p class="bbs-empty">게시물을 찾을 수 없습니다. 삭제되었거나 주소가 잘못되었습니다.</p><div class="bbs-foot"><a class="bbs-btn" href="notice.html">목록</a></div>';
      return;
    }
    document.title = `${n.title} | 공지사항 | 한동글로벌사명원`;
    const newer = list[i - 1];
    const older = list[i + 1];
    const safeLink = n.link && LINK_RE.test(n.link) ? n.link : "";
    const applyLink = n.applyLink && APPLY_RE.test(n.applyLink) ? n.applyLink : "";
    const external = /^https?:/i.test(safeLink);
    const atts = attachmentsOf(n);
    const images = atts.filter((a) => a.type === "image");
    viewBox.innerHTML = `
      <div class="bbs-view-head">
        <h2>${statusBadge(n)}<span class="bbs-cat">[${esc(n.category)}]</span> ${esc(n.title)}</h2>
        <dl class="bbs-meta">
          <div><dt>작성자</dt><dd>${WRITER}</dd></div>
          <div><dt>등록일</dt><dd>${fmtDate(n.date)}</dd></div>
          ${n.category === "모집" && n.deadline ? `<div><dt>모집 마감일</dt><dd>${fmtDate(n.deadline)}</dd></div>` : ""}
        </dl>
      </div>
      ${atts.length ? `<dl class="bbs-link bbs-files"><dt>첨부파일</dt><dd><ul>${atts.map((a) => `<li><a href="${esc(a.url)}" download="${esc(a.name)}">${esc(a.name)}</a></li>`).join("")}</ul></dd></dl>` : ""}
      ${safeLink ? `<dl class="bbs-link"><dt>관련 링크</dt><dd><a href="${esc(safeLink)}"${external ? ' target="_blank" rel="noopener"' : ""}>${esc(n.linkLabel || safeLink)}</a></dd></dl>` : ""}
      <div class="bbs-view-body">${renderBody(n.body)}${applyLink ? `<p class="bbs-apply"><a href="${esc(applyLink)}" target="_blank" rel="noopener">신청하기<span class="sr-only"> (새 창)</span></a></p>` : ""}${images.map((a) => `<p class="bbs-img"><a href="${esc(a.url)}" target="_blank" rel="noopener"><img src="${esc(a.url)}" alt="${esc(a.name)}" loading="lazy" /></a></p>`).join("")}</div>
      <ul class="bbs-nav">
        <li><span>이전글</span>${older ? `<a href="${noticeUrl(older.id)}">${esc(older.title)}</a>` : "<em>이전글이 없습니다.</em>"}</li>
        <li><span>다음글</span>${newer ? `<a href="${noticeUrl(newer.id)}">${esc(newer.title)}</a>` : "<em>다음글이 없습니다.</em>"}</li>
      </ul>
      <div class="bbs-foot">
        <div class="admin-only">
          <button type="button" class="btn-small" data-edit="${esc(n.id)}">수정</button>
          <button type="button" class="btn-small danger" data-delete="${esc(n.id)}">삭제</button>
        </div>
        <a class="bbs-btn" href="notice.html">목록</a>
      </div>`;
  }

  // ----- 관리자 -----
  const loginDlg = document.getElementById("loginDialog");
  const loginForm = document.getElementById("loginForm");
  const loginMsg = document.getElementById("loginMsg");
  const editDlg = document.getElementById("editDialog");
  const editForm = document.getElementById("editForm");
  const editMsg = document.getElementById("editMsg");
  const attachList = document.getElementById("attachList");
  const attachInput = document.getElementById("attachInput");
  let editAttachments = [];

  function renderAttachments() {
    attachList.innerHTML = editAttachments.map((a, i) => `<li>
      ${a.type === "image" ? `<img src="${esc(a.url)}" alt="" />` : '<span class="attach-file">PDF</span>'}
      <span class="attach-name">${esc(a.name)}</span>
      <button type="button" class="btn-small" data-remove="${i}">삭제</button></li>`).join("");
  }
  attachList.addEventListener("click", (e) => {
    const b = e.target.closest("[data-remove]");
    if (!b) return;
    editAttachments.splice(Number(b.dataset.remove), 1);
    renderAttachments();
  });

  // 이미지를 화면에서 줄인 뒤(긴 변 IMAGE_MAX) 서버에 올림
  function shrinkImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, IMAGE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        const g = c.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`‘${file.name}’ 파일을 읽을 수 없습니다. jpg 또는 png 파일을 올려 주세요.`)); };
      img.src = url;
    });
  }
  attachInput.addEventListener("change", async () => {
    const files = [...attachInput.files];
    attachInput.value = "";
    for (const file of files) {
      if (editAttachments.length >= 10) { editMsg.textContent = "첨부는 10개까지 가능합니다."; break; }
      editMsg.textContent = `‘${file.name}’ 올리는 중입니다…`;
      try {
        const data = await shrinkImage(file);
        const { url } = await post({ action: "upload", data });
        editAttachments.push({ name: file.name.replace(/\.[^.]+$/, "") + ".jpg", url, type: "image" });
        renderAttachments();
        editMsg.textContent = "";
      } catch (err) {
        editMsg.textContent = err.message;
        if (err.status === 401) { editDlg.close(); updateAdminUi(); openLogin(); }
        break;
      }
    }
  });
  const OFFLINE_MSG = "글쓰기는 홈페이지(gmihomepage.vercel.app)에서만 할 수 있습니다.";

  function updateAdminUi() {
    page.classList.toggle("is-admin", isAdmin());
    adminBar.hidden = !isAdmin();
    adminOpen.hidden = isAdmin();
  }

  function openLogin() {
    loginForm.reset();
    loginMsg.textContent = state.online ? "" : OFFLINE_MSG;
    loginDlg.showModal();
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pw = loginForm.password.value;
    const btn = loginForm.querySelector("[type=submit]");
    btn.disabled = true;
    loginMsg.textContent = "확인 중입니다…";
    try {
      await post({ action: "login", password: pw });
      setPw(pw);
      loginDlg.close();
      updateAdminUi();
    } catch (err) {
      loginMsg.textContent = state.online || err.status ? err.message : OFFLINE_MSG;
    } finally {
      btn.disabled = false;
    }
  });

  // 모집 마감일·마감 체크는 분류가 ‘모집’일 때만 보임
  const recruitFields = document.getElementById("recruitFields");
  const updateRecruitFields = () => { recruitFields.hidden = editForm.elements.category.value !== "모집"; };
  editForm.elements.category.addEventListener("change", updateRecruitFields);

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
    f.applyLink.value = n ? n.applyLink || "" : "";
    f.link.value = n ? n.link || "" : "";
    f.linkLabel.value = n ? n.linkLabel || "" : "";
    f.pinned.checked = Boolean(n && n.pinned);
    f.deadline.value = n ? n.deadline || "" : "";
    f.closed.checked = Boolean(n && n.closed);
    updateRecruitFields();
    editAttachments = n ? attachmentsOf(n).map((a) => ({ ...a })) : [];
    renderAttachments();
    document.getElementById("editTitle").textContent = n ? "공지 수정" : "공지 등록";
    editDlg.showModal();
    f.title.focus();
  }

  editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = editForm.elements;
    const orig = f.date.dataset.orig || "";
    const date = orig.length === 7 && f.date.value === `${orig}-01` ? orig : f.date.value;
    const applyLink = f.applyLink.value.trim();
    if (applyLink && !APPLY_RE.test(applyLink)) {
      editMsg.textContent = "신청 링크는 https:// 로 시작하는 주소만 입력할 수 있습니다.";
      f.applyLink.focus();
      return;
    }
    const link = f.link.value.trim();
    if (link && !LINK_RE.test(link)) {
      editMsg.textContent = "링크는 https:// 로 시작하는 주소 또는 gallery.html 과 같은 사이트 내 주소만 입력할 수 있습니다.";
      f.link.focus();
      return;
    }
    const btn = editForm.querySelector("[type=submit]");
    btn.disabled = true;
    editMsg.textContent = "저장 중입니다…";
    try {
      const { notice } = await post({
        action: "save",
        notice: {
          id: f.id.value || undefined,
          category: f.category.value,
          title: f.title.value,
          date,
          body: f.body.value,
          applyLink,
          link,
          linkLabel: f.linkLabel.value,
          pinned: f.pinned.checked,
          deadline: f.deadline.value,
          closed: f.closed.checked,
          attachments: editAttachments,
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
      if (!n || !confirm(`‘${n.title}’ 게시물을 삭제하시겠습니까?\n삭제한 게시물은 복구할 수 없습니다.`)) return;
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
    itemsEl.innerHTML = '<tr><td colspan="4" class="bbs-empty">공지사항을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</td></tr>';
  });
})();
