function text(value, max, required, invalid) {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    throw invalid ? invalid() : new BadRequestError("Please check the required fields and their lengths.");
  }
  return value.trim();
}

function find(app, collection, id) {
  const rows = app.findRecordsByFilter(collection, "id = {:id}", "", 1, 0, { id });
  if (!rows.length) throw new NotFoundError("This item no longer exists.");
  return rows[0];
}

function count(app, table) {
  return app.countRecords("bookings", $dbx.hashExp({ table }));
}

function localizedFields(record, fields) {
  return Object.fromEntries(fields.map((field) => [field + "Hu", record.getString(field + "Hu")]));
}

function saveLocalized(record, body, fields, required) {
  for (const [field, max] of Object.entries(fields)) {
    for (const name of [field, field + "Hu"]) {
      if (body[name] !== undefined) record.set(name, text(body[name], max, false));
    }
    if (required.includes(field) && !record.getString(field) && !record.getString(field + "Hu")) {
      throw new BadRequestError("Provide " + field + " in English or Hungarian.");
    }
  }
}

function tableView(record, booked) {
  return {
    id: record.id,
    event: record.getString("event"),
    title: record.getString("title"),
    system: record.getString("system"),
    intro: record.getString("intro"),
    details: record.getString("details"),
    gm: record.getString("gm"),
    level: record.getString("level"),
    keywords: record.getString("keywords"),
    ...localizedFields(record, ["title", "system", "intro", "details", "level", "keywords"]),
    capacity: record.getInt("capacity"),
    position: record.getInt("position"),
    free: record.getInt("capacity") - booked,
    art: record.getString("art"),
    image: record.getString("image") ? "/api/tavern/image/" + record.id + "/" + encodeURIComponent(record.getString("image")) : "",
  };
}

function containsEmail(value) {
  return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(value);
}

function publicTableView(app, record) {
  const bookings = app.findRecordsByFilter("bookings", "event = {:event} && table = {:table}", "id", 0, 0, { event: record.getString("event"), table: record.id });
  const nicknames = bookings.map((booking) => booking.getString("nickname")).filter((nickname) => !containsEmail(nickname));
  return { ...tableView(record, bookings.length), nicknames };
}

function eventView(record) {
  return { id: record.id, title: record.getString("title"), date: record.getString("date"), time: record.getString("time"), venue: record.getString("venue"), published: record.getBool("published"), ...localizedFields(record, ["title", "time", "venue"]) };
}

function welcomeState(app) {
  const settings = find(app, "tavern", "tavernsettings1");
  return { welcome: settings.getString("welcome"), welcomeHu: settings.getString("welcomeHu"), facebook: settings.getString("facebook"), demo: $os.getenv("TAVERN_DEMO") === "1" };
}

function publicState(app) {
  const events = app.findRecordsByFilter("events", "published = true", "", 1);
  const event = events.length ? eventView(events[0]) : null;
  const tables = event ? app.findRecordsByFilter("tables", "event = {:event}", "position,id", 100, 0, { event: event.id }).map((r) => publicTableView(app, r)) : [];
  return { ...welcomeState(app), event, tables };
}

function staffState(app) {
  return {
    ...welcomeState(app),
    events: app.findRecordsByFilter("events", "id != ''", "-date,id", 1000).map(eventView),
    tables: app.findRecordsByFilter("tables", "id != ''", "position,id", 10000).map((r) => tableView(r, count(app, r.id))),
    bookings: app.findRecordsByFilter("bookings", "id != ''", "id", 10000).map((r) => ({
      id: r.id, event: r.getString("event"), table: r.getString("table"), nickname: r.getString("nickname"), realName: r.getString("realName"), email: r.getString("email"),
    })),
  };
}

function reservationError(status, code, message) {
  return new ApiError(status, message, { reservation: new ValidationError(code, message) });
}

function invalidReservationFields() {
  return reservationError(400, "invalid_fields", "Please check the required fields and their lengths.");
}

function reservationEmail(value) {
  const email = text(value, 254, true, invalidReservationFields).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw reservationError(400, "invalid_email", "Please enter a valid email address.");
  return email;
}

function reserve(e) {
  const body = e.requestInfo().body;
  const invalid = invalidReservationFields;
  const nickname = text(body.nickname, 60, true, invalid);
  const realName = text(body.realName === undefined ? "" : body.realName, 100, false, invalid);
  const email = reservationEmail(body.email);
  const tableId = text(body.table, 15, true, invalid);
  if (containsEmail(nickname)) throw reservationError(400, "public_nickname", "Choose a public nickname without an email address.");
  let availability;
  e.app.runInTransaction((tx) => {
    const table = find(tx, "tables", tableId);
    const event = find(tx, "events", table.getString("event"));
    if (!event.getBool("published")) throw new NotFoundError("This adventure is not open for reservations.");
    if (tx.countRecords("bookings", $dbx.hashExp({ event: event.id, email })) > 0) {
      throw reservationError(409, "duplicate", "That email already has a seat at this gathering.");
    }
    if (count(tx, table.id) >= table.getInt("capacity")) throw reservationError(409, "full", "This table just filled up. Please choose another adventure.");
    const booking = new Record(tx.findCollectionByNameOrId("bookings"));
    booking.load({ event: event.id, table: table.id, nickname, realName, email });
    tx.save(booking);
    availability = publicTableView(tx, table);
  });
  return e.json(201, { message: "Your seat is saved. See you at the tavern!", table: availability });
}

function settings(e) {
  const body = e.requestInfo().body;
  const facebook = text(body.facebook, 500, false);
  if (facebook && !/^https:\/\/(www\.|m\.)?facebook\.com\/|^https:\/\/fb\.me\//i.test(facebook)) throw new BadRequestError("Use an HTTPS Facebook event link.");
  const record = find(e.app, "tavern", "tavernsettings1");
  saveLocalized(record, body, { welcome: 12000 }, []);
  record.set("facebook", facebook);
  e.app.save(record);
  return e.json(200, { message: "Welcome board updated." });
}

function saveEvent(e, id) {
  const body = e.requestInfo().body;
  const date = text(body.date, 10, true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw new BadRequestError("Choose a valid event date.");
  let record;
  e.app.runInTransaction((tx) => {
    record = id ? find(tx, "events", id) : new Record(tx.findCollectionByNameOrId("events"));
    saveLocalized(record, body, { title: 120, time: 80, venue: 160 }, ["title", "time", "venue"]);
    record.set("date", date);
    tx.save(record);
  });
  return e.json(id ? 200 : 201, eventView(record));
}

function publish(e) {
  const id = e.request.pathValue("id");
  const body = e.requestInfo().body;
  if (typeof body.published !== "boolean") throw new BadRequestError("Choose whether the event is published.");
  e.app.runInTransaction((tx) => {
    const event = find(tx, "events", id);
    if (body.published) {
      if (!tx.countRecords("tables", $dbx.hashExp({ event: id }))) throw new BadRequestError("Add at least one table before publishing.");
      tx.findRecordsByFilter("events", "published = true", "", 1).forEach((other) => {
        other.set("published", false);
        tx.save(other);
      });
    }
    event.set("published", body.published);
    tx.save(event);
  });
  return e.json(200, { message: body.published ? "Gathering published. The previous gathering is now staff-only." : "Gathering is now staff-only." });
}

function saveTable(e, id) {
  const body = e.requestInfo().body;
  const values = { gm: text(body.gm, 80, true), art: text(body.art, 20, true) };
  const capacity = Number(body.capacity);
  const position = Number(body.position === undefined ? 0 : body.position);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20 || !Number.isInteger(position) || position < 0 || position > 99) throw new BadRequestError("Capacity must be 1–20 and order must be 0–99.");
  values.capacity = capacity;
  values.position = position;
  const uploaded = e.request.multipartForm && e.request.multipartForm.file["image"];
  const files = uploaded && uploaded.length ? e.findUploadedFiles("image") : [];
  let result;
  e.app.runInTransaction((tx) => {
    const record = id ? find(tx, "tables", id) : new Record(tx.findCollectionByNameOrId("tables"));
    if (!id) record.set("event", find(tx, "events", text(body.event, 15, true)).id);
    if (count(tx, record.id) > capacity) throw new BadRequestError("Capacity cannot be lower than the number of booked seats.");
    saveLocalized(record, body, { title: 120, system: 80, intro: 400, details: 12000, level: 80 }, ["title", "system", "intro"]);
    for (const field of ["keywords", "keywordsHu"]) {
      if (body[field] === undefined) continue;
      const tags = text(body[field], 240, false).split(",").map((tag) => tag.trim()).filter(Boolean);
      record.set(field, [...new Set(tags)].join(","));
    }
    record.load(values);
    if (body.removeImage === true || body.removeImage === "true") record.set("image", "");
    if (files.length) record.set("image", files);
    tx.save(record);
    result = tableView(record, count(tx, record.id));
  });
  return e.json(id ? 200 : 201, result);
}

function cancelGuest(e) {
  const body = e.requestInfo().body;
  const tableId = text(body.table, 15, true, invalidReservationFields);
  const email = reservationEmail(body.email);
  const missing = () => reservationError(404, "booking_not_found", "No active reservation at this table matches that email.");
  let availability;
  e.app.runInTransaction((tx) => {
    const tables = tx.findRecordsByFilter("tables", "id = {:id} && event.published = true", "", 1, 0, { id: tableId });
    if (!tables.length) throw missing();
    const table = tables[0];
    const bookings = tx.findRecordsByFilter("bookings", "event = {:event} && table = {:table} && email = {:email}", "", 1, 0, { event: table.getString("event"), table: table.id, email });
    if (!bookings.length) throw missing();
    tx.delete(bookings[0]);
    availability = publicTableView(tx, table);
  });
  return e.json(200, { table: availability });
}

function cancel(e) {
  e.app.runInTransaction((tx) => {
    tx.delete(find(tx, "bookings", e.request.pathValue("id")));
  });
  return e.json(200, { message: "Reservation cancelled. The seat is available again." });
}

function image(e) {
  const table = find(e.app, "tables", e.request.pathValue("id"));
  const event = find(e.app, "events", table.getString("event"));
  const isStaff = e.auth && e.auth.collection().name === "staff";
  if ((!event.getBool("published") && !isStaff) || !table.getString("image") || table.getString("image") !== e.request.pathValue("file")) throw new NotFoundError();
  return e.fileFS($os.dirFS(e.app.dataDir() + "/storage"), table.collection().id + "/" + table.id + "/" + table.getString("image"));
}

function bootstrap(app) {
  const demo = $os.getenv("TAVERN_DEMO") === "1";
  const username = $os.getenv("TAVERN_STAFF_USER");
  const password = $os.getenv("TAVERN_STAFF_PASSWORD");
  if (app.countRecords("staff") === 0 && (!!username !== !!password || (password && password.length < 12))) throw new Error("Provide both staff bootstrap variables, with a password of at least 12 characters.");
  if (app.countRecords("staff") === 0 && username && password) {
    const staff = new Record(app.findCollectionByNameOrId("staff"));
    staff.set("username", username);
    staff.setPassword(password);
    app.save(staff);
    console.log("Created initial staff account. Remove bootstrap credentials from the environment.");
  }
  if (!demo || app.countRecords("events") > 0) return;
  const event = new Record(app.findCollectionByNameOrId("events"));
  event.load({ title: "The Midwinter Gathering", titleHu: "Télközepi találkozó", date: "2027-01-23", time: "16:00–21:00", venue: "The Lantern Room · Exampletown", venueHu: "Lámpás Terem · Meseváros", published: true });
  app.save(event);
  const settings = find(app, "tavern", "tavernsettings1");
  settings.set("welcome", "**Pull up a chair, adventurer.** We're a friendly monthly D&D meetup for first-timers, forever GMs, and everyone in between. Pick a one-shot, bring your imagination, and we'll take care of the rest.\n\nNo experience needed. No party required. Just a little curiosity.");
  settings.set("welcomeHu", "**Húzz ide egy széket, kalandor!** Havi D&D-találkozónkon kezdő játékosok és rutinos mesélők egyaránt otthon érezhetik magukat. Válassz egy egyalkalmas kalandot, hozd a képzeleted, a többit mi intézzük.\n\nNem kell tapasztalat vagy saját csapat. Elég egy kis kíváncsiság.");
  app.save(settings);
  const samples = [
    ["The Woods Remember", "forest", "Something ancient is waking beneath the roots of Briarwood. The village has one request: find out why the trees have started whispering your names.", "Mira", "D&D 5e", "Level 3 · Beginner friendly", 6, 3],
    ["A Most Peculiar Moon", "moon", "One stolen moon. A city of sleepless cats. And a very apologetic wizard. This is probably not the quiet evening you had planned.", "Rowan", "D&D 5e", "Level 4 · All experience levels", 5, 1],
    ["The Dragon's Last Supper", "dragon", "You are cordially invited to dinner with a dragon. The cutlery is silver, the guests are suspicious, and someone is definitely on the menu.", "Jules", "D&D 5e", "Level 5 · Roleplay & mystery", 6, 6],
    ["Beyond the Salt & Stars", "sea", "A lighthouse has gone dark at the edge of the known sea. Board the Wayward Finch and follow a map that changes with the tide.", "Kit", "D&D 5e", "Level 3 · Beginner friendly", 5, 2],
  ];
  const hungarian = [
    ["Az erdő emlékezik", "Valami ősi ébredezik Tüskésliget gyökerei alatt. A falu lakói csak egyet kérnek: derítsétek ki, miért suttogják a fák a neveteket.", "3. szint · Kezdőknek is"],
    ["A különös hold", "Egy ellopott hold. Egy városnyi álmatlan macska. És egy roppant bűnbánó varázsló. Aligha ez lesz az a nyugodt este, amit terveztetek.", "4. szint · Minden játékosnak"],
    ["A sárkány utolsó vacsorája", "Egy sárkány vacsorára hív benneteket. Az evőeszköz ezüst, a vendégek gyanúsak, és valaki biztosan szerepel az étlapon.", "5. szint · Szerepjáték és rejtély"],
    ["Só és csillagok peremén", "Kialudt a világítótorony az ismert tengerek határán. Szálljatok fel a Kóbor Pintyre, és kövessétek a térképet, amely az árral együtt változik.", "3. szint · Kezdőknek is"],
  ];
  samples.forEach((s, index) => {
    const table = new Record(app.findCollectionByNameOrId("tables"));
    table.load({ event: event.id, title: s[0], art: s[1], intro: s[2], gm: s[3], system: s[4], level: s[5], capacity: s[6], position: index, details: "### Your evening at the table\nExpect a mix of exploration, curious characters, and a little dice-fuelled danger. This is a complete, self-contained story: no campaign commitment.\n\n- Characters and dice are provided, or bring your favourite set.\n- We'll explain the rules as we go. New players are very welcome.\n- About 4 hours, with a break to refill your mug.\n- We use a pause / open-door safety approach. Share any boundaries with your GM before play.\n\n**Demo only:** these adventures, hosts, venue, and attendees are entirely fictional." });
    const [titleHu, introHu, levelHu] = hungarian[index];
    table.load({ titleHu, introHu, levelHu, detailsHu: "### Mire számíthatsz az asztalnál?\nFelfedezés, különös szereplők és egy kis kockadobással járó veszély vár. A történet egyetlen este alatt lezárul, így nem kell kampányra elköteleződnöd.\n\n- Karaktereket és kockákat biztosítunk, de saját készletet is hozhatsz.\n- Játék közben elmagyarázzuk a szabályokat. Kezdőket is szívesen látunk.\n- Körülbelül négy óra játék, közben egy kis szünettel.\n- Bármikor kérhetsz szünetet vagy kiléphetsz. A határaidat játék előtt is jelezheted a mesélőnek.\n\n**Bemutató:** a kalandok, a mesélők, a helyszín és a résztvevők kitaláltak." });
    app.save(table);
    for (let n = 0; n < s[7]; n++) {
      const booking = new Record(app.findCollectionByNameOrId("bookings"));
      booking.load({ event: event.id, table: table.id, nickname: "Demo adventurer " + (index + 1) + "-" + (n + 1), email: "sample-" + index + "-" + n + "@example.invalid", realName: "" });
      app.save(booking);
    }
  });
  console.log("Synthetic demo seeded. Do not use this dataset for a real gathering.");
}

module.exports = { bootstrap, publicState, staffState, reserve, settings, saveEvent, publish, saveTable, cancel, cancelGuest, image };
