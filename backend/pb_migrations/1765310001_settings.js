/// <reference path="../pb_data/types.d.ts" />
// Production settings: app identity, scheduled backups, rate limits, proxy headers.
// SMTP and OAuth (Google/Apple) credentials are entered in the dashboard, not in Git.
migrate((app) => {
  const s = app.settings();

  s.meta.appName = "GameZoo";
  s.meta.appURL = "https://api.gamezoo.app";
  s.meta.hideControls = true; // no schema edits from the production dashboard; use migrations

  // Built-in, SQLite-consistent backups (zip of pb_data) at 10:00 UTC (~2-3am Vancouver).
  s.backups.cron = "0 10 * * *";
  s.backups.cronMaxKeep = 14;

  // Caddy sits in front; trust its forwarded client IP for logs and rate limits.
  s.trustedProxy.headers = ["X-Forwarded-For"];
  s.trustedProxy.useLeftmostIP = false;

  s.rateLimits.enabled = true;
  s.rateLimits.rules = [
    { label: "*:auth", maxRequests: 10, duration: 60 },
    { label: "*:create", maxRequests: 120, duration: 60 },
    { label: "/api/", maxRequests: 600, duration: 60 },
  ];

  // Keep request logs for 14 days.
  s.logs.maxDays = 14;

  app.save(s);
}, (_app) => {
  // settings are not rolled back automatically
});
