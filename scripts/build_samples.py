#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""표본 대장 4종(국문·영문 × 손볼 곳이 많은/정리된)과 samples.js 를 만든다.

  python3 scripts/build_samples.py

표본은 모두 가상 기관·가상 기록물입니다. 실제 기록물 대장이나 개인정보를 쓰지 않습니다.
"""
from __future__ import annotations

import csv
import io
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

KO_HEAD = ["관리번호", "제목", "생산기관", "생산연도", "공개여부", "비공개사유", "근거", "최근재분류", "민감정보"]
EN_HEAD = ["id", "title", "agency", "year", "status", "reason", "basis", "last_review", "sensitive"]

KO_BUSY = [
    ["R-1953-001", "전후 복구 사업 관계 철", "한빛시 기록원", "1953", "비공개", "제2호", "정보공개법 제9조제1항제2호", "2018", ""],
    ["R-1961-014", "농지 개혁 심의 회의록", "한빛시 농정국", "1961", "비공개", "제5호", "정보공개법 제9조제1항제5호", "2019", ""],
    ["R-1972-007", "지역 보건소 인사 기록", "한빛시 보건소", "1972", "비공개", "개인정보", "정보공개법 제9조제1항제6호", "2020", "개인정보"],
    ["R-1985-031", "주민 여론 조사 원자료", "한빛시 정책실", "1985", "비공개", "제6호", "정보공개법 제9조", "2015", "개인정보"],
    ["R-1994-102", "외자 도입 계약 검토 보고서", "한빛시 재정국", "1994", "비공개", "제7호", "정보공개법 제9조제1항제7호", "2021", "법인, 영업비밀"],
    ["R-1998-045", "수사 협조 요청 철", "한빛시 감사관", "1998", "비공개", "수사", "정보공개법 제9조제1항제4호", "2020", "수사"],
    ["R-2003-009", "공공 입찰 평가표", "한빛시 계약과", "2003", "비공개", "제5호", "정보공개법 제9조제1항제5호", "2020", "계약"],
    ["R-2007-221", "인사 평정 원본", "한빛시 인사과", "2007", "비공개", "제5호", "내부 지침", "2021", "개인정보"],
    ["R-2011-078", "청사 이전 협의 기록", "한빛시 총무과", "2011", "비공개", "", "", "", ""],
    ["R-2015-330", "연구 용역 결과 보고서", "한빛시 문화재과", "2015", "비공개", "제7호", "정보공개법 제9조제1항제7호", "2028", "법인"],
    ["R-2018-044", "통일 정책 자문 회의록", "한빛시 기획단", "2018", "비공개", "제2호", "정보공개법 제9조제1항제2호", "2022", "통일, 외교"],
    ["R-2020-010", "개인 민원 처리 대장", "한빛시 민원실", "2020", "비공개", "제6호", "정보공개법 제9조제1항제6호", "2023", "개인정보"],
    ["R-2021-006", "재판 관련 회신 철", "한빛시 법무과", "2021", "비공개", "재판", "정보공개법 제9조제1항제4호", "2021", "재판"],
    ["R-2019-055", "감사 결과 처분 요구서", "한빛시 감사관", "2019", "공개", "", "", "", ""],
    ["R-2016-770", "계약 단가 산출 내역", "한빛시 계약과", "2016", "공개", "제5호", "정보공개법 제9조", "2020", ""],
    ["R-2013-118", "토지 보상 협의 조서", "한빛시 도시과", "2013", "부분공개", "제5호", "정보공개법 제9조", "2020", "개인정보"],
    ["R-2010-902", "지역 축제 예산 집행 내역", "한빛시 문화과", "2010", "부분공개", "제5호", "정보공개법 제9조제1항제5호", "2019", ""],
    ["R-2027-001", "연도가 잘못 적힌 기록", "한빛시 기록원", "2027", "비공개", "제5호", "정보공개법 제9조", "2024", ""],
    ["", "관리번호 없는 기록", "한빛시 기록원", "2005", "비공개", "제5호", "정보공개법 제9조", "2022", ""],
    ["R-2012-333", "중복 등록 기록", "한빛시 기록원", "2012", "비공개", "제5호", "정보공개법 제9조", "2022", ""],
    ["R-2012-333", "중복 등록 기록 사본", "한빛시 기록원", "2012", "비공개", "제5호", "정보공개법 제9조", "2022", ""],
    ["R-1990-777", "외교 문서 철", "한빛시 국제과", "1990", "비공개", "제2호", "정보공개법 제9조제1항제2호", "2019", "외교, 안보"],
    ["R-1996-555", "국방 시설 도면", "한빛시 시설단", "1996", "비공개", "제2호", "정보공개법 제9조제1항제2호", "2020", "안보"],
    ["", "", "", "", "", "", "", "", ""],
]

EN_BUSY = [
    ["R-1953-001", "Post-war reconstruction files", "Hanbit City Archives", "1953", "Closed", "Exception 2", "Information Disclosure Act art. 9(1)(2)", "2018", ""],
    ["R-1961-014", "Farmland reform committee minutes", "Hanbit City Agriculture Bureau", "1961", "Closed", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2019", ""],
    ["R-1972-007", "Public health centre personnel records", "Hanbit City Health Centre", "1972", "Closed", "personal information", "Information Disclosure Act art. 9(1)(6)", "2020", "personal"],
    ["R-1985-031", "Resident opinion survey raw data", "Hanbit City Policy Office", "1985", "Closed", "Exception 6", "Information Disclosure Act art. 9", "2015", "personal"],
    ["R-1994-102", "Foreign capital contract review", "Hanbit City Finance Bureau", "1994", "Closed", "Exception 7", "Information Disclosure Act art. 9(1)(7)", "2021", "corporate, trade secret"],
    ["R-1998-045", "Investigation assistance files", "Hanbit City Audit Office", "1998", "Closed", "investigation", "Information Disclosure Act art. 9(1)(4)", "2020", "investigation"],
    ["R-2003-009", "Public tender scoring sheets", "Hanbit City Contracts Division", "2003", "Closed", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2020", "contract"],
    ["R-2007-221", "Personnel appraisal originals", "Hanbit City HR Division", "2007", "Closed", "Exception 5", "internal guidance", "2021", "personal"],
    ["R-2011-078", "Office relocation negotiation files", "Hanbit City General Affairs", "2011", "Closed", "", "", "", ""],
    ["R-2015-330", "Research service final report", "Hanbit City Heritage Division", "2015", "Closed", "Exception 7", "Information Disclosure Act art. 9(1)(7)", "2028", "corporate"],
    ["R-2018-044", "Unification policy advisory minutes", "Hanbit City Planning Unit", "2018", "Closed", "Exception 2", "Information Disclosure Act art. 9(1)(2)", "2022", "unification, foreign affairs"],
    ["R-2020-010", "Private complaint handling register", "Hanbit City Civil Service", "2020", "Closed", "Exception 6", "Information Disclosure Act art. 9(1)(6)", "2023", "personal"],
    ["R-2021-006", "Court correspondence files", "Hanbit City Legal Division", "2021", "Closed", "pending trial", "Information Disclosure Act art. 9(1)(4)", "2021", "trial"],
    ["R-2019-055", "Audit disposition request", "Hanbit City Audit Office", "2019", "Open", "", "", "", ""],
    ["R-2016-770", "Contract unit price workings", "Hanbit City Contracts Division", "2016", "Open", "Exception 5", "Information Disclosure Act art. 9", "2020", ""],
    ["R-2013-118", "Land compensation records", "Hanbit City Urban Division", "2013", "Partial", "Exception 5", "Information Disclosure Act art. 9", "2020", "personal"],
    ["R-2010-902", "Festival budget spending", "Hanbit City Culture Division", "2010", "Partial", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2019", ""],
    ["R-2027-001", "Record with a wrong year", "Hanbit City Archives", "2027", "Closed", "Exception 5", "Information Disclosure Act art. 9", "2024", ""],
    ["", "Record without an identifier", "Hanbit City Archives", "2005", "Closed", "Exception 5", "Information Disclosure Act art. 9", "2022", ""],
    ["R-2012-333", "Duplicate registration", "Hanbit City Archives", "2012", "Closed", "Exception 5", "Information Disclosure Act art. 9", "2022", ""],
    ["R-2012-333", "Duplicate registration copy", "Hanbit City Archives", "2012", "Closed", "Exception 5", "Information Disclosure Act art. 9", "2022", ""],
    ["R-1990-777", "Foreign affairs files", "Hanbit City International Division", "1990", "Closed", "Exception 2", "Information Disclosure Act art. 9(1)(2)", "2019", "foreign affairs, security"],
    ["R-1996-555", "Defence facility drawings", "Hanbit City Facilities Unit", "1996", "Closed", "Exception 2", "Information Disclosure Act art. 9(1)(2)", "2020", "security"],
    ["", "", "", "", "", "", "", "", ""],
]

KO_CLEAN = [
    ["R-2019-001", "청사 관리 규정", "한빛시 총무과", "2019", "비공개", "제5호", "정보공개법 제9조제1항제5호", "2024", ""],
    ["R-2020-014", "용역 계약 검토", "한빛시 계약과", "2020", "비공개", "제5호", "정보공개법 제9조제1항제5호", "2025", ""],
    ["R-2021-022", "인사 기록", "한빛시 인사과", "2021", "비공개", "제6호", "정보공개법 제9조제1항제6호", "2024", "개인정보"],
    ["R-2018-040", "감사 결과", "한빛시 감사관", "2018", "공개", "", "", "2023", ""],
    ["R-2022-003", "사업 계획", "한빛시 문화과", "2022", "공개", "", "", "", ""],
    ["R-2017-215", "수사 협조", "한빛시 법무과", "2017", "비공개", "제4호", "정보공개법 제9조제1항제4호", "2022", "수사"],
    ["R-2023-009", "부동산 거래 의심 목록", "한빛시 도시과", "2023", "비공개", "제8호", "정보공개법 제9조제1항제8호", "2025", "부동산"],
    ["R-2016-118", "영업비밀 검토", "한빛시 산업과", "2016", "비공개", "제7호", "정보공개법 제9조제1항제7호", "2023", "법인"],
    ["R-2015-902", "정책 연구", "한빛시 정책실", "2015", "부분공개", "제5호", "정보공개법 제9조제1항제5호", "2023", ""],
    ["R-2024-101", "민원 처리", "한빛시 민원실", "2024", "공개", "", "", "", ""],
]

EN_CLEAN = [
    ["R-2019-001", "Office management rules", "Hanbit City General Affairs", "2019", "Closed", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2024", ""],
    ["R-2020-014", "Service contract review", "Hanbit City Contracts Division", "2020", "Closed", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2025", ""],
    ["R-2021-022", "Personnel records", "Hanbit City HR Division", "2021", "Closed", "Exception 6", "Information Disclosure Act art. 9(1)(6)", "2024", "personal"],
    ["R-2018-040", "Audit results", "Hanbit City Audit Office", "2018", "Open", "", "", "2023", ""],
    ["R-2022-003", "Programme plan", "Hanbit City Culture Division", "2022", "Open", "", "", "", ""],
    ["R-2017-215", "Investigation assistance", "Hanbit City Legal Division", "2017", "Closed", "Exception 4", "Information Disclosure Act art. 9(1)(4)", "2022", "investigation"],
    ["R-2023-009", "Suspected real-estate deals", "Hanbit City Urban Division", "2023", "Closed", "Exception 8", "Information Disclosure Act art. 9(1)(8)", "2025", "real estate"],
    ["R-2016-118", "Trade secret review", "Hanbit City Industry Division", "2016", "Closed", "Exception 7", "Information Disclosure Act art. 9(1)(7)", "2023", "corporate"],
    ["R-2015-902", "Policy research", "Hanbit City Policy Office", "2015", "Partial", "Exception 5", "Information Disclosure Act art. 9(1)(5)", "2023", ""],
    ["R-2024-101", "Complaint handling", "Hanbit City Civil Service", "2024", "Open", "", "", "", ""],
]


def write_csv(path: pathlib.Path, head, rows) -> str:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(head)
    for r in rows:
        w.writerow(r)
    text = buf.getvalue()
    path.write_text(text, encoding="utf-8")
    return text


def main() -> int:
    DATA.mkdir(exist_ok=True)
    ko_busy = write_csv(DATA / "sample-busy-ko.csv", KO_HEAD, KO_BUSY)
    ko_clean = write_csv(DATA / "sample-clean-ko.csv", KO_HEAD, KO_CLEAN)
    en_busy = write_csv(DATA / "sample-busy-en.csv", EN_HEAD, EN_BUSY)
    en_clean = write_csv(DATA / "sample-clean-en.csv", EN_HEAD, EN_CLEAN)

    js = "/* 표본 대장 — build_samples.py 가 만든다. 가상 기관(한빛시)의 가상 기록물입니다. */\n"
    js += "export const SAMPLES = " + json.dumps({
        "ko": {"busy": ko_busy, "clean": ko_clean},
        "en": {"busy": en_busy, "clean": en_clean},
    }, ensure_ascii=False, indent=2) + ";\n\n"
    js += "export function sample(kind, lang = 'ko') {\n"
    js += "  const set = SAMPLES[lang] || SAMPLES.ko;\n"
    js += "  return set[kind] || set.busy;\n"
    js += "}\n"
    js += "export const SAMPLE_BUSY_KO = SAMPLES.ko.busy;\n"
    js += "export const SAMPLE_CLEAN_KO = SAMPLES.ko.clean;\n"
    js += "export const SAMPLE_BUSY_EN = SAMPLES.en.busy;\n"
    js += "export const SAMPLE_CLEAN_EN = SAMPLES.en.clean;\n"
    (DATA / "samples.js").write_text(js, encoding="utf-8")
    print(f"wrote {DATA}/sample-*.csv and samples.js — busy {len(KO_BUSY)-1} records, clean {len(KO_CLEAN)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
