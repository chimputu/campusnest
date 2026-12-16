const { test, expect } = require('@playwright/test');
const { mockApp, USERS } = require('./mock-api');

test.describe('CampusNest frontend smoke', () => {
  test('home filters update the URL and survive reload', async ({ page }) => {
    await mockApp(page);
    await page.goto('/#/home');
    await expect(page.locator('#cards .card')).toHaveCount(3);

    await page.getByRole('button', { name: 'Filters' }).click();
    await page.getByLabel('Max price (K / month)').fill('700');
    await expect(page.locator('#cards .card')).toHaveCount(1);
    await expect(page.locator('#cards .card')).toContainText('Katondo Shared Rooms');
    await expect(page).toHaveURL(/maxPrice=700/);

    await page.getByLabel('Max price (K / month)').fill('');
    await page.getByLabel('WiFi included').check();
    await expect(page.locator('#cards .card')).toHaveCount(1);
    await expect(page.locator('#cards .card')).toContainText('Gate View Boarding House');
    await expect(page).toHaveURL(/wifi=1/);

    await page.reload();
    await expect(page.locator('#filters')).toBeVisible();
    await expect(page.getByLabel('WiFi included')).toBeChecked();
    await expect(page.locator('#cards .card')).toHaveCount(1);
    await expect(page.locator('#cards .card')).toContainText('Gate View Boarding House');
    await expect(page).toHaveURL(/wifi=1/);
  });

  test('map loads and Search this area filters map cards', async ({ page }) => {
    await mockApp(page);
    await page.goto('/#/map');
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await expect(page.locator('.map-card')).toHaveCount(3);
    await expect(page.locator('#mc-201')).toHaveAttribute('href', '#/listing/201');
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(4);

    await page.getByRole('button', { name: 'Search this area' }).click();
    await expect(page.locator('#toast')).toContainText('2 places available in this area');
    await expect(page.locator('#mc-203')).toBeHidden();
    await expect(page.locator('#mc-201')).toBeVisible();
    await expect(page.locator('#mc-202')).toBeVisible();
  });

  test('authentication: bad login, valid login and logout', async ({ page }) => {
    await mockApp(page);
    await page.goto('/#/login');
    await page.locator('#l-email').fill('tenant@test.local');
    await page.locator('#l-pass').fill('wrongpass');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.locator('#form-error')).toContainText('Incorrect email or password.');

    await page.locator('#l-pass').fill('testpass123');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/#\/home/);
    await expect(page.getByRole('heading', { name: /Welcome, Test/ })).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/#\/login/);
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('authentication: student registration', async ({ page }) => {
    const state = await mockApp(page);
    await page.goto('/#/role');
    await page.getByRole('button', { name: /I'm a student/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page).toHaveURL(/#\/register/);

    await page.locator('#r-name').fill('Ada Student');
    await page.locator('#r-email').fill('ada@test.local');
    await page.locator('#r-phone').fill('+260977123456');
    await page.locator('#r-sid').fill('S999');
    await page.locator('#r-pass').fill('testpass123');
    await page.locator('#r-pass2').fill('testpass123');
    await page.getByRole('radio', { name: 'WhatsApp' }).check();
    await page.locator('#r-year').selectOption({ label: '2nd year' });
    await page.locator('#r-terms').check();
    await page.locator('form[data-form="register"] button[type="submit"]').click();

    await expect(page).toHaveURL(/#\/home/);
    await expect(page.getByRole('heading', { name: 'Welcome, Ada' })).toBeVisible();
    const registerCall = state.calls.find(c => c.method === 'POST' && c.path === '/api/auth/register');
    expect(registerCall.body).toMatchObject({
      full_name: 'Ada Student', email: 'ada@test.local', role: 'TENANT'
    });
  });

  test('request flow from student to landlord creates a receipt', async ({ page }) => {
    const state = await mockApp(page, { session: 'tenant' });
    await page.goto('/#/listing/201');
    await expect(page.getByRole('heading', { name: 'Gate View Boarding House' })).toBeVisible();

    await page.getByRole('button', { name: 'Request a space' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Request a space' })).toBeVisible();
    await dialog.locator('#q-date').fill('2031-01-01');
    await dialog.locator('#q-duration').fill('6');
    await dialog.locator('#q-msg').fill('I am a quiet student.');
    await dialog.getByRole('button', { name: 'Send request' }).click();

    await expect(page.locator('#toast')).toContainText('Request sent to the landlord');
    await expect(page.locator('.badge', { hasText: 'Request pending' })).toBeVisible();
    const created = state.calls.find(c => c.method === 'POST' && c.path === '/api/requests');
    expect(created.body).toMatchObject({
      listing_id: 201, move_in_date: '2031-01-01', duration_months: 6, note: 'I am a quiet student.'
    });

    await page.getByRole('link', { name: 'My requests' }).click();
    await expect(page.getByText('Waiting for reply')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View listing' })).toHaveAttribute('href', '#/listing/201');

    state.sessionUser = USERS.landlord;
    await page.reload();
    await expect(page).toHaveURL(/#\/dashboard/);
    await page.goto('/#/requests');
    await expect(page.getByRole('heading', { name: 'Student requests' })).toBeVisible();
    await page.getByRole('button', { name: 'Accept' }).click();
    await expect(page.locator('#toast')).toContainText('Accepted — reference CN-2026-0001-ABC123');

    state.sessionUser = USERS.tenant;
    await page.reload();
    await expect(page).toHaveURL(/#\/home/);
    await page.goto('/#/my-requests');
    await expect(page.getByText('Accepted', { exact: true })).toBeVisible();
    await expect(page.getByText('CN-2026-0001-ABC123')).toBeVisible();
    await page.getByRole('link', { name: 'View receipt' }).click();

    await expect(page).toHaveURL(/#\/receipt\/CN-2026-0001-ABC123/);
    await expect(page.getByRole('heading', { name: 'Booking receipt' })).toBeVisible();
    await expect(page.locator('#receipt-card')).toContainText('Gate View Boarding House');
    await expect(page.locator('#receipt-card')).toContainText('Test Tenant');
    await expect(page.locator('#receipt-card')).toContainText('K 850');
    await expect(page.locator('#receipt-card')).toContainText('2031');

    await page.goto('/#/receipt/CN-0000-0000-AAAAAA');
    await expect(page.getByRole('heading', { name: 'Receipt not found' })).toBeVisible();
  });

  test('admin actions require confirmation before hiding a listing', async ({ page }) => {
    const state = await mockApp(page, { session: 'admin' });
    await page.goto('/#/admin');
    await expect(page.getByRole('heading', { name: 'Admin panel' })).toBeVisible();

    await page.getByRole('button', { name: 'Verify' }).click();
    await expect(page.locator('#toast')).toContainText('Landlord verified');
    await expect(page.getByRole('button', { name: 'Unverify' })).toBeVisible();

    await page.getByRole('button', { name: 'Suspend' }).click();
    const suspendDialog = page.getByRole('dialog');
    await suspendDialog.locator('#su-reason').fill('Spam listings');
    await suspendDialog.getByRole('button', { name: 'Suspend' }).click();
    await expect(page.locator('#toast')).toContainText('Account suspended');
    await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible();
    await page.getByRole('button', { name: 'Reactivate' }).click();
    await expect(page.locator('#toast')).toContainText('Account reactivated');

    const gateReport = page.locator('tr', { hasText: 'Gate View Boarding House' });
    await gateReport.getByRole('button', { name: 'Action' }).click();
    await expect(page.locator('#toast')).toContainText('Report resolved');
    await expect(page.locator('tr', { hasText: 'Gate View Boarding House' })).toHaveCount(0);

    const katondoReport = page.locator('tr', { hasText: 'Katondo Shared Rooms' });
    await katondoReport.getByRole('button', { name: 'Hide listing' }).click();
    const hideDialog = page.getByRole('dialog');
    await expect(hideDialog.getByRole('heading', { name: 'Hide this listing?' })).toBeVisible();
    expect(state.calls.some(c => c.method === 'POST' && c.path.endsWith('/hide'))).toBe(false);
    await hideDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(hideDialog).toBeHidden();
    expect(state.listings.find(l => l.id === 202).status).toBe('ACTIVE');

    await katondoReport.getByRole('button', { name: 'Hide listing' }).click();
    await hideDialog.getByRole('button', { name: 'Hide listing' }).click();
    await expect(page.locator('#toast')).toContainText('Listing hidden');
    expect(state.listings.find(l => l.id === 202).status).toBe('REMOVED');
    expect(state.calls.filter(c => c.method === 'POST' && c.path === '/api/admin/listings/202/hide')).toHaveLength(1);
  });
});
