-- Integration regression. Run with psql -v ON_ERROR_STOP=1 -f this file.
-- Uses an existing named dormant pet, and rolls every test change back.
BEGIN;
DO $$
DECLARE p public.home_pets; t jsonb; again jsonb; result jsonb; sid uuid;
BEGIN
 SELECT * INTO p FROM public.home_pets
 WHERE stage='dormant' AND naming_complete=true AND collectible_id IS NOT NULL
 AND seized_at IS NULL AND donated_at IS NULL LIMIT 1;
 IF NOT FOUND THEN RAISE EXCEPTION 'Test requires a named dormant pet fixture'; END IF;
 PERFORM set_config('request.jwt.claim.sub',p.user_id::text,true);
 DELETE FROM public.hatch_trials WHERE user_id=p.user_id AND completed_at IS NULL;
 t := public.begin_hatch_trial(p.collectible_id);
 IF t->>'pet_id' IS DISTINCT FROM p.id::text THEN RAISE EXCEPTION 'Named dormant pet did not get a trial'; END IF;
 again := public.begin_hatch_trial(p.collectible_id);
 IF again->>'id' IS DISTINCT FROM t->>'id' THEN RAISE EXCEPTION 'Retry changed the assignment'; END IF;
 IF (SELECT stage FROM public.home_pets WHERE id=p.id)<>'dormant' THEN RAISE EXCEPTION 'Starting a trial bypassed hatching'; END IF;
 INSERT INTO public.game_sessions(user_id,game_id,score,metadata,played_at,is_win)
 VALUES(p.user_id,t->>'game_id',0,jsonb_build_object('hatch_trial_id',t->>'id','base_difficulty',t->>'difficulty','explicit_win',false),clock_timestamp(),false) RETURNING id INTO sid;
 result := public.complete_hatch_trial(sid);
 IF result->>'completed'<>'false' THEN RAISE EXCEPTION 'Losing session hatched the pet'; END IF;
 INSERT INTO public.game_sessions(user_id,game_id,score,metadata,played_at,is_win)
 VALUES(p.user_id,t->>'game_id',(t->>'target_score')::integer,jsonb_build_object('hatch_trial_id',t->>'id','base_difficulty',t->>'difficulty','explicit_win',true),clock_timestamp(),true) RETURNING id INTO sid;
 result := public.complete_hatch_trial(sid);
 IF result->>'completed'<>'true' OR (SELECT stage FROM public.home_pets WHERE id=p.id)<>'awake' THEN RAISE EXCEPTION 'Successful trial did not awaken named pet'; END IF;
 DELETE FROM public.hatch_trials WHERE id=(t->>'id')::uuid;
 BEGIN
  PERFORM public.begin_hatch_trial(p.collectible_id);
  RAISE EXCEPTION 'Awake pet was allowed another trial';
 EXCEPTION WHEN OTHERS THEN
  IF SQLERRM<>'Card already awakened' THEN RAISE; END IF;
 END;
END $$;
ROLLBACK;