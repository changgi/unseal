/*!
 * auditrail.js — 접속기록 월 점검 엔진 (의존 0, 브라우저·Node 공용)
 *
 * 입력: 접속기록 표(CSV/TSV). 시각·사용자·행위 세 열이 필수, 결과·대상·IP는 있으면 씁니다.
 * 출력: 신호 8종의 점수, 발견 목록(행 번호 포함), 사용자별 집계, 하루 단위 띠, 월 점검 조서 문장.
 *
 * 판정 기준은 이 도구가 정한 실무 기준이며 법령의 판정을 대신하지 않습니다.
 */

export const VERSION = "1.0.0";
export const RULE_DATE = "2026-12-09";

export const SIGNALS = [
  { key: "bulk", max: 12.5 },
  { key: "nightAdmin", max: 12.5 },
  { key: "denied", max: 12.5 },
  { key: "inactive", max: 12.5 },
  { key: "offHours", max: 12.5 },
  { key: "gap", max: 12.5 },
  { key: "delete", max: 12.5 },
  { key: "failSuccess", max: 12.5 },
];

export const LIMITS = { bulk: 50, denied: 20, offHoursShare: 0.5, offHoursMin: 10, gapDays: 5, spanMin: 20, failRun: 5, nightStart: 22, nightEnd: 6 };

const PEN = { high: 6, med: 2, low: 0.8 };

const TIME_H = ["시각", "일시", "일시시각", "시간", "접속일시", "접속시각", "발생일시", "datetime", "timestamp", "time", "date", "when"];
const USER_H = ["사용자", "사용자id", "사용자아이디", "아이디", "계정", "계정id", "user", "userid", "user_id", "account", "login", "actor"];
const ACT_H = ["행위", "동작", "작업", "행동", "action", "event", "activity", "operation"];
const TGT_H = ["대상", "대상문서", "문서", "문서명", "자료", "target", "document", "object", "resource"];
const RES_H = ["결과", "성공여부", "처리결과", "result", "status", "outcome"];
const IP_H = ["ip", "접속ip", "아이피", "clientip", "client_ip", "주소"];

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, "");

function colIndex(header, names) {
  const hs = header.map(norm);
  for (const n of names) {
    const i = hs.indexOf(norm(n));
    if (i >= 0) return i;
  }
  for (let i = 0; i < hs.length; i++) {
    for (const n of names) {
      const k = norm(n);
      if (k.length >= 3 && hs[i].includes(k)) return i;
    }
  }
  return -1;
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
  const rows = [];
  for (const line of lines) rows.push(splitLine(line, delim));
  const header = rows[0].map((c) => c.trim());
  const cols = {
    time: colIndex(header, TIME_H),
    user: colIndex(header, USER_H),
    action: colIndex(header, ACT_H),
    target: colIndex(header, TGT_H),
    result: colIndex(header, RES_H),
    ip: colIndex(header, IP_H),
  };
  if (cols.time < 0 || cols.user < 0 || cols.action < 0) {
    return { ok: false, error: "header", header };
  }
  return { ok: true, header, rows: rows.slice(1), cols, delim };
}

function splitLine(line, delim) {
  const out = [];
  let cur = "";
  let quote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quote = false;
      else cur += ch;
    } else if (ch === '"') quote = true;
    else if (ch === delim) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseTime(value) {
  const s = String(value || "").trim();
  if (!s) return null;
  const m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const Y = +m[1], M = +m[2], D = +m[3];
    const h = m[4] === undefined ? 0 : +m[4];
    const mi = m[5] === undefined ? 0 : +m[5];
    const se = m[6] === undefined ? 0 : +m[6];
    if (M < 1 || M > 12 || D < 1 || D > 31 || h > 23 || mi > 59 || se > 59) return null;
    const d = new Date(Y, M - 1, D, h, mi, se);
    if (d.getMonth() !== M - 1 || d.getDate() !== D) return null;
    return d;
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  return y >= 1990 && y <= 2100 ? d : null;
}

export function normalizeAction(action, result) {
  const a = norm(action);
  const r = norm(result);
  if (/다운로드|내려받|download/.test(a)) return "download";
  if (/내보내|export|추출|출력/.test(a)) return "export";
  if (/삭제|파기|delete|purge|remove/.test(a)) return "delete";
  if (/관리|admin|권한|설정|policy/.test(a)) return "admin";
  if (/거부|차단|실패|deny|denied|denial|fail|block/.test(a)) return "deny";
  if (/로그인|login|인증|signin|로그온/.test(a)) return "login";
  if (/조회|열람|검색|view|read|search|open/.test(a)) return "view";
  if (/거부|차단|실패|deny|denied|denial|fail|block/.test(r)) return "deny";
  return "other";
}

const isNight = (d) => d.getHours() >= LIMITS.nightStart || d.getHours() < LIMITS.nightEnd;
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function gradeOf(score) {
  if (score >= 97) return "A+";
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function uniq(a) {
  return [...new Set(a)];
}

export function analyze(text, opts = {}) {
  const parsed = parseTable(text);
  if (!parsed.ok) return { ok: false, error: parsed.error, header: parsed.header };
  const { rows, cols } = parsed;
  const inactive = (opts.inactiveUsers || []).map(norm).filter(Boolean);

  const events = [];
  const unreadable = [];
  rows.forEach((r, i) => {
    const no = i + 2;
    const time = parseTime(r[cols.time]);
    const user = String(r[cols.user] || "").trim();
    const rawAction = String(r[cols.action] || "").trim();
    const result = cols.result >= 0 ? String(r[cols.result] || "").trim() : "";
    if (!time || !user) {
      unreadable.push({ no, time: String(r[cols.time] || ""), user, raw: r.join(" ") });
      return;
    }
    const action = normalizeAction(rawAction, result);
    const deny = action === "deny" || /거부|차단|실패|deny|denied|denial|fail|block/.test(norm(result));
    events.push({
      no,
      time,
      user,
      action,
      deny,
      target: cols.target >= 0 ? String(r[cols.target] || "").trim() : "",
      ip: cols.ip >= 0 ? String(r[cols.ip] || "").trim() : "",
      rawAction,
      result,
    });
  });

  const isInactive = (user) => {
    const u = norm(user);
    if (/(퇴사|휴직|비활성|퇴직|inactive|left)/.test(u)) return true;
    return inactive.some((x) => u === x || u.includes(x));
  };

  const findings = [];
  const signals = {};
  const add = (key, severity, code, count, rowsNo, data = {}) => {
    findings.push({ signal: key, severity, code, count, rows: uniq(rowsNo).slice(0, 12), data });
  };

  /* 사용자별 집계 */
  const byUser = new Map();
  for (const e of events) {
    if (!byUser.has(e.user)) byUser.set(e.user, { user: e.user, n: 0, dl: 0, deny: 0, night: 0, off: 0, del: 0, admin: 0, first: e.time, last: e.time, ips: new Set(), inactive: isInactive(e.user) });
    const u = byUser.get(e.user);
    u.n++;
    if (e.action === "download" || e.action === "export") u.dl++;
    if (e.deny) u.deny++;
    if (isNight(e.time)) u.night++;
    if (isNight(e.time) || isWeekend(e.time)) u.off++;
    if (e.action === "delete") u.del++;
    if (e.action === "admin") u.admin++;
    if (e.time < u.first) u.first = e.time;
    if (e.time > u.last) u.last = e.time;
    if (e.ip) u.ips.add(e.ip);
  }
  const users = [...byUser.values()].map((u) => ({ ...u, ips: u.ips.size }));

  /* R1 대량 내려받기 */
  const bulk = users.filter((u) => u.dl > LIMITS.bulk).sort((a, b) => b.dl - a.dl);
  if (bulk.length) {
    const rowsNo = [];
    for (const b of bulk) events.filter((e) => e.user === b.user && (e.action === "download" || e.action === "export")).forEach((e) => rowsNo.push(e.no));
    add("bulk", "high", "bulk", bulk.length, rowsNo, { users: bulk.slice(0, 4).map((b) => [b.user, b.dl]), limit: LIMITS.bulk });
  }

  /* R2 심야 관리자 작업 */
  const nightAdmin = events.filter((e) => isNight(e.time) && (e.action === "admin" || e.action === "delete"));
  if (nightAdmin.length) add("nightAdmin", "high", "nightAdmin", nightAdmin.length, nightAdmin.map((e) => e.no), { users: uniq(nightAdmin.map((e) => e.user)).slice(0, 4) });

  /* R3 접근 거부 반복 */
  const denied = users.filter((u) => u.deny > LIMITS.denied).sort((a, b) => b.deny - a.deny);
  if (denied.length) {
    const rowsNo = [];
    for (const d of denied) events.filter((e) => e.user === d.user && e.deny).forEach((e) => rowsNo.push(e.no));
    add("denied", "med", "denied", denied.length, rowsNo, { users: denied.slice(0, 4).map((d) => [d.user, d.deny]), limit: LIMITS.denied });
  }

  /* R4 퇴사·휴직 계정 */
  const inactiveHits = events.filter((e) => isInactive(e.user));
  if (inactiveHits.length) add("inactive", "high", "inactive", inactiveHits.length, inactiveHits.map((e) => e.no), { users: uniq(inactiveHits.map((e) => e.user)).slice(0, 4) });

  /* R5 야간·주말 편중 */
  const offUsers = users.filter((u) => u.n >= LIMITS.offHoursMin && u.off / u.n >= LIMITS.offHoursShare).sort((a, b) => b.off / b.n - a.off / a.n);
  if (offUsers.length) {
    const rowsNo = [];
    for (const o of offUsers) events.filter((e) => e.user === o.user && (isNight(e.time) || isWeekend(e.time))).forEach((e) => rowsNo.push(e.no));
    add("offHours", "med", "offHours", offUsers.length, rowsNo, { users: offUsers.slice(0, 4).map((o) => [o.user, Math.round((o.off / o.n) * 100)]), share: Math.round(LIMITS.offHoursShare * 100) });
  }

  /* R6 기록 공백 */
  const dates = uniq(events.map((e) => ymd(e.time))).sort();
  const gaps = [];
  let spanDays = 0;
  if (dates.length) {
    const first = new Date(dates[0] + "T00:00:00");
    const last = new Date(dates[dates.length - 1] + "T00:00:00");
    spanDays = Math.round((last - first) / 86400000) + 1;
    const set = new Set(dates);
    let run = [];
    for (let i = 0; i < spanDays; i++) {
      const d = new Date(first.getTime() + i * 86400000);
      const k = ymd(d);
      if (set.has(k)) {
        if (run.length >= LIMITS.gapDays) gaps.push({ from: run[0], to: run[run.length - 1], days: run.length });
        run = [];
      } else run.push(k);
    }
    if (run.length >= LIMITS.gapDays) gaps.push({ from: run[0], to: run[run.length - 1], days: run.length });
  }
  if (gaps.length) add("gap", "med", "gap", gaps.length, [], { gaps: gaps.slice(0, 4), days: LIMITS.gapDays });
  if (spanDays && spanDays < LIMITS.spanMin) add("gap", "med", "span", 1, [], { span: spanDays, need: LIMITS.spanMin });

  /* R7 삭제·파기 */
  const dels = events.filter((e) => e.action === "delete");
  if (dels.length) add("delete", "med", "delete", dels.length, dels.map((e) => e.no), { users: uniq(dels.map((e) => e.user)).slice(0, 4) });

  /* R8 연속 실패 뒤 성공 */
  const seq = new Map();
  for (const e of events) {
    const k = e.user + "|" + e.ip;
    if (!seq.has(k)) seq.set(k, []);
    seq.get(k).push(e);
  }
  const brutes = [];
  for (const [k, list] of seq) {
    list.sort((a, b) => a.time - b.time);
    let run = [];
    for (const e of list) {
      if (e.deny) run.push(e);
      else {
        if (run.length >= LIMITS.failRun) brutes.push({ key: k, run: run.slice(), ok: e });
        run = [];
      }
    }
  }
  if (brutes.length) add("failSuccess", "high", "failSuccess", brutes.length, brutes.flatMap((b) => b.run.map((e) => e.no).concat(b.ok.no)), { pairs: brutes.slice(0, 3).map((b) => [b.key.split("|")[0], b.run.length]) });

  /* 읽지 못한 행 */
  if (unreadable.length) add("gap", "low", "unreadable", unreadable.length, unreadable.map((u) => u.no), { rows: unreadable.slice(0, 3).map((u) => u.no) });

  /* 신호 점수 */
  for (const s of SIGNALS) {
    const fs = findings.filter((f) => f.signal === s.key);
    let pen = 0;
    for (const f of fs) pen += Math.min(s.max, PEN[f.severity] * Math.max(1, f.count));
    signals[s.key] = { score: Math.round(Math.max(0, s.max - pen) * 10) / 10, count: fs.reduce((a, f) => a + f.count, 0), findings: fs.length };
  }
  let total = SIGNALS.reduce((a, s) => a + signals[s.key].score, 0);
  total = Math.round(total * 10) / 10;
  if (events.length && events.length < 5) total = Math.min(total, 40);

  const dayMap = new Map();
  for (const flow of events) {
    const k = ymd(flow.time);
    if (!dayMap.has(k)) dayMap.set(k, { date: k, n: 0, night: 0 });
    const d = dayMap.get(k);
    d.n++;
    if (isNight(flow.time)) d.night++;
  }
  const days = [...dayMap.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).map((d) => ({ ...d, weekend: new Date(d.date + "T00:00:00").getDay() % 6 === 0 }));

  const band = total >= 90 ? "ready" : total >= 70 ? "partial" : "poor";
  const stats = {
    events: events.length,
    users: users.length,
    days: dates.length,
    span: spanDays,
    from: dates[0] || "",
    to: dates[dates.length - 1] || "",
    downloads: events.filter((e) => e.action === "download" || e.action === "export").length,
    denies: events.filter((e) => e.deny).length,
    night: events.filter((e) => isNight(e.time)).length,
    unreadable: unreadable.length,
    rows: rows.length,
  };

  return {
    ok: true,
    score: total,
    grade: gradeOf(total),
    band,
    signals,
    findings,
    users: users.sort((a, b) => b.n - a.n),
    days,
    stats,
    ruleDate: RULE_DATE,
  };
}

export function toCsv(result, lang = "ko") {
  const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const head = lang === "en" ? ["severity", "code", "signal", "rows", "count"] : ["심각도", "코드", "신호", "행", "건수"];
  const lines = [head.map(esc).join(",")];
  for (const f of result.findings) lines.push([f.severity, f.code, f.signal, f.rows.join(" "), f.count].map(esc).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
