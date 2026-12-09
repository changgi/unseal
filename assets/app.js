/*!
 * app.js — Unseal 화면. 셈은 unseal.js, 이 파일은 입력·그리기·내보내기만 한다.
 */
import { analyze, SIGNALS, REASONS, toCsv, verdictLabel, OPEN_AFTER, RECLASS_CYCLE, REPORT_YEAR } from "./unseal.js";
import { sample } from "../data/samples.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const EN = document.documentElement.lang === "en";
const NF = new Intl.NumberFormat(EN ? "en-US" : "ko-KR");

let state = null;
let filter = "all";
let vfilter = "all";

const T = {
  ko: {
    ready: (s) => `대장 ${NF.format(s.rows)}건 · 비공개 ${NF.format(s.closed)}건 · 부분공개 ${NF.format(s.partial)}건 · 기준 ${s.reportYear}년`,
    empty: "대장을 기다리는 중입니다.",
    noDoc: "심사할 대장이 없습니다.",
    badHeader: (h) => `머리글에서 생산연도·공개여부 열을 찾지 못했습니다. 지금 머리글: ${h || "없음"}`,
    emptyTable: "대장에 읽을 행이 없습니다.",
    band: {
      ready: "열 준비가 되었습니다 — 표시된 곳만 확인하세요",
      partial: "확인할 기록이 있습니다 — 순서대로 보세요",
      poor: "먼저 열어 볼 기록이 많습니다 — 높은 등급부터",
    },
    scoreNote: (v) => `법령 ${v} 기준`,
    signalsNote: (n) => `${n} / 8 신호 통과`,
    sev: { high: "높음", med: "보통", low: "낮음" },
    noFindings: "확인할 자리를 찾지 못했습니다. 남은 것은 심의회가 판단할 몫입니다.",
    names: {
      age30: "30년 경과", cycle5: "5년 주기 재분류", reason: "비공개 사유", basis: "근거 법령",
      sensitive: "민감 태그", personal: "개인정보 예외", consistency: "표시 정합", coverage: "대장 빈칸",
    },
    short: { age30: "30년", cycle5: "5년", reason: "사유", basis: "근거", sensitive: "태그", personal: "개인", consistency: "정합", coverage: "대장" },
    code: {
      over30: {
        title: "30년이 지난 비공개",
        fix: (d, r) => `${NF.format(d.count)}건 — ${r.reportYear - OPEN_AFTER}년 이전 생산인데 아직 비공개입니다`,
      },
      due5: { title: "5년 재분류 도래", fix: (d) => `${NF.format(d.count)}건 — 마지막 재분류가 ${RECLASS_CYCLE}년을 넘겼거나 적혀 있지 않습니다` },
      noReason: { title: "비공개 사유 없음", fix: (d) => `${NF.format(d.count)}건 — 사유 코드를 읽지 못했습니다` },
      weakBasis: { title: "근거가 약함", fix: (d) => `${NF.format(d.count)}건 — 근거가 비었거나 법령 조항이 없습니다` },
      tagMismatch: { title: "민감 태그와 사유 불일치", fix: (d) => `${NF.format(d.count)}건 — 개인정보 태그가 있는데 사유가 다른 호입니다` },
      personalOld: { title: "개인정보 30년 경과", fix: (d, r) => `${NF.format(d.count)}건 — 개인정보 사유로 닫힌 지 ${OPEN_AFTER}년이 지났습니다` },
      openWithReason: { title: "공개인데 사유·근거 남음", fix: (d) => `${NF.format(d.count)}건 — 대장 표시를 정리해야 합니다` },
      badReview: { title: "재분류 연도가 미래", fix: (d) => `${NF.format(d.count)}건 — 심사 기준연도보다 뒤입니다` },
      badYear: { title: "생산연도 오류", fix: (d) => `${NF.format(d.count)}건 — 연도가 없거나 미래·1900년 이전입니다` },
      missingId: { title: "관리번호 없음", fix: (d) => `${NF.format(d.count)}건 — 행 번호로만 가리킬 수 있습니다` },
      dupId: { title: "관리번호 중복", fix: (d) => `${NF.format(d.count)}건 — 같은 관리번호가 두 번 있습니다` },
      unreadable: { title: "읽지 못한 행", fix: (d) => `${NF.format(d.count)}건 — 빈 행이거나 열 수가 맞지 않습니다` },
    },
    ev: {
      age30: (v, r) => `${NF.format(r.stats.over30)}건이 ${r.reportYear - OPEN_AFTER}년 이전 생산입니다`,
      cycle5: (v, r) => `${NF.format(r.stats.due5)}건의 차기 재분류가 도래했습니다`,
      reason: (v, r) => `${NF.format(r.stats.reasonMissing)}건의 사유를 읽지 못했습니다`,
      basis: (v, r) => `${NF.format(r.stats.weakBasis)}건의 근거가 약합니다`,
      sensitive: (v, r) => `${NF.format(v.count || 0)}건의 태그와 사유가 어긋납니다`,
      personal: (v, r) => `${NF.format(r.stats.personalOld)}건이 개인정보 사유로 ${OPEN_AFTER}년을 넘겼습니다`,
      consistency: (v, r) => `${NF.format(r.stats.openWithReason)}건이 공개인데 사유·근거가 남아 있습니다`,
      coverage: (v, r) => `${NF.format(r.stats.unreadable)}건을 읽지 못했고 대장 빈칸이 있습니다`,
    },
    next: {
      age30: "30년이 지난 기록은 공개가 원칙입니다(제35조③). 연장 심의를 받은 기록이면 그 결정문 번호를 대장에 적고, 아니면 심의회 안건으로 올립니다.",
      cycle5: "마지막 재분류 연도를 확인해 5년이 지났으면 이번 심의회에 올립니다. 개인정보 사유만은 30년까지 재분류를 생략할 수 있습니다(제35조② 단서).",
      reason: "사유를 정보공개법 제9조제1항 각 호로 적습니다. 어느 호에도 해당하지 않으면 공개로 돌립니다.",
      basis: "근거 법령과 조항을 적습니다. '내부 지침'만으로는 비공개 근거가 되지 않습니다.",
      sensitive: "민감정보 태그와 사유가 같은 호를 가리키게 맞춥니다. 개인정보가 들어 있으면 제6호로 적습니다.",
      personal: "개인정보 사유라도 생산연도 종료 후 30년이 지나면 공개 검토 대상입니다. 당사자 생존 여부와 제3자 침해를 확인합니다.",
      consistency: "공개로 바뀐 기록의 사유·근거를 지웁니다. 반대로 비공개인데 사유가 비면 채웁니다.",
      coverage: "관리번호·생산연도를 채우고 중복 등록을 정리합니다. 읽지 못한 행은 형식을 맞춰 다시 넣습니다.",
    },
    reasonNone: "사유 없음",
    verdict: {
      open: "공개 유지", "open-now": "공개로 전환", review: "재분류 심사", hold: "비공개 유지",
      partial: "부분공개 유지", ask: "의견청취 필요", fix: "대장 정리", unknown: "판단 보류",
    },
    vfilter: { all: "전체", "open-now": "공개로 전환", review: "재분류 심사", ask: "의견청취", fix: "대장 정리", hold: "비공개 유지" },
    findNote: (n) => `${n}건`,
    yearsNote: (d) => `${d}개 구간`,
    tableEmpty: "표시할 기록이 없습니다.",
    fixLost: (v) => `−${v.toFixed(1)}점`,
    fixNote: (n) => `확인 ${n}건`,
    fixEmpty: "확인할 자리가 없습니다. 다음 5년 주기에 같은 방식으로 다시 심사하세요.",
    report: (r) => {
      const s = r.stats;
      const lines = [];
      lines.push(`${s.reportYear}년 기준으로 대장 ${NF.format(s.rows)}건(공개 ${NF.format(s.open)}건, 비공개 ${NF.format(s.closed)}건, 부분공개 ${NF.format(s.partial)}건)을 여덟 신호로 점검했습니다.`);
      lines.push(`생산연도 종료 후 ${OPEN_AFTER}년이 지난 비공개·부분공개 기록은 ${NF.format(s.over30)}건이고, 공개가 원칙입니다(공공기록물법 제35조③).`);
      lines.push(`차기 공개 재분류가 도래한 비공개 기록은 ${NF.format(s.due5)}건입니다 — 마지막 재분류가 5년을 넘겼거나 적혀 있지 않습니다(같은 조 ②).`);
      lines.push(`비공개 사유를 읽지 못한 기록은 ${NF.format(s.reasonMissing)}건, 근거가 약한 기록은 ${NF.format(s.weakBasis)}건입니다.`);
      lines.push(`통일·외교·안보·수사·정보 분야에 닿는 기록은 ${NF.format(s.consult)}건이며, 공개 전에 생산기관의 의견을 들어야 합니다(같은 조 ⑤).`);
      lines.push(`개인정보 사유 기록은 ${NF.format(s.personal)}건입니다. ${OPEN_AFTER}년까지 재분류를 생략할 수 있으나(같은 조 ② 단서), 그중 ${NF.format(s.personalOld)}건은 30년이 지나 공개 검토 대상입니다.`);
      lines.push(`점수는 ${r.score.toFixed(1)}점(${r.grade})이고, 여덟 신호 감점의 합입니다. 이 점수는 법령 위반의 판정이 아니라 심의회 전에 확인할 자리의 양입니다.`);
      lines.push("판정은 제안입니다. 기록물의 내용, 기관의 비공개 상한기간(제36조), 연장 심의 결과를 확인해 기록물공개심의회(제38조)가 최종 결정합니다.");
      if (s.unreadable) lines.push(`읽지 못한 행이 ${NF.format(s.unreadable)}개 있습니다. 형식을 맞춰 다시 넣으면 그만큼 판정이 늘어납니다.`);
      return lines;
    },
    copied: "복사했습니다.",
    copyFail: "복사하지 못했습니다. 문장을 직접 선택해 주세요.",
    savedMd: "Markdown 파일을 만들었습니다.",
    savedCsv: "CSV 파일을 만들었습니다.",
    fileError: "파일을 읽지 못했습니다. CSV·TSV·TXT 파일인지 확인해 주세요.",
    fileBig: "파일이 5MB를 넘습니다. 기관·연도별로 나눠 주세요.",
    fileOk: (n) => `${n}개 파일을 읽었습니다.`,
    yearBad: "심사 기준연도를 1900~2100 사이로 적어 주세요.",
    headers: "관리번호, 생산연도, 공개여부",
  },
  en: {
    ready: (s) => `${NF.format(s.rows)} records · ${NF.format(s.closed)} closed · ${NF.format(s.partial)} partial · base year ${s.reportYear}`,
    empty: "Waiting for a register.",
    noDoc: "No register to review.",
    badHeader: (h) => `Could not find year and access columns. Header found: ${h || "none"}`,
    emptyTable: "The register has no readable rows.",
    band: {
      ready: "Ready to open — check only the marked places",
      partial: "Some records to check — go in order",
      poor: "Many records to open first — start with high",
    },
    scoreNote: (v) => `statute ${v}`,
    signalsNote: (n) => `${n} / 8 signals clear`,
    sev: { high: "High", med: "Medium", low: "Low" },
    noFindings: "Nothing to flag. What remains is for the review committee.",
    names: {
      age30: "Past 30 years", cycle5: "Five-year review", reason: "No exception stated", basis: "Weak legal basis",
      sensitive: "Tag mismatch", personal: "Personal-data exception", consistency: "Register consistency", coverage: "Register gaps",
    },
    short: { age30: "30y", cycle5: "5y", reason: "Reason", basis: "Basis", sensitive: "Tag", personal: "Personal", consistency: "Match", coverage: "Gaps" },
    code: {
      over30: { title: "Closed past 30 years", fix: (d, r) => `${NF.format(d.count)} — produced before ${r.reportYear - OPEN_AFTER} and still closed` },
      due5: { title: "Five-year review due", fix: (d) => `${NF.format(d.count)} — last review older than ${RECLASS_CYCLE} years or missing` },
      noReason: { title: "No exception stated", fix: (d) => `${NF.format(d.count)} — exception code could not be read` },
      weakBasis: { title: "Weak legal basis", fix: (d) => `${NF.format(d.count)} — basis empty or names no article` },
      tagMismatch: { title: "Tag does not match exception", fix: (d) => `${NF.format(d.count)} — personal-data tag with another exception` },
      personalOld: { title: "Personal data past 30 years", fix: (d) => `${NF.format(d.count)} — closed on personal data for over ${OPEN_AFTER} years` },
      openWithReason: { title: "Open but exception remains", fix: (d) => `${NF.format(d.count)} — register needs tidying` },
      badReview: { title: "Review year in the future", fix: (d) => `${NF.format(d.count)} — later than the base year` },
      badYear: { title: "Production year wrong", fix: (d) => `${NF.format(d.count)} — missing, in the future, or before 1900` },
      missingId: { title: "No identifier", fix: (d) => `${NF.format(d.count)} — can only be cited by row` },
      dupId: { title: "Duplicate identifier", fix: (d) => `${NF.format(d.count)} — same identifier twice` },
      unreadable: { title: "Rows not read", fix: (d) => `${NF.format(d.count)} — blank or wrong number of columns` },
    },
    ev: {
      age30: (v, r) => `${NF.format(r.stats.over30)} produced before ${r.reportYear - OPEN_AFTER}`,
      cycle5: (v, r) => `${NF.format(r.stats.due5)} due for their next review`,
      reason: (v, r) => `${NF.format(r.stats.reasonMissing)} with no readable exception`,
      basis: (v, r) => `${NF.format(r.stats.weakBasis)} with a weak basis`,
      sensitive: (v, r) => `${NF.format(v.count || 0)} with a tag that does not match`,
      personal: (v, r) => `${NF.format(r.stats.personalOld)} personal-data records past ${OPEN_AFTER} years`,
      consistency: (v, r) => `${NF.format(r.stats.openWithReason)} open records still carry an exception`,
      coverage: (v, r) => `${NF.format(r.stats.unreadable)} rows unread and gaps in the register`,
    },
    next: {
      age30: "Records past 30 years are open in principle (art. 35(3)). If an extension was granted, record the decision number; otherwise bring it to the committee.",
      cycle5: "Check the last review year; if five years have passed, bring it to this committee. Only the personal-data exception may skip review until 30 years (art. 35(2) proviso).",
      reason: "State the exception by article 9(1) paragraph number. If none applies, open the record.",
      basis: "Name the statute and article. An internal note alone is not a basis for closure.",
      sensitive: "Make the tag and the exception point to the same paragraph. Personal data belongs to paragraph 6.",
      personal: "Even on personal data, the record is reviewed once 30 years have passed. Check whether the person is alive and whether third parties would be harmed.",
      consistency: "Clear the exception and basis of records that became open; fill them in where a closed record has none.",
      coverage: "Fill identifiers and years, and remove duplicate registrations. Re-enter unread rows in the right format.",
    },
    reasonNone: "No exception",
    verdict: {
      open: "Open", "open-now": "Open now", review: "Review now", hold: "Stay closed",
      partial: "Partial", ask: "Consult first", fix: "Fix register", unknown: "Hold",
    },
    vfilter: { all: "All", "open-now": "Open now", review: "Review", ask: "Consult", fix: "Fix register", hold: "Stay closed" },
    findNote: (n) => `${n}`,
    yearsNote: (d) => `${d} bands`,
    tableEmpty: "No records to show.",
    fixLost: (v) => `−${v.toFixed(1)} pts`,
    fixNote: (n) => `${n} to check`,
    fixEmpty: "Nothing to check. Run the same review at the next five-year mark.",
    report: (r) => {
      const s = r.stats;
      const lines = [];
      lines.push(`Reviewed ${NF.format(s.rows)} register entries for ${s.reportYear} (${NF.format(s.open)} open, ${NF.format(s.closed)} closed, ${NF.format(s.partial)} partial) against eight signals.`);
      lines.push(`${NF.format(s.over30)} closed or partial records were produced more than ${OPEN_AFTER} years ago and are open in principle (Public Records Act art. 35(3)).`);
      lines.push(`${NF.format(s.due5)} closed records are due for their next disclosure review — the last review is older than five years or missing (art. 35(2)).`);
      lines.push(`${NF.format(s.reasonMissing)} records have no readable exception and ${NF.format(s.weakBasis)} have a weak legal basis.`);
      lines.push(`${NF.format(s.consult)} records touch unification, foreign affairs, security, investigation or intelligence; the producing agency must be consulted before opening (art. 35(5)).`);
      lines.push(`${NF.format(s.personal)} records are closed on personal data. Review may be skipped until 30 years (art. 35(2) proviso), but ${NF.format(s.personalOld)} of them are past that point.`);
      lines.push(`Score ${r.score.toFixed(1)} (${r.grade}), the sum of eight signal deductions. It measures how much is left to check, not whether the law was broken.`);
      lines.push("Verdicts are proposals. Read the records, check the agency's maximum closure period (art. 36) and any extension decision, and let the disclosure review committee (art. 38) decide.");
      if (s.unreadable) lines.push(`${NF.format(s.unreadable)} rows could not be read; fixing their format will add them to the review.`);
      return lines;
    },
    copied: "Copied.",
    copyFail: "Could not copy. Select the text and copy it.",
    savedMd: "Markdown file created.",
    savedCsv: "CSV file created.",
    fileError: "Could not read the file. Choose a CSV, TSV or TXT file.",
    fileBig: "The file is over 5 MB. Split it by agency or year.",
    fileOk: (n) => `Read ${n} files.`,
    yearBad: "Set the base year between 1900 and 2100.",
    headers: "id, year, access",
  },
};

const t = T[EN ? "en" : "ko"];

/* 사유 코드의 짧은 이름 — 판정 표에서 쓴다. */
const RD = {
  ko: { 1: "법령 비밀", 2: "안보·외교", 3: "생명·재산", 4: "재판·수사", 5: "감사·계약", 6: "개인정보", 7: "영업비밀", 8: "투기·매점" },
  en: { 1: "Secrecy", 2: "Security", 3: "Life/property", 4: "Trial", 5: "Audit/contract", 6: "Personal", 7: "Trade secret", 8: "Speculation" },
};

/* ── 입력 ─────────────────────────────────────────────────────────────── */

function useSample(kind) {
  $("#doc-text").value = sample(kind, EN ? "en" : "ko");
  run();
}

function run() {
  const text = $("#doc-text").value;
  if (!text.trim()) {
    state = null;
    renderEmpty();
    return;
  }
  let year = Number($("#year-input").value);
  if (!Number.isFinite(year) || year < 1900 || year > 2100) {
    $("#input-status").textContent = t.yearBad;
    year = REPORT_YEAR;
    $("#year-input").value = String(REPORT_YEAR);
  }
  state = analyze(text, { year });
  render();
}

const sevCount = (r, sev) => r.findings.filter((f) => f.severity === sev).length;

function renderEmpty() {
  $("#score").textContent = "—";
  $("#grade").textContent = "—";
  $("#gate").textContent = t.noDoc;
  $("#input-status").textContent = t.empty;
  for (const id of ["#c-high", "#c-med", "#c-low"]) $(id).textContent = "0";
  $("#signal-bars").innerHTML = "";
  $("#findings").innerHTML = "";
  $("#chart-body").innerHTML = "";
  $("#record-table tbody").innerHTML = "";
  $("#vsum").innerHTML = "";
  $("#fix-cards").innerHTML = "";
  $("#fix-list").innerHTML = "";
  $("#report-body").innerHTML = "";
  $("#years-note").textContent = "—";
}

function render() {
  const r = state;
  if (!r || r.ok === false) {
    if (r && r.error === "header") $("#input-status").textContent = t.badHeader(r.header ? r.header.join(", ") : "");
    else if (r && r.error === "empty") $("#input-status").textContent = t.emptyTable;
    renderEmpty();
    return;
  }
  $("#input-status").textContent = t.ready(r.stats);
  $("#score").textContent = r.score.toFixed(1);
  $("#grade").textContent = r.grade;
  $("#grade").dataset.grade = r.grade;
  $("#gate").textContent = t.band[r.band];
  $("#gate").dataset.pass = r.band === "ready" ? "1" : "0";
  $("#score-note").textContent = t.scoreNote(r.ruleDate);
  const pass = SIGNALS.filter((s) => r.signals[s.key].score >= s.max * 0.9).length;
  $("#signals-note").textContent = t.signalsNote(pass);
  $("#c-high").textContent = String(sevCount(r, "high"));
  $("#c-med").textContent = String(sevCount(r, "med"));
  $("#c-low").textContent = String(sevCount(r, "low"));

  renderBars(r);
  renderFindings(r);
  renderVdist(r);
  renderYears(r);
  renderVerdicts(r);
  renderFixes(r);
  renderReport(r);
}

function renderBars(r) {
  const box = $("#signal-bars");
  box.innerHTML = "";
  for (const s of SIGNALS) {
    const v = r.signals[s.key];
    const row = document.createElement("div");
    row.className = "axis";
    const name = document.createElement("span");
    name.className = "axis__name";
    name.textContent = t.names[s.key];
    const track = document.createElement("span");
    track.className = "axis__track";
    const fill = document.createElement("i");
    fill.style.width = `${Math.max(0, Math.min(100, (v.score / s.max) * 100))}%`;
    row.dataset.on = v.score >= s.max * 0.9 ? "1" : "0";
    track.appendChild(fill);
    const val = document.createElement("span");
    val.className = "axis__val";
    val.textContent = v.score.toFixed(1);
    row.append(name, track, val);
    box.appendChild(row);
  }
}

function renderFindings(r) {
  const box = $("#findings");
  box.innerHTML = "";
  const list = r.findings.filter((f) => filter === "all" || f.severity === filter);
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "hint";
    li.textContent = t.noFindings;
    box.appendChild(li);
    return;
  }
  for (const f of list) {
    const c = t.code[f.code] || { title: f.code, fix: () => "" };
    const li = document.createElement("li");
    li.className = "finding";
    li.dataset.sev = f.severity;
    const badge = document.createElement("span");
    badge.className = "sev";
    badge.textContent = t.sev[f.severity];
    const body = document.createElement("div");
    const head = document.createElement("div");
    head.className = "finding__head";
    const h = document.createElement("b");
    h.textContent = c.title;
    const where = document.createElement("span");
    where.className = "finding__line";
    const shown = f.rows.slice(0, 6).join(", ");
    where.textContent = f.rows.length
      ? (EN ? `rows ${shown}${f.rows.length > 6 ? "…" : ""}` : `행 ${shown}${f.rows.length > 6 ? "…" : ""}`)
      : (EN ? "register" : "대장");
    head.append(h, where);
    const text = document.createElement("p");
    text.textContent = c.fix(f, r);
    body.append(head, text);
    li.append(badge, body);
    box.appendChild(li);
  }
  $("#find-note") && ($("#find-note").textContent = t.findNote(list.length));
}

function renderVdist(r) {
  const box = $("#vdist");
  box.innerHTML = "";
  for (const k of ["open", "open-now", "review", "ask", "hold", "partial", "fix", "unknown"]) {
    const n = r.counts[k] || 0;
    if (!n) continue;
    const s = document.createElement("span");
    const b = document.createElement("b");
    b.textContent = NF.format(n);
    s.append(b, document.createTextNode(t.verdict[k]));
    box.appendChild(s);
  }
}

function renderYears(r) {
  const box = $("#chart-body");
  box.innerHTML = "";
  const bands = r.decades;
  if (!bands.length) return;
  const W = 1000;
  const H = 220;
  const padL = 10;
  const padB = 28;
  const padT = 12;
  const n = bands.length;
  const slot = (W - padL * 2) / n;
  const bw = Math.min(84, slot - 14);
  const barX = (i) => padL + i * slot + (slot - bw) / 2;
  const max = Math.max(1, ...bands.map((b) => b.total));
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", EN ? "Records per decade, split by access" : "생산연도 10년 단위 기록 수와 공개 구분");
  const plotH = H - padB - padT;
  const y0 = H - padB;
  bands.forEach((b, i) => {
    const x = barX(i);
    const totalH = (plotH * b.total) / max;
    const closedH = b.total ? (totalH * b.closed) / b.total : 0;
    if (b.total) {
      const openBar = document.createElementNS(NS, "rect");
      openBar.setAttribute("x", String(x));
      openBar.setAttribute("y", String(y0 - totalH));
      openBar.setAttribute("width", String(bw));
      openBar.setAttribute("height", String(totalH));
      openBar.setAttribute("rx", "3");
      openBar.setAttribute("class", "yd-open");
      svg.appendChild(openBar);
      const closedBar = document.createElementNS(NS, "rect");
      closedBar.setAttribute("x", String(x));
      closedBar.setAttribute("y", String(y0 - closedH));
      closedBar.setAttribute("width", String(bw));
      closedBar.setAttribute("height", String(closedH));
      closedBar.setAttribute("rx", "3");
      closedBar.setAttribute("class", "yd-closed");
      svg.appendChild(closedBar);
      const num = document.createElementNS(NS, "text");
      num.setAttribute("x", String(x + bw / 2));
      num.setAttribute("y", String(y0 - totalH - 6));
      num.setAttribute("text-anchor", "middle");
      num.setAttribute("class", "yd-num");
      num.textContent = String(b.total);
      svg.appendChild(num);
    }
    const label = document.createElementNS(NS, "text");
    label.setAttribute("x", String(x + bw / 2));
    label.setAttribute("y", String(H - 8));
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("class", "yd-decade");
    label.textContent = `${String(b.from).slice(2)}s`;
    svg.appendChild(label);
  });
  // 30년 경계
  const limit = r.reportYear - OPEN_AFTER;
  const start = bands[0].from;
  const end = bands[n - 1].from + 10;
  if (limit >= start && limit < end) {
    const x = padL + ((limit - start) / (end - start)) * (W - padL * 2);
    const line = document.createElementNS(NS, "line");
    line.setAttribute("x1", String(x));
    line.setAttribute("x2", String(x));
    line.setAttribute("y1", String(padT - 6));
    line.setAttribute("y2", String(y0 + 4));
    line.setAttribute("class", "yd-limit");
    svg.appendChild(line);
    const tag = document.createElementNS(NS, "text");
    tag.setAttribute("x", String(x + 6));
    tag.setAttribute("y", String(padT + 2));
    tag.setAttribute("class", "yd-limit-label");
    tag.textContent = EN ? `${limit} · 30 yrs` : `${limit}년 · 30년 경계`;
    svg.appendChild(tag);
  }
  box.appendChild(svg);
  $("#years-note").textContent = t.yearsNote(n);
  $("#k-rows").textContent = NF.format(r.stats.rows);
  $("#k-closed").textContent = NF.format(r.stats.closed + r.stats.partial);
  $("#k-over30").textContent = NF.format(r.stats.over30);
  $("#k-due5").textContent = NF.format(r.stats.due5);
}

function reasonText(r) {
  if (r.status === "open") return "—";
  if (!r.reasonCode) return t.reasonNone;
  const short = RD[EN ? "en" : "ko"][r.reasonCode];
  return EN ? `§9(1)(${r.reasonCode}) ${short}` : `제9조제1항제${r.reasonCode}호 ${short}`;
}

function renderVerdicts(r) {
  const box = $("#vsum");
  box.innerHTML = "";
  const keys = ["all", "open-now", "review", "ask", "fix", "hold"];
  const totalBy = (k) => (k === "all" ? r.records.length : r.records.filter((x) => x.verdict === k).length);
  for (const k of keys) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "vchip";
    b.dataset.v = k;
    b.setAttribute("aria-pressed", String(vfilter === k));
    const label = k === "all" ? t.vfilter.all : t.verdict[k];
    b.innerHTML = `<b>${NF.format(totalBy(k))}</b><span></span>`;
    b.querySelector("span").textContent = label;
    b.addEventListener("click", () => {
      vfilter = k;
      $$("#vsum .vchip").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      renderTable(r);
    });
    box.appendChild(b);
  }
  renderTable(r);
}

function renderTable(r) {
  const tb = $("#record-table tbody");
  tb.innerHTML = "";
  const list = r.records.filter((x) => vfilter === "all" || x.verdict === vfilter);
  if (!list.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = t.tableEmpty;
    tr.appendChild(td);
    tb.appendChild(tr);
    return;
  }
  for (const rec of list) {
    const tr = document.createElement("tr");
    const id = document.createElement("th");
    id.scope = "row";
    id.className = "mono";
    id.textContent = rec.id || (EN ? `row ${rec.line}` : `${rec.line}행`);
    const title = document.createElement("td");
    title.textContent = rec.title || "—";
    const year = document.createElement("td");
    year.textContent = rec.year === null ? (rec.yearRaw || "—") : String(rec.year);
    const status = document.createElement("td");
    status.textContent = rec.statusRaw || "—";
    const reason = document.createElement("td");
    reason.textContent = reasonText(rec);
    const verdict = document.createElement("td");
    const chip = document.createElement("span");
    chip.className = "vc-chip";
    chip.dataset.k = rec.verdict;
    chip.textContent = verdictLabel(rec.verdict, EN ? "en" : "ko");
    verdict.appendChild(chip);
    tr.append(id, title, year, status, reason, verdict);
    tb.appendChild(tr);
  }
}

function lost(score, max) {
  return Math.round((max - score) * 10) / 10;
}

function renderFixes(r) {
  const box = $("#fix-cards");
  box.innerHTML = "";
  const ranked = SIGNALS.map((s) => ({ s, lost: lost(r.signals[s.key].score, s.max) })).sort((a, b) => b.lost - a.lost);
  const top = ranked.filter((x) => x.lost > 0.05).slice(0, 3);
  if (!top.length) {
    const p = document.createElement("p");
    p.className = "hint";
    p.textContent = t.fixEmpty;
    box.appendChild(p);
  }
  top.forEach(({ s, lost: v }, i) => {
    const card = document.createElement("article");
    card.className = "fixcard";
    const num = document.createElement("span");
    num.className = "fixcard__num";
    num.textContent = String(i + 1).padStart(2, "0");
    const h = document.createElement("h3");
    h.textContent = t.names[s.key];
    const lostEl = document.createElement("span");
    lostEl.className = "fixcard__lost";
    lostEl.textContent = t.fixLost(v);
    const ev = document.createElement("p");
    ev.className = "fixcard__ev";
    ev.textContent = t.ev[s.key](r.signals[s.key], r);
    const next = document.createElement("p");
    next.className = "fixcard__next";
    next.textContent = t.next[s.key];
    card.append(num, h, lostEl, ev, next);
    box.appendChild(card);
  });

  const ol = $("#fix-list");
  ol.innerHTML = "";
  for (const f of r.findings.slice(0, 12)) {
    const c = t.code[f.code] || { title: f.code, fix: () => "" };
    const li = document.createElement("li");
    li.textContent = `${c.title} — ${c.fix(f, r)}`;
    ol.appendChild(li);
  }
  $("#fix-note").textContent = t.fixNote(r.findings.length);
}

function renderReport(r) {
  const ol = $("#report-body");
  ol.innerHTML = "";
  for (const line of t.report(r)) {
    const li = document.createElement("li");
    li.textContent = line;
    ol.appendChild(li);
  }
}

function reportText() {
  if (!state || state.ok === false) return "";
  return t.report(state).map((l, i) => `${i + 1}. ${l}`).join("\n");
}

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function copyText(text, statusEl) {
  try {
    await navigator.clipboard.writeText(text);
    statusEl.textContent = t.copied;
  } catch (e) {
    statusEl.textContent = t.copyFail;
  }
}

function wire() {
  $("#run-btn").addEventListener("click", run);
  $("#clear-btn").addEventListener("click", () => {
    $("#doc-text").value = "";
    state = null;
    renderEmpty();
    $("#doc-text").focus();
  });
  $("#sample-busy").addEventListener("click", () => useSample("busy"));
  $("#sample-busy-2").addEventListener("click", () => useSample("busy"));
  $("#sample-clean").addEventListener("click", () => useSample("clean"));
  $("#year-input").addEventListener("change", run);

  $("#file-input").addEventListener("change", async (e) => {
    const file = (e.target.files || [])[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      $("#input-status").textContent = t.fileBig;
      return;
    }
    try {
      $("#doc-text").value = await file.text();
      $("#input-status").textContent = t.fileOk(1);
      run();
    } catch (err) {
      $("#input-status").textContent = t.fileError;
    }
  });

  $$(".seg").forEach((b) => {
    b.addEventListener("click", () => {
      filter = b.dataset.sev;
      $$(".seg").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      if (state && state.ok !== false) renderFindings(state);
    });
  });

  $("#copy-report").addEventListener("click", () => copyText(reportText(), $("#report-status")));
  $("#export-md").addEventListener("click", () => {
    if (!state || state.ok === false) return;
    const md = `# ${EN ? "Disclosure review note" : "공개 재분류 심사 조서"}\n\n` + t.report(state).map((l) => `- ${l}`).join("\n") + "\n";
    download("unseal-review.md", md, "text/markdown;charset=utf-8");
    $("#report-status").textContent = t.savedMd;
  });
  $("#export-csv").addEventListener("click", () => {
    if (!state || state.ok === false) return;
    download("unseal-records.csv", toCsv(state, EN ? "en" : "ko"), "text/csv;charset=utf-8");
    $("#report-status").textContent = t.savedCsv;
  });
  $("#print-report").addEventListener("click", () => window.print());
}

wire();
useSample("busy");
