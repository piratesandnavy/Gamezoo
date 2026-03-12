
ALTER TABLE public.bug_reports 
  ADD COLUMN status text NOT NULL DEFAULT 'new',
  ADD COLUMN admin_notes text DEFAULT '',
  ADD COLUMN admin_response text DEFAULT '',
  ADD COLUMN updated_at timestamp with time zone NOT NULL DEFAULT now();
