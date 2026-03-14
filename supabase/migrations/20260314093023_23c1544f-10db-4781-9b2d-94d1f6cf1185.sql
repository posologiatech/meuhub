
-- Blog topics table
CREATE TABLE public.blog_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  pubmed_query text NOT NULL,
  schedule_time time NOT NULL DEFAULT '08:00',
  is_active boolean NOT NULL DEFAULT true,
  language text NOT NULL DEFAULT 'pt-BR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Blog posts table
CREATE TABLE public.blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid REFERENCES public.blog_topics(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  summary text,
  cover_image_url text,
  pubmed_articles jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'published',
  published_at timestamptz DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.blog_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

-- RLS for blog_topics: admin full CRUD
CREATE POLICY "Admins can manage blog topics" ON public.blog_topics FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RLS for blog_posts: public can read published, admin full CRUD
CREATE POLICY "Anyone can read published posts" ON public.blog_posts FOR SELECT TO public USING (status = 'published');
CREATE POLICY "Admins can manage blog posts" ON public.blog_posts FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Updated_at trigger for blog_topics
CREATE TRIGGER update_blog_topics_updated_at BEFORE UPDATE ON public.blog_topics FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
