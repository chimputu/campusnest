const { test, expect } = require('@playwright/test');

test('real API smoke: listing, request, accept and receipt', async ({ page, browser, playwright, baseURL }) => {
  const stamp = Date.now();
  const password = 'testpass123';
  const landlordEmail = `e2e.landlord.${stamp}@example.com`;
  const tenantEmail = `e2e.tenant.${stamp}@example.com`;
  const title = `Real API House ${stamp}`;
  const origin = new URL(baseURL).origin;
  const moveIn = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const api = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Origin: origin }
  });
  let landlordContext;

  try {
    const landlordRegister = await api.post('/api/auth/register', {
      data: {
        full_name: 'E2E Landlord',
        email: landlordEmail,
        password,
        phone: '+260977000888',
        role: 'LANDLORD'
      }
    });
    expect(landlordRegister.status()).toBe(201);

    const zonesResponse = await api.get('/api/zones');
    expect(zonesResponse.ok()).toBeTruthy();
    const zones = await zonesResponse.json();
    const zoneId = zones.MAIN[0].id;

    const listingResponse = await api.post('/api/listings', {
      data: {
        zone_id: zoneId,
        campus: 'MAIN',
        title,
        description: 'Listing created by the real API smoke test.',
        street_landmark: 'Main Gate',
        distance_to_campus_km: 1.2,
        occupancy: 'SHARING',
        gender_policy: 'MIXED_SEPARATE_BLOCKS',
        electricity: 'INCLUDED_IN_RENT',
        room_type: 'SHARED_ABLUTION',
        kitchen: 'SHARED_KITCHEN',
        security_level: 'FENCE_ONLY',
        total_beds: 1,
        rent_per_month_zmw: 750,
        deposit_zmw: 750,
        photos: []
      }
    });
    expect(listingResponse.status()).toBe(201);

    await page.goto('/#/role');
    await page.getByRole('button', { name: /I'm a student/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('#r-name').fill('Ada Real');
    await page.locator('#r-email').fill(tenantEmail);
    await page.locator('#r-phone').fill('+260977123456');
    await page.locator('#r-pass').fill(password);
    await page.locator('#r-pass2').fill(password);
    await page.getByRole('radio', { name: 'WhatsApp' }).check();
    await page.locator('#r-year').selectOption({ label: '2nd year' });
    await page.locator('#r-terms').check();
    await page.locator('form[data-form="register"] button[type="submit"]').click();

    await expect(page).toHaveURL(/#\/home/);
    await expect(page.getByRole('heading', { name: 'Welcome, Ada' })).toBeVisible();
    const card = page.locator('#cards .card', { hasText: title });
    await expect(card).toBeVisible();
    await card.getByRole('link', { name: title }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();

    await page.getByRole('button', { name: 'Request a space' }).click();
    const requestDialog = page.getByRole('dialog');
    await requestDialog.locator('#q-date').fill(moveIn);
    await requestDialog.locator('#q-duration').fill('6');
    await requestDialog.locator('#q-msg').fill('Hello from the real API smoke test.');
    await requestDialog.getByRole('button', { name: 'Send request' }).click();
    await expect(page.locator('#toast')).toContainText('Request sent to the landlord');
    await expect(page.locator('.badge', { hasText: 'Request pending' })).toBeVisible();

    await page.getByRole('link', { name: 'My requests' }).click();
    await expect(page.getByText('Waiting for reply')).toBeVisible();

    landlordContext = await browser.newContext({ baseURL });
    const landlordPage = await landlordContext.newPage();
    await landlordPage.goto('/#/login');
    await landlordPage.locator('#l-email').fill(landlordEmail);
    await landlordPage.locator('#l-pass').fill(password);
    await landlordPage.getByRole('button', { name: 'Log in' }).click();
    await expect(landlordPage).toHaveURL(/#\/dashboard/);
    await landlordPage.locator('nav a[href="#/requests"]').click();
    await expect(landlordPage.getByRole('heading', { name: 'Student requests' })).toBeVisible();
    await expect(landlordPage.getByText(title)).toBeVisible();
    await landlordPage.getByRole('button', { name: 'Accept' }).click();
    await expect(landlordPage.locator('#toast')).toContainText('Accepted — reference CN-');
    const toastText = await landlordPage.locator('#toast').textContent();
    const code = toastText.match(/CN-[A-Z0-9-]+/)[0];

    await page.reload();
    await expect(page.getByText('Accepted', { exact: true })).toBeVisible();
    await expect(page.getByText(code)).toBeVisible();
    await page.getByRole('link', { name: 'View receipt' }).click();
    await expect(page).toHaveURL(new RegExp(`#/receipt/${code}`));
    await expect(page.getByRole('heading', { name: 'Booking receipt' })).toBeVisible();
    await expect(page.locator('#receipt-card')).toContainText(title);
    await expect(page.locator('#receipt-card')).toContainText('Ada R.');
    await expect(page.locator('#receipt-card')).toContainText(code);
  } finally {
    await api.dispose();
    if (landlordContext) await landlordContext.close();
  }
});
