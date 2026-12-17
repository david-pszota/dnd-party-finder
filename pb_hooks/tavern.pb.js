/// <reference path="../pb_data/types.d.ts" />

$app.onServe().bindFunc((e) => {
  // Staff bootstrap does not require PocketBase's first-superuser setup browser.
  if (!e.app.isDev()) e.installerFunc = undefined;
  e.next();
});

onBootstrap((e) => {
  e.next();
  // The CLI normally applies app migrations after bootstrap; seed only once the schema exists.
  e.app.runAllMigrations();
  require(__hooks + "/lib.js").bootstrap(e.app);
});

routerUse((e) => {
  e.response.header().set("Cache-Control", "no-store");
  e.response.header().set("Referrer-Policy", "strict-origin-when-cross-origin");
  e.response.header().set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
  return e.next();
});

routerAdd("GET", "/api/tavern/public", (e) => {
  return e.json(200, require(__hooks + "/lib.js").publicState(e.app));
});
routerAdd("POST", "/api/tavern/reserve", (e) => {
  return require(__hooks + "/lib.js").reserve(e);
}, $apis.bodyLimit(4096));
routerAdd("POST", "/api/tavern/cancel", (e) => {
  return require(__hooks + "/lib.js").cancelGuest(e);
}, $apis.bodyLimit(4096));
routerAdd("GET", "/api/tavern/image/{id}/{file}", (e) => {
  return require(__hooks + "/lib.js").image(e);
});
routerAdd("GET", "/api/tavern/staff", (e) => {
  return e.json(200, require(__hooks + "/lib.js").staffState(e.app));
}, $apis.requireAuth("staff"));
routerAdd("PUT", "/api/tavern/settings", (e) => {
  return require(__hooks + "/lib.js").settings(e);
}, $apis.requireAuth("staff"), $apis.bodyLimit(160000));
routerAdd("POST", "/api/tavern/events", (e) => {
  return require(__hooks + "/lib.js").saveEvent(e, "");
}, $apis.requireAuth("staff"), $apis.bodyLimit(8192));
routerAdd("PUT", "/api/tavern/events/{id}", (e) => {
  return require(__hooks + "/lib.js").saveEvent(e, e.request.pathValue("id"));
}, $apis.requireAuth("staff"), $apis.bodyLimit(8192));
routerAdd("POST", "/api/tavern/events/{id}/publish", (e) => {
  return require(__hooks + "/lib.js").publish(e);
}, $apis.requireAuth("staff"));
routerAdd("POST", "/api/tavern/tables", (e) => {
  return require(__hooks + "/lib.js").saveTable(e, "");
}, $apis.requireAuth("staff"), $apis.bodyLimit(5400000));
routerAdd("PUT", "/api/tavern/tables/{id}", (e) => {
  return require(__hooks + "/lib.js").saveTable(e, e.request.pathValue("id"));
}, $apis.requireAuth("staff"), $apis.bodyLimit(5400000));
routerAdd("DELETE", "/api/tavern/bookings/{id}", (e) => {
  return require(__hooks + "/lib.js").cancel(e);
}, $apis.requireAuth("staff"));
