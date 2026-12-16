function text(value, max, required) {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim())) {
    throw new BadRequestError("Please check the required fields and their lengths.");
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
  return { id: record.id, title: record.getString("title"), date: record.getString("date"), time: record.getString("time"), venue: record.getString("venue"), published: record.getBool("published") };
}

function welcomeState(app) {
  const settings = find(app, "tavern", "tavernsettings1");
  return { welcome: settings.getString("welcome"), facebook: settings.getString("facebook"), demo: $os.getenv("TAVERN_DEMO") === "1" };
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

function reserve(e) {
  const body = e.requestInfo().body;
  const nickname = text(body.nickname, 60, true);
  if (containsEmail(nickname)) throw new BadRequestError("Choose a public nickname without an email address.");
  const realName = text(body.realName === undefined ? "" : body.realName, 100, false);
  const email = text(body.email, 254, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestError("Please enter a valid email address.");
  const tableId = text(body.table, 15, true);
  let availability;
  e.app.runInTransaction((tx) => {
    const table = find(tx, "tables", tableId);
    const event = find(tx, "events", table.getString("event"));
    if (!event.getBool("published")) throw new NotFoundError("This adventure is not open for reservations.");
    if (tx.countRecords("bookings", $dbx.hashExp({ event: event.id, email })) > 0) {
      throw new ApiError(409, "That email already has a seat at this gathering. Contact the hosts if you need to change tables.");
    }
    if (count(tx, table.id) >= table.getInt("capacity")) throw new ApiError(409, "This table just filled up. Please choose another adventure.");
    const booking = new Record(tx.findCollectionByNameOrId("bookings"));
    booking.load({ event: event.id, table: table.id, nickname, realName, email });
    tx.save(booking);
    availability = publicTableView(tx, table);
  });
  return e.json(201, { message: "Your seat is saved. See you at the tavern!", table: availability });
}

function settings(e) {
  const body = e.requestInfo().body;
  const welcome = text(body.welcome, 12000, false);
  const facebook = text(body.facebook, 500, false);
  if (facebook && !/^https:\/\/(www\.|m\.)?facebook\.com\/|^https:\/\/fb\.me\//i.test(facebook)) throw new BadRequestError("Use an HTTPS Facebook event link.");
  const record = find(e.app, "tavern", "tavernsettings1");
  record.load({ welcome, facebook });
  e.app.save(record);
  return e.json(200, { message: "Welcome board updated." });
}

function saveEvent(e, id) {
  const body = e.requestInfo().body;
  const values = {
    title: text(body.title, 120, true),
    date: text(body.date, 10, true),
    time: text(body.time, 80, true),
    venue: text(body.venue, 160, true),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date) || isNaN(Date.parse(values.date)) || new Date(values.date).toISOString().slice(0, 10) !== values.date) throw new BadRequestError("Choose a valid event date.");
  let record;
  e.app.runInTransaction((tx) => {
    record = id ? find(tx, "events", id) : new Record(tx.findCollectionByNameOrId("events"));
    record.load(values);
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
  const values = {};
  ["title", "system", "intro", "details", "gm", "level", "art"].forEach((key) => {
    values[key] = text(body[key] === undefined ? "" : body[key], { title: 120, system: 80, intro: 400, details: 12000, gm: 80, level: 80, art: 20 }[key], ["title", "system", "intro", "gm", "art"].indexOf(key) >= 0);
  });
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
    record.load(values);
    if (body.removeImage === true || body.removeImage === "true") record.set("image", "");
    if (files.length) record.set("image", files);
    tx.save(record);
    result = tableView(record, count(tx, record.id));
  });
  return e.json(id ? 200 : 201, result);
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
  event.load({ title: "The Midwinter Gathering", date: "2027-01-23", time: "16:00 – 21:00", venue: "The Lantern Room · Exampletown", published: true });
  app.save(event);
  const settings = find(app, "tavern", "tavernsettings1");
  settings.set("welcome", "**Pull up a chair, adventurer.** We're a friendly monthly D&D meetup for first-timers, forever GMs, and everyone in between. Pick a one-shot, bring your imagination, and we'll take care of the rest.\n\nNo experience needed. No party required. Just a little curiosity.");
  app.save(settings);
  const samples = [
    ["The Woods Remember", "forest", "Something ancient is waking beneath the roots of Briarwood. The village has one request: find out why the trees have started whispering your names.", "Mira", "D&D 5e", "Level 3 · Beginner friendly", 6, 3],
    ["A Most Peculiar Moon", "moon", "One stolen moon. A city of sleepless cats. And a very apologetic wizard. This is probably not the quiet evening you had planned.", "Rowan", "D&D 5e", "Level 4 · All experience levels", 5, 1],
    ["The Dragon's Last Supper", "dragon", "You are cordially invited to dinner with a dragon. The cutlery is silver, the guests are suspicious, and someone is definitely on the menu.", "Jules", "D&D 5e", "Level 5 · Roleplay & mystery", 6, 6],
    ["Beyond the Salt & Stars", "sea", "A lighthouse has gone dark at the edge of the known sea. Board the Wayward Finch and follow a map that changes with the tide.", "Kit", "D&D 5e", "Level 3 · Beginner friendly", 5, 2],
  ];
  samples.forEach((s, index) => {
    const table = new Record(app.findCollectionByNameOrId("tables"));
    table.load({ event: event.id, title: s[0], art: s[1], intro: s[2], gm: s[3], system: s[4], level: s[5], capacity: s[6], position: index, details: "### Your evening at the table\nExpect a mix of exploration, curious characters, and a little dice-fuelled danger. This is a complete, self-contained story: no campaign commitment.\n\n- Characters and dice are provided, or bring your favourite set.\n- We'll explain the rules as we go. New players are very welcome.\n- About 4 hours, with a break to refill your mug.\n- We use a pause / open-door safety approach. Share any boundaries with your GM before play.\n\n**Demo only:** these adventures, hosts, venue, and attendees are entirely fictional." });
    app.save(table);
    for (let n = 0; n < s[7]; n++) {
      const booking = new Record(app.findCollectionByNameOrId("bookings"));
      booking.load({ event: event.id, table: table.id, nickname: "Demo adventurer " + (index + 1) + "-" + (n + 1), email: "sample-" + index + "-" + n + "@example.invalid", realName: "" });
      app.save(booking);
    }
  });
  console.log("Synthetic demo seeded. Do not use this dataset for a real gathering.");
}

module.exports = { bootstrap, publicState, staffState, reserve, settings, saveEvent, publish, saveTable, cancel, image };
