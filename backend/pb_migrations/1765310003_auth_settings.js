/// <reference path="../pb_data/types.d.ts" />
// Auth behaviour matching the current Supabase setup:
//  - email/password accounts must confirm their email before signing in
//  - Google/Apple OAuth enabled (client IDs/secrets are entered in the dashboard, never in Git)
//  - verification and password-reset emails link to the GameZoo site, not the PocketBase dashboard
migrate((app) => {
  const front = $os.getenv("FRONTEND_URL") || "https://www.gamezoo.app";
  const users = app.findCollectionByNameOrId("users");

  users.authRule = "verified = true";
  users.passwordAuth.enabled = true;
  users.passwordAuth.identityFields = ["email"];
  users.oauth2.enabled = true;

  users.verificationTemplate.subject = "Confirm your GameZoo email";
  users.verificationTemplate.body =
    "<p>Welcome to GameZoo!</p>" +
    "<p>Confirm your email to start playing:</p>" +
    '<p><a class="btn" href="{APP_URL}/api/gz/verify?token={TOKEN}" target="_blank" rel="noopener">Confirm email</a></p>' +
    "<p>If you didn't create a GameZoo account, you can ignore this email.</p>";

  users.resetPasswordTemplate.subject = "Reset your GameZoo password";
  users.resetPasswordTemplate.body =
    "<p>We received a request to reset your GameZoo password.</p>" +
    '<p><a class="btn" href="' + front + '/reset-password?token={TOKEN}" target="_blank" rel="noopener">Choose a new password</a></p>' +
    "<p>If you didn't ask for this, you can ignore this email.</p>";

  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.authRule = "";
  app.save(users);
});
