CREATE TABLE public.hatch_trials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
 collectible_id uuid NOT NULL REFERENCES public.collectibles(id), pet_id uuid REFERENCES public.home_pets(id),
 game_id text NOT NULL, difficulty text NOT NULL, target_score integer NOT NULL, rarity text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz, session_id uuid REFERENCES public.game_sessions(id),
 UNIQUE(collectible_id)
);
GRANT SELECT ON public.hatch_trials TO authenticated;
GRANT ALL ON public.hatch_trials TO service_role;
ALTER TABLE public.hatch_trials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own hatch trials" ON public.hatch_trials FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE UNIQUE INDEX hatch_trials_one_pending ON public.hatch_trials(user_id) WHERE completed_at IS NULL;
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
 IF FOUND AND (p.stage <> 'dormant' OR p.naming_complete OR p.seized_at IS NOT NULL OR p.donated_at IS NOT NULL) THEN RAISE EXCEPTION 'Card already awakened'; END IF;
 r := c.rarity;
 d := CASE r WHEN 'common' THEN (ARRAY['chill','normal'])[1+floor(random()*2)::int] WHEN 'uncommon' THEN (ARRAY['normal','hard'])[1+floor(random()*2)::int] WHEN 'rare' THEN 'hard' WHEN 'epic' THEN (ARRAY['hard','insane'])[1+floor(random()*2)::int] ELSE 'insane' END;
 idx := CASE d WHEN 'chill' THEN 0 WHEN 'normal' THEN 1 WHEN 'hard' THEN 2 ELSE 3 END;
 g := (ARRAY['flap-dash','breakout','checkers'])[1+floor(random()*3)::int];
 target := CASE g WHEN 'flap-dash' THEN (ARRAY[5,8,12,18])[idx+1] WHEN 'breakout' THEN (ARRAY[300,600,1000,1500])[idx+1] ELSE 0 END;
 INSERT INTO public.hatch_trials(user_id,collectible_id,pet_id,game_id,difficulty,target_score,rarity) VALUES(auth.uid(),c.id,p.id,g,d,target,r) RETURNING * INTO t;
 RETURN to_jsonb(t);
END $$;
REVOKE ALL ON FUNCTION public.begin_hatch_trial(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_hatch_trial(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.complete_hatch_trial(_session_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.hatch_trials; s public.game_sessions; c public.collectibles; pr public.profiles; pid uuid; cost integer; lim integer; species text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
 SELECT * INTO pr FROM public.profiles WHERE user_id=auth.uid() FOR UPDATE;
 SELECT * INTO t FROM public.hatch_trials WHERE user_id=auth.uid() AND completed_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('completed',false); END IF;
 SELECT * INTO s FROM public.game_sessions WHERE id=_session_id AND user_id=auth.uid();
 IF NOT FOUND OR s.played_at<t.created_at OR s.game_id<>t.game_id OR s.metadata->>'hatch_trial_id' IS DISTINCT FROM t.id::text OR s.metadata->>'base_difficulty' IS DISTINCT FROM t.difficulty THEN RETURN jsonb_build_object('completed',false); END IF;
 IF (t.game_id='checkers' AND COALESCE(s.metadata->>'explicit_win','false')<>'true') OR (t.game_id<>'checkers' AND s.score<t.target_score) THEN RETURN jsonb_build_object('completed',false); END IF;
 IF t.pet_id IS NOT NULL THEN
  UPDATE public.home_pets SET stage='awake' WHERE id=t.pet_id AND user_id=auth.uid() AND stage='dormant' RETURNING id INTO pid;
 ELSE
  lim := CASE WHEN pr.is_subscribed AND pr.subscription_tier='ultra' THEN 2147483647 WHEN pr.is_subscribed AND pr.subscription_tier='pro' THEN 5 ELSE 2 END;
  IF (SELECT count(*) FROM public.home_pets WHERE user_id=auth.uid())>=lim THEN RETURN jsonb_build_object('completed',false,'error','Habitat full'); END IF;
  IF EXISTS(SELECT 1 FROM public.home_pets WHERE user_id=auth.uid() AND (seized_at IS NOT NULL OR donated_at IS NOT NULL)) THEN RETURN jsonb_build_object('completed',false,'error','Rescue your sheltered pet first'); END IF;
  cost := CASE t.rarity WHEN 'common' THEN 50 WHEN 'uncommon' THEN 100 WHEN 'rare' THEN 250 WHEN 'epic' THEN 500 ELSE 1000 END;
  IF pr.gems<cost THEN RETURN jsonb_build_object('completed',false,'error','Not enough gems to awaken'); END IF;
  SELECT * INTO c FROM public.collectibles WHERE id=t.collectible_id AND user_id=auth.uid();
  species := regexp_replace(c.game_id,'^.*-','');
  IF c.game_id LIKE '%cosmic-whale' THEN species := 'cosmic-whale'; ELSIF c.game_id LIKE '%white-rabbit' THEN species := 'white-rabbit'; END IF;
  UPDATE public.profiles SET gems=gems-cost WHERE user_id=auth.uid();
  UPDATE public.home_pets SET is_active=false WHERE user_id=auth.uid() AND is_active=true;
  INSERT INTO public.home_pets(user_id,collectible_id,species,emoji,rarity,stage,naming_complete,is_active) VALUES(auth.uid(),c.id,species,c.icon,t.rarity,'awake',false,true) RETURNING id INTO pid;
 END IF;
 IF pid IS NULL THEN RETURN jsonb_build_object('completed',false,'error','Pet no longer available'); END IF;
 UPDATE public.hatch_trials SET completed_at=now(),session_id=s.id,pet_id=pid WHERE id=t.id;
 RETURN jsonb_build_object('completed',true,'pet_id',pid);
END $$;
REVOKE ALL ON FUNCTION public.complete_hatch_trial(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_hatch_trial(uuid) TO authenticated;