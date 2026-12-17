import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, eventInput, tableInput } from './helpers.mjs';

test('organizer CLI creates ordinary staff and resets case-insensitive usernames', async (t) => {
  const f = await fixture();
  t.after(() => f.close());
  const password = f.organizer('NewKeeper');
  assert.match(password, /^[a-zA-Z0-9]{24}$/);
  const login = (identity, password) => f.request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity, password } });
  const first = await login('NewKeeper', password);
  assert.equal(first.status, 200);
  assert.equal(first.data.record.collectionName, 'staff');
  assert.equal((await f.request('/api/tavern/staff', { token: first.data.token })).status, 200);
  assert.equal((await f.request('/api/settings', { token: first.data.token })).status, 403);
  const updated = f.organizer('newkeeper');
  assert.match(updated, /^[a-zA-Z0-9]{24}$/);
  assert.notEqual(updated, password);
  assert.equal((await login('NewKeeper', password)).status, 400);
  assert.equal((await f.request('/api/tavern/staff', { token: first.data.token })).status, 401);
  const second = await login('NewKeeper', updated);
  assert.equal(second.status, 200);
  assert.equal(second.data.record.id, first.data.record.id);
  assert.throws(() => f.organizer('bad username'));
  await f.restart();
  assert.equal((await login('NewKeeper', updated)).status, 200);
});

test('upgrading prior English-only content preserves its copy, settings and active booking', async (t) => {
  const f = await fixture({ legacy: true });
  t.after(() => f.close());
  const { data: board } = await f.request('/api/tavern/public');
  assert.equal(board.welcome, '**Original welcome**');
  assert.equal(board.welcomeHu, '');
  assert.equal(board.event.title, 'Original gathering');
  assert.equal(board.event.titleHu, '');
  const [table] = board.tables;
  assert.equal(table.details, '**Original details**');
  assert.equal(table.detailsHu, '');
  assert.equal(table.keywords, '');
  assert.equal(table.keywordsHu, '');
  assert.equal(table.free, 0);
  assert.deepEqual(table.nicknames, ['Original nickname']);
  assert.doesNotMatch(JSON.stringify(board), /legacy@example\.invalid|Original Contact/);
  const response = await f.request('/api/tavern/reserve', { method: 'POST', body: { table: table.id, nickname: 'New guest', email: 'new@example.invalid' } });
  assert.equal(response.status, 409);
  assert.equal(response.data.data.reservation.code, 'full');
  const { data: staff } = await f.request('/api/tavern/staff', { token: f.token });
  assert.equal(staff.bookings[0].email, 'legacy@example.invalid');
});

test('optional table keywords are editable and only public for published tables', async (t) => {
  const f = await fixture();
  t.after(() => f.close());
  const staff = (path, method, body) => f.request(path, { method, body, token: f.token });
  const { data: event } = await staff('/api/tavern/events', 'POST', eventInput);
  const { status, data: table } = await staff('/api/tavern/tables', 'POST', {
    ...tableInput, event: event.id, keywordsHu: ' Rejtély, , Kezdőbarát, Rejtély ',
  });
  assert.equal(status, 201);
  assert.equal(table.keywordsHu, 'Rejtély,Kezdőbarát');
  assert.equal(table.keywords, '');
  assert.deepEqual((await f.request('/api/tavern/public')).data.tables, []);
  const path = `/api/tavern/tables/${table.id}`;
  assert.equal((await staff(path, 'PUT', { ...tableInput, keywords: 'a'.repeat(241) })).status, 400);
  assert.equal((await staff(path, 'PUT', { ...tableInput, keywords: 'Mystery, Beginners welcome' })).status, 200);
  assert.equal((await staff(`/api/tavern/events/${event.id}/publish`, 'POST', { published: true })).status, 200);
  await f.restart();
  const [published] = (await f.request('/api/tavern/public')).data.tables;
  assert.equal(published.keywords, 'Mystery,Beginners welcome');
  assert.equal(published.keywordsHu, 'Rejtély,Kezdőbarát');
  assert.equal((await staff(path, 'PUT', { ...tableInput, keywords: '', keywordsHu: ' , ' })).status, 200);
  const [cleared] = (await f.request('/api/tavern/public')).data.tables;
  assert.equal(cleared.keywords, '');
  assert.equal(cleared.keywordsHu, '');
});

test('guests can cancel only a matching booking at the published table', async (t) => {
  const f = await fixture();
  t.after(() => f.close());
  const post = (path, body, token) => f.request(`/api/tavern/${path}`, { method: 'POST', body, token });
  const { data: event } = await post('events', eventInput, f.token);
  const { data: table } = await post('tables', { ...tableInput, event: event.id }, f.token);
  const { data: other } = await post('tables', { ...tableInput, event: event.id }, f.token);
  const publish = (published) => post(`events/${event.id}/publish`, { published }, f.token);
  const email = 'player@example.invalid';
  const booking = { table: table.id, email, nickname: 'Guest', realName: 'Private Person' };
  assert.equal((await publish(true)).status, 200);
  assert.equal((await post('reserve', booking)).status, 201);
  assert.equal((await post('cancel', { table: table.id, email: 'bad-email' })).data.data.reservation.code, 'invalid_email');
  const wrong = await post('cancel', { table: other.id, email });
  assert.equal(wrong.status, 404);
  assert.equal(wrong.data.data.reservation.code, 'booking_not_found');
  assert.equal((await publish(false)).status, 200);
  assert.deepEqual(await post('cancel', { table: table.id, email }), wrong);
  assert.equal((await publish(true)).status, 200);
  assert.equal((await post('reserve', booking)).status, 409);
  const results = await Promise.all(Array.from({ length: 2 }, () => post('cancel', { table: table.id, email: ` ${email.toUpperCase()} ` })));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 404]);
  const { data } = results.find(({ status }) => status === 200);
  assert.equal(data.table.free, 1);
  assert.deepEqual(data.table.nicknames, []);
  assert.doesNotMatch(JSON.stringify(data), /player@example\.invalid|Private Person/);
  assert.equal((await post('reserve', booking)).status, 201);
  assert.equal((await post('cancel', { table: other.id, email })).status, 404);
  assert.equal((await post('cancel', { table: table.id, email })).status, 429);
});

test('booking invariants, privacy, uploads, publication and persistence on real PocketBase', { timeout: 90000 }, async (t) => {
  const f = await fixture();
  t.after(() => f.close());
  const staff = (path, method, body) => f.request(path, { method, body, token: f.token });
  const reserve = (table, email, nickname = 'Synthetic guest') => f.request('/api/tavern/reserve', { method: 'POST', body: { table, email, nickname, realName: 'Synthetic Person' } });
  let event, table, secondTable, winner;
  await t.test('production starts empty, staff role is not a superuser, all raw collections are locked', async () => {
    const initial = await f.request('/api/tavern/public');
    assert.equal(initial.data.demo, false);
    assert.equal(initial.data.event, null);
    assert.deepEqual(initial.data.tables, []);
    assert.equal((await f.request('/api/tavern/staff')).status, 401);
    for (const collection of ['staff', 'events', 'tables', 'bookings', 'tavern']) {
      assert.equal((await f.request(`/api/collections/${collection}/records`)).status, 403);
      assert.equal((await staff(`/api/collections/${collection}/records`, 'GET')).status, 403);
    }
    assert.equal((await f.request('/api/collections/staff/records', { method: 'POST', body: { username: 'attacker', password: 'NotAllowed!2027', passwordConfirm: 'NotAllowed!2027' } })).status, 403);
    assert.equal((await staff('/api/settings', 'GET')).status, 403);
    assert.equal((await f.request('/api/tavern/events', { method: 'POST', body: eventInput })).status, 401);
  });

  await t.test('simultaneous normalized duplicates across different tables create only one booking', async (t) => {
    const f = await fixture();
    t.after(() => f.close());
    const staff = (path, method, body) => f.request(path, { method, body, token: f.token });
    const event = (await staff('/api/tavern/events', 'POST', eventInput)).data;
    const tables = await Promise.all(['One', 'Two'].map((title) => staff('/api/tavern/tables', 'POST', { ...tableInput, title, capacity: 6, event: event.id })));
    await staff(`/api/tavern/events/${event.id}/publish`, 'POST', { published: true });
    const responses = await Promise.all(Array.from({ length: 6 }, (_, index) => f.request('/api/tavern/reserve', {
      method: 'POST', body: { table: tables[index % 2].data.id, email: index % 2 ? '  SAME@Example.invalid ' : 'same@example.invalid', nickname: 'Synthetic duplicate' },
    })));
    assert.equal(responses.filter((r) => r.status === 201).length, 1, JSON.stringify(responses));
    assert.equal(responses.filter((r) => r.status === 409).length, 5, JSON.stringify(responses));
    assert.equal((await staff('/api/tavern/staff', 'GET')).data.bookings.length, 1);
    const unsafeNickname = await f.request('/api/tavern/reserve', {
      method: 'POST', body: { table: tables[0].data.id, email: 'third@example.invalid', nickname: 'Contact me at third@example.invalid' },
    });
    assert.equal(unsafeNickname.status, 400);
    assert.match(unsafeNickname.data.message, /public nickname/);
  });
  await t.test('drafts stay private and validate input; tables can be created as multipart forms', async () => {
    const created = await staff('/api/tavern/events', 'POST', eventInput);
    assert.equal(created.status, 201);
    event = created.data;
    assert.equal((await staff('/api/tavern/events', 'POST', { ...eventInput, date: '2027-02-30' })).status, 400);
    const form = new FormData();
    for (const [key, value] of Object.entries({ ...tableInput, event: event.id })) form.set(key, String(value));
    const createdTable = await staff('/api/tavern/tables', 'POST', form);
    assert.equal(createdTable.status, 201, JSON.stringify(createdTable) + f.logs());
    table = createdTable.data;
    secondTable = (await staff('/api/tavern/tables', 'POST', { ...tableInput, event: event.id, title: 'Second table', capacity: 3, art: 'moon' })).data;
    assert.ok(secondTable.id);
    assert.equal((await f.request('/api/tavern/public')).data.event, null);
    assert.equal((await reserve(table.id, 'draft@example.invalid')).status, 404);
    assert.equal((await f.request(`/api/collections/tables/records/${table.id}`)).status, 403);
  });
  await t.test('private uploads cannot be fetched until published; unsafe image types are rejected', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6k9sAAAAASUVORK5CYII=', 'base64');
    const form = new FormData();
    for (const [key, value] of Object.entries(tableInput)) form.set(key, String(value));
    form.set('image', new Blob([png], { type: 'image/png' }), 'synthetic.png');
    const uploaded = await staff(`/api/tavern/tables/${table.id}`, 'PUT', form);
    assert.equal(uploaded.status, 200, JSON.stringify(uploaded));
    table = uploaded.data;
    assert.ok(table.image);
    assert.equal((await f.request(table.image, { raw: true })).status, 404);
    assert.equal((await f.request(table.image, { raw: true, token: f.token })).status, 200);
    const filename = table.image.split('/').at(-1);
    const raw = await f.request(`/api/collections/tables/records/${table.id}`, { raw: true });
    assert.equal(raw.status, 403);
    assert.notEqual((await f.request(`/api/files/tables/${table.id}/${filename}`, { raw: true })).status, 200);
    const invalid = new FormData();
    for (const [key, value] of Object.entries(tableInput)) invalid.set(key, String(value));
    invalid.set('image', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' }), 'unsafe.svg');
    assert.equal((await staff(`/api/tavern/tables/${table.id}`, 'PUT', invalid)).status, 400);
    assert.equal((await staff(`/api/tavern/events/${event.id}/publish`, 'POST', { published: true })).status, 200);
    const response = await f.request(table.image, { raw: true });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.match(response.headers.get('cache-control'), /no-store/);
  });
  await t.test('six simultaneous contenders for the last seat produce one booking, not an oversell', async () => {
    const responses = await Promise.all(Array.from({ length: 6 }, (_, index) => reserve(table.id, `racer-${index}@example.invalid`)));
    assert.equal(responses.filter((r) => r.status === 201).length, 1, JSON.stringify(responses));
    assert.equal(responses.filter((r) => r.status === 409).length, 5, JSON.stringify(responses));
    const state = (await staff('/api/tavern/staff', 'GET')).data;
    assert.equal(state.bookings.length, 1);
    winner = state.bookings[0];
    const board = (await f.request('/api/tavern/public')).data;
    assert.equal(board.tables.find((r) => r.id === table.id).free, 0);
    assert.deepEqual(board.tables.find((r) => r.id === table.id).nicknames, [winner.nickname]);
    assert.deepEqual(board.tables.find((r) => r.id === secondTable.id).nicknames, []);
    const booked = responses.find((r) => r.status === 201).data;
    assert.deepEqual(booked.table.nicknames, [winner.nickname]);
    for (const json of [JSON.stringify(board), JSON.stringify(booked)]) {
      for (const secret of [winner.email, winner.realName, winner.id, '"bookings"', '"email"', '"nickname"', '"realName"']) assert.equal(json.includes(secret), false, secret);
    }
  });
  await t.test('normalized email is unique across tables; capacity cannot be lowered below bookings', async () => {
    const duplicate = await reserve(secondTable.id, `  ${winner.email.toUpperCase()}  `);
    assert.equal(duplicate.status, 409);
    assert.match(duplicate.data.message, /already has a seat/);
    assert.equal((await staff(`/api/tavern/tables/${table.id}`, 'PUT', { ...tableInput, capacity: 0 })).status, 400);
    assert.equal((await staff(`/api/tavern/tables/${table.id}`, 'PUT', { ...tableInput, capacity: 2 })).status, 200);
    const another = await reserve(table.id, 'other@example.invalid', 'Another adventurer');
    assert.equal(another.status, 201);
    const lowered = await staff(`/api/tavern/tables/${table.id}`, 'PUT', { ...tableInput, capacity: 1 });
    assert.equal(lowered.status, 400);
    assert.match(lowered.data.message, /cannot be lower/);
    assert.equal((await reserve(secondTable.id, 'bad-email')).status, 400);
  });
  await t.test('cancellation by booking ID is staff-only, frees the seat, and allows rebooking', async () => {
    assert.equal((await f.request(`/api/tavern/bookings/${winner.id}`, { method: 'DELETE' })).status, 401);
    assert.equal((await staff(`/api/tavern/bookings/${winner.id}`, 'DELETE')).status, 200);
    const refreshedTable = (await f.request('/api/tavern/public')).data.tables.find((r) => r.id === table.id);
    assert.equal(refreshedTable.free, 1);
    assert.deepEqual(refreshedTable.nicknames, ['Another adventurer']);
    assert.equal((await reserve(secondTable.id, winner.email)).status, 201);
    assert.equal((await staff(`/api/tavern/bookings/${winner.id}`, 'DELETE')).status, 404);
  });
  await t.test('only one event is public; old roster stays private; email can book a new event', async () => {
    const next = (await staff('/api/tavern/events', 'POST', { ...eventInput, title: 'Next synthetic event', date: '2027-03-20' })).data;
    assert.equal((await staff(`/api/tavern/events/${next.id}/publish`, 'POST', { published: true })).status, 400);
    const nextTable = (await staff('/api/tavern/tables', 'POST', { ...tableInput, event: next.id })).data;
    assert.equal((await staff(`/api/tavern/events/${next.id}/publish`, 'POST', { published: true })).status, 200);
    const publicState = (await f.request('/api/tavern/public')).data;
    assert.equal(publicState.event.id, next.id);
    assert.equal(publicState.tables.length, 1);
    assert.equal(publicState.tables[0].id, nextTable.id);
    assert.deepEqual(publicState.tables[0].nicknames, []);
    assert.equal(JSON.stringify(publicState).includes('Another adventurer'), false);
    assert.equal((await f.request(table.image, { raw: true })).status, 404);
    assert.equal((await reserve(nextTable.id, winner.email)).status, 201);
    const state = (await staff('/api/tavern/staff', 'GET')).data;
    assert.equal(state.events.filter((e) => e.published).length, 1);
    assert.equal(state.events.length, 2);
    assert.equal(state.bookings.length, 3);
    assert.ok(state.bookings.some((booking) => booking.nickname === 'Another adventurer' && booking.email === 'other@example.invalid'));
  });
  await t.test('welcome accepts rich text but rejects non-Facebook and unsafe URLs', async () => {
    assert.equal((await staff('/api/tavern/settings', 'PUT', { welcome: '**Hello** <script>alert(1)</script>', facebook: 'javascript:alert(1)' })).status, 400);
    assert.equal((await staff('/api/tavern/settings', 'PUT', { welcome: '**Synthetic welcome**', facebook: 'https://facebook.com.attacker.invalid/events/123' })).status, 400);
    assert.equal((await staff('/api/tavern/settings', 'PUT', { welcome: '**Synthetic welcome**', facebook: 'https://www.facebook.com/events/123' })).status, 200);
  });
  await t.test('restart preserves events, bookings, settings, staff authentication, and uploaded files', async () => {
    const before = (await staff('/api/tavern/staff', 'GET')).data;
    await f.restart();
    const after = (await staff('/api/tavern/staff', 'GET')).data;
    assert.deepEqual(after, before);
    assert.equal((await f.request(table.image, { raw: true, token: f.token })).status, 200);
    assert.equal((await f.request('/api/tavern/public')).data.welcome, '**Synthetic welcome**');
  });
});
