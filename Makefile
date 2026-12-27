.PHONY: all build check types typecheck test test-invariants test-worker verify dev clean media-audit media-help

all: build test

build:
	node scripts/build.mjs

check:
	node scripts/build.mjs --check

types:
	npx wrangler types

typecheck:
	npx tsc --noEmit

test-invariants:
	node --test test/invariants.test.mjs test/tools.test.mjs

test-worker:
	npx vitest run

test: check typecheck test-invariants test-worker

verify: test
	npx wrangler deploy --dry-run --outdir /tmp/cf-dist-check

dev:
	npx wrangler dev --port 8787

clean:
	rm -rf /tmp/cf-dist-check

media-audit:
	node scripts/media-publish.mjs --audit

media-help:
	node scripts/media-publish.mjs --help
