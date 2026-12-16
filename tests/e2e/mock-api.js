const path = require('node:path');

const USERS = {
  tenant: {
    id: 101, full_name: 'Test Tenant', email: 'tenant@test.local', phone: '+260977000111',
    role: 'TENANT', account_status: 'ACTIVE', student_id: 'S12345', registration_number: 'R12345',
    landlord_verified: false, avg_rating: 0, review_count: 0
  },
  landlord: {
    id: 102, full_name: 'Test Landlord', email: 'landlord@test.local', phone: '+260977000222',
    role: 'LANDLORD', account_status: 'ACTIVE', student_id: '', registration_number: '',
    landlord_verified: false, avg_rating: 0, review_count: 0
  },
  admin: {
    id: 103, full_name: 'Test Admin', email: 'admin@test.local', phone: 'N/A',
    role: 'ADMIN', account_status: 'ACTIVE', student_id: '', registration_number: '',
    landlord_verified: false, avg_rating: 0, review_count: 0
  }
};

const PASSWORDS = {
  'tenant@test.local': 'testpass123',
  'landlord@test.local': 'testpass123',
  'admin@test.local': 'testpass123'
};

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function seedState() {
  return {
    users: clone(Object.values(USERS)),
    passwords: { ...PASSWORDS },
    sessionUser: null,
    listings: [
      {
        id: 201, landlord_id: 102, zone_id: 1, campus: 'MAIN',
        title: 'Gate View Boarding House', description: 'A quiet place near the main gate.',
        street_landmark: 'Main Gate', distance_to_campus_km: 0.8,
        occupancy: 'SHARING', room_type: 'SHARED_ABLUTION', electricity: 'INCLUDED_IN_RENT',
        kitchen: 'SHARED_KITCHEN', security_level: 'FENCE_AND_GUARD',
        free_wifi: true, has_parking: true, water_included: true, furnished: true,
        total_beds: 4, occupied_beds: 0, rent_per_month_zmw: 850, deposit_zmw: 850,
        status: 'ACTIVE', created_at: '2030-01-01T00:00:00.000Z',
        latitude: -14.975, longitude: 28.45,
        photos: [{ url: '/image/backG.jpg' }]
      },
      {
        id: 202, landlord_id: 102, zone_id: 2, campus: 'MAIN',
        title: 'Katondo Shared Rooms', description: 'Affordable shared rooms close to town.',
        street_landmark: 'Katondo', distance_to_campus_km: 1.6,
        occupancy: 'SHARING', room_type: 'SHARED_ABLUTION', electricity: 'PREPAID_ZESCO_SPLIT',
        kitchen: 'SHARED_KITCHEN', security_level: 'FENCE_ONLY',
        free_wifi: false, has_parking: false, water_included: true, furnished: false,
        total_beds: 6, occupied_beds: 1, rent_per_month_zmw: 600, deposit_zmw: 600,
        status: 'ACTIVE', created_at: '2030-01-02T00:00:00.000Z',
        latitude: -14.97, longitude: 28.455,
        photos: [{ url: '/image/background.jpg' }]
      },
      {
        id: 203, landlord_id: 102, zone_id: 3, campus: 'MAIN',
        title: 'Mukobeko Studio Rooms', description: 'Self-contained rooms with a private bathroom.',
        street_landmark: 'Mukobeko', distance_to_campus_km: 2.4,
        occupancy: 'SINGLE', room_type: 'SELF_CONTAINED', electricity: 'TENANT_PAYS',
        kitchen: 'NONE', security_level: 'NONE',
        free_wifi: false, has_parking: true, water_included: false, furnished: true,
        total_beds: 2, occupied_beds: 2, rent_per_month_zmw: 1200, deposit_zmw: 1200,
        status: 'FULL', created_at: '2030-01-03T00:00:00.000Z',
        latitude: -16.5, longitude: 30.5,
        photos: [{ url: '/image/1.webp' }]
      }
    ],
    requests: [],
    reports: [
      {
        id: 501, listing_id: 202, listing_title: 'Katondo Shared Rooms',
        reporter: 'Test T.', reason: 'Fake photos', status: 'OPEN'
      },
      {
        id: 502, listing_id: 201, listing_title: 'Gate View Boarding House',
        reporter: 'Test T.', reason: 'Wrong price', status: 'OPEN'
      }
    ],
    calls: []
  };
}

function publicUser(user) {
  return {
    id: user.id, full_name: user.full_name, email: user.email, phone: user.phone,
    role: user.role, account_status: user.account_status,
    student_id: user.student_id || '', registration_number: user.registration_number || '',
    landlord_verified: Boolean(user.landlord_verified),
    avg_rating: Number(user.avg_rating) || 0, review_count: Number(user.review_count) || 0
  };
}

function displayName(name) {
  const parts = String(name || '').trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0] || '';
}

async function mockApp(page, { session = null } = {}) {
  const state = seedState();
  if (session) state.sessionUser = state.users.find(u => u.role.toLowerCase() === session.toLowerCase()) || null;

  await page.route('https://unpkg.com/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/leaflet.js')) {
      return route.fulfill({ path: require.resolve('leaflet/dist/leaflet.js'), contentType: 'application/javascript' });
    }
    if (url.pathname.endsWith('/leaflet.css')) {
      return route.fulfill({ path: require.resolve('leaflet/dist/leaflet.css'), contentType: 'text/css' });
    }
    return route.abort();
  });
  await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
  await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({
    status: 200, contentType: 'image/png', body: Buffer.from(TINY_PNG, 'base64')
  }));

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();
    let body = null;
    if (!['GET', 'HEAD', 'DELETE'].includes(method)) {
      try { body = request.postDataJSON(); } catch (_) { body = null; }
    }
    state.calls.push({ method, path: pathname, query: url.search, body });

    const json = (status, data) => route.fulfill({
      status, contentType: 'application/json', body: JSON.stringify(data)
    });
    const user = state.sessionUser;
    const listingForClient = (listing, privileged = false) => {
      const owner = state.users.find(u => u.id === listing.landlord_id);
      const out = clone(listing);
      out.landlord = { id: owner.id, name: owner.full_name, verified: owner.landlord_verified, avg_rating: 0, review_count: 0 };
      if (privileged) {
        out.landlord.phone = owner.phone;
        out.landlord.email = owner.email;
      }
      return out;
    };

    if (pathname === '/api/auth/me' && method === 'GET') {
      return user ? json(200, { user: publicUser(user) }) : json(401, { error: 'unauthenticated' });
    }
    if (pathname === '/api/auth/login' && method === 'POST') {
      const email = String(body && body.email || '').trim().toLowerCase();
      const found = state.users.find(u => u.email.toLowerCase() === email);
      if (!found || state.passwords[found.email.toLowerCase()] !== (body && body.password)) {
        return json(401, { error: 'invalid_credentials' });
      }
      state.sessionUser = found;
      return json(200, { user: publicUser(found) });
    }
    if (pathname === '/api/auth/logout' && method === 'POST') {
      state.sessionUser = null;
      return route.fulfill({ status: 204 });
    }
    if (pathname === '/api/auth/register' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      if (state.users.some(u => u.email.toLowerCase() === email)) return json(409, { error: 'email_taken' });
      const created = {
        id: 200 + state.users.length, full_name: body.full_name, email, phone: body.phone,
        role: body.role, account_status: 'ACTIVE', student_id: body.student_id || '',
        registration_number: '', landlord_verified: false, avg_rating: 0, review_count: 0
      };
      state.users.push(created);
      state.passwords[email] = body.password;
      state.sessionUser = created;
      return json(201, { user: publicUser(created) });
    }

    if (pathname === '/api/zones' && method === 'GET') {
      return json(200, {
        MAIN: [
          { id: 1, name: 'Main Gate / Great North Road' },
          { id: 2, name: 'Katondo / Zesco Compound' },
          { id: 3, name: 'Mukobeko Road / Town Centre' }
        ],
        TOWN: []
      });
    }
    if (pathname === '/api/notifications' && method === 'GET') {
      return json(200, { notifications: [], unread_count: 0 });
    }
    if (pathname === '/api/saved' && method === 'GET') {
      return json(200, { listings: [] });
    }

    if (pathname === '/api/listings' && method === 'GET') {
      const q = url.searchParams;
      let list = state.listings.filter(l => q.get('mine') === '1' ? true : ['ACTIVE', 'FULL'].includes(l.status));
      if (q.get('mine') === '1' && user) list = list.filter(l => l.landlord_id === user.id);
      const term = (q.get('q') || '').toLowerCase();
      if (term) list = list.filter(l => `${l.title} ${l.street_landmark}`.toLowerCase().includes(term));
      if (q.get('max_price')) list = list.filter(l => l.rent_per_month_zmw <= Number(q.get('max_price')));
      if (q.get('occupancy')) list = list.filter(l => l.occupancy === q.get('occupancy'));
      if (q.get('room_type')) list = list.filter(l => l.room_type === q.get('room_type'));
      if (q.get('status_available')) list = list.filter(l => l.status === 'ACTIVE');
      if (q.get('free_wifi')) list = list.filter(l => l.free_wifi === true);
      if (q.get('has_parking')) list = list.filter(l => l.has_parking === true);
      if (q.get('water_included')) list = list.filter(l => l.water_included === true);
      const sort = q.get('sort');
      list = list.slice().sort((a, b) => {
        if (sort === 'price') return a.rent_per_month_zmw - b.rent_per_month_zmw;
        if (sort === 'distance') return a.distance_to_campus_km - b.distance_to_campus_km;
        return b.id - a.id;
      });
      return json(200, { listings: list.map(l => listingForClient(l)), total: list.length, limit: 100, offset: 0 });
    }
    if (/^\/api\/listings\/[^/]+\/reviews$/.test(pathname) && method === 'GET') {
      return json(200, { reviews: [] });
    }
    const listingMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
    if (listingMatch && method === 'GET') {
      const listing = state.listings.find(l => String(l.id) === listingMatch[1]);
      if (!listing) return json(404, { error: 'not_found' });
      const privileged = Boolean(user && (user.role === 'ADMIN' || user.id === listing.landlord_id));
      return json(200, { listing: listingForClient(listing, privileged) });
    }

    if (pathname === '/api/requests' && method === 'POST') {
      if (!user) return json(401, { error: 'unauthenticated' });
      const listing = state.listings.find(l => l.id === Number(body.listing_id));
      if (!listing) return json(404, { error: 'not_found' });
      const id = state.requests.length ? Math.max(...state.requests.map(r => r.id)) + 1 : 301;
      const now = new Date().toISOString();
      const created = {
        id, listing_id: listing.id, tenant_id: user.id,
        move_in_date: body.move_in_date, duration_months: body.duration_months,
        note: body.note || '', status: 'PENDING', created_at: now, updated_at: now,
        accepted_at: null, reference_code: null
      };
      state.requests.push(created);
      return json(201, { request: clone(created) });
    }
    if (pathname === '/api/requests/mine' && method === 'GET') {
      if (!user) return json(401, { error: 'unauthenticated' });
      const requests = state.requests
        .filter(r => r.tenant_id === user.id)
        .map(r => {
          const listing = state.listings.find(l => l.id === r.listing_id);
          if (!listing || listing.status === 'REMOVED') return null;
          const owner = state.users.find(u => u.id === listing.landlord_id);
          const out = {
            ...clone(r), listing_title: listing.title, street_landmark: listing.street_landmark,
            zone_name: 'Main Gate / Great North Road', cover_photo_url: (listing.photos[0] || {}).url || ''
          };
          if (['ACCEPTED', 'COMPLETED'].includes(r.status)) {
            out.landlord = { name: owner.full_name, phone: owner.phone, email: owner.email };
          }
          return out;
        }).filter(Boolean);
      return json(200, { requests });
    }
    if (pathname === '/api/requests/inbox' && method === 'GET') {
      if (!user) return json(401, { error: 'unauthenticated' });
      const requests = state.requests
        .filter(r => {
          const listing = state.listings.find(l => l.id === r.listing_id);
          return listing && listing.landlord_id === user.id && listing.status !== 'REMOVED';
        })
        .map(r => {
          const listing = state.listings.find(l => l.id === r.listing_id);
          const tenant = state.users.find(u => u.id === r.tenant_id);
          const out = { ...clone(r), listing_title: listing.title, tenant_display_name: displayName(tenant.full_name) };
          if (['ACCEPTED', 'COMPLETED'].includes(r.status)) {
            out.tenant_name = tenant.full_name;
            out.tenant_phone = tenant.phone;
            out.student_id = tenant.student_id || '';
          }
          return out;
        });
      return json(200, { requests });
    }
    const requestAction = pathname.match(/^\/api\/requests\/(\d+)\/(accept|decline|cancel|cancel-by-landlord|complete)$/);
    if (requestAction && method === 'POST') {
      const request = state.requests.find(r => r.id === Number(requestAction[1]));
      if (!request) return json(404, { error: 'not_found' });
      const action = requestAction[2];
      if (action === 'accept') {
        request.status = 'ACCEPTED';
        request.accepted_at = new Date().toISOString();
        request.reference_code = 'CN-2026-0001-ABC123';
      } else if (action === 'decline') {
        request.status = 'DECLINED_BY_LANDLORD';
      } else if (action === 'cancel') {
        request.status = 'CANCELLED_BY_STUDENT';
      } else if (action === 'cancel-by-landlord') {
        request.status = 'CANCELLED_BY_LANDLORD';
      } else if (action === 'complete') {
        request.status = 'COMPLETED';
      }
      return json(200, { request: clone(request) });
    }

    const receiptMatch = pathname.match(/^\/api\/receipts\/([^/]+)$/);
    if (receiptMatch && method === 'GET') {
      const code = decodeURIComponent(receiptMatch[1]);
      const request = state.requests.find(r => r.reference_code === code && ['ACCEPTED', 'COMPLETED'].includes(r.status));
      if (!request) return json(404, { error: 'not_found' });
      const listing = state.listings.find(l => l.id === request.listing_id);
      const tenant = state.users.find(u => u.id === request.tenant_id);
      return json(200, {
        reference_code: request.reference_code,
        tenant_name: tenant.full_name,
        listing_title: listing.title,
        zone_name: 'Main Gate / Great North Road',
        rent_per_month_zmw: listing.rent_per_month_zmw,
        deposit_zmw: listing.deposit_zmw,
        move_in_date: request.move_in_date,
        accepted_at: request.accepted_at
      });
    }

    if (pathname === '/api/admin/stats' && method === 'GET') {
      return json(200, {
        active_tenants: state.users.filter(u => u.role === 'TENANT' && u.account_status === 'ACTIVE').length,
        verified_landlords: state.users.filter(u => u.role === 'LANDLORD' && u.landlord_verified).length,
        active_listings: state.listings.filter(l => l.status === 'ACTIVE').length,
        open_reports: state.reports.filter(r => r.status === 'OPEN').length,
        pending_verifications: state.users.filter(u => u.role === 'LANDLORD' && !u.landlord_verified && u.account_status === 'ACTIVE').length
      });
    }
    if (pathname === '/api/admin/landlords' && method === 'GET') {
      const landlords = state.users.filter(u => u.role === 'LANDLORD').map(u => ({
        id: u.id, full_name: u.full_name, email: u.email, phone: u.phone,
        account_status: u.account_status, landlord_verified: u.landlord_verified,
        listing_count: state.listings.filter(l => l.landlord_id === u.id && l.status !== 'REMOVED').length
      }));
      return json(200, { landlords });
    }
    if (pathname === '/api/admin/reports' && method === 'GET') {
      const reports = state.reports.filter(r => r.status === 'OPEN').map(r => ({
        ...clone(r),
        listing_title: (state.listings.find(l => l.id === r.listing_id) || {}).title || r.listing_title,
        reporter: r.reporter || 'Test T.'
      }));
      return json(200, { reports });
    }
    const adminLandlord = pathname.match(/^\/api\/admin\/landlords\/(\d+)\/(verify|unverify)$/);
    if (adminLandlord && method === 'POST') {
      const target = state.users.find(u => u.id === Number(adminLandlord[1]));
      if (!target) return json(404, { error: 'not_found' });
      target.landlord_verified = adminLandlord[2] === 'verify';
      return json(200, { user: publicUser(target) });
    }
    const adminUser = pathname.match(/^\/api\/admin\/users\/(\d+)\/(suspend|reactivate)$/);
    if (adminUser && method === 'POST') {
      const target = state.users.find(u => u.id === Number(adminUser[1]));
      if (!target) return json(404, { error: 'not_found' });
      target.account_status = adminUser[2] === 'suspend' ? 'SUSPENDED' : 'ACTIVE';
      return json(200, { user: publicUser(target) });
    }
    const adminReport = pathname.match(/^\/api\/admin\/reports\/(\d+)\/resolve$/);
    if (adminReport && method === 'POST') {
      const report = state.reports.find(r => r.id === Number(adminReport[1]));
      if (!report) return json(404, { error: 'not_found' });
      report.status = (body && body.status) || 'ACTIONED';
      return json(200, { report: clone(report) });
    }
    const adminHide = pathname.match(/^\/api\/admin\/listings\/(\d+)\/hide$/);
    if (adminHide && method === 'POST') {
      const listing = state.listings.find(l => l.id === Number(adminHide[1]));
      if (!listing) return json(404, { error: 'not_found' });
      listing.status = 'REMOVED';
      return json(200, { listing: { id: listing.id, landlord_id: listing.landlord_id } });
    }

    return json(404, { error: 'not_found' });
  });

  return state;
}

module.exports = { mockApp, USERS };
