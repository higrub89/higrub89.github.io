#![cfg_attr(all(not(test), target_arch = "wasm32"), no_std)]
#![deny(unsafe_code)]

use core::sync::atomic::{AtomicBool, AtomicI32, AtomicU32, AtomicU8, Ordering};

/// Wire length of an AEGIS CAN-FD security-wrapped telemetry frame.
pub const FRAME_LEN: usize = 48;
/// Byte slice covered by CRC-32C (Castagnoli): `[0..24]`.
pub const CRC_RANGE_END: usize = 24;
/// Byte offset of CRC-32C big-endian u32 trailer: `[24..28]`.
pub const CRC_OFFSET: usize = 24;
/// Byte slice covered by HMAC-SHA256: `[0..28]`.
pub const HMAC_RANGE_END: usize = 28;
/// Byte offset of truncated 20-byte HMAC-SHA256 tag: `[28..48]`.
pub const HMAC_OFFSET: usize = 28;
/// Length of the truncated HMAC-SHA256 tag.
pub const HMAC_TAG_LEN: usize = 20;
/// Consecutive authentication or anti-replay faults required to latch SAFE_STATE.
pub const SAFE_STATE_THRESHOLD: u32 = 3;

/// Status bitmask flags returned by `aegis_validate_frame`.
pub const STATUS_OK: u32 = 0;
pub const STATUS_CRC_MISMATCH: u32 = 1 << 0;
pub const STATUS_HMAC_MISMATCH: u32 = 1 << 1;
pub const STATUS_REPLAY_DETECTED: u32 = 1 << 2;
pub const STATUS_SAFE_STATE_LATCHED: u32 = 1 << 3;

/// Metric codes accepted by `aegis_get_metric`.
pub const METRIC_LAST_SEQ: u32 = 0;
pub const METRIC_FAULT_COUNT: u32 = 1;
pub const METRIC_SAFE_STATE: u32 = 2;
pub const METRIC_VOLTAGE_MV: u32 = 3;
pub const METRIC_TEMP_DC: u32 = 4;
pub const METRIC_CURRENT_MA: u32 = 5;
pub const METRIC_COMPUTED_CRC32C: u32 = 6;

/// Public demo key for the interactive browser laboratory (never used in production hardware).
const DEMO_KEY: &[u8; 32] = b"AEGIS-CAN-FD-DEMO-KEY-2026-DO326";

static FRAME_BUF: [AtomicU8; FRAME_LEN] = [const { AtomicU8::new(0) }; FRAME_LEN];
static LAST_SEQ: AtomicU32 = AtomicU32::new(0);
static FAULT_COUNT: AtomicU32 = AtomicU32::new(0);
static SAFE_STATE: AtomicBool = AtomicBool::new(false);
static LAST_VOLTAGE_MV: AtomicU32 = AtomicU32::new(0);
static LAST_TEMP_DC: AtomicI32 = AtomicI32::new(0);
static LAST_CURRENT_MA: AtomicI32 = AtomicI32::new(0);
static LAST_CRC32C: AtomicU32 = AtomicU32::new(0);

#[cfg(all(not(test), target_arch = "wasm32"))]
#[panic_handler]
fn panic(_info: &core::panic::PanicInfo<'_>) -> ! {
    loop {}
}

/// Computes CRC-32C (Castagnoli, reflected polynomial `0x82F6_3B78`).
pub fn crc32c(data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    let mut i = 0;
    while i < data.len() {
        crc ^= data[i] as u32;
        let mut bit = 0;
        while bit < 8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0x82F6_3B78 & mask);
            bit += 1;
        }
        i += 1;
    }
    !crc
}

const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const SHA256_INIT: [u32; 8] = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

struct Sha256 {
    state: [u32; 8],
    block: [u8; 64],
    block_len: usize,
    total_len: u64,
}

impl Sha256 {
    const fn new() -> Self {
        Self {
            state: SHA256_INIT,
            block: [0u8; 64],
            block_len: 0,
            total_len: 0,
        }
    }

    fn compress(state: &mut [u32; 8], block: &[u8; 64]) {
        let mut w = [0u32; 64];
        let mut i = 0;
        while i < 16 {
            let base = i * 4;
            w[i] = u32::from_be_bytes([block[base], block[base + 1], block[base + 2], block[base + 3]]);
            i += 1;
        }
        while i < 64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
            i += 1;
        }

        let mut a = state[0];
        let mut b = state[1];
        let mut c = state[2];
        let mut d = state[3];
        let mut e = state[4];
        let mut f = state[5];
        let mut g = state[6];
        let mut h = state[7];

        let mut j = 0;
        while j < 64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[j])
                .wrapping_add(w[j]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
            j += 1;
        }

        state[0] = state[0].wrapping_add(a);
        state[1] = state[1].wrapping_add(b);
        state[2] = state[2].wrapping_add(c);
        state[3] = state[3].wrapping_add(d);
        state[4] = state[4].wrapping_add(e);
        state[5] = state[5].wrapping_add(f);
        state[6] = state[6].wrapping_add(g);
        state[7] = state[7].wrapping_add(h);
    }

    fn update(&mut self, data: &[u8]) {
        self.total_len = self.total_len.wrapping_add(data.len() as u64);
        let mut offset = 0;
        while offset < data.len() {
            let space = 64 - self.block_len;
            let remaining = data.len() - offset;
            let take = if remaining < space { remaining } else { space };
            self.block[self.block_len..self.block_len + take].copy_from_slice(&data[offset..offset + take]);
            self.block_len += take;
            offset += take;
            if self.block_len == 64 {
                Self::compress(&mut self.state, &self.block);
                self.block_len = 0;
            }
        }
    }

    fn finalize(mut self) -> [u8; 32] {
        let bit_len = self.total_len.wrapping_mul(8);
        self.block[self.block_len] = 0x80;
        self.block_len += 1;

        if self.block_len > 56 {
            while self.block_len < 64 {
                self.block[self.block_len] = 0;
                self.block_len += 1;
            }
            Self::compress(&mut self.state, &self.block);
            self.block_len = 0;
        }

        while self.block_len < 56 {
            self.block[self.block_len] = 0;
            self.block_len += 1;
        }
        self.block[56..64].copy_from_slice(&bit_len.to_be_bytes());
        Self::compress(&mut self.state, &self.block);

        let mut out = [0u8; 32];
        let mut i = 0;
        while i < 8 {
            let bytes = self.state[i].to_be_bytes();
            let base = i * 4;
            out[base..base + 4].copy_from_slice(&bytes);
            i += 1;
        }
        out
    }
}

/// Computes SHA-256 digest in pure `no_std` Rust.
pub fn sha256(data: &[u8]) -> [u8; 32] {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hasher.finalize()
}

/// Computes RFC 4231 HMAC-SHA256.
pub fn hmac_sha256(key: &[u8], message: &[u8]) -> [u8; 32] {
    let mut key_block = [0u8; 64];
    if key.len() > 64 {
        let digest = sha256(key);
        key_block[..32].copy_from_slice(&digest);
    } else {
        key_block[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0u8; 64];
    let mut opad = [0u8; 64];
    let mut i = 0;
    while i < 64 {
        ipad[i] = key_block[i] ^ 0x36;
        opad[i] = key_block[i] ^ 0x5c;
        i += 1;
    }

    let mut inner = Sha256::new();
    inner.update(&ipad);
    inner.update(message);
    let inner_digest = inner.finalize();

    let mut outer = Sha256::new();
    outer.update(&opad);
    outer.update(&inner_digest);
    outer.finalize()
}

fn read_u32_be(buf: &[u8; FRAME_LEN], offset: usize) -> u32 {
    u32::from_be_bytes([buf[offset], buf[offset + 1], buf[offset + 2], buf[offset + 3]])
}

fn read_i32_be(buf: &[u8; FRAME_LEN], offset: usize) -> i32 {
    i32::from_be_bytes([buf[offset], buf[offset + 1], buf[offset + 2], buf[offset + 3]])
}

fn load_frame() -> [u8; FRAME_LEN] {
    let mut buf = [0u8; FRAME_LEN];
    let mut i = 0;
    while i < FRAME_LEN {
        buf[i] = FRAME_BUF[i].load(Ordering::Relaxed);
        i += 1;
    }
    buf
}

fn constant_time_eq_20(a: &[u8], b: &[u8]) -> bool {
    let mut diff: u8 = 0;
    let mut i = 0;
    while i < HMAC_TAG_LEN {
        diff |= a[i] ^ b[i];
        i += 1;
    }
    diff == 0
}

// SAFETY: Exported symbol name `aegis_reset_state` is unique within this cdylib; body uses only safe atomics.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_reset_state() {
    let mut i = 0;
    while i < FRAME_LEN {
        FRAME_BUF[i].store(0, Ordering::Relaxed);
        i += 1;
    }
    LAST_SEQ.store(0, Ordering::Relaxed);
    FAULT_COUNT.store(0, Ordering::Relaxed);
    SAFE_STATE.store(false, Ordering::Relaxed);
    LAST_VOLTAGE_MV.store(0, Ordering::Relaxed);
    LAST_TEMP_DC.store(0, Ordering::Relaxed);
    LAST_CURRENT_MA.store(0, Ordering::Relaxed);
    LAST_CRC32C.store(0, Ordering::Relaxed);
}

// SAFETY: Exported symbol name `aegis_set_byte` is unique within this cdylib; index is bounds-checked.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_set_byte(idx: u32, val: u32) {
    let index = idx as usize;
    if index < FRAME_LEN {
        FRAME_BUF[index].store((val & 0xFF) as u8, Ordering::Relaxed);
    }
}

// SAFETY: Exported symbol name `aegis_get_byte` is unique within this cdylib; index is bounds-checked.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_get_byte(idx: u32) -> u32 {
    let index = idx as usize;
    if index < FRAME_LEN {
        FRAME_BUF[index].load(Ordering::Relaxed) as u32
    } else {
        0
    }
}

// SAFETY: Exported symbol name `aegis_sign_demo_frame` is unique within this cdylib; body is pure safe Rust.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_sign_demo_frame() -> u32 {
    let mut buf = load_frame();
    let crc = crc32c(&buf[..CRC_RANGE_END]);
    let crc_bytes = crc.to_be_bytes();
    buf[CRC_OFFSET..CRC_OFFSET + 4].copy_from_slice(&crc_bytes);

    let tag = hmac_sha256(DEMO_KEY, &buf[..HMAC_RANGE_END]);
    buf[HMAC_OFFSET..FRAME_LEN].copy_from_slice(&tag[..HMAC_TAG_LEN]);

    let mut i = CRC_OFFSET;
    while i < FRAME_LEN {
        FRAME_BUF[i].store(buf[i], Ordering::Relaxed);
        i += 1;
    }
    LAST_CRC32C.store(crc, Ordering::Relaxed);
    crc
}

// SAFETY: Exported symbol name `aegis_validate_frame` is unique within this cdylib; body is pure safe Rust.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_validate_frame() -> u32 {
    let buf = load_frame();

    let seq = read_u32_be(&buf, 4);
    let voltage_mv = read_u32_be(&buf, 8);
    let temp_dc = read_i32_be(&buf, 12);
    let current_ma = read_i32_be(&buf, 16);
    let stored_crc = read_u32_be(&buf, CRC_OFFSET);

    let computed_crc = crc32c(&buf[..CRC_RANGE_END]);
    let computed_tag = hmac_sha256(DEMO_KEY, &buf[..HMAC_RANGE_END]);

    LAST_VOLTAGE_MV.store(voltage_mv, Ordering::Relaxed);
    LAST_TEMP_DC.store(temp_dc, Ordering::Relaxed);
    LAST_CURRENT_MA.store(current_ma, Ordering::Relaxed);
    LAST_CRC32C.store(computed_crc, Ordering::Relaxed);

    let mut status = STATUS_OK;
    if computed_crc != stored_crc {
        status |= STATUS_CRC_MISMATCH;
    }
    if !constant_time_eq_20(&computed_tag[..HMAC_TAG_LEN], &buf[HMAC_OFFSET..FRAME_LEN]) {
        status |= STATUS_HMAC_MISMATCH;
    }

    let last_seq = LAST_SEQ.load(Ordering::Relaxed);
    if seq <= last_seq {
        status |= STATUS_REPLAY_DETECTED;
    }

    if SAFE_STATE.load(Ordering::Relaxed) {
        return status | STATUS_SAFE_STATE_LATCHED;
    }

    if status != STATUS_OK {
        let next_faults = FAULT_COUNT.load(Ordering::Relaxed).saturating_add(1);
        FAULT_COUNT.store(next_faults, Ordering::Relaxed);
        if next_faults >= SAFE_STATE_THRESHOLD {
            SAFE_STATE.store(true, Ordering::Relaxed);
            status |= STATUS_SAFE_STATE_LATCHED;
        }
        return status;
    }

    LAST_SEQ.store(seq, Ordering::Relaxed);
    FAULT_COUNT.store(0, Ordering::Relaxed);
    STATUS_OK
}

// SAFETY: Exported symbol name `aegis_get_metric` is unique within this cdylib; body uses only safe atomic loads.
#[allow(unsafe_code)]
#[no_mangle]
pub extern "C" fn aegis_get_metric(code: u32) -> i32 {
    match code {
        METRIC_LAST_SEQ => LAST_SEQ.load(Ordering::Relaxed) as i32,
        METRIC_FAULT_COUNT => FAULT_COUNT.load(Ordering::Relaxed) as i32,
        METRIC_SAFE_STATE => {
            if SAFE_STATE.load(Ordering::Relaxed) {
                1
            } else {
                0
            }
        }
        METRIC_VOLTAGE_MV => LAST_VOLTAGE_MV.load(Ordering::Relaxed) as i32,
        METRIC_TEMP_DC => LAST_TEMP_DC.load(Ordering::Relaxed),
        METRIC_CURRENT_MA => LAST_CURRENT_MA.load(Ordering::Relaxed),
        METRIC_COMPUTED_CRC32C => LAST_CRC32C.load(Ordering::Relaxed) as i32,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    // Serialize tests that touch global atomic gateway state.
    static TEST_LOCK: Mutex<()> = Mutex::new(());

    fn load_sample_frame(can_id: u32, seq: u32, voltage_mv: u32, temp_dc: i32, current_ma: i32, flags: u32) {
        let mut raw = [0u8; CRC_RANGE_END];
        raw[0..4].copy_from_slice(&can_id.to_be_bytes());
        raw[4..8].copy_from_slice(&seq.to_be_bytes());
        raw[8..12].copy_from_slice(&voltage_mv.to_be_bytes());
        raw[12..16].copy_from_slice(&temp_dc.to_be_bytes());
        raw[16..20].copy_from_slice(&current_ma.to_be_bytes());
        raw[20..24].copy_from_slice(&flags.to_be_bytes());
        for (idx, b) in raw.iter().enumerate() {
            aegis_set_byte(idx as u32, *b as u32);
        }
        let _ = aegis_sign_demo_frame();
    }

    #[test]
    fn crc32c_matches_iscsi_check_vector() {
        assert_eq!(crc32c(b"123456789"), 0xE306_9283);
    }

    #[test]
    fn sha256_and_hmac_match_standard_vectors() {
        let digest = sha256(b"abc");
        let expected_sha = [
            0xba, 0x78, 0x16, 0xbf, 0x8f, 0x01, 0xcf, 0xea, 0x41, 0x41, 0x40, 0xde, 0x5d, 0xae, 0x22, 0x23,
            0xb0, 0x03, 0x61, 0xa3, 0x96, 0x17, 0x7a, 0x9c, 0xb4, 0x10, 0xff, 0x61, 0xf2, 0x00, 0x15, 0xad,
        ];
        assert_eq!(digest, expected_sha);

        // RFC 4231 Test Case 2 (key = "Jefe", data = "what do ya want for nothing?")
        let mac = hmac_sha256(b"Jefe", b"what do ya want for nothing?");
        let expected_mac = [
            0x5b, 0xdc, 0xc1, 0x46, 0xbf, 0x60, 0x75, 0x4e, 0x6a, 0x04, 0x24, 0x26, 0x08, 0x95, 0x75, 0xc7,
            0x5a, 0x00, 0x3f, 0x08, 0x9d, 0x27, 0x39, 0x83, 0x9d, 0xec, 0x58, 0xb9, 0x64, 0xec, 0x38, 0x43,
        ];
        assert_eq!(mac, expected_mac);
    }

    #[test]
    fn validates_signed_frame_and_updates_metrics() {
        let _guard = TEST_LOCK.lock().unwrap();
        aegis_reset_state();
        load_sample_frame(0x0000_0142, 1, 28_450, 315, -1_250, 0x01);

        assert_eq!(aegis_validate_frame(), STATUS_OK);
        assert_eq!(aegis_get_metric(METRIC_LAST_SEQ), 1);
        assert_eq!(aegis_get_metric(METRIC_FAULT_COUNT), 0);
        assert_eq!(aegis_get_metric(METRIC_SAFE_STATE), 0);
        assert_eq!(aegis_get_metric(METRIC_VOLTAGE_MV), 28_450);
        assert_eq!(aegis_get_metric(METRIC_TEMP_DC), 315);
        assert_eq!(aegis_get_metric(METRIC_CURRENT_MA), -1_250);
    }

    #[test]
    fn detects_crc_bit_flip_and_hmac_corruption() {
        let _guard = TEST_LOCK.lock().unwrap();
        aegis_reset_state();
        load_sample_frame(0x0000_0142, 1, 28_000, 250, 500, 0);

        // Flip payload bit (invalidates both CRC-32C and HMAC-SHA256)
        let orig = aegis_get_byte(10);
        aegis_set_byte(10, orig ^ 0x04);
        let status = aegis_validate_frame();
        assert_ne!(status & STATUS_CRC_MISMATCH, 0);
        assert_ne!(status & STATUS_HMAC_MISMATCH, 0);
        assert_eq!(aegis_get_metric(METRIC_FAULT_COUNT), 1);

        // Restore valid frame, then corrupt only HMAC tag byte
        load_sample_frame(0x0000_0142, 2, 28_000, 250, 500, 0);
        let tag_byte = aegis_get_byte(30);
        aegis_set_byte(30, tag_byte ^ 0x80);
        let hmac_status = aegis_validate_frame();
        assert_eq!(hmac_status & STATUS_CRC_MISMATCH, 0);
        assert_ne!(hmac_status & STATUS_HMAC_MISMATCH, 0);
        assert_eq!(aegis_get_metric(METRIC_FAULT_COUNT), 2);
    }

    #[test]
    fn detects_replay_and_latches_safe_state_after_three_faults() {
        let _guard = TEST_LOCK.lock().unwrap();
        aegis_reset_state();
        load_sample_frame(0x0000_0142, 10, 28_100, 260, 400, 0);
        assert_eq!(aegis_validate_frame(), STATUS_OK);

        // Fault 1: replay seq 10
        assert_eq!(aegis_validate_frame(), STATUS_REPLAY_DETECTED);
        assert_eq!(aegis_get_metric(METRIC_FAULT_COUNT), 1);
        assert_eq!(aegis_get_metric(METRIC_SAFE_STATE), 0);

        // Fault 2: replay seq 9
        load_sample_frame(0x0000_0142, 9, 28_100, 260, 400, 0);
        assert_eq!(aegis_validate_frame(), STATUS_REPLAY_DETECTED);
        assert_eq!(aegis_get_metric(METRIC_FAULT_COUNT), 2);
        assert_eq!(aegis_get_metric(METRIC_SAFE_STATE), 0);

        // Fault 3: replay triggers SAFE_STATE latch
        let latched = aegis_validate_frame();
        assert_ne!(latched & STATUS_REPLAY_DETECTED, 0);
        assert_ne!(latched & STATUS_SAFE_STATE_LATCHED, 0);
        assert_eq!(aegis_get_metric(METRIC_SAFE_STATE), 1);

        // Even a fresh valid frame stays latched until explicit reset
        load_sample_frame(0x0000_0142, 11, 28_200, 265, 410, 0);
        let still_latched = aegis_validate_frame();
        assert_ne!(still_latched & STATUS_SAFE_STATE_LATCHED, 0);

        // Explicit reset clears latch and accepts frame seq 11
        aegis_reset_state();
        load_sample_frame(0x0000_0142, 11, 28_200, 265, 410, 0);
        assert_eq!(aegis_validate_frame(), STATUS_OK);
        assert_eq!(aegis_get_metric(METRIC_SAFE_STATE), 0);
    }
}
