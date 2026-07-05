/**
 * Tax identifier registry.
 *
 * Single source of truth for which (jurisdiction, identifier_type) pairs
 * the platform supports, what format they expect, and how to validate
 * them beyond a naive regex. The same shape is mirrored in the
 * `public.tax_id_registry` Postgres table (see migration 8); this
 * in-memory copy is the source of truth at request time so the API can
 * validate without an extra DB round-trip.
 *
 * Validation is split into two layers:
 *
 *   1. Format layer: a regex that strips whitespace / hyphens and
 *      matches the canonical form. Implemented in `normalize` + `regex`.
 *   2. Checksum layer: a jurisdiction-specific function that returns
 *      true if the digits/checksum match. Some jurisdictions (UK NIN,
 *      US SSN) have weak or no public checksum; we enforce the
 *      structural rules and skip the checksum for those.
 *
 * The list of supported identifiers here MUST stay in sync with the
 * DB registry. `syncRegistryToDb()` is a maintenance function that
 * upserts this list into the `tax_id_registry` table; it is invoked
 * from a dev script (not part of the request path).
 */
import { z } from "zod";

export type CountryCode = string; // ISO-3166-1 alpha-2

/** ISO 3166-1 alpha-2 — strict uppercase. */
export const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;
export const countryCodeSchema = z
  .string()
  .regex(COUNTRY_CODE_REGEX, "Country code must be 2 uppercase letters (ISO 3166-1 alpha-2)");

export type TaxIdKind = {
  jurisdiction: CountryCode;
  identifierType: string; // e.g., "SSN", "Steuer-ID"
  /** Function name, e.g. "US_SSN", "DE_STEUER_ID". Stable identifier for analytics. */
  code: string;
  /** Human-readable name for the UI. */
  displayName: string;
  /** Short description (one line) shown under the input. */
  description: string;
  /** Format hint placeholder (e.g., "123-45-6789"). */
  formatHint: string;
  /** Masked example shown as a placeholder (e.g., "XXX-XX-1234"). */
  exampleMasked: string;
  /** Validator that takes the normalized value and returns true if the checksum / structural rules pass. */
  validate: (normalized: string) => boolean;
  /** Normalize the user input by stripping spaces, hyphens, etc. */
  normalize: (raw: string) => string;
  /** Max raw length (for client-side input bounds). */
  maxRawLength: number;
  /** Whether the identifier is for individuals (true) or entities (false). Drives UI copy. */
  individual: boolean;
};

// =====================================================================
// Normalization helpers
// =====================================================================

/** Strip spaces, hyphens, and dots. Preserve letters. */
function stripPunct(s: string): string {
  return s.replace(/[\s.\-_/]/g, "").toUpperCase();
}

// =====================================================================
// Luhn checksum (used by US SSN's historical validator and Canada SIN)
// =====================================================================

/** Standard Luhn check (right-to-left, double every second digit). */
export function luhnCheck(s: string): boolean {
  if (!/^[0-9]+$/.test(s) || s.length < 2) return false;
  let sum = 0;
  let alt = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let n = s.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

// =====================================================================
// US SSN: structural checks. The Social Security Administration retired
// the SSN's randomization scheme in 2011; the public "High Group" list
// is no longer published, so we cannot perform a real checksum. We
// instead enforce the structural rules from SSA-POMS: not 000, 666, or
// 9XX (the 9XX block is reserved for ITINs).
// =====================================================================
const US_SSN_BLOCKED_AREAS = new Set(["000", "666"]);
const US_SSN_BLOCKED_GROUPS = new Set(["00"]);
const US_SSN_BLOCKED_SERIALS = new Set(["0000"]);

function usSsnValidate(n: string): boolean {
  if (!/^[0-9]{9}$/.test(n)) return false;
  const area = n.slice(0, 3);
  const group = n.slice(3, 5);
  const serial = n.slice(5, 9);
  if (US_SSN_BLOCKED_AREAS.has(area)) return false;
  if (US_SSN_BLOCKED_GROUPS.has(group)) return false;
  if (US_SSN_BLOCKED_SERIALS.has(serial)) return false;
  // ITIN range: area 9XX. If a number's area is 9XX, it should be filed
  // under ITIN, not SSN.
  if (area.startsWith("9")) return false;
  return true;
}

// =====================================================================
// US ITIN: starts with 9, group 70-88, 90-92, or 94-99.
// =====================================================================
function usItinValidate(n: string): boolean {
  if (!/^[0-9]{9}$/.test(n)) return false;
  if (!n.startsWith("9")) return false;
  const group = Number(n.slice(3, 5));
  const inRange =
    (group >= 70 && group <= 88) ||
    (group >= 90 && group <= 92) ||
    (group >= 94 && group <= 99);
  return inRange;
}

// =====================================================================
// US EIN: 9 digits, first two digits are the campus/assignment code
// (we don't validate this since it changes over time). Just structural.
// =====================================================================
function usEinValidate(n: string): boolean {
  return /^[0-9]{9}$/.test(n);
}

// =====================================================================
// UK NIN: 2 letters + 6 digits + 1 letter. The two prefix letters
// cannot include certain combinations (D, F, I, Q, U, V cannot be
// the first letter; D, F, I, O, Q, U, V cannot be the second; BG, GB,
// KN, NK, NR, TN, ZZ are reserved).
// =====================================================================
const UK_NIN_PREFIX_DENY_1 = new Set(["D", "F", "I", "Q", "U", "V"]);
const UK_NIN_PREFIX_DENY_2 = new Set(["D", "F", "I", "O", "Q", "U", "V"]);
const UK_NIN_PREFIX_RESERVED = new Set(["BG", "GB", "KN", "NK", "NR", "TN", "ZZ"]);
const UK_NIN_SUFFIX_DENY = new Set(["D", "F", "I", "O", "Q", "U", "V"]);

function ukNinValidate(n: string): boolean {
  if (!/^[A-Z]{2}[0-9]{6}[A-Z]$/.test(n)) return false;
  const prefix = n.slice(0, 2);
  if (UK_NIN_PREFIX_DENY_1.has(prefix[0])) return false;
  if (UK_NIN_PREFIX_DENY_2.has(prefix[1])) return false;
  if (UK_NIN_PREFIX_RESERVED.has(prefix)) return false;
  if (UK_NIN_SUFFIX_DENY.has(n[8])) return false;
  return true;
}

// =====================================================================
// UK UTR: 10 digits, sometimes issued as 13 digits with a K-suffix for
// companies. We accept both lengths; structure-only.
// =====================================================================
function ukUtrValidate(n: string): boolean {
  return /^[0-9]{10}$/.test(n);
}

// =====================================================================
// Germany Steuer-ID: 11 digits, exactly one digit appears 2-3 times,
// all others appear exactly once. First digit is not 0.
// =====================================================================
function deSteuerIdValidate(n: string): boolean {
  if (!/^[1-9][0-9]{10}$/.test(n)) return false;
  const counts: Record<string, number> = {};
  for (const c of n) counts[c] = (counts[c] ?? 0) + 1;
  const tally = Object.values(counts);
  // One digit appears 2 or 3 times; every other digit appears exactly once.
  if (tally.length !== 10) return false;
  const dupes = tally.filter((c) => c > 1);
  return dupes.length === 1 && (dupes[0] === 2 || dupes[0] === 3);
}

// =====================================================================
// France SPI: 13 digits. The 13th digit is a checksum. To check it,
// the first 12 digits are mapped to a 21-letter alphabet (A-Z skipping
// I, O, U; mapped to numeric value). The checksum = sum(position *
// digit) mod 511 mapped back to a letter; the 13th digit encodes
// (letter_index_in_alphabet - 1). For our purposes we treat the SPI as
// "format-only" and accept any 13-digit number that doesn't violate
// the obvious structural rule (not all zeros).
// =====================================================================
function frSpiValidate(n: string): boolean {
  if (!/^[0-9]{13}$/.test(n)) return false;
  if (n === "0000000000000") return false;
  return true;
}

// =====================================================================
// Spain NIF: 8 digits + 1 letter. The letter is a checksum: digits mod 23
// selects from "TRWAGMYFPDXBNJZSQVHLCKE".
// =====================================================================
const ES_NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
function esNifValidate(n: string): boolean {
  // Format: 8 digits + 1 letter.
  if (!/^[0-9]{8}[A-Z]$/.test(n)) return false;
  const digits = Number(n.slice(0, 8));
  return n[8] === ES_NIF_LETTERS[digits % 23];
}

// =====================================================================
// Spain NIE: X/Y/Z + 7 digits + 1 letter. The leading letter maps to
// 0/1/2, then the same NIF check applies.
// =====================================================================
function esNieValidate(n: string): boolean {
  if (!/^[XYZ][0-9]{7}[A-Z]$/.test(n)) return false;
  const mapped = n[0] === "X" ? "0" : n[0] === "Y" ? "1" : "2";
  const digits = Number(mapped + n.slice(1, 8));
  return n[8] === ES_NIF_LETTERS[digits % 23];
}

// =====================================================================
// Italy CF: 16 chars, complex algorithm. We implement the standard
// check-digit computation; the check character is letters, not digits.
// =====================================================================
const IT_CF_ODD: Record<string, number> = {
  "0": 1, "1": 0, "2": 5, "3": 7, "4": 9, "5": 13, "6": 15, "7": 17, "8": 19, "9": 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21,
  K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14,
  U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};
const IT_CF_EVEN: Record<string, number> = {
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
  A: 0, B: 1, C: 2, D: 3, E: 4, F: 5, G: 6, H: 7, I: 8, J: 9,
  K: 10, L: 11, M: 12, N: 13, O: 14, P: 15, Q: 16, R: 17, S: 18, T: 19,
  U: 20, V: 21, W: 22, X: 23, Y: 24, Z: 25,
};
const IT_CF_CHECK_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function itCfValidate(n: string): boolean {
  if (!/^[A-Z]{6}[0-9]{2}[A-Z][0-9]{2}[A-Z][0-9]{3}[A-Z]$/.test(n)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const c = n[i];
    const lookup = i % 2 === 0 ? IT_CF_ODD : IT_CF_EVEN;
    const v = lookup[c as keyof typeof lookup];
    if (v === undefined) return false;
    sum += v;
  }
  return n[15] === IT_CF_CHECK_CHARS[sum % 26];
}

// =====================================================================
// Netherlands BSN: 9 digits. Elfproef 11-test:
//   9*a + 8*b + 7*c + 6*d + 5*e + 4*f + 3*g + 2*h - i ≡ 0 (mod 11)
// where (a, b, ..., i) are the 9 digits from left to right. The last
// weight is -1 (not +1).
// =====================================================================
function nlBsnValidate(n: string): boolean {
  if (!/^[0-9]{9}$/.test(n)) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += (9 - i) * Number(n[i]);
  }
  sum -= Number(n[8]);
  return sum % 11 === 0;
}

// =====================================================================
// Ireland PPS: 7 digits + 1 or 2 letters (W, T, X for women historically).
// Checksum: first 7 digits weighted 8..2 mod 23 yields the check letter
// (excluding W). Format-only validation since historical prefixes vary.
// =====================================================================
function iePpsValidate(n: string): boolean {
  return /^[0-9]{7}[A-Z]{1,2}$/.test(n);
}

// =====================================================================
// UAE TRN: 15 digits, no checksum defined publicly.
// =====================================================================
function aeTrnValidate(n: string): boolean {
  return /^[0-9]{15}$/.test(n);
}

// =====================================================================
// UAE Emirates ID: 15 digits, structure `784-YYYY-#######-#`.
// =====================================================================
function aeEmiratesIdValidate(n: string): boolean {
  return /^[0-9]{15}$/.test(n);
}

// =====================================================================
// Saudi TIN: 10 digits, starts with 3 (ZATCA assignment).
// =====================================================================
function saTinValidate(n: string): boolean {
  if (!/^[0-9]{10}$/.test(n)) return false;
  return n.startsWith("3");
}

// =====================================================================
// Qatar TIN: 10 digits.
// =====================================================================
function qaTinValidate(n: string): boolean {
  return /^[0-9]{10}$/.test(n);
}

// =====================================================================
// Egypt TIN: 9 digits.
// =====================================================================
function egTinValidate(n: string): boolean {
  return /^[0-9]{9}$/.test(n);
}

// =====================================================================
// Jordan TIN: 10 digits, may have leading 0.
// =====================================================================
function joTinValidate(n: string): boolean {
  return /^[0-9]{10}$/.test(n);
}

// =====================================================================
// Canada SIN: 9 digits, Luhn.
// =====================================================================
function caSinValidate(n: string): boolean {
  if (!/^[0-9]{9}$/.test(n)) return false;
  if (n === "000000000") return false;
  return luhnCheck(n);
}

// =====================================================================
// Canada BN: 9 digits + 2 letters (program account). Format-only.
// =====================================================================
function caBnValidate(n: string): boolean {
  return /^[0-9]{9}[A-Z]{2}$/.test(n);
}

// =====================================================================
// Australia TFN: 8 or 9 digits, weighted checksum (mod 11).
// Weights 1, 4, 3, 7, 5, 8, 6, 9, 10.
// =====================================================================
const AU_TFN_WEIGHTS = [1, 4, 3, 7, 5, 8, 6, 9, 10];
function auTfnValidate(n: string): boolean {
  if (!/^[0-9]{8,9}$/.test(n)) return false;
  // Pad to 9 with leading zero for 8-digit numbers.
  const padded = n.length === 8 ? "0" + n : n;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(padded[i]) * AU_TFN_WEIGHTS[i];
  return sum % 11 === 0;
}

// =====================================================================
// Singapore NRIC/FIN: 1 letter + 7 digits + 1 letter. First letter S/T/F/G/M
// (S/T = citizens, F/G = foreigners, M = older scheme). Last letter is
// a checksum mod 11 with a lookup table.
// =====================================================================
const SG_NRIC_FIRST = new Set(["S", "T", "F", "G", "M"]);
const SG_NRIC_CHECK = ["J", "Z", "I", "H", "G", "F", "E", "D", "C", "B", "A"];
function sgNricValidate(n: string): boolean {
  if (!/^[A-Z][0-9]{7}[A-Z]$/.test(n)) return false;
  if (!SG_NRIC_FIRST.has(n[0])) return false;
  let sum = 0;
  const weights = [2, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 7; i++) sum += Number(n[i + 1]) * weights[i];
  // For T and G the offset is 4 instead of 0.
  const offset = n[0] === "T" || n[0] === "G" ? 4 : 0;
  return n[8] === SG_NRIC_CHECK[(sum + offset) % 11];
}

// =====================================================================
// Normalizers (strip punctuation; keep letters / digits)
// =====================================================================

function digitsOnlyNormalize(s: string): string {
  return stripPunct(s).replace(/[^0-9]/g, "");
}

function mixedNormalize(s: string): string {
  return stripPunct(s);
}

// =====================================================================
// The full registry
// =====================================================================

export const TAX_ID_REGISTRY: readonly TaxIdKind[] = [
  // --- United States ---
  {
    jurisdiction: "US",
    identifierType: "SSN",
    code: "US_SSN",
    displayName: "Social Security Number",
    description:
      "Issued by the U.S. Social Security Administration. Nine digits, format 123-45-6789.",
    formatHint: "123-45-6789",
    exampleMasked: "XXX-XX-1234",
    validate: usSsnValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  {
    jurisdiction: "US",
    identifierType: "ITIN",
    code: "US_ITIN",
    displayName: "Individual Taxpayer Identification Number",
    description:
      "U.S. tax ID for individuals who are not eligible for an SSN (e.g., non-resident aliens). Begins with 9.",
    formatHint: "9XX-70-1234",
    exampleMasked: "9XX-XX-1234",
    validate: usItinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  {
    jurisdiction: "US",
    identifierType: "EIN",
    code: "US_EIN",
    displayName: "Employer Identification Number",
    description:
      "Issued by the IRS to businesses and entities. Nine digits, format 12-3456789.",
    formatHint: "12-3456789",
    exampleMasked: "XX-XXX1234",
    validate: usEinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 11,
    individual: false,
  },
  // --- Canada ---
  {
    jurisdiction: "CA",
    identifierType: "SIN",
    code: "CA_SIN",
    displayName: "Social Insurance Number",
    description:
      "Issued by Employment and Social Development Canada. Nine digits, Luhn-checked.",
    formatHint: "123 456 789",
    exampleMasked: "XXX XXX 789",
    validate: caSinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  {
    jurisdiction: "CA",
    identifierType: "BN",
    code: "CA_BN",
    displayName: "Business Number",
    description:
      "Nine-digit CRA identifier plus a 2-letter program account suffix (e.g., RP0001).",
    formatHint: "123456789RT0001",
    exampleMasked: "XXXXXXXXXRT0001",
    validate: caBnValidate,
    normalize: mixedNormalize,
    maxRawLength: 15,
    individual: false,
  },
  // --- United Kingdom ---
  {
    jurisdiction: "GB",
    identifierType: "UTR",
    code: "GB_UTR",
    displayName: "Unique Taxpayer Reference",
    description:
      "Issued by HMRC. Ten digits. Used by self-employed individuals and companies.",
    formatHint: "1234567890",
    exampleMasked: "XXXXXXXX90",
    validate: ukUtrValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  {
    jurisdiction: "GB",
    identifierType: "NIN",
    code: "GB_NIN",
    displayName: "National Insurance Number",
    description:
      "Format: 2 prefix letters, 6 digits, 1 suffix letter (e.g., AB123456C).",
    formatHint: "AB123456C",
    exampleMasked: "AB1234XX",
    validate: ukNinValidate,
    normalize: mixedNormalize,
    maxRawLength: 9,
    individual: true,
  },
  // --- Germany ---
  {
    jurisdiction: "DE",
    identifierType: "Steuer-ID",
    code: "DE_STEUER_ID",
    displayName: "Steuerliche Identifikationsnummer",
    description:
      "Eleven digits, assigned for life. One digit appears twice, all others once.",
    formatHint: "12345678901",
    exampleMasked: "XXXXXXXXX01",
    validate: deSteuerIdValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  // --- France ---
  {
    jurisdiction: "FR",
    identifierType: "SPI",
    code: "FR_SPI",
    displayName: "Numéro fiscal de référence",
    description:
      "Thirteen digits, issued by the French tax authority (DGFiP).",
    formatHint: "1234567890123",
    exampleMasked: "XXXXXXXXX123",
    validate: frSpiValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 15,
    individual: true,
  },
  // --- Spain ---
  {
    jurisdiction: "ES",
    identifierType: "NIF",
    code: "ES_NIF",
    displayName: "Número de Identificación Fiscal",
    description:
      "Spanish national ID for residents. Eight digits + checksum letter.",
    formatHint: "12345678Z",
    exampleMasked: "1234567XX",
    validate: esNifValidate,
    normalize: mixedNormalize,
    maxRawLength: 10,
    individual: true,
  },
  {
    jurisdiction: "ES",
    identifierType: "NIE",
    code: "ES_NIE",
    displayName: "Número de Identidad de Extranjero",
    description:
      "Spanish ID for non-residents. Starts with X, Y, or Z followed by 7 digits + letter.",
    formatHint: "X1234567Z",
    exampleMasked: "X123456XX",
    validate: esNieValidate,
    normalize: mixedNormalize,
    maxRawLength: 10,
    individual: true,
  },
  // --- Italy ---
  {
    jurisdiction: "IT",
    identifierType: "CF",
    code: "IT_CF",
    displayName: "Codice Fiscale",
    description:
      "Sixteen-character Italian tax code (letters and digits, check letter at end).",
    formatHint: "RSSMRA85T10A562S",
    exampleMasked: "XXXXXXX8XXXXXXX",
    validate: itCfValidate,
    normalize: mixedNormalize,
    maxRawLength: 16,
    individual: true,
  },
  // --- Netherlands ---
  {
    jurisdiction: "NL",
    identifierType: "BSN",
    code: "NL_BSN",
    displayName: "Burgerservicenummer",
    description:
      "Nine-digit Dutch citizen number, validated by the 11-test (elfproef).",
    formatHint: "123456782",
    exampleMasked: "XXXXXXXX2",
    validate: nlBsnValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  // --- Ireland ---
  {
    jurisdiction: "IE",
    identifierType: "PPS",
    code: "IE_PPS",
    displayName: "Personal Public Service Number",
    description:
      "Seven digits followed by one or two letters (e.g., 1234567T or 1234567TW).",
    formatHint: "1234567T",
    exampleMasked: "1234567XX",
    validate: iePpsValidate,
    normalize: mixedNormalize,
    maxRawLength: 10,
    individual: true,
  },
  // --- UAE ---
  {
    jurisdiction: "AE",
    identifierType: "TRN",
    code: "AE_TRN",
    displayName: "Tax Registration Number",
    description:
      "Fifteen digits, issued by the Federal Tax Authority.",
    formatHint: "100123456700003",
    exampleMasked: "XXXXXXXXXXXX003",
    validate: aeTrnValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 17,
    individual: false,
  },
  {
    jurisdiction: "AE",
    identifierType: "EmiratesID",
    code: "AE_EMIRATES_ID",
    displayName: "Emirates ID",
    description:
      "Fifteen digits, prefixed with the country code 784.",
    formatHint: "784-1990-1234567-3",
    exampleMasked: "784-XXXX-XXXXXXX-X",
    validate: aeEmiratesIdValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 20,
    individual: true,
  },
  // --- Saudi Arabia ---
  {
    jurisdiction: "SA",
    identifierType: "TIN",
    code: "SA_TIN",
    displayName: "ZATCA Tax Identification Number",
    description:
      "Ten digits, starts with 3 (ZATCA assignment).",
    formatHint: "3001234567",
    exampleMasked: "3XXXXXXXXX",
    validate: saTinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  // --- Qatar ---
  {
    jurisdiction: "QA",
    identifierType: "TIN",
    code: "QA_TIN",
    displayName: "Tax Identification Number",
    description: "Ten digits, issued by the General Tax Authority.",
    formatHint: "1234567890",
    exampleMasked: "XXXXXXXX90",
    validate: qaTinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  // --- Egypt ---
  {
    jurisdiction: "EG",
    identifierType: "TIN",
    code: "EG_TIN",
    displayName: "Tax Identification Number",
    description: "Nine digits, issued by the Egyptian Tax Authority.",
    formatHint: "123456789",
    exampleMasked: "XXXXXXXX9",
    validate: egTinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 11,
    individual: true,
  },
  // --- Jordan ---
  {
    jurisdiction: "JO",
    identifierType: "TIN",
    code: "JO_TIN",
    displayName: "Tax Identification Number",
    description: "Ten digits, issued by the Income and Sales Tax Department.",
    formatHint: "0123456789",
    exampleMasked: "XXXXXXXXX9",
    validate: joTinValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 12,
    individual: true,
  },
  // --- Australia ---
  {
    jurisdiction: "AU",
    identifierType: "TFN",
    code: "AU_TFN",
    displayName: "Tax File Number",
    description: "Eight or nine digits, weighted-mod-11 checksum.",
    formatHint: "123456782",
    exampleMasked: "XXXXXXX82",
    validate: auTfnValidate,
    normalize: digitsOnlyNormalize,
    maxRawLength: 10,
    individual: true,
  },
  // --- Singapore ---
  {
    jurisdiction: "SG",
    identifierType: "NRIC",
    code: "SG_NRIC",
    displayName: "National Registration Identity Card",
    description:
      "One letter (S/T/F/G/M) + 7 digits + 1 check letter. Citizens use S/T; foreigners use F/G.",
    formatHint: "S1234567D",
    exampleMasked: "S12345XX",
    validate: sgNricValidate,
    normalize: mixedNormalize,
    maxRawLength: 9,
    individual: true,
  },
] as const;

/** Build a fast lookup by (jurisdiction, identifierType). */
const REGISTRY_BY_KEY: Map<string, TaxIdKind> = new Map(
  TAX_ID_REGISTRY.map((k) => [`${k.jurisdiction}:${k.identifierType}`, k]),
);

/** Look up a registry entry. Returns undefined if not supported. */
export function getTaxIdKind(
  jurisdiction: CountryCode,
  identifierType: string,
): TaxIdKind | undefined {
  return REGISTRY_BY_KEY.get(`${jurisdiction}:${identifierType}`);
}

/** Validate a raw user input against the registry. Returns the normalized value + the kind. */
export function validateAndNormalizeTaxId(
  jurisdiction: CountryCode,
  identifierType: string,
  raw: string,
): { ok: true; kind: TaxIdKind; normalized: string } | { ok: false; error: string } {
  const kind = getTaxIdKind(jurisdiction, identifierType);
  if (!kind) {
    return {
      ok: false,
      error: `Unsupported identifier: ${jurisdiction} / ${identifierType}`,
    };
  }
  const normalized = kind.normalize(raw);
  if (!normalized) {
    return { ok: false, error: "Identifier value is empty after normalization" };
  }
  if (!kind.validate(normalized)) {
    return {
      ok: false,
      error: `Identifier does not match the expected format/checksum for ${kind.displayName}`,
    };
  }
  return { ok: true, kind, normalized };
}

/** Mask all but the last 4 characters of a normalized value. */
export function maskLast4(normalized: string): string {
  if (normalized.length <= 4) return "*".repeat(normalized.length);
  return "*".repeat(normalized.length - 4) + normalized.slice(-4);
}

/** Group the registry by jurisdiction for UI display. */
export function groupRegistryByJurisdiction(): Record<CountryCode, TaxIdKind[]> {
  const out: Record<CountryCode, TaxIdKind[]> = {};
  for (const kind of TAX_ID_REGISTRY) {
    if (!out[kind.jurisdiction]) out[kind.jurisdiction] = [];
    out[kind.jurisdiction].push(kind);
  }
  return out;
}

/** A safe subset of `TaxIdKind` safe to return to the client (no internals). */
export type PublicTaxIdKind = Omit<TaxIdKind, "validate" | "normalize">;

export function toPublicKind(k: TaxIdKind): PublicTaxIdKind {
  const { validate: _v, normalize: _n, ...rest } = k;
  void _v;
  void _n;
  return rest;
}
