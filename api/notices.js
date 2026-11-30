// =========================================================
// 공지사항 API (Vercel 서버 함수 — 이 파일은 브라우저에 보이지 않습니다)
//
//   GET  /api/notices   → 공지 목록
//   POST /api/notices   → { action: "login" | "save" | "delete", password, notice, id }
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
  return raw ? JSON.parse(raw) : seed;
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

function cleanNotice(input, existing) {
  const str = (v, max) => String(v ?? "").trim().slice(0, max);
  const n = {
    id: existing ? existing.id : `n${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`,
    category: CATEGORIES.includes(input.category) ? input.category : "공지",
    title: str(input.title, 120),
    date: str(input.date, 10),
    body: String(input.body ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 10000),
    link: str(input.link, 500),
    linkLabel: str(input.linkLabel, 30),
    pinned: input.pinned === true,
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now(),
  };
  if (!n.title) return { error: "제목을 입력해 주세요." };
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(n.date)) return { error: "날짜 형식이 올바르지 않습니다." };
  if (n.link && !LINK_RE.test(n.link)) return { error: "링크는 https:// 로 시작하는 주소 또는 gallery.html 과 같은 사이트 내 주소만 입력할 수 있습니다." };
  if (!n.link) n.linkLabel = "";
  return { notice: n };
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const storageReady = Boolean(REDIS_URL && REDIS_TOKEN);

  try {
    if (req.method === "GET") {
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
      return res.status(200).json({ ok: true, notice });
    }

    if (body.action === "delete") {
      const next = list.filter((n) => n.id !== body.id);
      if (next.length === list.length) return res.status(404).json({ error: "삭제할 게시물을 찾을 수 없습니다." });
      await saveNotices(next, list);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "잘못된 요청입니다." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
  }
};
