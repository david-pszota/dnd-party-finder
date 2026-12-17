// Local CLI only: no HTTP endpoint or superuser account is created.
$app.rootCmd.addCommand(new Command({
  use: "organizer USERNAME",
  short: "Create a staff organizer or reset their password",
  run: (cmd, args) => {
    if (args.length !== 1 || !/^[a-zA-Z0-9_.-]{3,60}$/.test(args[0])) {
      throw new Error("Provide one username: 3–60 letters, digits, underscores, dots or hyphens.");
    }
    $app.bootstrap();
    const username = args[0];
    const password = $security.randomString(24);
    $app.runInTransaction((tx) => {
      const matches = tx.findRecordsByFilter("staff", "username:lower = {:username}", "", 1, 0, { username: username.toLowerCase() });
      const record = matches.length ? matches[0] : new Record(tx.findCollectionByNameOrId("staff"));
      if (!matches.length) record.set("username", username);
      record.setPassword(password);
      tx.save(record);
    });
    cmd.setOut(cmd.outOrStdout());
    cmd.println(password);
  },
}));
