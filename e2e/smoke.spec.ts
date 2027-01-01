import { test, expect, type Page } from "@playwright/test";

// Fakes how far ahead the supplier takes bookings (a year, unless a test says).
async function openBookingCalendarRoutes(page: Page, lastDay = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10)) {
  await page.unroute("**/rest/v1/rpc/last_bookable_date");
  await page.route("**/rest/v1/rpc/last_bookable_date", (route) => route.fulfill({ json: lastDay }));
}

// These cover routing, rendering and client-side form logic. In CI they run
// against the staging Supabase project (never production); the full
// submit -> quote -> accept flow is intentionally out of scope here.

test("home page shows the four main cards and nothing behind the login", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "What do you need?" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Get a Hose Quote/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Book a Field Service Job/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Ask a supplier/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Parts catalogue/ }),
  ).toBeVisible();
  // Machines and hose audits live behind the sign-in, not on the public home.
  await expect(page.getByRole("button", { name: /My Machines/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Book a Hose Audit/i })).toHaveCount(0);
});

test("Ask a supplier asks a signed-out visitor to sign in straight away", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Ask a supplier/ }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByPlaceholder("you@example.com")).toBeVisible();
  // Back returns to the home cards.
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "What do you need?" })).toBeVisible();
});

test("parts catalogue lists categories with photos and leads to a supplier", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Parts catalogue/ }).click();
  await expect(page.getByRole("heading", { name: "Hydraulic parts" })).toBeVisible();

  // every photo the catalogue asks for is really there
  const sources = await page.locator('main img[src^="/parts/"]').evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src")!));
  expect(sources.length).toBe(21);
  for (const src of sources) {
    const res = await page.request.get(src);
    expect(res.headers()["content-type"], src).toContain("image/webp");
  }

  // a part category asks a signed-out visitor to sign in, and Back returns to it
  await page.getByRole("button", { name: "45° elbows" }).click();
  await page.getByRole("button", { name: "Ask a supplier" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "45° elbows" })).toBeVisible();

  // hose assemblies go to the quote wizard instead
  await page.getByRole("button", { name: "All parts" }).click();
  await page.getByRole("button", { name: "Hose assemblies" }).click();
  await page.getByRole("button", { name: "Get a hose assembly quote" }).click();
  await expect(page.getByRole("heading", { name: "Get a Hose Quote" })).toBeVisible();
});

test("/parts opens the catalogue directly", async ({ page }) => {
  await page.goto("/parts");
  await expect(page.getByRole("heading", { name: "Hydraulic parts" })).toBeVisible();
});

test("quote wizard opens and step 1 renders + takes input", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Get a Hose Quote/ }).click();

  await expect(
    page.getByRole("heading", { name: "Get a Hose Quote" }),
  ).toBeVisible();
  await expect(page.getByText(/Step 1 of 3/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Hydraulic Oil" })).toBeVisible();

  // the hose-type <select> is the first select in the wizard
  await page
    .locator("select")
    .first()
    .selectOption({ label: "2-wire braid (SAE 100R2)" });
  await expect(page.locator("select").first()).toHaveValue(/100R2/);
});

test("a mistyped email address is caught before anything is sent", async ({ page }) => {
  let sent = 0;
  await page.route(/\/rpc\/create_/, (route) => { sent++; return route.abort(); });
  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Full address or suburb where the job is").fill("Maroochydore");
  await page.getByRole("button", { name: /Emergency/ }).click(); // no time slot needed
  await page.getByRole("button", { name: /^Supplier 1/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("e.g. John Smith").fill("Test Person");
  await page.getByPlaceholder("e.g. john@example.com").fill("test@example");
  await page.getByRole("button", { name: "Send Booking Request" }).click();
  await expect(page.getByText("Check the email address, it doesn't look right.")).toBeVisible();
  expect(sent).toBe(0);
});

test("a supplier hidden from customers isn't offered", async ({ page }) => {
  const supplier = (id: string, hidden: boolean) => ({ id, company_name: id, service_area: "", hidden_from_customers: hidden });
  const pricing = (supplier_id: string) => ({ supplier_id, hose: {}, fitting: {}, callout_fee: 120, travel_base: 80, labour_hourly_rate: 120 });
  await page.route("**/rest/v1/suppliers*", (route) => route.fulfill({ json: [supplier("shown", false), supplier("hidden", true)] }));
  await page.route("**/rest/v1/supplier_pricing*", (route) => route.fulfill({ json: [pricing("shown"), pricing("hidden")] }));
  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Full address or suburb where the job is").fill("Maroochydore");
  await expect(page.getByRole("button", { name: /^Supplier \d/ })).toHaveCount(1);
});

test("booking wizard opens", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await expect(page.getByText(/Step 1 of 3/)).toBeVisible();
});

test("booking calendar leaves after-hours again when a business day is tapped", async ({ page }) => {
  // Fake the free times (9 am Queensland time, Monday to Friday) so the test
  // doesn't depend on what's booked or configured in staging. Nothing is sent.
  await page.route("**/rest/v1/rpc/available_slots", async (route) => {
    const { p_from, p_to } = route.request().postDataJSON();
    const rows: { slot_start: string; slot_end: string; free: boolean }[] = [];
    for (let t = Date.parse(p_from); t <= Date.parse(p_to); t += 864e5) {
      const d = new Date(t);
      if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
      const day = d.toISOString().slice(0, 10);
      rows.push({ slot_start: `${day}T09:00:00+10:00`, slot_end: `${day}T11:00:00+10:00`, free: true });
    }
    await route.fulfill({ json: rows });
  });

  await openBookingCalendarRoutes(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Full address or suburb where the job is").fill("Maroochydore");
  await page.getByRole("button", { name: /^Supplier 1/ }).click();

  // Work in next month, so a weekend and a weekday are both still ahead.
  await page.getByRole("button", { name: "Next month" }).click();
  const next = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  const month = next.toLocaleString("en-US", { month: "long" });
  const first = (weekday: number) => 1 + ((weekday - next.getDay() + 7) % 7);
  const saturday = page.getByRole("button", { name: `${first(6)} ${month}`, exact: true });
  const monday = page.getByRole("button", { name: `${first(1)} ${month}`, exact: true });
  const afterHoursNote = page.getByText(/After hours means outside/);

  await saturday.click();
  await expect(afterHoursNote).toBeVisible();
  await monday.click();
  await expect(afterHoursNote).toHaveCount(0);
  await expect(page.getByText("Choose a time")).toBeVisible();

  // Asking for after-hours on purpose still sticks, on any day.
  await page.getByRole("button", { name: "After-hours callout" }).click();
  await monday.click();
  await expect(afterHoursNote).toBeVisible();
  await expect(page.getByText("Roughly when on that day?")).toBeVisible();
});

test("booking calendar says when a day is a public holiday", async ({ page }) => {
  // Next month's first Monday is faked as a holiday with no free times.
  const next = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  const day = 1 + ((1 - next.getDay() + 7) % 7);
  const iso = [next.getFullYear(), String(next.getMonth() + 1).padStart(2, "0"), String(day).padStart(2, "0")].join("-");
  await page.route("**/rest/v1/public_holidays*", (route) => route.fulfill({ json: [{ day: iso, name: "Test Holiday", from_hour: 0 }] }));
  await page.route("**/rest/v1/rpc/available_slots", (route) => route.fulfill({ json: [] }));

  await openBookingCalendarRoutes(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Full address or suburb where the job is").fill("Maroochydore");
  await page.getByRole("button", { name: /^Supplier 1/ }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: `${day} ${next.toLocaleString("en-US", { month: "long" })}`, exact: true }).click();

  await expect(page.getByText("Test Holiday is a public holiday, so it's after hours.")).toBeVisible();
  await expect(page.getByText(/After hours means outside/)).toBeVisible();
});

test("booking calendar greys out dates past the supplier's booking limit", async ({ page }) => {
  // Bookings open up to the 10th of next month.
  const next = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  const lastDay = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-10`;
  const month = next.toLocaleString("en-US", { month: "long" });
  await page.route("**/rest/v1/rpc/last_bookable_date", (route) => route.fulfill({ json: lastDay }));
  await page.route("**/rest/v1/rpc/available_slots", (route) => route.fulfill({ json: [] }));

  await page.goto("/");
  await page.getByRole("button", { name: /Book a Field Service Job/ }).click();
  await page.locator("select").nth(0).selectOption({ index: 1 });
  await page.locator("select").nth(1).selectOption({ index: 1 });
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByPlaceholder("Full address or suburb where the job is").fill("Maroochydore");
  await page.getByRole("button", { name: /^Supplier 1/ }).click();
  await page.getByRole("button", { name: "Next month" }).click();

  await expect(page.getByRole("button", { name: `10 ${month}`, exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: `11 ${month}`, exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next month" })).toBeDisabled();
  await expect(page.getByText(/Bookings are open up to/)).toBeVisible();
  // after-hours doesn't open them up either
  await page.getByRole("button", { name: "After-hours callout" }).click();
  await expect(page.getByRole("button", { name: `11 ${month}`, exact: true })).toBeDisabled();
});

test("maintenance register link asks a signed-out visitor to sign in", async ({
  page,
}) => {
  await page.goto("/machines");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByPlaceholder("you@example.com")).toBeVisible();
});

test("enquiry email links ask a signed-out visitor to sign in", async ({ page }) => {
  await page.goto("/enquiries/00000000-0000-0000-0000-000000000000");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.goto("/supplier/enquiries");
  await expect(page.getByRole("heading", { name: "Supplier Portal" })).toBeVisible();
});

test("/supplier shows the supplier sign-in", async ({ page }) => {
  await page.goto("/supplier");
  await expect(
    page.getByRole("heading", { name: "Supplier Portal" }),
  ).toBeVisible();
  await expect(page.getByPlaceholder("you@company.com")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Email me a sign-in link" }),
  ).toBeVisible();
});

test("/r/ deep link with a malformed token shows 'not found'", async ({
  page,
}) => {
  await page.goto("/r/HQ-nope?t=not-a-uuid");
  await expect(
    page.getByRole("heading", { name: "Request not found" }),
  ).toBeVisible();
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("bottom tab bar navigates and the header stays clean", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button")).toHaveText(["Home", "Parts", "Account"]); // Machines and Requests appear once signed in
    await expect(page.locator("header button:visible")).toHaveCount(0);
    await nav.getByRole("button", { name: "Account" }).click();
    await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Account" })).toHaveAttribute("aria-current", "page");

    // Parts is reachable from any screen, and tapping it again returns to the list.
    await nav.getByRole("button", { name: "Parts" }).click();
    await page.getByRole("button", { name: "Tees" }).click();
    await expect(page.getByRole("heading", { name: "Tees" })).toBeVisible();
    await nav.getByRole("button", { name: "Parts" }).click();
    await expect(page.getByRole("heading", { name: "Hydraulic parts" })).toBeVisible();
    await expect(nav.getByRole("button", { name: "Parts" })).toHaveAttribute("aria-current", "page");
  });
});
