migrate((app) => {
  const tables = app.findCollectionByNameOrId("tables");
  tables.fields.add(new TextField({ name: "keywords", max: 240 }));
  tables.fields.add(new TextField({ name: "keywordsHu", max: 240 }));
  app.save(tables);
});
