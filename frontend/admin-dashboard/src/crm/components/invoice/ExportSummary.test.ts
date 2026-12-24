import { describe, expect, it } from "vitest";
import { exportRows } from "./GSTSummary";

describe("exportRows (zero-rated invoice, 5 Dec 2026)", () => {
  it("names the treatment, the country and the currency — no GST figures, no LUT (it is in the header)", () => {
    const rows = exportRows({ currency: "usd", country: "Vietnam", exchangeRate: 84.5, grandTotalInr: 1014000 });
    const m = Object.fromEntries(rows.map((r) => [r.label, r.value]));
    expect(m["Tax treatment"]).toMatch(/no GST/);
    expect(m["Place of supply"]).toBe("Outside India (Vietnam)");
    expect(m["LUT No."]).toBeUndefined();
    expect(m["Billing currency"]).toBe("US Dollar (USD)");
    expect(m["Exchange rate"]).toBe("₹84.50 per 1 USD");
    expect(m["Value in INR"]).toBe("₹10,14,000.00");
  });

  it("leaves out the LUT and the rate when they are not known", () => {
    const labels = exportRows({ currency: "USD" }).map((r) => r.label);
    expect(labels).not.toContain("LUT No.");
    expect(labels).not.toContain("Exchange rate");
  });
});

import { serviceColumns } from "./InvoiceTable";

describe("serviceColumns on an export invoice (24 Dec 2026)", () => {
  it("prints the SAC code even when the customer's format hides it", () => {
    const billing = { invoice_format: { sac: false, leave: false, per_day: false } } as any;
    expect(serviceColumns(billing, "Qty (Hours)", "Rate/Hour (USD)").map((c) => c.key)).not.toContain("sac");
    expect(serviceColumns(billing, "Qty (Hours)", "Rate/Hour (USD)", true).map((c) => c.key)).toContain("sac");
  });
});
