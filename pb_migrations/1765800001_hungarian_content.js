migrate((app) => {
  const collections = {
    tavern: { welcome: 12000 },
    events: { title: 120, time: 80, venue: 160 },
    tables: { title: 120, system: 80, intro: 400, details: 12000, level: 80 },
  };
  for (const [name, fields] of Object.entries(collections)) {
    const collection = app.findCollectionByNameOrId(name);
    for (const [field, max] of Object.entries(fields)) {
      collection.fields.getByName(field).required = false;
      collection.fields.add(new TextField({ name: field + "Hu", max }));
    }
    app.save(collection);
  }
  const settings = app.findRecordById("tavern", "tavernsettings1");
  if (settings.getString("welcome") === "A seat at the table, a story to tell. Join our monthly gathering of curious newcomers and seasoned adventurers. No party? No problem. Yours is waiting here.") {
    settings.set("welcomeHu", "Egy hely az asztalnál, egy történet, amit együtt mesélünk el. Havi találkozónkra kíváncsi kezdőket és tapasztalt kalandorokat egyaránt várunk. Még nincs csapatod? Itt megtalálod a helyed.");
    app.save(settings);
  }
});
