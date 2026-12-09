/*!
 * i18n.template.js v2.1 — KO/EN bilingual overlay, zero network requests.
 *
 *   <script src="./i18n.js" data-base="ko" data-slot=".topbar__inner" data-theme="light" defer></script>
 *
 * Language resolution, highest priority first:
 *   1. URL            ?lang=ko | ?lang=en      (explicit; remembered for this browser)
 *   2. localStorage   i18n-lang                (the visitor pressed KO | EN)
 *   3. automatic      timezone Asia/Seoul or navigator.language "ko*" → ko, else en
 * Search/preview bots are left on the base language so the Korean original stays indexed.
 *
 * The KO/EN control sits in the header (data-slot); on ≤640px, or inside a header that
 * has backdrop-filter/transform, it moves to <body> as a fixed 44×44 pill (a fixed child
 * of a filtered element would be positioned by that element, not the viewport).
 * <html lang> and data-lang are set synchronously so hub-nav.js (which watches them)
 * follows without extra wiring.
 *
 * Dictionary keys are Korean strings exactly as rendered; values are the English edition.
 * Inline markup (<em>, <b>, <a>) is allowed in values.
 */
(function () {
  'use strict';

  var DICT = {
"01 — 대장": "01 — Register",
"02 — 점수": "02 — Score",
"03 — 연도": "03 — Years",
"04 — 판정": "04 — Verdicts",
"05 — 할 일": "05 — To do",
"06 — 조서": "06 — Note",
"07 — 규칙": "07 — Rules",
"1건": "1 record",
"23건 · 발견 12": "23 records · 12 findings",
"30년": "30 yrs",
"30년 경계": "30-year line",
"30년 경과": "Past 30 years",
"30년 지난 비공개": "Closed past 30 years",
"30년이 지난 비공개 기록물,": "Closed records past thirty years,",
"5건": "5 records",
"5년": "5 yrs",
"5년 도래": "Five-year review due",
"5년 주기 도래": "Five-year review due",
"7건": "7 records",
"CSV 저장": "Save CSV",
"GitHub 저장소": "GitHub repository",
"MIT 라이선스": "MIT licence",
"Markdown 저장": "Save Markdown",
"Unseal 홈": "Unseal home",
"© 2026 송창기 · MIT License · 개인정보 처리 없음(no server)": "© 2026 Song Chang-gi · MIT License · no personal data processed (no server)",
"가로축은 생산연도 10년 단위입니다. 진한 부분이 비공개·부분공개, 옅은 부분이 공개입니다. 세로 경계선은 이번 심사 기준연도에서 30년을 뺀 해 — 이 선보다 왼쪽의 비공개 기록은 공개가 원칙입니다.": "The horizontal axis is the production year in decades. The dark part is closed or partial, the light part is open. The vertical line is the base year minus thirty — closed records to its left are open in principle.",
"값": "Value",
"개인": "Personal",
"공개": "Open",
"공개 원칙": "Open in principle",
"공개 재분류 심사": "Disclosure review",
"공개여부": "Access",
"관리번호": "Identifier",
"관리번호,제목,생산기관,생산연도,공개여부,비공개사유,근거,최근재분류,민감정보": "id,title,agency,year,status,reason,basis,last_review,sensitive",
"관리번호·생산연도·공개여부 세 열이면 시작합니다. 비공개 사유·근거·최근 재분류 연도·민감정보 태그가 있으면 함께 읽습니다. 쉼표와 탭을 모두 받고, 엑셀에서 복사한 표를 그대로 붙여넣어도 됩니다. 대장은 저장되지도 전송되지도 않습니다.": "Three columns — identifier, production year and access — are enough to start. Exception, legal basis, last review year and sensitivity tags are read when present. Commas and tabs both work, and a table copied from a spreadsheet can be pasted as is. The register is neither stored nor sent.",
"규칙": "Rules",
"근거": "Basis",
"기록": "Records",
"기록마다 열까, 더 둘까": "Open each one, or keep it closed?",
"기록물 대장": "Records register",
"기록물 대장을 그대로 넣으면 생산연도 종료 후 30년이 지난 기록, 5년 주기 재분류가 도래한 기록, 비공개 사유나 근거가 비어 있는 기록, 개인정보라서 재분류를 미뤄 둔 기록, 공개 전에 생산기관 의견을 들어야 하는 기록을 행 번호와 함께 찾습니다. 점수보다 먼저, 심의회에 올릴 기록과 근거를 남깁니다.": "Paste the register and it finds records produced more than thirty years ago, records whose five-year review is due, closed records with no exception or legal basis, records held back as personal data, and records that need the producing agency's opinion before opening — each with its row number. Before the score, it leaves the records and grounds to bring to the committee.",
"기록물 대장을 그대로 넣으세요": "Paste the records register as it is",
"기록물의 내용, 실제 개인정보 포함 여부, 기관이 정한 비공개 상한기간(제36조), 연장 심의 결과는 읽지 않습니다. 그래서 이 도구의 판정은 공개·부분공개·비공개를 확정하지 않습니다. 심의회에 올릴 기록과 확인할 근거만 고릅니다. 점수는 법령 위반의 판정이 아닙니다.": "It does not read the contents of a record, whether personal data is actually inside, the agency's maximum closure period (art. 36) or the result of an extension review. Its verdicts therefore do not settle open, partial or closed: they pick the records and grounds to check. The score is not a finding that the law was broken.",
"기록이 5건보다 적으면 점수를 40 이하로 제한합니다. 생산연도를 읽지 못한 기록은 판단을 보류하고 목록에 남깁니다. 사유 코드를 읽지 못하면 제9조제1항제6호처럼 호수로 적어 주세요. 이 도구는 2026-12-09의 법령 원문을 기준으로 하며, 개정이 있으면 조항이 달라질 수 있습니다.": "With fewer than five records the score is capped at 40. Records whose production year cannot be read are put on hold and listed. If an exception code is not recognised, write it as art. 9(1)(6). The tool follows the statute as of 2026-12-09; amendments may change the articles.",
"남은 확인 목록": "Remaining checks",
"낮음": "Low",
"내 대장 넣기": "Paste my register",
"높음": "High",
"대장": "Register",
"대장 넣기로 바로 가기": "Skip to the register",
"대장 파일 고르기": "Choose a register file",
"대장은 남지 않는다": "Nothing is kept",
"대장은 브라우저 안에서만 읽고, 심사가 끝나면 아무것도 저장하지 않습니다. 내려받는 조서·CSV는 사용자가 직접 저장할 때만 만들어집니다. 표본은 모두 가상 기관(한빛시)의 가상 기록물입니다.": "The register is read inside the browser and nothing is stored when the review ends. The note and CSV are created only when you save them. Every sample belongs to a fictional agency, Hanbit City.",
"대장의 표시만 읽는다": "Only the register is read",
"만든 사람": "Made by",
"머리글": "Header",
"무엇을 먼저 열어 볼까": "What to open first",
"무엇을 세고, 무엇은 세지 않는가": "What it counts, and what it does not",
"문장 복사": "Copy the note",
"문장마다 그 숫자가 나온 조건(기준연도·기록 수·법령 조항)을 함께 적습니다. 이 조서는 공개 여부를 확정하지 않고, 심의회에 올릴 자리와 근거만 남깁니다.": "Every sentence carries the conditions behind its number — base year, record count, article. The note does not settle access; it leaves the places and grounds to bring to the committee.",
"바닥글 링크": "Footer links",
"바로 심사하기": "Review the sample",
"발견한 것": "What it found",
"버전 v1.0.0 · 외부 CDN 0 · 정적 페이지": "Version v1.0.0 · no external CDN · static page",
"법이 정한 두 개의 시계": "Two clocks set by statute",
"보통": "Medium",
"부분공개": "Partial",
"붙여넣은 대장은 보내지 않고 이 화면에서만 셉니다. 비공개 사유는 호수로 적거나 이름으로 적어도 읽습니다.": "A pasted register is counted on this screen and not sent. An exception may be written by paragraph number or by name.",
"비공개": "Closed",
"비공개 기록물 대장에서 공개로 돌릴 때가 된 기록을 찾아 행 번호와 근거를 붙이고, 심의회에 올릴 조서를 만드는 정적 페이지입니다. 대장을 고치거나 어디로 보내지 않습니다.": "A static page that finds records in a closed-records register that are due to open, attaches row numbers and grounds, and writes the note for the review committee. It neither edits nor sends the register.",
"비공개 기록물은 생산연도 종료 후 30년이 지나면 공개가 원칙이고(공공기록물법 제35조③), 비공개로 재분류한 기록은 그 다음 연도부터 5년마다 다시 분류합니다(같은 조 ②). 개인정보(정보공개법 제9조제1항제6호) 사유만은 30년까지 재분류를 생략할 수 있습니다(같은 조 ② 단서). 통일·외교·안보·수사·정보 분야를 공개할 때는 생산기관의 의견을 먼저 듣습니다(같은 조 ⑤).": "A closed record is open in principle thirty years after the year of production (Public Records Act art. 35(3)), and a record reclassified as closed is reviewed again every five years from the following year (art. 35(2)). Only the personal-data exception (Information Disclosure Act art. 9(1)(6)) may skip review until thirty years (art. 35(2) proviso). Records in unification, foreign affairs, security, investigation or intelligence are opened after hearing the producing agency (art. 35(5)).",
"비공개 사유": "Exception",
"비공개·부분": "Closed / partial",
"비공개·부분공개": "Closed or partial",
"비우기": "Clear",
"사용 안내": "How to use",
"사유": "Exception",
"사유·근거 없음": "No exception or basis",
"생산연도": "Production year",
"생산연도 분포": "Records by production year",
"숫자에 근거를 붙여": "Give every number its ground",
"신호": "Signals",
"심각도 필터": "Severity filter",
"심사 기준연도": "Base year",
"심사 점수": "Review score",
"심사하기": "Review",
"어느 시대의 기록이 아직 닫혀 있나": "Which decades are still closed?",
"여덟 신호": "Eight signals",
"연도": "Years",
"열 준비가 되었나": "ready to open?",
"이 도구는 브라우저에서 대장을 셉니다. JavaScript를 켜 주세요.": "This tool counts the register in your browser. Please turn on JavaScript.",
"이번 심의회에 올릴 세 가지": "Three things for the next committee",
"인쇄 · PDF": "Print / PDF",
"재분류 주기": "Review cycle",
"전송": "Sent",
"전체": "All",
"점수": "Score",
"점수는 여덟 신호의 합입니다. 점수와 별도로, 이 도구가 판단하지 못한 것(기록물의 실제 내용, 기관의 비공개 상한기간, 연장 심의 결과)을 항상 함께 적습니다.": "The score is the sum of eight signals. Alongside it, the page always states what the tool cannot judge: the record's contents, the agency's maximum closure period and any extension decision.",
"점수를 가장 많이 잃은 신호부터 정합니다. 확인이 끝나면 그 자리에 무엇을 적을지 함께 남깁니다.": "The signals that lost the most points come first. Each one leaves what to write down once the check is done.",
"정합": "Match",
"제목": "Title",
"조서": "Note",
"주요 섹션": "Main sections",
"태그": "Tags",
"판정": "Verdict",
"판정 규칙": "Review rules",
"판정 분포": "Verdict mix",
"판정 필터": "Verdict filter",
"판정은 제안입니다. 사유 코드는 정보공개법 제9조제1항 각 호를 따랐고, 30년·5년은 공공기록물법 제35조가 정한 값입니다. 내용을 읽지 않고 대장의 표시만으로 내린 판정이므로, 심의회 상정 전에 원문을 확인하세요.": "Verdicts are proposals. Exception codes follow Information Disclosure Act art. 9(1); the thirty and five years come from Public Records Act art. 35. They rest on the register's marks, not on the text of the records, so read the originals before the committee.",
"표본 · 한빛시 기록원 2026": "Sample · Hanbit City Archives 2026",
"표본 — 손볼 곳이 많은 대장": "Sample — a register that needs work",
"표본 — 정리된 대장": "Sample — a tidy register",
"표본 대장 심사 요약": "Sample register review summary",
"할 일": "To do",
"확인할 자리": "Places to check",
"확인할 자리 12곳": "12 places to check"
};
  var RULES = [];
  var TITLE_EN = "Unseal — are the closed records past 30 years ready to open?";
  var META_EN = {"og:locale": "en_US", "og:title": "Are the closed records past 30 years ready to open?", "description": "Paste a records register to find records past 30 years, five-year reviews that are due, missing exceptions or legal basis, personal-data exceptions and agencies to consult — with row numbers, per-record verdicts and a review note. The register never leaves your browser."};
  var SITE_CSS = "";

  var KO = /[\uac00-\ud7af]/;
  var KO_G = /[\uac00-\ud7af]/g;
  var LS_KEY = 'i18n-lang';
  var BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|pinterest|kakaotalk|telegrambot|whatsapp|discordbot/i;

  var script = document.currentScript || document.querySelector('script[src*="i18n.js"]');
  var ds = (script && script.dataset) || {};
  var slotSel = ds.slot || '';
  var baseLang = (ds.base || 'ko').toLowerCase().slice(0, 2) === 'en' ? 'en' : 'ko';
  if (ds.key) LS_KEY = ds.key;

  var params = null;
  try { params = new URLSearchParams(location.search); } catch (e) { params = null; }

  function paramLang() {
    try {
      var v = String((params && params.get('lang')) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }

  function storedLang() {
    try {
      var v = String(localStorage.getItem(LS_KEY) || '').toLowerCase();
      return v === 'en' || v === 'ko' ? v : '';
    } catch (e) { return ''; }
  }

  function remember(lang) {
    try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* private mode */ }
  }

  function autoLang() {
    try {
      if (BOT.test(navigator.userAgent || '')) return baseLang;
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
      var nav = String(navigator.language || navigator.userLanguage || '').toLowerCase();
      if (tz === 'Asia/Seoul' || nav.indexOf('ko') === 0) return 'ko';
      return 'en';
    } catch (e) { return baseLang; }
  }

  var qLang = paramLang();
  var lang, source;
  if (qLang) {
    lang = qLang;
    source = 'url';
    remember(lang);          // a shared ?lang=en link keeps its language on later pages
  } else {
    var s = storedLang();
    if (s) { lang = s; source = 'stored'; }
    else { lang = autoLang(); source = 'auto'; }
  }
  var isEN = lang === 'en';

  /* 계열 내비(hub-nav.js)가 실행 순서와 무관하게 같은 언어를 보도록 즉시 동기화한다. */
  try {
    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('data-i18n-source', source);
  } catch (e) { /* noop */ }

  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function lookup(s) {
    var k = norm(s);
    if (!k || !KO.test(k)) return null;
    return Object.prototype.hasOwnProperty.call(DICT, k) ? DICT[k] : null;
  }

  /* Dynamic strings (counts, dates, numbers) — an ordered rule list per site. */
  /* 억원 → KRW with a readable magnitude (437억원 → KRW 43.7bn, 74,000억원 → KRW 7.4tn). */
  function eok(n) {
    if (!isFinite(n)) return null;
    var v, u;
    if (n >= 10000) { v = n / 10000; u = 'tn'; }
    else if (n >= 10) { v = n / 10; u = 'bn'; }
    else { v = n * 100; u = 'm'; }
    var d = v >= 100 ? 0 : 1;
    return 'KRW ' + v.toFixed(d).replace(/\.0$/, '') + u;
  }

  function ruleify(s) {
    if (!KO.test(s)) return null;
    var out = s;
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i], fmt = r[3] || '';
      try {
        if (fmt === 'eok') {
          out = out.replace(new RegExp(r[0], r[1] || 'g'), function (m, g1) {
            var t = eok(parseFloat(String(g1).replace(/,/g, '')));
            return t == null ? m : t;
          });
        } else {
          out = out.replace(new RegExp(r[0], r[1] || 'g'), r[2]);
        }
      } catch (e) { /* noop */ }
    }
    /* Accept a partial rule pass when most of the Korean is gone — the echo of a
       user's own query (?q=진료기록부) legitimately stays in Korean. */
    if (out === s) return null;
    var before = (s.match(KO_G) || []).length, after = (out.match(KO_G) || []).length;
    return !after || after <= before * 0.4 ? out : null;
  }

  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description'];

  function applyAttrs(root) {
    var els = root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[aria-description]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], tag = (el.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style') continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var a = ATTRS[j], v = el.getAttribute(a);
        if (!v || !KO.test(v)) continue;
        var t = lookup(v) || ruleify(v);
        if (t != null) el.setAttribute(a, t);
      }
    }
  }

  /* A text node inside <pre>/<code> can hold several lines; translate line by line so the
     terminal layout and its indentation survive. */
  function applyLines(n) {
    var raw = n.nodeValue;
    if (raw.indexOf('\n') < 0) return null;
    var lines = raw.split('\n'), hit = false;
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!m || !KO.test(m[2])) continue;
      var t = lookup(m[2]) || ruleify(m[2]);
      if (t != null) { lines[i] = m[1] + t + m[3]; hit = true; }
    }
    return hit ? lines.join('\n') : null;
  }

  function applyTextNodes(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var jobs = [], n, t, r;
    while ((n = walker.nextNode())) {
      if (!n.nodeValue || !KO.test(n.nodeValue)) continue;
      var parent = (n.parentNode && n.parentNode.nodeName || '').toLowerCase();
      if (parent === 'script' || parent === 'style') continue;   /* JS/CSS 문자열은 건드리지 않는다 */
      t = lookup(n.nodeValue);
      if (t != null) { jobs.push([n, t, 1]); continue; }
      var pl = applyLines(n);
      if (pl != null) { jobs.push([n, pl, 0]); continue; }
      r = ruleify(n.nodeValue);
      if (r != null) jobs.push([n, r, 0]);
    }
    for (var i = 0; i < jobs.length; i++) {
      if (!jobs[i][2]) { jobs[i][0].nodeValue = jobs[i][1]; continue; }
      var raw = jobs[i][0].nodeValue;
      var lead = (raw.match(/^\s*/) || [''])[0];
      var trail = (raw.match(/\s*$/) || [''])[0];
      jobs[i][0].nodeValue = lead + jobs[i][1] + trail;
    }
  }

  /* Block pass: a sentence split by inline markup (<b>, <br>, <em>) is matched whole.
     Only an element that holds Korean in its *own* text nodes qualifies — a decorative
     container (<div class="ph"><span class="dots">…</span><b>실측 규모</b></div>) whose
     Korean sits inside styled children keeps its structure; the child is translated by
     the text-node pass instead. Interactive or media descendants are never replaced
     unless the EN edition carries its own <a>/<button> markup. */
  var BLOCK_SEL = 'h1,h2,h3,h4,h5,h6,p,li,td,th,summary,figcaption,dt,dd,blockquote,caption,label,div,strong,em,b,small';
  var GUARD = 'a,button,input,select,textarea,img,svg,video,iframe,audio,[role="button"],[onclick]';

  function ownText(el) {
    var s = '';
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) s += n.nodeValue;
    }
    return s;
  }

  function applyBlocks(root) {
    var els = root.querySelectorAll(BLOCK_SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.children.length) continue;
      if (!KO.test(ownText(el))) continue;
      if (!KO.test(el.textContent)) continue;
      var t = lookup(el.innerText) || lookup(el.textContent);
      if (t == null) continue;
      if (el.querySelector(GUARD) && t.indexOf('<a ') === -1 && t.indexOf('<button') === -1) continue;
      el.innerHTML = t;
    }
  }

  function setMeta() {
    if (!isEN) return;
    if (TITLE_EN && document.title !== TITLE_EN) document.title = TITLE_EN;
    for (var k in META_EN) {
      if (!Object.prototype.hasOwnProperty.call(META_EN, k)) continue;
      var el = document.querySelector('meta[name="' + k + '"],meta[property="' + k + '"]');
      if (el) el.setAttribute('content', META_EN[k]);
    }
  }

  var applying = false;
  function applyAll() {
    if (applying) return;
    applying = true;
    try {
      if (document.body) {
        applyBlocks(document.body);
        applyTextNodes(document.body);
        applyAttrs(document.body);
      }
      setMeta();
    } finally { applying = false; }
  }

  /* ── KO/EN control — header slot, fixed pill as fallback ─────────────────── */
  var CSS = '' +
    '.ls{--ls-line:rgba(127,127,127,.42);--ls-hover:rgba(127,127,127,.14);--ls-on:rgba(127,127,127,.20);' +
    '--ls-ink:#0f172a;color:var(--ls-ink);' +
    'display:inline-flex;align-items:center;gap:0;flex:0 0 auto;padding:2px;border:1px solid var(--ls-line);' +
    'border-radius:999px;font:800 12px/1 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;' +
    'letter-spacing:.04em;vertical-align:middle}' +
    '.ls[data-ink="light"]{--ls-ink:#f5f7fa;--ls-line:rgba(255,255,255,.46);--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24)}' +
    '.ls a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;padding:0 10px;' +
    'border-radius:999px;color:var(--ls-ink);text-decoration:none;transition:background-color .18s,color .18s}' +
    '.ls a:hover{background:var(--ls-hover)}' +
    '.ls a:focus-visible{outline:2px solid currentColor;outline-offset:2px}' +
    '.ls a[aria-current="true"]{background:var(--ls-on);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:2px}' +
    '.ls-sep{width:1px;height:14px;background:var(--ls-line)}' +
    '.ls .ls-d{display:contents}' +
    '.ls .ls-m{display:none}' +
    '@media (max-width:640px){.ls .ls-d{display:none}.ls .ls-m{display:inline-flex}}' +
    /* 떠 있는 필: backdrop-filter/transform 이 걸린 헤더 안에서는 position:fixed 의 기준이
       그 헤더가 되므로 body 로 옮겨 단다. 어두운 판 위에서도 4.5:1 이 넘는 밝은 잉크. */
    '.ls[data-placed="float"]{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;' +
    '--ls-ink:#f8fafc;--ls-line:rgba(255,255,255,.46);--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24);' +
    'background:rgba(18,22,30,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);' +
    'box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '.ls[data-placed="float"] a{min-width:44px;min-height:44px}' +
    '#ls-fixed{position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;' +
    'background:rgba(18,22,30,.92);color:#f8fafc;--ls-ink:#f8fafc;--ls-line:rgba(255,255,255,.46);' +
    '--ls-hover:rgba(255,255,255,.16);--ls-on:rgba(255,255,255,.24);' +
    '-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '#ls-fixed a{min-width:44px;min-height:44px}' +
    '#ls-fixed[data-inv="1"]{background:rgba(255,255,255,.94);color:#0f172a;--ls-ink:#0f172a;' +
    '--ls-line:rgba(15,23,42,.20);--ls-hover:rgba(15,23,42,.06);--ls-on:rgba(15,23,42,.12)}' +
    '@media print{.ls,#ls-fixed{display:none}}';

  function hrefFor(target) {
    var u;
    try { u = new URL(location.href); } catch (e) {
      return target === 'en' ? '?lang=en' : '?lang=ko';
    }
    u.searchParams.set('lang', target);   /* KO 쪽도 lang=ko 로 못 박아 공유·재방문에 같은 언어가 뜨게 */
    return u.pathname + (u.search || '') + u.hash;
  }

  function esc(s) { return String(s).replace(/"/g, '%22').replace(/</g, '%3C'); }

  function buildSwitch() {
    if (document.getElementById('ls-fixed') || document.querySelector('.ls')) return;
    var st = document.createElement('style');
    st.textContent = CSS + SITE_CSS;
    document.head.appendChild(st);

    var box = document.createElement('div');
    box.className = 'ls';
    box.setAttribute('data-ink', ds.ink || 'dark');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', isEN ? 'Language' : 'Language / 언어');
    box.innerHTML =
      '<span class="ls-d">' +
      '<a href="' + esc(hrefFor('ko')) + '" lang="ko" hreflang="ko" data-set="ko"' + (isEN ? '' : ' aria-current="true"') + '>KO</a>' +
      '<span class="ls-sep" aria-hidden="true"></span>' +
      '<a href="' + esc(hrefFor('en')) + '" lang="en" hreflang="en" data-set="en"' + (isEN ? ' aria-current="true"' : '') + '>EN</a>' +
      '</span>' +
      '<a class="ls-m" href="' + esc(hrefFor(isEN ? 'ko' : 'en')) + '" lang="' + (isEN ? 'ko' : 'en') + '"' +
      ' data-set="' + (isEN ? 'ko' : 'en') + '" hreflang="' + (isEN ? 'ko' : 'en') + '"' +
      ' aria-label="' + (isEN ? 'View in Korean' : 'View in English') + '">' +
      (isEN ? 'KO' : 'EN') + '</a>';

    /* 토글 클릭 = 수동 선택 → localStorage 에 남겨 다음 페이지·재방문에도 유지. */
    box.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target;
      while (a && a !== box && !(a.getAttribute && a.getAttribute('data-set'))) a = a.parentNode;
      if (a && a !== box) remember(a.getAttribute('data-set'));
    });

    var host = null;
    if (slotSel) {
      try { host = document.querySelector(slotSel); } catch (e) { host = null; }
    }

    function narrow() {
      try { return window.matchMedia('(max-width:640px)').matches; } catch (e) { return false; }
    }
    /* 헤더에 backdrop-filter 가 있으면 fixed 자식이 뷰포트가 아니라 그 헤더 기준으로
       놓인다 → body 로 옮긴다(transform 은 애니메이션 중인 헤더까지 끌어내지 않도록 보지 않는다). */
    function filtered(el) {
      try {
        var cs = window.getComputedStyle(el);
        var v = cs.backdropFilter || cs.webkitBackdropFilter || '';
        return !!v && v !== 'none';
      } catch (e) { return false; }
    }
    function place() {
      if (!host) {
        box.id = 'ls-fixed';
        box.setAttribute('data-placed', 'float');
        if (box.parentNode !== document.body) document.body.appendChild(box);
        return;
      }
      var float = narrow() || filtered(host);
      var target = float ? document.body : host;
      if (box.parentNode !== target) target.appendChild(box);
      box.setAttribute('data-placed', float ? 'float' : 'header');
    }
    place();
    if (window.matchMedia) {
      try {
        var mq = window.matchMedia('(max-width:640px)');
        if (mq.addEventListener) mq.addEventListener('change', place);
        else if (mq.addListener) mq.addListener(place);
      } catch (e) { /* noop */ }
    }
    window.addEventListener('resize', place, { passive: true });
  }

  function start() {
    if (isEN) applyAll();
    buildSwitch();
    if (!isEN) return;
    // dynamic content (React views, hub-nav, tab panels) — re-apply as it appears
    var pending = false;
    var obs = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; applyAll(); }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function boot() {
    var delay = Number(ds.delay || 0);
    if (ds.when === 'load') setTimeout(start, delay || 150);
    else start();
  }
  if (document.readyState === 'complete') boot();
  else if (ds.when === 'load') window.addEventListener('load', boot);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
