.PHONY: test e2e audit check serve og

test:
	NODE_OPTIONS="--require ./scripts/local-dns.cjs" npx vitest run

e2e:
	python3 scripts/e2e_check.py --shots snapshots

audit:
	LD_LIBRARY_PATH=/workspace/pwlibs bash scripts/audit_local.sh 8194 reports/d17

check:
	python3 harness/check.py --with-e2e --with-audit

serve:
	python3 -m http.server 8090 --bind 127.0.0.1

og:
	python3 scripts/make_og.py
