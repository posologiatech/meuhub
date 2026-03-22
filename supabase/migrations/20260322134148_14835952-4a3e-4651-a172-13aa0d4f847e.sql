
-- Bookmark categories for organizing favorites
CREATE TABLE public.bookmark_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  icon text DEFAULT 'Folder',
  color text DEFAULT '#6366f1',
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bookmark_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own bookmark_categories" ON public.bookmark_categories
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Bookmarks / Favorites
CREATE TABLE public.admin_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id uuid REFERENCES public.bookmark_categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  url text NOT NULL,
  description text DEFAULT '',
  icon_url text DEFAULT '',
  tags text[] DEFAULT '{}',
  is_pinned boolean DEFAULT false,
  last_visited_at timestamptz,
  visit_count integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_bookmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own admin_bookmarks" ON public.admin_bookmarks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Home server applications
CREATE TABLE public.admin_servers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  description text DEFAULT '',
  icon_url text DEFAULT '',
  ip_address text DEFAULT '',
  port text DEFAULT '',
  protocol text DEFAULT 'https',
  status text DEFAULT 'online' CHECK (status IN ('online','offline','maintenance','unknown')),
  server_type text DEFAULT 'application' CHECK (server_type IN ('application','database','media','storage','monitoring','other')),
  cpu_usage numeric,
  memory_usage numeric,
  disk_usage numeric,
  os text DEFAULT '',
  notes text DEFAULT '',
  last_checked_at timestamptz,
  is_favorite boolean DEFAULT false,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_servers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own admin_servers" ON public.admin_servers
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
