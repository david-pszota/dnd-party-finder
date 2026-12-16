migrate((app) => {
  const welcome = app.findRecordById("tavern", "tavernsettings1");
  welcome.set("welcome", "**Original welcome**");
  app.save(welcome);

  const event = new Record(app.findCollectionByNameOrId("events"));
  event.load({ title: "Original gathering", date: "2027-04-17", time: "16:00 CET", venue: "Original venue", published: true });
  app.save(event);

  const table = new Record(app.findCollectionByNameOrId("tables"));
  table.load({ event: event.id, title: "Original adventure", system: "D&D 5e", intro: "Original introduction", details: "**Original details**", gm: "Original GM", capacity: 1, art: "forest" });
  app.save(table);

  const booking = new Record(app.findCollectionByNameOrId("bookings"));
  booking.load({ event: event.id, table: table.id, nickname: "Original nickname", email: "legacy@example.invalid", realName: "Original Contact" });
  app.save(booking);
});
