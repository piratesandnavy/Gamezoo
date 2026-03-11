
-- Create bug_reports table
CREATE TABLE public.bug_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  game_name text NOT NULL,
  description text NOT NULL,
  screenshot_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.bug_reports ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can submit a bug report
CREATE POLICY "Authenticated users can insert bug reports"
  ON public.bug_reports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can view their own reports
CREATE POLICY "Users can view own bug reports"
  ON public.bug_reports FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Create storage bucket for bug screenshots
INSERT INTO storage.buckets (id, name, public) VALUES ('bug-screenshots', 'bug-screenshots', true);

-- Allow authenticated users to upload to bug-screenshots
CREATE POLICY "Authenticated users can upload bug screenshots"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bug-screenshots');

-- Allow public read access to bug screenshots
CREATE POLICY "Public read access for bug screenshots"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'bug-screenshots');
