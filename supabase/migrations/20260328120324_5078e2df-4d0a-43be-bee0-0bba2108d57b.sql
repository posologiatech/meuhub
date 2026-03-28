
CREATE TABLE public.blog_views (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES public.blog_posts(id) ON DELETE CASCADE,
  viewed_at timestamp with time zone NOT NULL DEFAULT now(),
  session_id text,
  referrer text,
  user_agent text,
  country text,
  device_type text
);

CREATE INDEX idx_blog_views_post_id ON public.blog_views(post_id);
CREATE INDEX idx_blog_views_viewed_at ON public.blog_views(viewed_at);

ALTER TABLE public.blog_views ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert blog views"
  ON public.blog_views FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can read blog views"
  ON public.blog_views FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
