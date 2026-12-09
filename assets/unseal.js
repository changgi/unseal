/*!
 * unseal.js — 비공개 기록물 공개 재분류 심사 엔진 (의존 0, 브라우저·Node 공용)
 *
 * 입력: 기록물 대장(CSV/TSV). 관리번호·생산연도·공개여부가 필수, 사유·근거·최근 재분류·민감정보는 있으면 씁니다.
 * 출력: 신호 8종의 점수, 발견 목록(행 번호 포함), 기록별 공개 판정, 연도 분포, 심사 조서 문장.
 *
 * 법령 근거: 「공공기록물 관리에 관한 법률」 제35조(기록물의 공개 여부 분류)·
 *            제38조(기록물공개심의회), 「공공기관의 정보공개에 관한 법률」 제9조제1항.
 * 기준값(30년·5년)은 법령이 정한 값이고, 그 밖의 표시 규칙은 이 도구가 정한 실무 기준입니다.
 * 이 도구의 판정은 심의회 상정 전 검토를 돕는 제안이며, 법령의 판정을 대신하지 않습니다.
 */

export const VERSION = "1.0.0";
export const RULE_DATE = "2026-12-09";
export const REPORT_YEAR = 2026;
export const OPEN_AFTER = 30;      // 공공기록물법 제35조③
export const RECLASS_CYCLE = 5;    // 공공기록물법 제35조②

export const SIGNALS = [
  { key: "age30", max: 12.5 },
  { key: "cycle5", max: 12.5 },
  { key: "reason", max: 12.5 },
  { key: "basis", max: 12.5 },
  { key: "sensitive", max: 12.5 },
  { key: "personal", max: 12.5 },
  { key: "consistency", max: 12.5 },
  { key: "coverage", max: 12.5 },
];

/* 정보공개법 제9조제1항 각 호 — 사유 코드와 짧은 이름 */
export const REASONS = {
  1: { ko: "법령상 비밀", en: "Secrecy under another statute" },
  2: { ko: "국가안전보장·국방·통일·외교", en: "National security, defence, unification, foreign affairs" },
  3: { ko: "국민의 생명·신체·재산 보호", en: "Protection of life, body or property" },
  4: { ko: "진행 중인 재판·수사", en: "Pending trial or investigation" },
  5: { ko: "감사·감독·계약·의사결정 과정", en: "Audit, supervision, contract or decision process" },
  6: { ko: "개인정보", en: "Personal information" },
  7: { ko: "법인·단체의 영업비밀", en: "Trade secrets of a corporation" },
  8: { ko: "부동산 투기·매점매석", en: "Real-estate speculation or hoarding" },
};

const OPEN_KEYS = ["공개", "open", "public", "공개가능", "공개대상"];
const CLOSED_KEYS = ["비공개", "closed", "nonpublic", "비공개유지", "비밀"];
const PARTIAL_KEYS = ["부분공개", "partial", "부분", "일부공개"];
const NA = ["", "-", "—", "n/a", "na", "없음", "none", "미기재", "해당없음"];

const HEADERS = {
  id: ["관리번호", "기록물번호", "등록번호", "생산등록번호", "id", "record_id", "recordno", "number", "no"],
  title: ["제목", "기록물명", "건명", "title", "name", "subject"],
  agency: ["생산기관", "기관", "소관기관", "agency", "producer", "office"],
  year: ["생산연도", "생산년도", "연도", "year", "produced", "created"],
  status: ["공개여부", "공개", "공개구분", "status", "access", "open"],
  reason: ["비공개사유", "사유", "비공개근거사유", "reason", "exception", "ground_reason"],
  basis: ["근거", "근거법령", "법령근거", "basis", "legal_basis", "law"],
  lastReview: ["최근재분류", "재분류연도", "최근재분류연도", "최근심사", "last_review", "lastreview", "reviewed"],
  sensitive: ["민감정보", "민감", "태그", "sensitive", "tags", "contains"],
};

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, "");
const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
const isNA = (s) => NA.includes(clean(s).toLowerCase());

function colIndex(header, names) {
  const hs = header.map(norm);
  for (const n of names) {
    const i = hs.indexOf(norm(n));
    if (i >= 0) return i;
  }
  for (let i = 0; i < hs.length; i++) {
    for (const n of names) {
      const k = norm(n);
      if (k.length >= 3 && hs[i] && hs[i].length >= 2 && (hs[i].includes(k) || k.includes(hs[i]))) return i;
    }
  }
  return -1;
}

function splitLine(line, delim) {
  const out = [];
  let cur = "";
  let quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quote = false;
      else cur += ch;
    } else if (ch === '"') quote = true;
    else if (ch === delim) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseTable(text) {
  const raw = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = raw.split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
  if (!lines.length) return { ok: false, error: "empty" };
  const head = lines[0];
  const tabs = (head.match(/\t/g) || []).length;
  const commas = (head.match(/,/g) || []).length;
  const semis = (head.match(/;/g) || []).length;
  const delim = tabs >= commas && tabs >= semis ? "\t" : semis > commas ? ";" : ",";
  const rows = lines.map((line) => splitLine(line, delim));
  const header = rows[0].map((c) => clean(c));
  const cols = {};
  for (const [k, names] of Object.entries(HEADERS)) cols[k] = colIndex(header, names);
  if (cols.year < 0 || cols.status < 0) return { ok: false, error: "header", header };
  return { ok: true, header, rows: rows.slice(1), cols, delim };
}

export function parseStatus(value) {
  const v = clean(value).toLowerCase();
  if (!v) return "unknown";
  if (PARTIAL_KEYS.some((k) => v === k || v.includes(k))) return "partial";
  if (CLOSED_KEYS.some((k) => v === k || v.includes(k))) return "closed";
  if (OPEN_KEYS.some((k) => v === k || v.includes(k))) return "open";
  return "unknown";
}

/* "제6호", "6호", "정보공개법 제9조제1항제6호", "개인정보" → 6 */
export function parseReason(value) {
  const s = clean(value);
  if (!s || isNA(s)) return null;
  const m = s.match(/제?\s*9\s*조?\s*제?\s*1\s*항?\s*제?\s*([1-8])\s*호/) || s.match(/제?\s*([1-8])\s*호/)
    || s.match(/exception\s*#?\s*([1-8])\b/i) || s.match(/art(?:icle)?\.?\s*9\s*\(?\s*1\s*\)?\s*\(?\s*([1-8])\s*\)?/i);
  if (m) return Number(m[1]);
  if (/개인정보|사생활|주민등록|이름·|성명|personal|privacy/i.test(s)) return 6;
  if (/수사|재판|기소|공소|investigation|trial|prosecut/i.test(s)) return 4;
  if (/외교|안보|국방|통일|군사|security|defen[cs]e|unification|foreign/i.test(s)) return 2;
  if (/영업비밀|영업 비밀|법인.*비밀|단체.*비밀|trade secret|corporate secret/i.test(s)) return 7;
  if (/부동산|투기|매점|매석|real.?estate|speculat|hoard/i.test(s)) return 8;
  if (/감사|감독|계약|입찰|의사결정|협상|audit|contract|tender|deliberat/i.test(s)) return 5;
  if (/생명|신체|재산.*보호|보호.*생명|life|bodily|property/i.test(s)) return 3;
  if (/비밀|법령|secrecy|statut/i.test(s)) return 1;
  return null;
}

/* 민감정보 태그 → 사유 코드 집합 */
export function parseSensitive(value) {
  const s = clean(value);
  const out = new Set();
  if (!s || isNA(s)) return out;
  if (/개인|제3자|personal|privacy|third.?part/i.test(s)) out.add(6);
  if (/통일|unification/i.test(s)) out.add(2);
  if (/외교|foreign/i.test(s)) out.add(2);
  if (/안보|국방|군사|security|defen[cs]e/i.test(s)) out.add(2);
  if (/수사|재판|investigation|trial/i.test(s)) out.add(4);
  if (/법인|영업|비밀|corporate|trade secret/i.test(s)) out.add(7);
  if (/계약|입찰|감사|contract|tender|audit/i.test(s)) out.add(5);
  if (/부동산|투기|real.?estate|speculat/i.test(s)) out.add(8);
  return out;
}

/* 공개 전 생산기관 의견을 들어야 하는 분야 — 공공기록물법 제35조⑤ */
export const CONSULT_CODES = new Set([2, 4]);

export function parseYear(value) {
  const s = clean(value);
  if (!s || isNA(s)) return null;
  const m = s.match(/(1[89]\d{2}|20\d{2}|21\d{2})/);
  if (!m) return null;
  return Number(m[1]);
}

export function gradeOf(score) {
  if (score >= 97) return "A+";
  if (score >= 93) return "A";
  if (score >= 85) return "B";
  if (score >= 75) return "C";
  if (score >= 60) return "D";
  return "F";
}

function bandOf(score) {
  if (score >= 97) return "ready";
  if (score >= 80) return "partial";
  return "poor";
}

const PEN = { high: 8, med: 4, low: 1.5 };

export function analyze(text, opts = {}) {
  const reportYear = Number(opts.year || REPORT_YEAR);
  const table = parseTable(text);
  if (!table.ok) return { ok: false, error: table.error, header: table.header };
  const { rows, cols } = table;

  const get = (row, key) => (cols[key] >= 0 ? clean(row[cols[key]]) : "");
  const records = [];
  const unreadable = [];
  const byYear = new Map();

  rows.forEach((row, i) => {
    const line = i + 2;
    if (!row.some((c) => clean(c))) { unreadable.push(line); return; }
    const status = parseStatus(get(row, "status"));
    const rec = {
      line,
      id: get(row, "id"),
      title: get(row, "title"),
      agency: get(row, "agency"),
      year: parseYear(get(row, "year")),
      yearRaw: get(row, "year"),
      status,
      statusRaw: get(row, "status"),
      reasonCode: parseReason(get(row, "reason")),
      reasonRaw: get(row, "reason"),
      basis: get(row, "basis"),
      lastReview: parseYear(get(row, "lastReview")),
      lastReviewRaw: get(row, "lastReview"),
      sensitive: parseSensitive(get(row, "sensitive")),
      notes: [],
    };
    if (rec.status === "unknown") rec.notes.push("status");
    if (!rec.id) rec.notes.push("id");
    if (rec.year === null) rec.notes.push("year");
    records.push(rec);
    if (rec.year !== null) byYear.set(rec.year, (byYear.get(rec.year) || 0) + 1);
  });

  const closedLike = records.filter((r) => r.status === "closed" || r.status === "partial");
  const age = (r) => (r.year === null ? null : reportYear - r.year);
  const due5 = (r) => (r.lastReview === null ? true : r.lastReview + RECLASS_CYCLE <= reportYear);

  /* ── 신호별 발견 ───────────────────────────────────────────────────── */
  const findings = [];
  const seen = new Set();
  const add = (key, code, severity, list, extra = {}) => {
    if (!list.length) return;
    findings.push({
      key, code, severity,
      rows: list.map((r) => r.line),
      ids: list.map((r) => r.id || `#${r.line}`).slice(0, 4),
      count: list.length,
      data: extra,
    });
  };
  const uniq = (list) => {
    const out = [];
    for (const r of list) if (!seen.has(r.line)) { seen.add(r.line); out.push(r); }
    return out;
  };

  // 1. 30년 경과 — 공개가 원칙 (제35조③)
  const over30 = closedLike.filter((r) => age(r) !== null && age(r) >= OPEN_AFTER);
  add("age30", "over30", over30.length > 3 ? "high" : "med", over30, { limit: OPEN_AFTER });

  // 2. 5년 주기 재분류 도래 (제35조②). 개인정보(6호)는 30년까지 생략 가능(단서)
  const dueList = closedLike.filter(
    (r) => r.status === "closed" && r.reasonCode !== 6 && age(r) !== null && age(r) < OPEN_AFTER && due5(r)
  );
  add("cycle5", "due5", dueList.length > 2 ? "high" : "med", dueList, { cycle: RECLASS_CYCLE });

  // 3. 사유 없음·읽지 못함
  const noReason = closedLike.filter((r) => r.reasonCode === null);
  add("reason", "noReason", noReason.length ? "high" : "low", noReason);

  // 4. 근거 약함
  const weakBasis = closedLike.filter((r) => {
    const b = r.basis;
    if (!b || isNA(b)) return true;
    return !/법|조|호|령|규칙|규정|법률|시행령|시행규칙|act\b|art\.|article|section|§|decree|rule|code/i.test(b);
  });
  add("basis", "weakBasis", weakBasis.length ? "med" : "low", weakBasis);

  // 5. 민감정보 태그와 사유 불일치
  const tagMismatch = closedLike.filter((r) => r.sensitive.has(6) && r.reasonCode !== 6);
  add("sensitive", "tagMismatch", tagMismatch.length ? "med" : "low", tagMismatch);

  // 6. 개인정보 사유 처리 — 30년이 지났으면 공개 검토
  const personalOld = records.filter((r) => r.reasonCode === 6 && r.status !== "open" && age(r) !== null && age(r) >= OPEN_AFTER);
  add("personal", "personalOld", personalOld.length ? "high" : "low", personalOld, { limit: OPEN_AFTER });

  // 7. 대장 표시 정합
  const openWithReason = records.filter((r) => r.status === "open" && (r.reasonCode !== null || (r.basis && !isNA(r.basis))));
  const badReview = records.filter((r) => r.lastReview !== null && r.lastReview > reportYear);
  add("consistency", "openWithReason", openWithReason.length ? "med" : "low", openWithReason);
  add("consistency", "badReview", badReview.length ? "low" : "low", badReview);

  // 8. 대장 자체의 빈칸·중복
  const noYear = records.filter((r) => r.year === null || r.year > reportYear || r.year < 1900);
  const noId = records.filter((r) => !r.id);
  const idCount = new Map();
  records.forEach((r) => { if (r.id) idCount.set(r.id, (idCount.get(r.id) || 0) + 1); });
  const dupId = records.filter((r) => r.id && idCount.get(r.id) > 1);
  add("coverage", "badYear", noYear.length ? "med" : "low", noYear);
  add("coverage", "missingId", noId.length ? "low" : "low", noId);
  add("coverage", "dupId", dupId.length ? "med" : "low", dupId);
  add("coverage", "unreadable", unreadable.length ? "low" : "low",
    unreadable.map((ln) => ({ line: ln, id: "" })));

  /* ── 점수 ─────────────────────────────────────────────────────────── */
  const signals = {};
  for (const s of SIGNALS) {
    const own = findings.filter((f) => f.key === s.key);
    const ded = Math.min(s.max, own.reduce((a, f) => a + (f.count ? PEN[f.severity] : 0), 0));
    signals[s.key] = { score: Math.max(0, s.max - ded), max: s.max };
  }
  const score = Math.round(SIGNALS.reduce((a, s) => a + signals[s.key].score, 0) * 10) / 10;
  const grade = gradeOf(score);

  /* ── 기록별 판정 ───────────────────────────────────────────────────── */
  for (const r of records) {
    const a = age(r);
    const needsConsult = [...r.sensitive].some((c) => CONSULT_CODES.has(c)) || (r.reasonCode && CONSULT_CODES.has(r.reasonCode));
    if (r.year === null || r.year > reportYear) { r.verdict = "unknown"; continue; }
    if (r.status === "open") { r.verdict = r.reasonCode !== null || (r.basis && !isNA(r.basis)) ? "fix" : "open"; continue; }
    if (r.status === "unknown") { r.verdict = "fix"; continue; }
    if (r.reasonCode === null) { r.verdict = "fix"; continue; }
    if (r.status === "partial") { r.verdict = a >= OPEN_AFTER ? "review" : needsConsult ? "ask" : "partial"; continue; }
    if (a >= OPEN_AFTER) { r.verdict = needsConsult ? "ask" : "open-now"; continue; }
    if (r.reasonCode === 6) { r.verdict = "hold"; continue; }
    if (due5(r)) { r.verdict = "review"; continue; }
    r.verdict = "hold";
  }

  const counts = { open: 0, "open-now": 0, review: 0, hold: 0, partial: 0, ask: 0, fix: 0, unknown: 0 };
  records.forEach((r) => { counts[r.verdict] = (counts[r.verdict] || 0) + 1; });

  const reasonDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, none: 0 };
  records.forEach((r) => {
    if (r.status === "open") return;
    if (r.reasonCode === null) reasonDist.none += 1;
    else reasonDist[r.reasonCode] += 1;
  });

  // 연도 분포 — 10년 단위
  const decades = [];
  const years = records.map((r) => r.year).filter((y) => y !== null && y >= 1900);
  if (years.length) {
    const lo = Math.floor(Math.min(...years) / 10) * 10;
    const hi = Math.floor(Math.max(reportYear, ...years) / 10) * 10;
    for (let d = lo; d <= hi; d += 10) {
      const inRange = records.filter((r) => r.year !== null && r.year >= d && r.year < d + 10);
      decades.push({
        from: d,
        total: inRange.length,
        closed: inRange.filter((r) => r.status !== "open").length,
      });
    }
  }

  const stats = {
    rows: records.length,
    open: records.filter((r) => r.status === "open").length,
    closed: records.filter((r) => r.status === "closed").length,
    partial: records.filter((r) => r.status === "partial").length,
    over30: over30.length,
    due5: dueList.length,
    reasonMissing: noReason.length,
    weakBasis: weakBasis.length,
    personalOld: personalOld.length,
    openWithReason: openWithReason.length,
    consult: records.filter((r) => r.status !== "open" && ([...r.sensitive].some((c) => CONSULT_CODES.has(c)) || (r.reasonCode && CONSULT_CODES.has(r.reasonCode)))).length,
    personal: records.filter((r) => r.reasonCode === 6 && r.status !== "open").length,
    unreadable: unreadable.length,
    reportYear,
  };

  // 신호 순서대로, 같은 신호 안에서는 severity 순으로
  const order = { high: 0, med: 1, low: 2 };
  findings.sort((x, y) => {
    const ix = SIGNALS.findIndex((s) => s.key === x.key);
    const iy = SIGNALS.findIndex((s) => s.key === y.key);
    if (ix !== iy) return ix - iy;
    return order[x.severity] - order[y.severity];
  });

  return {
    ok: true,
    version: VERSION,
    ruleDate: RULE_DATE,
    reportYear,
    stats,
    signals,
    score,
    grade,
    band: bandOf(score),
    findings: findings.filter((f) => f.count > 0),
    records,
    counts,
    reasonDist,
    decades,
    byYear: [...byYear.entries()].sort((a, b) => a[0] - b[0]),
    consultRows: records.filter((r) => r.verdict === "ask").map((r) => r.line),
  };
}

const VERDICT_KO = {
  open: "공개 유지",
  "open-now": "공개로 전환",
  review: "재분류 심사",
  hold: "비공개 유지",
  partial: "부분공개 유지",
  ask: "의견청취 필요",
  fix: "대장 정리",
  unknown: "판단 보류",
};
const VERDICT_EN = {
  open: "Open",
  "open-now": "Open now",
  review: "Review now",
  hold: "Stay closed",
  partial: "Partial",
  ask: "Consult first",
  fix: "Fix register",
  unknown: "Hold",
};

export function verdictLabel(v, lang = "ko") {
  return (lang === "en" ? VERDICT_EN : VERDICT_KO)[v] || v;
}

function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function toCsv(result, lang = "ko") {
  if (!result || result.ok === false) return "";
  const head = lang === "en"
    ? ["id", "title", "agency", "year", "status", "reason", "basis", "last_review", "verdict", "flags"]
    : ["관리번호", "제목", "생산기관", "생산연도", "공개여부", "비공개사유", "근거", "최근재분류", "판정", "표시"];
  const lines = [head.map(csvCell).join(",")];
  for (const r of result.records) {
    const reason = r.reasonCode ? (lang === "en" ? `exception ${r.reasonCode}` : `제9조제1항제${r.reasonCode}호`) : r.reasonRaw;
    lines.push([
      r.id, r.title, r.agency,
      r.year === null ? r.yearRaw : String(r.year),
      r.statusRaw,
      reason,
      r.basis,
      r.lastReview === null ? r.lastReviewRaw : String(r.lastReview),
      verdictLabel(r.verdict, lang),
      r.notes.join(" "),
    ].map(csvCell).join(","));
  }
  return "\ufeff" + lines.join("\n") + "\n";
}
