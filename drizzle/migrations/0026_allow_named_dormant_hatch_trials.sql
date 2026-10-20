CREATE OR REPLACE FUNCTION public.begin_hatch_trial(_collectible_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.collectibles; t public.hatch_trials; p public.home_pets; d text; g text; r text; idx integer; target integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 PERFORM 1 FROM public.profiles WHERE user_id=auth.uid() FOR UPDATE;
 SELECT * INTO t FROM public.hatch_trials WHERE user_id=auth.uid() AND completed_at IS NULL;
 IF FOUND THEN RETURN to_jsonb(t); END IF;
 SELECT * INTO c FROM public.collectibles WHERE id=_collectible_id AND user_id=auth.uid();
 IF NOT FOUND THEN RAISE EXCEPTION 'Card not found'; END IF;
 SELECT * INTO p FROM public.home_pets WHERE collectible_id=c.id AND user_id=auth.uid();
 -- A name is identity, not proof of awakening: dormant pets still need a successful trial.
 IF FOUND AND (p.stage <> 'dormant' OR p.seized_at IS NOT NULL OR p.donated_at IS NOT NULL) THEN RAISE EXCEPTION 'Card already awakened'; END IF;
 r := c.rarity;
 d := CASE r WHEN 'common' THEN (ARRAY['chill','normal'])[1+floor(random()*2)::int] WHEN 'uncommon' THEN (ARRAY['normal','hard'])[1+floor(random()*2)::int] WHEN 'rare' THEN 'hard' ELSE 'insane' END;
 idx := CASE d WHEN 'chill' THEN 0 WHEN 'normal' THEN 1 WHEN 'hard' THEN 2 ELSE 3 END;
 g := (ARRAY['flap-dash','breakout','checkers'])[1+floor(random()*3)::int];
 target := CASE g WHEN 'flap-dash' THEN (ARRAY[5,8,12,18])[idx+1] WHEN 'breakout' THEN (ARRAY[300,600,1000,1500])[idx+1] ELSE 0 END;
 IF r='legendary' THEN target := CASE g WHEN 'flap-dash' THEN 50 WHEN 'breakout' THEN 2500 ELSE 0 END; END IF;
 INSERT INTO public.hatch_trials(user_id,collectible_id,pet_id,game_id,difficulty,target_score,rarity) VALUES(auth.uid(),c.id,p.id,g,d,target,r) RETURNING * INTO t;
 RETURN to_jsonb(t);
END $$;
REVOKE ALL ON FUNCTION public.begin_hatch_trial(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_hatch_trial(uuid) TO authenticated;