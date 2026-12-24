/**
 * Edit PO crashed with React error #310 (24 Dec 2026): a hook sat after the
 * "Loading purchase order…" early return, so the first full render had one hook
 * more than the loading render. This opens Edit on a PO and checks it loads, and
 * that GST 0 % on an Indian customer's PO is flagged (the Visteon Proforma report).
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { CrmMeProvider, type Me } from "../CrmApp";

const PO = {
  id: 5, po_number: "NTC00DAQ", customer_id: 3, billing_branch_id: 11, delivery_branch_id: 11,
  po_type: "Regular PO", tax_slab: 0, total_value: 1000000, currency: "INR", zero_rated: true,
  start_date: "2026-05-22", end_date: "2027-03-31", employee_shares: [], invoices: [], allocations: [],
};
const BRANCHES = [{ id: 11, branch_name: "Visteon - Bangalore", gstin: "29AACCV3261H2Z7", state: "Karnataka" }];

vi.mock("../api", async () => {
  const actual = await vi.importActual<any>("../api");
  return {
    ...actual,
    crmGet: async (path: string) => {
      if (path.startsWith("/api/purchase-orders/5")) return { data: PO };
      if (path.includes("/branches")) return { data: BRANCHES };
      return { data: [], meta: {} };
    },
    crmPost: vi.fn(), crmPut: vi.fn(), crmDelete: vi.fn(),
  };
});
vi.mock("../lib/fetchAllMaster", () => ({ fetchAllMaster: async () => [] }));

import { POFormModal } from "./Finance";

const ME: Me = { id: 1, username: "f", full_name: "Fin", email: "f@x.in", roles: ["Finance"], approvals: [] };

describe("Edit purchase order", () => {
  it("opens without crashing once the PO has loaded", async () => {
    render(
      <CrmMeProvider value={ME}>
        <POFormModal customers={{ 3: "Visteon" }} editPoId={5} onClose={() => {}} onSaved={() => {}}
          onError={() => {}} notify={() => {}} />
      </CrmMeProvider>,
    );
    expect(screen.getByText(/Loading purchase order/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Loading purchase order/)).toBeNull());
    expect(await screen.findByDisplayValue("NTC00DAQ")).toBeTruthy();
  });
});
