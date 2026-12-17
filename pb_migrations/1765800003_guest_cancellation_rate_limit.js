migrate((app) => {
  const settings = app.settings();
  settings.rateLimits.rules = [
    ...settings.rateLimits.rules,
    { label: "/api/tavern/cancel", maxRequests: 6, duration: 60 },
  ];
  app.save(settings);
});
