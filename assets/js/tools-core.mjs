const STRICT_OCTET_RE = /^(?:0|[1-9]\d{0,2})$/;
const STRICT_PREFIX_RE = /^(?:0|[1-9]\d?)$/;
const OCTAL_MODE_RE = /^[0-7]{1,4}$/;
const SYMBOLIC_MODE_RE = /^[r-][w-][xXsS-][r-][w-][xXsS-][r-][w-][xXtT-]$/;
const FINITE_FLOAT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const HEX_ONLY_RE = /^[0-9a-fA-F]+$/;
const DEC_ONLY_RE = /^\d+$/;

function u32ToIp(val) {
  const n = val >>> 0;
  return `${(n >>> 24) & 0xff}.${(n >>> 16) & 0xff}.${(n >>> 8) & 0xff}.${n & 0xff}`;
}

function u32ToBinary(val) {
  const n = val >>> 0;
  return [24, 16, 8, 0]
    .map((shift) => ((n >>> shift) & 0xff).toString(2).padStart(8, "0"))
    .join(".");
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).toUpperCase().padStart(2, "0"));
}

export function parseCidr(input) {
  if (typeof input !== "string") {
    return { valid: false, error: "Invalid CIDR input type" };
  }
  const trimmed = input.trim();
  const parts = trimmed.split("/");
  if (parts.length !== 2) {
    return { valid: false, error: "Expected IPv4 CIDR notation (a.b.c.d/p)" };
  }
  const [ipPart, prefixPart] = parts;
  const octetsStr = ipPart.split(".");
  if (octetsStr.length !== 4) {
    return { valid: false, error: "IPv4 address must contain 4 octets" };
  }
  const octets = [];
  for (const part of octetsStr) {
    if (!STRICT_OCTET_RE.test(part)) {
      return { valid: false, error: `Invalid octet: "${part}"` };
    }
    const num = Number(part);
    if (num < 0 || num > 255) {
      return { valid: false, error: `Octet out of range (0-255): ${num}` };
    }
    octets.push(num);
  }
  if (!STRICT_PREFIX_RE.test(prefixPart)) {
    return { valid: false, error: `Invalid prefix length: "${prefixPart}"` };
  }
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > 32) {
    return { valid: false, error: `Prefix length out of range (0-32): ${prefix}` };
  }

  const ipInt =
    (((octets[0] << 24) >>> 0) |
      ((octets[1] << 16) >>> 0) |
      ((octets[2] << 8) >>> 0) |
      octets[3]) >>>
    0;
  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;

  const totalAddresses = 2 ** (32 - prefix);
  let usableHosts;
  let firstHostInt;
  let lastHostInt;

  if (prefix === 32) {
    usableHosts = 1;
    firstHostInt = networkInt;
    lastHostInt = networkInt;
  } else if (prefix === 31) {
    // RFC 3021 point-to-point link
    usableHosts = 2;
    firstHostInt = networkInt;
    lastHostInt = broadcastInt;
  } else {
    usableHosts = totalAddresses - 2;
    firstHostInt = (networkInt + 1) >>> 0;
    lastHostInt = (broadcastInt - 1) >>> 0;
  }

  return {
    valid: true,
    ip: u32ToIp(ipInt),
    prefix,
    mask: u32ToIp(maskInt),
    wildcard: u32ToIp(wildcardInt),
    network: u32ToIp(networkInt),
    broadcast: u32ToIp(broadcastInt),
    firstHost: u32ToIp(firstHostInt),
    lastHost: u32ToIp(lastHostInt),
    totalAddresses,
    usableHosts,
    binaryIp: u32ToBinary(ipInt),
    binaryMask: u32ToBinary(maskInt),
  };
}

function tripletBreakdown(value) {
  return {
    read: Boolean(value & 4),
    write: Boolean(value & 2),
    execute: Boolean(value & 1),
    value,
  };
}

function buildChmodResult(mode) {
  const normalized = mode & 0o7777;
  const special = (normalized >>> 9) & 0o7;
  const owner = (normalized >>> 6) & 0o7;
  const group = (normalized >>> 3) & 0o7;
  const other = normalized & 0o7;
  const octal = normalized.toString(8).padStart(4, "0");
  const octalShort = special === 0 ? octal.slice(1) : octal;
  const umask = ((~normalized) & 0o777).toString(8).padStart(4, "0");

  return {
    valid: true,
    mode: normalized,
    octal,
    octalShort,
    symbolic: formatChmodSymbolic(normalized),
    special,
    umask,
    bits: {
      setuid: Boolean(special & 4),
      setgid: Boolean(special & 2),
      sticky: Boolean(special & 1),
      owner: tripletBreakdown(owner),
      group: tripletBreakdown(group),
      other: tripletBreakdown(other),
    },
  };
}

export function formatChmodSymbolic(mode) {
  let num = mode;
  if (typeof mode === "string") {
    const trimmed = mode.trim();
    if (!OCTAL_MODE_RE.test(trimmed)) {
      return null;
    }
    num = Number.parseInt(trimmed, 8);
  }
  if (!Number.isInteger(num) || num < 0 || num > 0o7777) {
    return null;
  }

  const special = (num >>> 9) & 0o7;
  const owner = (num >>> 6) & 0o7;
  const group = (num >>> 3) & 0o7;
  const other = num & 0o7;

  const setuid = Boolean(special & 4);
  const setgid = Boolean(special & 2);
  const sticky = Boolean(special & 1);

  const ownerExec = setuid
    ? owner & 1
      ? "s"
      : "S"
    : owner & 1
      ? "x"
      : "-";
  const groupExec = setgid
    ? group & 1
      ? "s"
      : "S"
    : group & 1
      ? "x"
      : "-";
  const otherExec = sticky
    ? other & 1
      ? "t"
      : "T"
    : other & 1
      ? "x"
      : "-";

  return (
    (owner & 4 ? "r" : "-") +
    (owner & 2 ? "w" : "-") +
    ownerExec +
    (group & 4 ? "r" : "-") +
    (group & 2 ? "w" : "-") +
    groupExec +
    (other & 4 ? "r" : "-") +
    (other & 2 ? "w" : "-") +
    otherExec
  );
}

export function parseChmodOctal(input) {
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 0 || input > 0o7777) {
      return { valid: false, error: "Mode integer must be within 0000..7777 octal" };
    }
    return buildChmodResult(input);
  }
  if (typeof input !== "string") {
    return { valid: false, error: "Invalid chmod octal input type" };
  }
  const trimmed = input.trim();
  if (!OCTAL_MODE_RE.test(trimmed)) {
    return { valid: false, error: "Expected 1 to 4 octal digits (0000–7777)" };
  }
  return buildChmodResult(Number.parseInt(trimmed, 8));
}

export function parseChmodSymbolic(sym) {
  if (typeof sym !== "string") {
    return { valid: false, error: "Invalid chmod symbolic input type" };
  }
  const trimmed = sym.trim();
  if (trimmed.length !== 9 || !SYMBOLIC_MODE_RE.test(trimmed)) {
    return {
      valid: false,
      error: "Expected 9-character POSIX mode (e.g. rwxr-xr-x, rwsr-xr-x, rwxrwxrwt)",
    };
  }
  if (trimmed[2] === "X" || trimmed[5] === "X" || trimmed[8] === "X") {
    return { valid: false, error: "Symbolic 'X' is conditional; use x, s, S, t, T, or -" };
  }

  let mode = 0;
  // Owner
  if (trimmed[0] === "r") mode |= 0o400;
  if (trimmed[1] === "w") mode |= 0o200;
  if (trimmed[2] === "x") mode |= 0o100;
  else if (trimmed[2] === "s") mode |= 0o4100;
  else if (trimmed[2] === "S") mode |= 0o4000;

  // Group
  if (trimmed[3] === "r") mode |= 0o040;
  if (trimmed[4] === "w") mode |= 0o020;
  if (trimmed[5] === "x") mode |= 0o010;
  else if (trimmed[5] === "s") mode |= 0o2010;
  else if (trimmed[5] === "S") mode |= 0o2000;

  // Other
  if (trimmed[6] === "r") mode |= 0o004;
  if (trimmed[7] === "w") mode |= 0o002;
  if (trimmed[8] === "x") mode |= 0o001;
  else if (trimmed[8] === "t") mode |= 0o1001;
  else if (trimmed[8] === "T") mode |= 0o1000;

  return buildChmodResult(mode);
}

export function inspectIeee754(valueStr, precision = "f32") {
  if (precision !== "f32" && precision !== "f64") {
    return { valid: false, error: `Unsupported precision: "${precision}" (use "f32" or "f64")` };
  }
  if (typeof valueStr !== "string" && typeof valueStr !== "number") {
    return { valid: false, error: "Invalid numeric input type" };
  }

  let num;
  let explicitNegNan = false;
  if (typeof valueStr === "number") {
    num = valueStr;
  } else {
    const trimmed = valueStr.trim();
    if (!trimmed) {
      return { valid: false, error: "Empty numeric input" };
    }
    const lower = trimmed.toLowerCase();
    if (lower === "nan" || lower === "+nan") {
      num = Number.NaN;
    } else if (lower === "-nan") {
      num = Number.NaN;
      explicitNegNan = true;
    } else if (lower === "inf" || lower === "+inf" || lower === "infinity" || lower === "+infinity") {
      num = Number.POSITIVE_INFINITY;
    } else if (lower === "-inf" || lower === "-infinity") {
      num = Number.NEGATIVE_INFINITY;
    } else if (FINITE_FLOAT_RE.test(trimmed)) {
      num = Number(trimmed);
    } else {
      return { valid: false, error: `Invalid floating-point literal: "${trimmed}"` };
    }
  }

  const isF32 = precision === "f32";
  const buffer = new ArrayBuffer(isF32 ? 4 : 8);
  const view = new DataView(buffer);
  const expWidth = isF32 ? 8 : 11;
  const mantWidth = isF32 ? 23 : 52;
  const exponentBias = isF32 ? 127 : 1023;
  const maxExp = (1 << expWidth) - 1;

  if (isF32) {
    view.setFloat32(0, num, false);
    if (explicitNegNan) {
      view.setUint32(0, (view.getUint32(0, false) | 0x80000000) >>> 0, false);
    }
  } else {
    view.setFloat64(0, num, false);
    if (explicitNegNan) {
      view.setBigUint64(0, view.getBigUint64(0, false) | 0x8000000000000000n, false);
    }
  }

  const beBytes = new Uint8Array(buffer);
  const leBytes = Uint8Array.from(beBytes).reverse();
  const beHexParts = bytesToHex(beBytes);
  const leHexParts = bytesToHex(leBytes);

  const bitStr = beBytes.reduce((acc, b) => acc + b.toString(2).padStart(8, "0"), "");
  const signBit = bitStr[0];
  const sign = signBit === "1" ? 1 : 0;
  const exponentBits = bitStr.slice(1, 1 + expWidth);
  const mantissaBits = bitStr.slice(1 + expWidth, 1 + expWidth + mantWidth);
  const exponentValue = Number.parseInt(exponentBits, 2);
  const mantissaAllZero = /^0+$/.test(mantissaBits);

  let classification;
  let exponentUnbiased;

  if (exponentValue === maxExp) {
    exponentUnbiased = null;
    if (!mantissaAllZero) {
      classification = "nan";
    } else {
      classification = sign === 1 ? "negative-infinity" : "infinity";
    }
  } else if (exponentValue === 0) {
    if (mantissaAllZero) {
      classification = sign === 1 ? "negative-zero" : "zero";
      exponentUnbiased = null;
    } else {
      classification = "subnormal";
      exponentUnbiased = 1 - exponentBias;
    }
  } else {
    classification = "normal";
    exponentUnbiased = exponentValue - exponentBias;
  }

  return {
    valid: true,
    precision,
    sign,
    signBit,
    exponentBits,
    exponentValue,
    exponentBias,
    exponentUnbiased,
    mantissaBits,
    hexBigEndian: `0x${beHexParts.join("")}`,
    hexLittleEndian: `0x${leHexParts.join("")}`,
    bytesBigEndian: beHexParts.join(" "),
    bytesLittleEndian: leHexParts.join(" "),
    classification,
  };
}

export function swapEndianness(hexInput, widthBits = 32, radix = "auto") {
  if (widthBits !== 16 && widthBits !== 32 && widthBits !== 64) {
    return { valid: false, error: `Unsupported width: ${widthBits} (use 16, 32, or 64)` };
  }
  if (typeof hexInput !== "string" && typeof hexInput !== "number" && typeof hexInput !== "bigint") {
    return { valid: false, error: "Invalid integer input type" };
  }
  if (radix !== "auto" && radix !== "hex" && radix !== "dec") {
    return { valid: false, error: `Unsupported radix: "${radix}" (use "auto", "hex", or "dec")` };
  }

  let value;
  let radixUsed;

  if (typeof hexInput === "bigint") {
    value = hexInput;
    radixUsed = "dec";
  } else if (typeof hexInput === "number") {
    if (!Number.isInteger(hexInput) || hexInput < 0 || !Number.isSafeInteger(hexInput)) {
      return { valid: false, error: "Numeric input must be a non-negative safe integer" };
    }
    value = BigInt(hexInput);
    radixUsed = "dec";
  } else {
    const cleaned = hexInput.trim().replaceAll(/[\s_]/g, "");
    if (!cleaned) {
      return { valid: false, error: "Empty integer input" };
    }
    if (cleaned.startsWith("-")) {
      return { valid: false, error: "Only unsigned integers are supported" };
    }

    if (cleaned.startsWith("0x") || cleaned.startsWith("0X")) {
      if (radix === "dec") {
        return { valid: false, error: "Hex prefix not allowed in decimal mode" };
      }
      const digits = cleaned.slice(2);
      if (!digits || !HEX_ONLY_RE.test(digits)) {
        return { valid: false, error: `Invalid hexadecimal literal: "${hexInput.trim()}"` };
      }
      value = BigInt(`0x${digits}`);
      radixUsed = "hex";
    } else if (radix === "hex") {
      if (!HEX_ONLY_RE.test(cleaned)) {
        return { valid: false, error: `Invalid hexadecimal literal: "${hexInput.trim()}"` };
      }
      value = BigInt(`0x${cleaned}`);
      radixUsed = "hex";
    } else if (radix === "dec") {
      if (!DEC_ONLY_RE.test(cleaned)) {
        return { valid: false, error: `Invalid decimal literal: "${hexInput.trim()}"` };
      }
      value = BigInt(cleaned);
      radixUsed = "dec";
    } else if (/[a-fA-F]/.test(cleaned)) {
      if (!HEX_ONLY_RE.test(cleaned)) {
        return { valid: false, error: `Invalid hexadecimal literal: "${hexInput.trim()}"` };
      }
      value = BigInt(`0x${cleaned}`);
      radixUsed = "hex";
    } else {
      if (!DEC_ONLY_RE.test(cleaned)) {
        return { valid: false, error: `Invalid unsigned integer: "${hexInput.trim()}"` };
      }
      value = BigInt(cleaned);
      radixUsed = "dec";
    }
  }

  const maxVal = (1n << BigInt(widthBits)) - 1n;
  if (value < 0n || value > maxVal) {
    return {
      valid: false,
      error: `Value out of range for uint${widthBits}_t (0..${maxVal.toString()})`,
    };
  }

  const byteCount = widthBits / 8;
  const buffer = new ArrayBuffer(byteCount);
  const view = new DataView(buffer);
  if (widthBits === 16) {
    view.setUint16(0, Number(value), false);
  } else if (widthBits === 32) {
    view.setUint32(0, Number(value), false);
  } else {
    view.setBigUint64(0, value, false);
  }

  const beBytes = new Uint8Array(buffer);
  const leBytes = Uint8Array.from(beBytes).reverse();
  const beHexParts = bytesToHex(beBytes);
  const leHexParts = bytesToHex(leBytes);

  return {
    valid: true,
    widthBits,
    radixUsed,
    bigEndianHex: `0x${beHexParts.join("")}`,
    littleEndianHex: `0x${leHexParts.join("")}`,
    bigEndianBytes: beHexParts.join(" "),
    littleEndianBytes: leHexParts.join(" "),
    decimalUnsigned: value.toString(10),
  };
}

export const POSIX_ERRNO_TABLE = Object.freeze([
  {
    code: 1,
    name: "EPERM",
    category: "perm",
    desc: "Operation not permitted",
    descEs: "Operación no permitida",
  },
  {
    code: 2,
    name: "ENOENT",
    category: "fs",
    desc: "No such file or directory",
    descEs: "No existe el fichero o directorio",
  },
  {
    code: 3,
    name: "ESRCH",
    category: "proc",
    desc: "No such process",
    descEs: "No existe el proceso",
  },
  {
    code: 4,
    name: "EINTR",
    category: "signal",
    desc: "Interrupted system call",
    descEs: "Llamada al sistema interrumpida por señal",
  },
  {
    code: 5,
    name: "EIO",
    category: "io",
    desc: "Input/output error",
    descEs: "Error de entrada/salida",
  },
  {
    code: 9,
    name: "EBADF",
    category: "io",
    desc: "Bad file descriptor",
    descEs: "Descriptor de archivo inválido o cerrado",
  },
  {
    code: 10,
    name: "ECHILD",
    category: "proc",
    desc: "No child processes",
    descEs: "No existen procesos hijo",
  },
  {
    code: 11,
    name: "EAGAIN",
    category: "io",
    desc: "Resource temporarily unavailable (EWOULDBLOCK)",
    descEs: "Recurso temporalmente no disponible (EWOULDBLOCK)",
  },
  {
    code: 12,
    name: "ENOMEM",
    category: "mem",
    desc: "Cannot allocate memory",
    descEs: "No se puede asignar memoria",
  },
  {
    code: 13,
    name: "EACCES",
    category: "perm",
    desc: "Permission denied",
    descEs: "Permiso denegado",
  },
  {
    code: 14,
    name: "EFAULT",
    category: "mem",
    desc: "Bad address",
    descEs: "Dirección de memoria inválida",
  },
  {
    code: 16,
    name: "EBUSY",
    category: "fs",
    desc: "Device or resource busy",
    descEs: "Dispositivo o recurso ocupado",
  },
  {
    code: 17,
    name: "EEXIST",
    category: "fs",
    desc: "File exists",
    descEs: "El fichero ya existe",
  },
  {
    code: 20,
    name: "ENOTDIR",
    category: "fs",
    desc: "Not a directory",
    descEs: "No es un directorio",
  },
  {
    code: 21,
    name: "EISDIR",
    category: "fs",
    desc: "Is a directory",
    descEs: "Es un directorio",
  },
  {
    code: 22,
    name: "EINVAL",
    category: "arg",
    desc: "Invalid argument",
    descEs: "Argumento inválido",
  },
  {
    code: 24,
    name: "EMFILE",
    category: "io",
    desc: "Too many open files",
    descEs: "Demasiados archivos abiertos (límite FD)",
  },
  {
    code: 28,
    name: "ENOSPC",
    category: "fs",
    desc: "No space left on device",
    descEs: "No queda espacio en el dispositivo",
  },
  {
    code: 32,
    name: "EPIPE",
    category: "io",
    desc: "Broken pipe",
    descEs: "Tubería rota (lector cerrado)",
  },
  {
    code: 98,
    name: "EADDRINUSE",
    category: "net",
    desc: "Address already in use",
    descEs: "Dirección o puerto ya en uso",
  },
  {
    code: 104,
    name: "ECONNRESET",
    category: "net",
    desc: "Connection reset by peer",
    descEs: "Conexión reiniciada por el extremo remoto",
  },
  {
    code: 110,
    name: "ETIMEDOUT",
    category: "net",
    desc: "Connection timed out",
    descEs: "Tiempo de conexión agotado",
  },
  {
    code: 111,
    name: "ECONNREFUSED",
    category: "net",
    desc: "Connection refused",
    descEs: "Conexión rechazada",
  },
]);

export const POSIX_OPEN_FLAGS = Object.freeze([
  {
    name: "O_RDONLY",
    hex: "0x000000",
    octal: "00",
    category: "access",
    desc: "Open for reading only",
    descEs: "Abrir solo para lectura",
  },
  {
    name: "O_WRONLY",
    hex: "0x000001",
    octal: "01",
    category: "access",
    desc: "Open for writing only",
    descEs: "Abrir solo para escritura",
  },
  {
    name: "O_RDWR",
    hex: "0x000002",
    octal: "02",
    category: "access",
    desc: "Open for reading and writing",
    descEs: "Abrir para lectura y escritura",
  },
  {
    name: "O_CREAT",
    hex: "0x000040",
    octal: "0100",
    category: "create",
    desc: "Create file if it does not exist",
    descEs: "Crear el archivo si no existe",
  },
  {
    name: "O_EXCL",
    hex: "0x000080",
    octal: "0200",
    category: "create",
    desc: "Fail with EEXIST if file already exists (with O_CREAT)",
    descEs: "Fallar con EEXIST si ya existe (junto a O_CREAT)",
  },
  {
    name: "O_TRUNC",
    hex: "0x000200",
    octal: "01000",
    category: "create",
    desc: "Truncate existing regular file to length 0",
    descEs: "Truncar archivo regular existente a longitud 0",
  },
  {
    name: "O_APPEND",
    hex: "0x000400",
    octal: "02000",
    category: "status",
    desc: "Atomic seek to end before each write",
    descEs: "Posicionamiento atómico al final en cada escritura",
  },
  {
    name: "O_NONBLOCK",
    hex: "0x000800",
    octal: "04000",
    category: "status",
    desc: "Non-blocking I/O; return EAGAIN instead of blocking",
    descEs: "E/S no bloqueante; devuelve EAGAIN en lugar de bloquear",
  },
  {
    name: "O_DIRECTORY",
    hex: "0x010000",
    octal: "0200000",
    category: "safety",
    desc: "Fail with ENOTDIR unless pathname is a directory",
    descEs: "Fallar con ENOTDIR si la ruta no es un directorio",
  },
  {
    name: "O_NOFOLLOW",
    hex: "0x020000",
    octal: "0400000",
    category: "safety",
    desc: "Fail with ELOOP if final component is a symlink",
    descEs: "Fallar con ELOOP si el componente final es un enlace simbólico",
  },
  {
    name: "O_CLOEXEC",
    hex: "0x080000",
    octal: "02000000",
    category: "safety",
    desc: "Atomically set FD_CLOEXEC across execve(2)",
    descEs: "Activar FD_CLOEXEC de forma atómica tras execve(2)",
  },
  {
    name: "O_SYNC",
    hex: "0x101000",
    octal: "04010000",
    category: "status",
    desc: "Synchronous I/O: wait for data and metadata flush",
    descEs: "E/S síncrona: esperar volcado de datos y metadatos",
  },
]);

export function filterPosixRef(query, items) {
  if (!Array.isArray(items)) {
    return [];
  }
  const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
  if (!needle) {
    return items.slice();
  }
  return items.filter((item) => {
    const haystack = [
      item.name,
      item.code !== undefined ? String(item.code) : "",
      item.hex,
      item.octal,
      item.category,
      item.desc,
      item.descEs,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}
