import { describe, expect, it } from "vitest";
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  formatCurrency,
  formatCurrencyShort,
  resolveCurrency,
} from "./currency";

describe("resolveCurrency (feature flag del selector de moneda)", () => {
  it("con el selector apagado siempre es MXN", () => {
    expect(resolveCurrency("USD", false)).toBe("MXN");
    expect(resolveCurrency("EUR", false)).toBe("MXN");
    expect(resolveCurrency(null, false)).toBe("MXN");
    expect(resolveCurrency(undefined, false)).toBe("MXN");
  });

  it("con el selector encendido respeta la moneda guardada", () => {
    expect(resolveCurrency("EUR", true)).toBe("EUR");
    expect(resolveCurrency(" COP ", true)).toBe("COP");
    expect(resolveCurrency(null, true)).toBe(DEFAULT_CURRENCY);
    expect(resolveCurrency("", true)).toBe(DEFAULT_CURRENCY);
  });
});

// formatCurrency formats with the runtime's default locale
// (Intl.NumberFormat(undefined, …)): en-US prints "$1,234", es prints
// "1234 US$". Compare the digits only so the suite passes on any machine.
const digits = (s: string) => s.replace(/\D/g, "");

describe("formatCurrency", () => {
  it("formats whole amounts with no minor units", () => {
    const out = formatCurrency(1234, "USD");
    expect(digits(out)).toBe("1234");
    expect(out).not.toContain(".00");
  });

  it("defaults to USD when no currency is given", () => {
    expect(formatCurrency(10)).toBe(formatCurrency(10, DEFAULT_CURRENCY));
  });

  it("treats an empty-string currency as the default", () => {
    expect(formatCurrency(10, "")).toBe(formatCurrency(10, DEFAULT_CURRENCY));
  });

  it("coerces non-finite values to 0", () => {
    expect(formatCurrency(Number.NaN, "USD")).toContain("0");
  });

  it("renders a well-formed but unknown ISO code without throwing", () => {
    // Intl is lenient here — it uses the code as the symbol.
    const out = formatCurrency(1234, "ZZZ");
    expect(out).toContain("ZZZ");
    expect(digits(out)).toBe("1234");
  });

  it("never throws on a structurally invalid code (no DB CHECK on deals.currency)", () => {
    for (const bad of ["United States", "US", "USDD", "12", "u$d"]) {
      expect(() => formatCurrency(1234, bad)).not.toThrow();
      expect(formatCurrency(1234, bad)).toContain(bad);
      expect(formatCurrency(1234, bad).replace(bad, "")).toMatch(/1\D?234/);
    }
  });

  it("formats every offered currency without throwing", () => {
    for (const c of CURRENCIES) {
      expect(() => formatCurrency(1000, c.code)).not.toThrow();
    }
  });
});

describe("formatCurrencyShort", () => {
  it("abbreviates millions and thousands with the currency symbol", () => {
    expect(formatCurrencyShort(2_500_000, "USD")).toBe("$2.5M");
    expect(formatCurrencyShort(3_400, "USD")).toBe("$3.4k");
    expect(formatCurrencyShort(900, "USD")).toBe("$900");
  });

  it("uses the matching symbol for non-USD currencies", () => {
    expect(formatCurrencyShort(1_000, "EUR")).toBe("€1.0k");
    expect(formatCurrencyShort(1_000, "INR")).toBe("₹1.0k");
  });

  it("falls back to the code prefix for unknown currencies (no throw)", () => {
    expect(formatCurrencyShort(1_000, "ZZZ")).toBe("ZZZ 1.0k");
  });
});
