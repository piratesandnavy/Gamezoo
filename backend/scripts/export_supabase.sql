-- GameZoo: export the live Lovable Cloud (Supabase) database as ONE JSON document.
-- Read-only. Run in Lovable → Database → Manage → SQL editor, then "Export CSV"
-- (the single cell contains the JSON) and save it as supabase_dump.json.
-- The file contains personal data: keep it private and NEVER commit it to Git.
select json_build_object(
  'exported_at', now(),
  'auth_users', (select coalesce(json_agg(u), '[]') from (
      select id, email, email_confirmed_at, created_at, raw_user_meta_data,
             raw_app_meta_data->>'provider' as provider
      from auth.users) u),
  'storage_objects', (select coalesce(json_agg(o), '[]') from (
      select bucket_id, name, metadata->>'mimetype' as mimetype from storage.objects
      where bucket_id in ('avatars', 'bug-screenshots')) o),
  'avatar_quest_claims', (select coalesce(json_agg(t), '[]') from public.avatar_quest_claims t),
  'bug_reports', (select coalesce(json_agg(t), '[]') from public.bug_reports t),
  'challenge_attempts', (select coalesce(json_agg(t), '[]') from public.challenge_attempts t),
  'challenges', (select coalesce(json_agg(t), '[]') from public.challenges t),
  'collectible_catalog', (select coalesce(json_agg(t), '[]') from public.collectible_catalog t),
  'collectibles', (select coalesce(json_agg(t), '[]') from public.collectibles t),
  'community_games', (select coalesce(json_agg(t), '[]') from public.community_games t),
  'daily_gift_claims', (select coalesce(json_agg(t), '[]') from public.daily_gift_claims t),
  'duel_messages', (select coalesce(json_agg(t), '[]') from public.duel_messages t),
  'exhibit_tips', (select coalesce(json_agg(t), '[]') from public.exhibit_tips t),
  'featured_games', (select coalesce(json_agg(t), '[]') from public.featured_games t),
  'game_achievements', (select coalesce(json_agg(t), '[]') from public.game_achievements t),
  'game_ratings', (select coalesce(json_agg(t), '[]') from public.game_ratings t),
  'game_sessions', (select coalesce(json_agg(t), '[]') from public.game_sessions t),
  'game_state', (select coalesce(json_agg(t), '[]') from public.game_state t),
  'game_suggestions', (select coalesce(json_agg(t), '[]') from public.game_suggestions t),
  'gem_store_items', (select coalesce(json_agg(t), '[]') from public.gem_store_items t),
  'hatch_trials', (select coalesce(json_agg(t), '[]') from public.hatch_trials t),
  'hidden_games', (select coalesce(json_agg(t), '[]') from public.hidden_games t),
  'home_pets', (select coalesce(json_agg(t), '[]') from public.home_pets t),
  'nsfw_games', (select coalesce(json_agg(t), '[]') from public.nsfw_games t),
  'profiles', (select coalesce(json_agg(t), '[]') from public.profiles t),
  'push_log', (select coalesce(json_agg(t), '[]') from public.push_log t),
  'push_subscriptions', (select coalesce(json_agg(t), '[]') from public.push_subscriptions t),
  'referral_milestone_claims', (select coalesce(json_agg(t), '[]') from public.referral_milestone_claims t),
  'referrals', (select coalesce(json_agg(t), '[]') from public.referrals t),
  'score_genre_lookup', (select coalesce(json_agg(t), '[]') from public.score_genre_lookup t),
  'user_active_cosmetics', (select coalesce(json_agg(t), '[]') from public.user_active_cosmetics t),
  'user_purchases', (select coalesce(json_agg(t), '[]') from public.user_purchases t),
  'user_roles', (select coalesce(json_agg(t), '[]') from public.user_roles t),
  'welcome_gift_log', (select coalesce(json_agg(t), '[]') from public.welcome_gift_log t),
  'zoo_postcards', (select coalesce(json_agg(t), '[]') from public.zoo_postcards t),
  'zoo_residents', (select coalesce(json_agg(t), '[]') from public.zoo_residents t)
) as dump;
