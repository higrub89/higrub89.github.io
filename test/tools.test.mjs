import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  POSIX_ERRNO_TABLE,
  POSIX_OPEN_FLAGS,
  filterPosixRef,
  formatChmodSymbolic,
  inspectIeee754,
  parseChmodOctal,
  parseChmodSymbolic,
  parseCidr,
  swapEndianness,
} from "../assets/js/tools-core.mjs";
import { renderToolsPage } from "../scripts/templates/tools.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("parseCidr handles standard /24 network accurately", () => {
  const res = parseCidr("192.168.1.10/24");
  assert.equal(res.valid, true);
  assert.equal(res.ip, "192.168.1.10");
  assert.equal(res.prefix, 24);
  assert.equal(res.mask, "255.255.255.0");
  assert.equal(res.wildcard, "0.0.0.255");
  assert.equal(res.network, "192.168.1.0");
  assert.equal(res.broadcast, "192.168.1.255");
  assert.equal(res.firstHost, "192.168.1.1");
  assert.equal(res.lastHost, "192.168.1.254");
  assert.equal(res.totalAddresses, 256);
  assert.equal(res.usableHosts, 254);
  assert.equal(res.binaryIp, "11000000.10101000.00000001.00001010");
  assert.equal(res.binaryMask, "11111111.11111111.11111111.00000000");
});

test("parseCidr handles edge cases /0, /31 (RFC 3021), and /32", () => {
  const slash0 = parseCidr("10.20.30.40/0");
  assert.equal(slash0.valid, true);
  assert.equal(slash0.mask, "0.0.0.0");
  assert.equal(slash0.wildcard, "255.255.255.255");
  assert.equal(slash0.network, "0.0.0.0");
  assert.equal(slash0.broadcast, "255.255.255.255");
  assert.equal(slash0.firstHost, "0.0.0.1");
  assert.equal(slash0.lastHost, "255.255.255.254");
  assert.equal(slash0.totalAddresses, 4294967296);
  assert.equal(slash0.usableHosts, 4294967294);

  const slash31 = parseCidr("172.16.0.1/31");
  assert.equal(slash31.valid, true);
  assert.equal(slash31.network, "172.16.0.0");
  assert.equal(slash31.broadcast, "172.16.0.1");
  assert.equal(slash31.firstHost, "172.16.0.0");
  assert.equal(slash31.lastHost, "172.16.0.1");
  assert.equal(slash31.totalAddresses, 2);
  assert.equal(slash31.usableHosts, 2);

  const slash32 = parseCidr("127.0.0.1/32");
  assert.equal(slash32.valid, true);
  assert.equal(slash32.network, "127.0.0.1");
  assert.equal(slash32.broadcast, "127.0.0.1");
  assert.equal(slash32.firstHost, "127.0.0.1");
  assert.equal(slash32.lastHost, "127.0.0.1");
  assert.equal(slash32.totalAddresses, 1);
  assert.equal(slash32.usableHosts, 1);
});

test("parseCidr rejects malformed addresses, octets, and prefixes", () => {
  for (const bad of [
    "",
    "192.168.1.1",
    "192.168.1.256/24",
    "192.168.01.1/24",
    "192.168.1.-1/24",
    "192.168.1.1/33",
    "192.168.1.1/-1",
    "192.168.1.1/08",
    "10.0.0/8",
    "abc.def.ghi.jkl/16",
    "10.0.0.1/24/8",
  ]) {
    const res = parseCidr(bad);
    assert.equal(res.valid, false, `Expected invalid CIDR for "${bad}"`);
  }
});

test("chmod octal and symbolic conversions handle 0000-7777 and special bits", () => {
  const m755 = parseChmodOctal("755");
  assert.equal(m755.valid, true);
  assert.equal(m755.octal, "0755");
  assert.equal(m755.symbolic, "rwxr-xr-x");
  assert.equal(m755.umask, "0022");

  const m4755 = parseChmodOctal("4755");
  assert.equal(m4755.valid, true);
  assert.equal(m4755.symbolic, "rwsr-xr-x");
  assert.equal(m4755.bits.setuid, true);
  assert.equal(m4755.bits.setgid, false);
  assert.equal(m4755.bits.sticky, false);

  const m4644 = parseChmodOctal("4644");
  assert.equal(m4644.symbolic, "rwSr--r--");
  assert.equal(formatChmodSymbolic(0o2640), "rw-r-S---");
  assert.equal(formatChmodSymbolic(0o1777), "rwxrwxrwt");
  assert.equal(formatChmodSymbolic(0o1666), "rw-rw-rwT");
  assert.equal(formatChmodSymbolic(0o0000), "---------");

  const roundtrip = parseChmodSymbolic("rwsr-Sr-T");
  assert.equal(roundtrip.valid, true);
  assert.equal(roundtrip.octal, "7744");
  assert.equal(roundtrip.symbolic, "rwsr-Sr-T");

  const sym1777 = parseChmodSymbolic("rwxrwxrwt");
  assert.equal(sym1777.valid, true);
  assert.equal(sym1777.octal, "1777");
  assert.equal(sym1777.bits.sticky, true);

  assert.equal(parseChmodOctal("888").valid, false);
  assert.equal(parseChmodOctal("17777").valid, false);
  assert.equal(parseChmodOctal("-755").valid, false);
  assert.equal(parseChmodSymbolic("rwx").valid, false);
  assert.equal(parseChmodSymbolic("rwxrwxrwx-").valid, false);
  assert.equal(parseChmodSymbolic("awxr-xr-x").valid, false);
  assert.equal(formatChmodSymbolic(-1), null);
  assert.equal(formatChmodSymbolic(0o10000), null);
});

test("inspectIeee754 handles normal, -0, +0, NaN, Infinity, and subnormals", () => {
  const oneF32 = inspectIeee754("1.0", "f32");
  assert.equal(oneF32.valid, true);
  assert.equal(oneF32.sign, 0);
  assert.equal(oneF32.exponentBits, "01111111");
  assert.equal(oneF32.exponentBias, 127);
  assert.equal(oneF32.exponentUnbiased, 0);
  assert.equal(oneF32.mantissaBits, "0".repeat(23));
  assert.equal(oneF32.hexBigEndian, "0x3F800000");
  assert.equal(oneF32.hexLittleEndian, "0x0000803F");
  assert.equal(oneF32.classification, "normal");

  const negZeroF32 = inspectIeee754("-0.0", "f32");
  assert.equal(negZeroF32.valid, true);
  assert.equal(negZeroF32.sign, 1);
  assert.equal(negZeroF32.hexBigEndian, "0x80000000");
  assert.equal(negZeroF32.classification, "negative-zero");

  const posZeroF64 = inspectIeee754("0", "f64");
  assert.equal(posZeroF64.valid, true);
  assert.equal(posZeroF64.sign, 0);
  assert.equal(posZeroF64.hexBigEndian, "0x0000000000000000");
  assert.equal(posZeroF64.classification, "zero");

  const nanF32 = inspectIeee754("NaN", "f32");
  assert.equal(nanF32.valid, true);
  assert.equal(nanF32.classification, "nan");
  assert.equal(nanF32.exponentBits, "11111111");
  assert.equal(nanF32.exponentUnbiased, null);

  const infF64 = inspectIeee754("Infinity", "f64");
  assert.equal(infF64.valid, true);
  assert.equal(infF64.sign, 0);
  assert.equal(infF64.classification, "infinity");
  assert.equal(infF64.hexBigEndian, "0x7FF0000000000000");

  const negInfF32 = inspectIeee754("-Infinity", "f32");
  assert.equal(negInfF32.valid, true);
  assert.equal(negInfF32.sign, 1);
  assert.equal(negInfF32.classification, "negative-infinity");
  assert.equal(negInfF32.hexBigEndian, "0xFF800000");

  const subF32 = inspectIeee754("1e-40", "f32");
  assert.equal(subF32.valid, true);
  assert.equal(subF32.classification, "subnormal");
  assert.equal(subF32.exponentBits, "00000000");
  assert.equal(subF32.exponentUnbiased, -126);

  const subF64 = inspectIeee754("1e-310", "f64");
  assert.equal(subF64.valid, true);
  assert.equal(subF64.classification, "subnormal");
  assert.equal(subF64.exponentBias, 1023);
  assert.equal(subF64.exponentUnbiased, -1022);

  assert.equal(inspectIeee754("", "f32").valid, false);
  assert.equal(inspectIeee754("abc", "f32").valid, false);
  assert.equal(inspectIeee754("1.0", "f16").valid, false);
});

test("swapEndianness supports 16, 32, and 64-bit unsigned hex and decimal", () => {
  const u16 = swapEndianness("0x1234", 16);
  assert.equal(u16.valid, true);
  assert.equal(u16.bigEndianHex, "0x1234");
  assert.equal(u16.littleEndianHex, "0x3412");
  assert.equal(u16.decimalUnsigned, "4660");

  const u16Dec = swapEndianness("4660", 16);
  assert.equal(u16Dec.valid, true);
  assert.equal(u16Dec.bigEndianHex, "0x1234");
  assert.equal(u16Dec.littleEndianHex, "0x3412");

  const u32 = swapEndianness("0xDEADBEEF", 32);
  assert.equal(u32.valid, true);
  assert.equal(u32.bigEndianHex, "0xDEADBEEF");
  assert.equal(u32.littleEndianHex, "0xEFBEADDE");
  assert.equal(u32.decimalUnsigned, "3735928559");

  const u64 = swapEndianness("0x0102030405060708", 64);
  assert.equal(u64.valid, true);
  assert.equal(u64.bigEndianHex, "0x0102030405060708");
  assert.equal(u64.littleEndianHex, "0x0807060504030201");
  assert.equal(u64.decimalUnsigned, "72623859790382856");

  const u64Max = swapEndianness("0xFFFFFFFFFFFFFFFF", 64);
  assert.equal(u64Max.valid, true);
  assert.equal(u64Max.decimalUnsigned, "18446744073709551615");

  assert.equal(swapEndianness("0x10000", 16).valid, false);
  assert.equal(swapEndianness("-1", 32).valid, false);
  assert.equal(swapEndianness("0x1234", 24).valid, false);
  assert.equal(swapEndianness("0xZZZZ", 32).valid, false);
});

test("POSIX reference tables include required symbols and filterPosixRef works", () => {
  const errnoNames = new Set(POSIX_ERRNO_TABLE.map((e) => e.name));
  for (const required of [
    "EPERM",
    "ENOENT",
    "ESRCH",
    "EINTR",
    "EIO",
    "EBADF",
    "ECHILD",
    "EAGAIN",
    "ENOMEM",
    "EACCES",
    "EFAULT",
    "EBUSY",
    "EEXIST",
    "ENOTDIR",
    "EISDIR",
    "EINVAL",
    "EMFILE",
    "ENOSPC",
    "EPIPE",
    "ETIMEDOUT",
    "ECONNREFUSED",
    "ECONNRESET",
    "EADDRINUSE",
  ]) {
    assert.ok(errnoNames.has(required), `Missing errno entry: ${required}`);
  }

  const openNames = new Set(POSIX_OPEN_FLAGS.map((f) => f.name));
  for (const required of [
    "O_RDONLY",
    "O_WRONLY",
    "O_RDWR",
    "O_CREAT",
    "O_EXCL",
    "O_TRUNC",
    "O_APPEND",
    "O_NONBLOCK",
    "O_CLOEXEC",
    "O_NOFOLLOW",
    "O_DIRECTORY",
    "O_SYNC",
  ]) {
    assert.ok(openNames.has(required), `Missing open(2) flag: ${required}`);
  }

  assert.equal(filterPosixRef("", POSIX_ERRNO_TABLE).length, POSIX_ERRNO_TABLE.length);
  assert.equal(filterPosixRef("EADDRINUSE", POSIX_ERRNO_TABLE)[0].code, 98);
  assert.equal(filterPosixRef("111", POSIX_ERRNO_TABLE)[0].name, "ECONNREFUSED");
  assert.equal(filterPosixRef("o_cloexec", POSIX_OPEN_FLAGS)[0].hex, "0x080000");
  assert.equal(filterPosixRef("does-not-exist", POSIX_ERRNO_TABLE).length, 0);
});

test("CSP hygiene: zero .style. mutations, zero inline styles, zero third-party URLs", () => {
  const toolsJs = readFileSync(resolve(ROOT, "assets/js/tools.js"), "utf8");
  const toolsCore = readFileSync(resolve(ROOT, "assets/js/tools-core.mjs"), "utf8");
  const toolsCss = readFileSync(resolve(ROOT, "assets/css/tools.css"), "utf8");

  assert.equal(/\.style\./.test(toolsJs), false, "tools.js must not mutate .style.");
  assert.equal(/\.style\./.test(toolsCore), false, "tools-core.mjs must not mutate .style.");
  assert.equal(/innerHTML/.test(toolsJs), false, "tools.js must avoid innerHTML");
  assert.equal(/https?:\/\//.test(toolsJs), false, "tools.js must have zero third-party URLs");
  assert.equal(/https?:\/\//.test(toolsCss), false, "tools.css must have zero third-party URLs");

  for (const lang of ["es", "en"]) {
    const content = JSON.parse(readFileSync(resolve(ROOT, `content/tools.${lang}.json`), "utf8"));
    const site = JSON.parse(readFileSync(resolve(ROOT, `content/site.${lang}.json`), "utf8"));
    const html = renderToolsPage(lang, content, site, {
      cssPath: "/assets/css/obsidian.css",
      toolsCssPath: "/assets/css/tools.css",
      toolsJsPath: "/assets/js/tools.js",
    });

    assert.equal(/<style\b/i.test(html), false, `${lang} tools HTML must not have inline <style>`);
    assert.equal(/\sstyle="/i.test(html), false, `${lang} tools HTML must not have style=""`);
    assert.ok(html.includes('<main id="main">'), `${lang} tools HTML needs <main id="main">`);
    assert.ok(html.includes('hreflang="es"'), `${lang} tools HTML needs hreflang="es"`);
    assert.ok(html.includes('hreflang="en"'), `${lang} tools HTML needs hreflang="en"`);
    assert.ok(html.includes('hreflang="x-default"'), `${lang} tools HTML needs x-default`);
    assert.ok(
      html.includes('<script type="module" src="/assets/js/tools.js"></script>'),
      `${lang} tools HTML must load tools.js as ES module`
    );
  }
});
