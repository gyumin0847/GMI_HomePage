// =========================================================
// 공지사항 API (Vercel 서버 함수 — 이 파일은 브라우저에 보이지 않습니다)
//
//   GET  /api/notices          → 공지 목록
//   GET  /api/notices?img=…    → 관리자가 올린 포스터 이미지
//   POST /api/notices          → { action: "login" | "save" | "delete" | "upload", password, … }
//
// 필요한 설정 (Vercel 프로젝트 → Settings → Environment Variables)
//   NOTICE_PASSWORD                     선생님들이 쓰는 글쓰기 비밀번호
//   KV_REST_API_URL, KV_REST_API_TOKEN  Upstash Redis 저장소
//                                       (Vercel → Storage 에서 연결하면 자동으로 생김)
// 설정 전에는 data/notices.json 의 기본 공지만 보이고, 글쓰기는 막혀 있습니다.
// =========================================================
const crypto = require("crypto");
const seed = require("../data/notices.json");

const KEY = "gmi:notices";          // 공지 목록
const BACKUP_KEY = "gmi:notices:prev"; // 바로 전 상태 (실수로 지웠을 때 복구용)
const CATEGORIES = ["공지", "모집", "행사", "프로그램", "선교", "포럼", "소식"];
const MAX_FAILS = 8;                 // 비밀번호를 이만큼 틀리면
const LOCK_SECONDS = 15 * 60;        // 15분 동안 잠금
const MAX_NOTICES = 1000;
const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024; // 올릴 수 있는 이미지 크기 (화면에서 줄여서 올림)
const UNSAVED_IMAGE_TTL = 2 * 24 * 3600;   // 올리고 저장하지 않은 이미지는 2일 뒤 삭제
const REMOVED_IMAGE_TTL = 30 * 24 * 3600;  // 글에서 빠진 이미지는 30일 뒤 삭제 (실수 복구용)

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PASSWORD = process.env.NOTICE_PASSWORD;

async function redis(...command) {
  const r = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || data.error) throw new Error(`redis: ${data.error || r.status}`);
  return data.result;
}

async function loadNotices() {
  const raw = await redis("GET", KEY);
  if (!raw) return seed;
  // 모집 상태 기능이 생기기 전에 저장된 기본 공지에는 data/notices.json 의 마감 여부를 채워 줌
  return JSON.parse(raw).map((n) => {
    const base = n.closed === undefined && n.deadline === undefined && seed.find((s) => s.id === n.id);
    return base && base.closed ? { ...n, closed: true } : n;
  });
}

async function saveNotices(list, previous) {
  await redis("SET", BACKUP_KEY, JSON.stringify(previous));
  await redis("SET", KEY, JSON.stringify(list));
}

function passwordMatches(input) {
  if (!PASSWORD || typeof input !== "string") return false;
  const a = crypto.createHash("sha256").update(input).digest();
  const b = crypto.createHash("sha256").update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.headers["x-real-ip"] || "unknown";
}

// 링크는 사이트 안 페이지(gallery.html#...) 또는 http(s) 주소만 허용
const LINK_RE = /^(https?:\/\/|[\w-]+\.html)[^\s<>"'`]*$/i;
// 신청 링크는 네이버폼·구글폼 등 바깥 주소(http, https)만 허용
const APPLY_RE = /^https?:\/\/[^\s<>"'`]+$/i;
// 첨부: 관리자가 올린 이미지 또는 사이트 폴더(images/notices, files/notices)의 파일
const ATTACH_RE = /^(\/api\/notices\?img=[a-f0-9]{24}|(?:images|files)\/notices\/[\w.\-]+)$/;
const IMG_KEY = (id) => `gmi:img:${id}`;
const imageIds = (n) => (n && Array.isArray(n.attachments) ? n.attachments : [])
  .map((a) => (/^\/api\/notices\?img=([a-f0-9]{24})$/.exec(a.url) || [])[1]).filter(Boolean);

// 글에서 빠진 이미지는 일정 기간 뒤 지워지도록, 새로 쓰인 이미지는 계속 보관되도록 표시
async function syncImages(before, after) {
  const keep = new Set(imageIds(after));
  for (const id of keep) await redis("PERSIST", IMG_KEY(id));
  for (const id of imageIds(before)) if (!keep.has(id)) await redis("EXPIRE", IMG_KEY(id), REMOVED_IMAGE_TTL);
}

function cleanNotice(input, existing) {
  const str = (v, max) => String(v ?? "").trim().slice(0, max);
  const n = {
    id: existing ? existing.id : `n${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`,
    category: CATEGORIES.includes(input.category) ? input.category : "공지",
    title: str(input.title, 120),
    date: str(input.date, 10),
    body: String(input.body ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 10000),
    applyLink: str(input.applyLink, 500),
    link: str(input.link, 500),
    linkLabel: str(input.linkLabel, 30),
    pinned: input.pinned === true,
    deadline: input.category === "모집" ? str(input.deadline, 10) : "",      // 모집 마감일 (없으면 빈칸)
    closed: input.category === "모집" && input.closed === true,              // 마감일과 관계없이 마감
    attachments: (Array.isArray(input.attachments) ? input.attachments : []).slice(0, 10)
      .map((a) => ({ name: str(a && a.name, 100) || "첨부파일", url: String((a && a.url) || ""), type: a && a.type === "file" ? "file" : "image" }))
      .filter((a) => ATTACH_RE.test(a.url)),
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now(),
  };
  if (!n.title) return { error: "제목을 입력해 주세요." };
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(n.date)) return { error: "날짜 형식이 올바르지 않습니다." };
  if (n.applyLink && !APPLY_RE.test(n.applyLink)) return { error: "신청 링크는 https:// 로 시작하는 주소만 입력할 수 있습니다." };
  if (n.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(n.deadline)) return { error: "모집 마감일 형식이 올바르지 않습니다." };
  if (n.link && !LINK_RE.test(n.link)) return { error: "링크는 https:// 로 시작하는 주소 또는 gallery.html 과 같은 사이트 내 주소만 입력할 수 있습니다." };
  if (!n.link) n.linkLabel = "";
  return { notice: n };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const storageReady = Boolean(REDIS_URL && REDIS_TOKEN);

  try {
    if (req.method === "GET") {
      const imgId = new URL(req.url, "http://localhost").searchParams.get("img");
      if (imgId !== null) {
        const raw = /^[a-f0-9]{24}$/.test(imgId) && storageReady ? await redis("GET", IMG_KEY(imgId)) : null;
        if (!raw) return res.status(404).json({ error: "이미지를 찾을 수 없습니다." });
        const img = JSON.parse(raw);
        res.setHeader("Content-Type", img.type);
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return res.status(200).end(Buffer.from(img.data, "base64"));
      }
      const notices = storageReady ? await loadNotices() : seed;
      return res.status(200).json({ notices, writable: storageReady && Boolean(PASSWORD) });
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "허용되지 않는 요청입니다." });
    }

    if (!storageReady || !PASSWORD) {
      return res.status(503).json({ error: "글쓰기 설정이 완료되지 않았습니다. README의 ‘공지사항 글쓰기 설정’을 확인해 주세요." });
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};

    // 비밀번호 확인 (여러 번 틀리면 잠시 잠금)
    const failKey = `gmi:fail:${clientIp(req)}`;
    const fails = Number(await redis("GET", failKey)) || 0;
    if (fails >= MAX_FAILS) {
      return res.status(429).json({ error: "비밀번호를 여러 번 잘못 입력하여 15분간 이용이 제한됩니다." });
    }
    if (!passwordMatches(body.password)) {
      const count = await redis("INCR", failKey);
      if (count === 1) await redis("EXPIRE", failKey, LOCK_SECONDS);
      return res.status(401).json({ error: "비밀번호가 일치하지 않습니다." });
    }
    if (fails) await redis("DEL", failKey);

    if (body.action === "login") return res.status(200).json({ ok: true });

    if (body.action === "upload") {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.data || ""));
      if (!m) return res.status(400).json({ error: "jpg, png 이미지만 올릴 수 있습니다." });
      if (m[2].length * 0.75 > MAX_IMAGE_BYTES) return res.status(400).json({ error: "이미지 용량이 너무 큽니다." });
      const id = crypto.randomBytes(12).toString("hex");
      await redis("SET", IMG_KEY(id), JSON.stringify({ type: m[1], data: m[2] }), "EX", UNSAVED_IMAGE_TTL);
      return res.status(200).json({ ok: true, url: `/api/notices?img=${id}` });
    }

    const list = await loadNotices();

    if (body.action === "save") {
      const input = body.notice && typeof body.notice === "object" ? body.notice : {};
      const index = input.id ? list.findIndex((n) => n.id === input.id) : -1;
      if (input.id && index < 0) return res.status(404).json({ error: "수정할 게시물을 찾을 수 없습니다. 새로고침 후 다시 시도해 주세요." });
      if (index < 0 && list.length >= MAX_NOTICES) return res.status(400).json({ error: "게시물 수가 너무 많습니다. 오래된 게시물을 정리해 주세요." });

      const { notice, error } = cleanNotice(input, index >= 0 ? list[index] : null);
      if (error) return res.status(400).json({ error });

      const next = list.slice();
      if (index >= 0) next[index] = notice; else next.unshift(notice);
      await saveNotices(next, list);
      await syncImages(index >= 0 ? list[index] : null, notice);
      return res.status(200).json({ ok: true, notice });
    }

    if (body.action === "delete") {
      const target = list.find((n) => n.id === body.id);
      if (!target) return res.status(404).json({ error: "삭제할 게시물을 찾을 수 없습니다." });
      await saveNotices(list.filter((n) => n !== target), list);
      await syncImages(target, null);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "잘못된 요청입니다." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
  }
};
