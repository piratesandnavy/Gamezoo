/// <reference path="../pb_data/types.d.ts" />
// Replacements for the Supabase Edge Functions. Old URL -> new URL:
//   /functions/v1/<name>  ->  /api/gz/fn/<name>
routerAdd("POST", "/api/gz/fn/create-gem-payment", (e) => require(`${__hooks}/lib/fn.js`).createGemPayment(e));
routerAdd("POST", "/api/gz/fn/stripe-gem-webhook", (e) => require(`${__hooks}/lib/fn.js`).stripeWebhook(e));
routerAdd("POST", "/api/gz/fn/spark-idea", (e) => require(`${__hooks}/lib/fn.js`).sparkIdea(e));
routerAdd("POST", "/api/gz/fn/generate-quiz", (e) => require(`${__hooks}/lib/fn.js`).generateQuiz(e));
routerAdd("POST", "/api/gz/fn/generate-game", (e) => require(`${__hooks}/lib/fn.js`).generateGame(e));
routerAdd("GET", "/api/gz/fn/challenge-share", (e) => require(`${__hooks}/lib/fn.js`).challengeShare(e));
routerAdd("GET", "/api/gz/fn/challenge-og-image", (e) => require(`${__hooks}/lib/fn.js`).challengeOgImage(e));

// Manual trigger for the daily reminder (superusers only; the schedule below is the normal path).
routerAdd("POST", "/api/gz/fn/send-daily-reminder", (e) => {
  if (!e.hasSuperuserAuth()) return e.json(401, { error: "Unauthorized" });
  return e.json(200, require(`${__hooks}/lib/fn.js`).sendDailyReminder());
});

// Daily Challenge push reminder. Schedule is UTC; default 16:00 UTC (08:00/09:00 Vancouver).
// Set REMINDER_CRON to match the schedule configured in Lovable before cutover.
cronAdd("gz-daily-reminder", $os.getenv("REMINDER_CRON") || "0 16 * * *", () => {
  const r = require(`${__hooks}/lib/fn.js`).sendDailyReminder();
  console.log("daily reminder:", JSON.stringify(r));
});
