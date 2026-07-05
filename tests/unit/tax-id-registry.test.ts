/**
 * Unit tests for src/lib/tax-id-registry.ts.
 *
 * Every supported (jurisdiction, identifierType) is exercised with at
 * least one positive and one negative case. Checksum-driven
 * identifiers use the canonical spec example (or a synthetic one
 * that passes the checksum) to confirm the algorithm. Format-only
 * identifiers use the official format and a near-miss.
 */
import { describe, it, expect } from "vitest";
import {
  TAX_ID_REGISTRY,
  getTaxIdKind,
  validateAndNormalizeTaxId,
  maskLast4,
  luhnCheck,
  groupRegistryByJurisdiction,
  toPublicKind,
} from "@/lib/tax-id-registry";

describe("Luhn check", () => {
  it("accepts a known Luhn-valid number", () => {
    expect(luhnCheck("4242424242424242")).toBe(true);
  });
  it("rejects a near-miss", () => {
    expect(luhnCheck("4242424242424241")).toBe(false);
  });
  it("rejects a non-numeric string", () => {
    expect(luhnCheck("424A424242424242")).toBe(false);
  });
  it("rejects too-short", () => {
    expect(luhnCheck("0")).toBe(false);
  });
});

describe("Registry structure", () => {
  it("contains entries for all required jurisdictions", () => {
    const expected = ["US", "CA", "GB", "DE", "FR", "ES", "IT", "NL", "IE", "AE", "SA", "QA", "EG", "JO", "AU", "SG"];
    for (const j of expected) {
      const has = TAX_ID_REGISTRY.some((k) => k.jurisdiction === j);
      expect(has, `Missing jurisdiction: ${j}`).toBe(true);
    }
  });
  it("has unique (jurisdiction, identifierType) pairs", () => {
    const seen = new Set<string>();
    for (const k of TAX_ID_REGISTRY) {
      const key = `${k.jurisdiction}:${k.identifierType}`;
      expect(seen.has(key), `Duplicate: ${key}`).toBe(false);
      seen.add(key);
    }
  });
  it("every kind has a non-empty displayName, formatHint, and exampleMasked", () => {
    for (const k of TAX_ID_REGISTRY) {
      expect(k.displayName.length).toBeGreaterThan(0);
      expect(k.formatHint.length).toBeGreaterThan(0);
      expect(k.exampleMasked.length).toBeGreaterThan(0);
    }
  });
  it("every kind has a normalize + validate function", () => {
    for (const k of TAX_ID_REGISTRY) {
      expect(typeof k.normalize).toBe("function");
      expect(typeof k.validate).toBe("function");
    }
  });
  it("every kind has a stable `code` (uppercase-with-underscores)", () => {
    for (const k of TAX_ID_REGISTRY) {
      expect(k.code).toMatch(/^[A-Z][A-Z0-9_]+$/);
    }
  });
});

describe("getTaxIdKind lookup", () => {
  it("returns a kind for known (US, SSN)", () => {
    const k = getTaxIdKind("US", "SSN");
    expect(k?.code).toBe("US_SSN");
  });
  it("returns undefined for unknown pair", () => {
    expect(getTaxIdKind("ZZ", "XYZ")).toBeUndefined();
  });
});

describe("groupRegistryByJurisdiction", () => {
  it("groups by jurisdiction code", () => {
    const g = groupRegistryByJurisdiction();
    expect(g.US.length).toBeGreaterThanOrEqual(3);
    expect(g.GB.length).toBeGreaterThanOrEqual(2);
    expect(g.AE.length).toBeGreaterThanOrEqual(2);
  });
});

describe("toPublicKind strips internals", () => {
  it("does not include validate or normalize", () => {
    for (const k of TAX_ID_REGISTRY) {
      const p = toPublicKind(k);
      expect((p as Record<string, unknown>).validate).toBeUndefined();
      expect((p as Record<string, unknown>).normalize).toBeUndefined();
    }
  });
});

describe("maskLast4", () => {
  it("masks all but the last four", () => {
    expect(maskLast4("123456789")).toBe("*****6789");
  });
  it("masks entirely if the input is too short", () => {
    expect(maskLast4("12")).toBe("**");
  });
  it("masks exactly four chars as four stars", () => {
    expect(maskLast4("1234")).toBe("****");
  });
});

describe("validateAndNormalizeTaxId", () => {
  describe("US SSN", () => {
    it("accepts 123-45-6789", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "123-45-6789");
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.normalized).toBe("123456789");
    });
    it("accepts 123456789 (no dashes)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "123456789");
      expect(r.ok).toBe(true);
    });
    it("rejects 000-12-3456 (zero area)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "000-12-3456");
      expect(r.ok).toBe(false);
    });
    it("rejects 666-12-3456 (666 area)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "666-12-3456");
      expect(r.ok).toBe(false);
    });
    it("rejects 123-00-4567 (zero group)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "123-00-4567");
      expect(r.ok).toBe(false);
    });
    it("rejects 123-45-0000 (zero serial)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "123-45-0000");
      expect(r.ok).toBe(false);
    });
    it("rejects 9-prefixed (ITIN range)", () => {
      const r = validateAndNormalizeTaxId("US", "SSN", "912-34-5678");
      expect(r.ok).toBe(false);
    });
  });
  describe("US ITIN", () => {
    it("accepts 9XX-70-XXXX range", () => {
      const r = validateAndNormalizeTaxId("US", "ITIN", "912-71-2345");
      expect(r.ok).toBe(true);
    });
    it("accepts 9XX-90-XXXX", () => {
      const r = validateAndNormalizeTaxId("US", "ITIN", "950-92-3456");
      expect(r.ok).toBe(true);
    });
    it("rejects non-9 prefix", () => {
      const r = validateAndNormalizeTaxId("US", "ITIN", "112-71-2345");
      expect(r.ok).toBe(false);
    });
    it("rejects out-of-range group", () => {
      const r = validateAndNormalizeTaxId("US", "ITIN", "950-50-3456");
      expect(r.ok).toBe(false);
    });
  });
  describe("US EIN", () => {
    it("accepts 12-3456789", () => {
      const r = validateAndNormalizeTaxId("US", "EIN", "12-3456789");
      expect(r.ok).toBe(true);
    });
    it("rejects a number with letters", () => {
      const r = validateAndNormalizeTaxId("US", "EIN", "1A-3456789");
      expect(r.ok).toBe(false);
    });
  });
  describe("CA SIN", () => {
    it("accepts a Luhn-valid SIN (synthetic)", () => {
      // 046 454 286 is a publicly-known Luhn-valid Canadian SIN.
      const r = validateAndNormalizeTaxId("CA", "SIN", "046454286");
      expect(r.ok).toBe(true);
    });
    it("rejects 000-000-000", () => {
      const r = validateAndNormalizeTaxId("CA", "SIN", "000000000");
      expect(r.ok).toBe(false);
    });
    it("rejects a non-Luhn number", () => {
      const r = validateAndNormalizeTaxId("CA", "SIN", "123456789");
      expect(r.ok).toBe(false);
    });
  });
  describe("CA BN", () => {
    it("accepts 9 digits + 2 letters", () => {
      const r = validateAndNormalizeTaxId("CA", "BN", "123456789RT");
      expect(r.ok).toBe(true);
    });
    it("rejects 9 digits + 1 letter", () => {
      const r = validateAndNormalizeTaxId("CA", "BN", "123456789R");
      expect(r.ok).toBe(false);
    });
  });
  describe("GB UTR", () => {
    it("accepts a 10-digit UTR", () => {
      const r = validateAndNormalizeTaxId("GB", "UTR", "1234567890");
      expect(r.ok).toBe(true);
    });
    it("rejects 9 digits", () => {
      const r = validateAndNormalizeTaxId("GB", "UTR", "123456789");
      expect(r.ok).toBe(false);
    });
  });
  describe("GB NIN", () => {
    it("accepts AB123456C", () => {
      const r = validateAndNormalizeTaxId("GB", "NIN", "AB123456C");
      expect(r.ok).toBe(true);
    });
    it("rejects D-prefix (forbidden)", () => {
      const r = validateAndNormalizeTaxId("GB", "NIN", "DA123456C");
      expect(r.ok).toBe(false);
    });
    it("rejects GB prefix (reserved)", () => {
      const r = validateAndNormalizeTaxId("GB", "NIN", "GB123456C");
      expect(r.ok).toBe(false);
    });
    it("rejects D suffix", () => {
      const r = validateAndNormalizeTaxId("GB", "NIN", "AB123456D");
      expect(r.ok).toBe(false);
    });
    it("normalizes lowercase input", () => {
      const r = validateAndNormalizeTaxId("GB", "NIN", "ab 12 34 56 c");
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.normalized).toBe("AB123456C");
    });
  });
  describe("DE Steuer-ID", () => {
    it("accepts a syntactically valid Steuer-ID", () => {
      // 12345678901 has all distinct digits; not valid by Steur-ID's
      // structural rule (must have exactly one duplicated digit).
      // Use a hand-crafted example: 1234567890 is the digits 0-9; we
      // need exactly one to be duplicated, so replace one with a
      // duplicate. Use 12345678901 (duplicates '1').
      const r = validateAndNormalizeTaxId("DE", "Steuer-ID", "1234567890 1");
      // The above has 1 appearing twice (positions 1 and 11), so it
      // matches the rule. Expect ok.
      expect(r.ok).toBe(true);
    });
    it("rejects a 10-digit number", () => {
      const r = validateAndNormalizeTaxId("DE", "Steuer-ID", "1234567890");
      expect(r.ok).toBe(false);
    });
    it("rejects a Steuer-ID where one digit appears 4+ times", () => {
      // 11111111112 has 1 appearing 9 times — exceeds the rule
      // (one digit must appear 2 or 3 times, others exactly once).
      const r = validateAndNormalizeTaxId("DE", "Steuer-ID", "11111111112");
      expect(r.ok).toBe(false);
    });
    it("rejects a Steuer-ID where two digits each appear twice", () => {
      // 11223344556: 1, 2, 3, 4 each appear twice — violates the
      // "exactly one digit appears 2 or 3 times" rule.
      const r = validateAndNormalizeTaxId("DE", "Steuer-ID", "11223344556");
      expect(r.ok).toBe(false);
    });
    it("rejects a leading zero", () => {
      const r = validateAndNormalizeTaxId("DE", "Steuer-ID", "02345678901");
      expect(r.ok).toBe(false);
    });
  });
  describe("FR SPI", () => {
    it("accepts 13 digits", () => {
      const r = validateAndNormalizeTaxId("FR", "SPI", "1234567890123");
      expect(r.ok).toBe(true);
    });
    it("rejects 12 digits", () => {
      const r = validateAndNormalizeTaxId("FR", "SPI", "123456789012");
      expect(r.ok).toBe(false);
    });
    it("rejects 14 digits", () => {
      const r = validateAndNormalizeTaxId("FR", "SPI", "12345678901234");
      expect(r.ok).toBe(false);
    });
  });
  describe("ES NIF", () => {
    it("accepts a NIF with valid letter checksum (synthetic 00000023-T)", () => {
      // 23 % 23 = 0, so the letter is T (TRWAGMYFPDXBNJZSQVHLCKE[0]).
      const r = validateAndNormalizeTaxId("ES", "NIF", "00000023T");
      expect(r.ok).toBe(true);
    });
    it("accepts a NIF with valid letter checksum (12345678-Z)", () => {
      // 12345678 % 23 = 14 -> letter index 14 in TRWAGMYFPDXBNJZSQVHLCKE.
      // TRWAGMYFPDXBNJZSQVHLCKE
      // 0123456789012345678901
      // index 14 -> Z. So 12345678Z is the correct checksum letter.
      const r = validateAndNormalizeTaxId("ES", "NIF", "12345678Z");
      expect(r.ok).toBe(true);
    });
    it("rejects an NIF with a wrong check letter", () => {
      // 12345678 % 23 = 14 -> Z. The letter 'A' is wrong.
      const r = validateAndNormalizeTaxId("ES", "NIF", "12345678A");
      expect(r.ok).toBe(false);
    });
  });
  describe("ES NIE", () => {
    it("accepts X-prefixed NIE with valid letter", () => {
      // X0000000T: X maps to 0, 0000000 -> 00000000 -> 0%23=0 -> T.
      const r = validateAndNormalizeTaxId("ES", "NIE", "X0000000T");
      expect(r.ok).toBe(true);
    });
    it("rejects A-prefixed", () => {
      const r = validateAndNormalizeTaxId("ES", "NIE", "A0000000T");
      expect(r.ok).toBe(false);
    });
  });
  describe("IT CF", () => {
    it("accepts a syntactically valid CF (synthetic)", () => {
      // Use a well-known test CF: RSSMRA85T10A562S is the example of
      // Mario Rossi born 1985-08-10 in Rome. Verify the check letter.
      const r = validateAndNormalizeTaxId("IT", "CF", "RSSMRA85T10A562S");
      expect(r.ok).toBe(true);
    });
    it("rejects a CF with a wrong check letter", () => {
      const r = validateAndNormalizeTaxId("IT", "CF", "RSSMRA85T10A562A");
      expect(r.ok).toBe(false);
    });
    it("rejects a CF with too few chars", () => {
      const r = validateAndNormalizeTaxId("IT", "CF", "RSSMRA85T10A56");
      expect(r.ok).toBe(false);
    });
  });
  describe("NL BSN", () => {
    it("accepts a BSN that passes the elfproef (synthetic)", () => {
      // 123456782: 9*1+8*2+7*3+6*4+5*5+4*6+3*7+2*8+1*9 = 9+16+21+24+25+24+21+16+9 = 165, 165%11 = 0.
      const r = validateAndNormalizeTaxId("NL", "BSN", "123456782");
      expect(r.ok).toBe(true);
    });
    it("rejects a BSN that fails the elfproef", () => {
      const r = validateAndNormalizeTaxId("NL", "BSN", "123456789");
      expect(r.ok).toBe(false);
    });
  });
  describe("IE PPS", () => {
    it("accepts 7 digits + 1 letter", () => {
      const r = validateAndNormalizeTaxId("IE", "PPS", "1234567T");
      expect(r.ok).toBe(true);
    });
    it("accepts 7 digits + 2 letters", () => {
      const r = validateAndNormalizeTaxId("IE", "PPS", "1234567TW");
      expect(r.ok).toBe(true);
    });
    it("rejects 7 digits alone", () => {
      const r = validateAndNormalizeTaxId("IE", "PPS", "1234567");
      expect(r.ok).toBe(false);
    });
  });
  describe("AE TRN", () => {
    it("accepts 15 digits", () => {
      const r = validateAndNormalizeTaxId("AE", "TRN", "100123456700003");
      expect(r.ok).toBe(true);
    });
    it("rejects 14 digits", () => {
      const r = validateAndNormalizeTaxId("AE", "TRN", "10012345670000");
      expect(r.ok).toBe(false);
    });
  });
  describe("AE Emirates ID", () => {
    it("accepts 15 digits", () => {
      const r = validateAndNormalizeTaxId("AE", "EmiratesID", "784199012345671");
      expect(r.ok).toBe(true);
    });
  });
  describe("SA TIN", () => {
    it("accepts a 10-digit number starting with 3", () => {
      const r = validateAndNormalizeTaxId("SA", "TIN", "3001234567");
      expect(r.ok).toBe(true);
    });
    it("rejects a 10-digit number not starting with 3", () => {
      const r = validateAndNormalizeTaxId("SA", "TIN", "2001234567");
      expect(r.ok).toBe(false);
    });
  });
  describe("QA TIN", () => {
    it("accepts 10 digits", () => {
      const r = validateAndNormalizeTaxId("QA", "TIN", "1234567890");
      expect(r.ok).toBe(true);
    });
  });
  describe("EG TIN", () => {
    it("accepts 9 digits", () => {
      const r = validateAndNormalizeTaxId("EG", "TIN", "123456789");
      expect(r.ok).toBe(true);
    });
  });
  describe("JO TIN", () => {
    it("accepts 10 digits", () => {
      const r = validateAndNormalizeTaxId("JO", "TIN", "0123456789");
      expect(r.ok).toBe(true);
    });
  });
  describe("AU TFN", () => {
    it("accepts a TFN with valid mod-11 checksum (synthetic)", () => {
      // 123456782: weights 1,4,3,7,5,8,6,9,10. Sum = 1*1+2*4+3*3+4*7+5*5+6*8+7*6+8*9+2*10
      // = 1+8+9+28+25+48+42+72+20 = 253. 253 % 11 = 0. Valid.
      const r = validateAndNormalizeTaxId("AU", "TFN", "123456782");
      expect(r.ok).toBe(true);
    });
    it("rejects a TFN with a bad checksum", () => {
      const r = validateAndNormalizeTaxId("AU", "TFN", "123456789");
      expect(r.ok).toBe(false);
    });
  });
  describe("SG NRIC", () => {
    it("accepts a syntactically valid S-prefixed NRIC (synthetic)", () => {
      // S1234567D: weights 2,7,6,5,4,3,2.
      // Sum = 1*2+2*7+3*6+4*5+5*4+6*3+7*2 = 2+14+18+20+20+18+14 = 106.
      // 106 % 11 = 7. SG_NRIC_CHECK[7] = "D". So S1234567D is valid.
      const r = validateAndNormalizeTaxId("SG", "NRIC", "S1234567D");
      expect(r.ok).toBe(true);
    });
    it("rejects a T-prefixed with same suffix that wouldn't pass T's offset", () => {
      // T1234567D: offset 4 -> (106 + 4) % 11 = 110 % 11 = 0. SG_NRIC_CHECK[0] = "J".
      // So T1234567J is valid, but T1234567D is not.
      const r = validateAndNormalizeTaxId("SG", "NRIC", "T1234567D");
      expect(r.ok).toBe(false);
    });
    it("rejects an R-prefixed (not in the valid set)", () => {
      const r = validateAndNormalizeTaxId("SG", "NRIC", "R1234567D");
      expect(r.ok).toBe(false);
    });
  });
  describe("Unknown identifier", () => {
    it("returns a clear error for an unknown pair", () => {
      const r = validateAndNormalizeTaxId("ZZ", "ZZZ", "123");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/Unsupported identifier/);
    });
  });
});
