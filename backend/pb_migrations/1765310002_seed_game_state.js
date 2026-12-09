/// <reference path="../pb_data/types.d.ts" />
// The shared Push-the-Rock world is a single row (Postgres id = 1, here state_key = 1).
// Created only if missing; the cutover import overwrites it with the live state.
migrate((app) => {
  try {
    app.findFirstRecordByFilter("game_state", "state_key = 1");
    return;
  } catch (_) {}
  const r = new Record(app.findCollectionByNameOrId("game_state"));
  r.set("state_key", 1);
  r.set("rock_col", 4);
  r.set("rock_row", 4);
  r.set("total_pushes", 0);
  r.set("idle_limit", 3600);
  r.set("destroyed_cells", []);
  r.set("polluted_cells", []);
  r.set("game_over", false);
  app.save(r);
}, (_app) => {});
