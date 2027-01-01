// What the browser may read from the suppliers table (migration 0029). Contact
// details are private: ask supplier_contacts(), which answers only the admin
// (all suppliers) and a supplier (their own).

import { supabase } from "../supabaseClient";

export const SUPPLIER_COLUMNS = "id, company_name, service_area, created_at";

export async function loadSuppliers() {
  const res = await supabase.from("suppliers").select(`${SUPPLIER_COLUMNS}, hidden_from_customers`);
  // Until migration 0031 is run the column doesn't exist, and nobody is hidden.
  return res.error ? supabase.from("suppliers").select(SUPPLIER_COLUMNS) : res;
}

export type SupplierContact = { contactEmail: string; contactPhone: string };

type Row = Record<string, any>;

// Contact details the signed-in account is allowed to see, keyed by supplier id.
// A supplier missing from the result means "not known", never "blank", so the
// admin screen mustn't save over it.
export async function loadSupplierContacts(): Promise<Record<string, SupplierContact>> {
  try {
    let { data, error } = await supabase.rpc("supplier_contacts");
    if (error) {
      // The website goes live before 0029 is run on production; until then the
      // columns are still readable directly. Afterwards this is simply refused.
      ({ data, error } = await supabase.from("suppliers").select("supplier_id:id, contact_email, contact_phone"));
    }
    if (error) return {};
    return Object.fromEntries(
      ((data ?? []) as Row[]).map((r) => [r.supplier_id, { contactEmail: r.contact_email || "", contactPhone: r.contact_phone || "" }]),
    );
  } catch {
    return {};
  }
}
