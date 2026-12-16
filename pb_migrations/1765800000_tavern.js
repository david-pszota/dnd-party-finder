migrate((app) => {
  const staff = new Collection({
    type: "auth", name: "staff",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    authRule: "",
    passwordAuth: { enabled: true, identityFields: ["username"] },
    authToken: { duration: 28800 },
    authAlert: { enabled: false },
    fields: [{ type: "text", name: "username", required: true, min: 3, max: 60, pattern: "^[a-zA-Z0-9_.-]+$" }],
    indexes: ["CREATE UNIQUE INDEX idx_staff_username ON staff (username COLLATE NOCASE)"],
  });
  app.save(staff);
  staff.fields.getByName("email").required = false;
  app.save(staff);
  const config = new Collection({
    type: "base", name: "tavern",
    fields: [
      { type: "text", name: "welcome", max: 12000 },
      { type: "url", name: "facebook", exceptDomains: [], onlyDomains: ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.me"] },
    ],
  });
  app.save(config);
  const settings = new Record(config);
  settings.id = "tavernsettings1";
  settings.set("welcome", "A seat at the table, a story to tell. Join our monthly gathering of curious newcomers and seasoned adventurers. No party? No problem. Yours is waiting here.");
  app.save(settings);
  const events = new Collection({
    type: "base", name: "events",
    fields: [
      { type: "text", name: "title", required: true, max: 120 },
      { type: "text", name: "date", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      { type: "text", name: "time", required: true, max: 80 },
      { type: "text", name: "venue", required: true, max: 160 },
      { type: "bool", name: "published" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_one_published ON events (published) WHERE published = 1"],
  });
  app.save(events);
  const tables = new Collection({
    type: "base", name: "tables",
    fields: [
      { type: "relation", name: "event", collectionId: events.id, required: true, maxSelect: 1, cascadeDelete: false },
      { type: "text", name: "title", required: true, max: 120 },
      { type: "text", name: "system", required: true, max: 80 },
      { type: "text", name: "intro", required: true, max: 400 },
      { type: "text", name: "details", max: 12000 },
      { type: "text", name: "gm", required: true, max: 80 },
      { type: "text", name: "level", max: 80 },
      { type: "number", name: "capacity", required: true, min: 1, max: 20, onlyInt: true },
      { type: "number", name: "position", min: 0, max: 99, onlyInt: true },
      { type: "select", name: "art", required: true, maxSelect: 1, values: ["forest", "moon", "dragon", "sea", "tower"] },
      { type: "file", name: "image", maxSelect: 1, maxSize: 5242880, mimeTypes: ["image/jpeg", "image/png", "image/webp"], protected: true },
    ],
  });
  app.save(tables);
  app.save(new Collection({
    type: "base", name: "bookings",
    fields: [
      { type: "relation", name: "event", collectionId: events.id, required: true, maxSelect: 1, cascadeDelete: false },
      { type: "relation", name: "table", collectionId: tables.id, required: true, maxSelect: 1, cascadeDelete: false },
      { type: "text", name: "nickname", required: true, min: 1, max: 60 },
      { type: "text", name: "realName", max: 100 },
      { type: "email", name: "email", required: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_booking_email_event ON bookings (event, email COLLATE NOCASE)"],
  }));
  // Database-level guards also protect against accidental out-of-band writes.
  app.db().newQuery("CREATE TRIGGER booking_capacity BEFORE INSERT ON bookings BEGIN SELECT CASE WHEN (SELECT count(*) FROM bookings WHERE \"table\" = NEW.\"table\") >= (SELECT capacity FROM tables WHERE id = NEW.\"table\") THEN RAISE(ABORT, 'Table is full') END; SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM tables JOIN events ON events.id = tables.event WHERE tables.id = NEW.\"table\" AND tables.event = NEW.event AND events.published = 1) THEN RAISE(ABORT, 'Table is not published') END; END").execute();
  app.db().newQuery("CREATE TRIGGER table_capacity BEFORE UPDATE OF capacity ON tables WHEN NEW.capacity < (SELECT count(*) FROM bookings WHERE \"table\" = OLD.id) BEGIN SELECT RAISE(ABORT, 'Capacity is below bookings'); END").execute();
  const appSettings = app.settings();
  appSettings.meta.appName = "The Rolling Tavern";
  appSettings.logs.logIP = false;
  appSettings.logs.logAuthId = false;
  appSettings.logs.maxDays = 7;
  appSettings.rateLimits.enabled = true;
  appSettings.trustedProxy.headers = ["X-Forwarded-For"];
  appSettings.trustedProxy.useLeftmostIP = false;
  appSettings.rateLimits.rules = [
    { label: "/api/tavern/reserve", maxRequests: 12, duration: 60 },
    { label: "/api/collections/staff/auth-with-password", maxRequests: 10, duration: 60 },
  ];
  app.save(appSettings);
});
