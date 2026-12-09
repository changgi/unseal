import { describe, it, expect } from "vitest";
import {
  analyze, parseTable, parseReason, parseSensitive, parseStatus, parseYear,
  gradeOf, toCsv, verdictLabel, SIGNALS, REASONS, REPORT_YEAR, OPEN_AFTER, RECLASS_CYCLE,
} from "../assets/unseal.js";
import { SAMPLE_BUSY_KO, SAMPLE_CLEAN_KO, SAMPLE_BUSY_EN, SAMPLE_CLEAN_EN, sample } from "../data/samples.js";

const codes = (r) => r.findings.map((f) => f.code);
const head = "관리번호,제목,생산기관,생산연도,공개여부,비공개사유,근거,최근재분류,민감정보";

describe("대장 읽기", () => {
  it("쉼표 머리글을 읽는다", () => {
    const p = parseTable(`${head}\nR-1,철,한빛시,1990,비공개,제2호,정보공개법 제9조,2020,`);
    expect(p.ok).toBe(true);
    expect(p.rows.length).toBe(1);
    expect(p.cols.year).toBe(3);
    expect(p.cols.status).toBe(4);
  });

  it("탭 머리글을 읽는다", () => {
    const p = parseTable("id\ttitle\tagency\tyear\tstatus\nR-1\tfile\tHanbit\t1990\tClosed");
    expect(p.ok).toBe(true);
    expect(p.rows.length).toBe(1);
  });

  it("영문 머리글을 읽는다", () => {
    const p = parseTable("id,title,agency,year,status,reason,basis,last_review,sensitive\nR-1,t,a,1990,Closed,Exception 2,Act art. 9(1)(2),2020,");
    expect(p.ok).toBe(true);
    expect(p.cols.reason).toBe(5);
    expect(p.cols.lastReview).toBe(7);
  });

  it("연도·공개여부 열이 없으면 header 오류", () => {
    expect(parseTable("a,b,c\n1,2,3").error).toBe("header");
  });

  it("빈 입력은 empty 오류", () => {
    expect(parseTable("").error).toBe("empty");
  });

  it("따옴표 안의 쉼표를 지킨다", () => {
    const p = parseTable(`${head}\nR-1,"철, 부속 도면",한빛시,1990,비공개,제2호,정보공개법,2020,`);
    expect(p.rows[0][1]).toBe("철, 부속 도면");
  });

  it("BOM 과 CRLF 를 걷어낸다", () => {
    const p = parseTable("\uFEFF" + head + "\r\nR-1,철,한빛시,1990,비공개,제2호,정보공개법,2020,\r\n");
    expect(p.ok).toBe(true);
    expect(p.header[0]).toBe("관리번호");
  });
});

describe("값 해석", () => {
  it("공개여부 세 가지", () => {
    expect(parseStatus("비공개")).toBe("closed");
    expect(parseStatus("부분공개")).toBe("partial");
    expect(parseStatus("공개")).toBe("open");
    expect(parseStatus("Closed")).toBe("closed");
    expect(parseStatus("Partial")).toBe("partial");
    expect(parseStatus("??")).toBe("unknown");
  });

  it("사유를 호수와 이름으로 읽는다", () => {
    expect(parseReason("제6호")).toBe(6);
    expect(parseReason("6호")).toBe(6);
    expect(parseReason("정보공개법 제9조제1항제4호")).toBe(4);
    expect(parseReason("개인정보")).toBe(6);
    expect(parseReason("수사 기록")).toBe(4);
    expect(parseReason("영업비밀")).toBe(7);
    expect(parseReason("Exception 5")).toBe(5);
    expect(parseReason("Information Disclosure Act art. 9(1)(7)")).toBe(7);
    expect(parseReason("")).toBe(null);
    expect(parseReason("해당없음")).toBe(null);
    expect(parseReason("기타 사정")).toBe(null);
  });

  it("민감정보 태그를 사유 코드로 옮긴다", () => {
    const s = parseSensitive("개인정보, 외교");
    expect(s.has(6)).toBe(true);
    expect(s.has(2)).toBe(true);
    expect(parseSensitive("personal, security").has(2)).toBe(true);
    expect(parseSensitive("").size).toBe(0);
  });

  it("개인정보는 사유 6호로만 읽고 2호로 새지 않는다", () => {
    const s = parseSensitive("개인정보");
    expect(s.has(6)).toBe(true);
    expect(s.has(2)).toBe(false);
  });

  it("생산연도를 읽고 잘못된 값은 null", () => {
    expect(parseYear("1996")).toBe(1996);
    expect(parseYear("1996년")).toBe(1996);
    expect(parseYear("")).toBe(null);
    expect(parseYear("미상")).toBe(null);
  });

  it("등급 경계", () => {
    expect(gradeOf(100)).toBe("A+");
    expect(gradeOf(97)).toBe("A+");
    expect(gradeOf(96.9)).toBe("A");
    expect(gradeOf(93)).toBe("A");
    expect(gradeOf(85)).toBe("B");
    expect(gradeOf(75)).toBe("C");
    expect(gradeOf(60)).toBe("D");
    expect(gradeOf(59.9)).toBe("F");
  });
});

describe("30년·5년 규칙", () => {
  const one = (row, year = 2026) => analyze(head + "\n" + row, { year });

  it("30년이 지난 비공개는 over30 이고 공개 전환 제안", () => {
    const r = one("R-1,철,한빛시,1990,비공개,제2호,정보공개법 제9조,2020,");
    expect(codes(r)).toContain("over30");
    expect(r.records[0].verdict).toBe("ask"); // 제2호는 생산기관 의견청취 대상
    expect(r.stats.over30).toBe(1);
  });

  it("30년 경계 바로 위(1997년)는 over30 이 아니다", () => {
    const r = one("R-1,철,한빛시,1997,비공개,제5호,정보공개법 제9조제1항제5호,2023,");
    expect(codes(r)).not.toContain("over30");
    expect(r.records[0].verdict).toBe("hold");
  });

  it("마지막 재분류가 5년 전이면 due5", () => {
    const r = one("R-1,철,한빛시,2010,비공개,제5호,정보공개법 제9조제1항제5호,2021,");
    expect(codes(r)).toContain("due5");
    expect(r.records[0].verdict).toBe("review");
  });

  it("개인정보 사유는 30년 전까지 5년 주기를 면제한다", () => {
    const r = one("R-1,철,한빛시,2000,비공개,제6호,정보공개법 제9조제1항제6호,2015,개인정보");
    expect(codes(r)).not.toContain("due5");
    expect(r.records[0].verdict).toBe("hold");
    expect(r.score).toBe(100);
  });

  it("개인정보라도 30년이 지나면 공개 검토", () => {
    const r = one("R-1,철,한빛시,1990,비공개,제6호,정보공개법 제9조제1항제6호,2015,개인정보");
    expect(codes(r)).toContain("personalOld");
    expect(r.records[0].verdict).toBe("open-now");
  });

  it("기준연도를 바꾸면 30년 경계가 따라 움직인다", () => {
    const r = one("R-1,철,한빛시,1995,비공개,제5호,정보공개법 제9조제1항제5호,2015,", 2020);
    expect(codes(r)).not.toContain("over30");
    expect(r.records[0].verdict).toBe("review");
  });
});

describe("표시 정합과 대장 빈칸", () => {
  const run = (body) => analyze(head + "\n" + body);

  it("사유가 없으면 noReason", () => {
    const r = run("R-1,철,한빛시,2010,비공개,,정보공개법,2024,");
    expect(codes(r)).toContain("noReason");
    expect(r.records[0].verdict).toBe("fix");
  });

  it("근거가 '내부 지침'뿐이면 weakBasis", () => {
    const r = run("R-1,철,한빛시,2010,비공개,제5호,내부 지침,2024,");
    expect(codes(r)).toContain("weakBasis");
  });

  it("공개인데 사유가 남아 있으면 openWithReason", () => {
    const r = run("R-1,철,한빛시,2010,공개,제5호,정보공개법 제9조,2024,");
    expect(codes(r)).toContain("openWithReason");
    expect(r.records[0].verdict).toBe("fix");
  });

  it("미래 재분류 연도를 잡는다", () => {
    expect(codes(run("R-1,철,한빛시,2010,비공개,제5호,정보공개법 제9조,2030,"))).toContain("badReview");
  });

  it("미래 생산연도는 판단 보류", () => {
    const r = run("R-1,철,한빛시,2030,비공개,제5호,정보공개법 제9조,2024,");
    expect(codes(r)).toContain("badYear");
    expect(r.records[0].verdict).toBe("unknown");
  });

  it("같은 관리번호를 두 번 잡는다", () => {
    const r = run("R-1,철,한빛시,2010,비공개,제5호,정보공개법 제9조,2024,\nR-1,철 사본,한빛시,2010,비공개,제5호,정보공개법 제9조,2024,");
    expect(codes(r)).toContain("dupId");
  });

  it("민감 태그가 개인정보인데 사유가 5호면 tagMismatch", () => {
    expect(codes(run("R-1,철,한빛시,2010,비공개,제5호,정보공개법 제9조,2024,개인정보"))).toContain("tagMismatch");
  });

  it("빈 행은 unreadable 로 남는다", () => {
    const r = run("R-1,철,한빛시,2010,비공개,제5호,정보공개법 제9조,2024,\n,,,,,,,,");
    expect(r.stats.unreadable).toBe(1);
    expect(codes(r)).toContain("unreadable");
    expect(r.records.length).toBe(1);
  });
});

describe("점수와 판정", () => {
  it("신호는 여덟 개, 합이 100", () => {
    expect(SIGNALS.length).toBe(8);
    expect(SIGNALS.reduce((a, s) => a + s.max, 0)).toBe(100);
  });

  it("정리된 대장은 100.0 A+", () => {
    const r = analyze(SAMPLE_CLEAN_KO);
    expect(r.score).toBe(100);
    expect(r.grade).toBe("A+");
    expect(r.band).toBe("ready");
    expect(r.findings.length).toBe(0);
  });

  it("손볼 곳이 많은 대장은 43.5 F", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    expect(r.score).toBe(43.5);
    expect(r.grade).toBe("F");
    expect(r.findings.length).toBe(12);
  });

  it("국문·영문 표본이 같은 판정을 낸다", () => {
    const ko = analyze(SAMPLE_BUSY_KO);
    const en = analyze(SAMPLE_BUSY_EN);
    expect(en.score).toBe(ko.score);
    expect(en.findings.map((f) => f.code)).toEqual(ko.findings.map((f) => f.code));
    expect(analyze(SAMPLE_CLEAN_EN).score).toBe(100);
  });

  it("판정 분포의 합이 기록 수와 같다", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    const sum = Object.values(r.counts).reduce((a, b) => a + b, 0);
    expect(sum).toBe(r.stats.rows);
  });

  it("30년 경과는 모두 공개 전환·의견청취로 간다", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    for (const rec of r.records) {
      if (rec.year !== null && 2026 - rec.year >= OPEN_AFTER && rec.status !== "open") {
        expect(["open-now", "ask"]).toContain(rec.verdict);
      }
    }
  });

  it("연도 분포는 10년 단위이고 합이 전체와 같다", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    expect(r.decades.length).toBeGreaterThan(3);
    const sum = r.decades.reduce((a, b) => a + b.total, 0);
    expect(sum).toBe(r.records.filter((x) => x.year !== null).length);
  });

  it("사유 분포의 합은 비공개·부분공개 수와 같다", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    const sum = Object.values(r.reasonDist).reduce((a, b) => a + b, 0);
    expect(sum).toBe(r.stats.closed + r.stats.partial);
  });

  it("표본 선택기", () => {
    expect(sample("busy", "ko")).toBe(SAMPLE_BUSY_KO);
    expect(sample("clean", "en")).toBe(SAMPLE_CLEAN_EN);
    expect(sample("없는것", "ko")).toBe(SAMPLE_BUSY_KO);
  });

  it("상수", () => {
    expect(OPEN_AFTER).toBe(30);
    expect(RECLASS_CYCLE).toBe(5);
    expect(REPORT_YEAR).toBe(2026);
    expect(Object.keys(REASONS).length).toBe(8);
  });
});

describe("내보내기", () => {
  it("CSV 는 머리글·BOM·판정을 담는다", () => {
    const r = analyze(SAMPLE_BUSY_KO);
    const csv = toCsv(r, "ko");
    expect(csv.startsWith("\ufeff")).toBe(true);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toContain("관리번호");
    expect(lines.length).toBe(r.records.length + 1);
    expect(csv).toContain("공개로 전환");
  });

  it("영문 CSV 는 영문 머리글", () => {
    const csv = toCsv(analyze(SAMPLE_CLEAN_EN), "en");
    expect(csv.split("\n")[0]).toContain("verdict");
  });

  it("쉼표가 든 제목을 따옴표로 감싼다", () => {
    const r = analyze(head + '\nR-1,"철, 도면",한빛시,1990,비공개,제2호,정보공개법 제9조,2020,');
    expect(toCsv(r, "ko")).toContain('"철, 도면"');
  });

  it("빈 결과는 빈 문자열", () => {
    expect(toCsv(null)).toBe("");
    expect(toCsv({ ok: false })).toBe("");
  });

  it("판정 이름", () => {
    expect(verdictLabel("open-now", "ko")).toBe("공개로 전환");
    expect(verdictLabel("open-now", "en")).toBe("Open now");
    expect(verdictLabel("??", "ko")).toBe("??");
  });
});
