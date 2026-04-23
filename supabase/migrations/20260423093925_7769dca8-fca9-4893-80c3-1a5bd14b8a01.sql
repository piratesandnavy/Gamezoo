-- Admin-only function to award gems to a user with a reason logged in metadata.
-- Used by the admin dashboard to reward bug confirmations, fixes, suggestion accepts, AI game approvals, etc.
CREATE OR REPLACE FUNCTION public.award_user_gems(
  _user_id uuid,
  _amount integer,
  _reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_gems integer;
BEGIN
  -- Admin gate
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF _amount IS NULL OR _amount <= 0 OR _amount > 10000 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;

  UPDATE public.profiles
  SET gems = gems + _amount,
      updated_at = now()
  WHERE user_id = _user_id
  RETURNING gems INTO new_gems;

  IF new_gems IS NULL THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  RETURN jsonb_build_object(
    'user_id', _user_id,
    'amount', _amount,
    'reason', _reason,
    'new_balance', new_gems,
    'awarded_at', now()
  );
END;
$$;