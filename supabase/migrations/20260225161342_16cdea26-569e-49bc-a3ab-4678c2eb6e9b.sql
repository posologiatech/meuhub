
-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Services table
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  url TEXT NOT NULL,
  icon TEXT DEFAULT 'Globe',
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Site settings (key-value for hero text, about text, colors, etc.)
CREATE TABLE public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- User roles table (separate for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE (user_id, role)
);

-- Security definer function to check roles (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers for updated_at
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_services_updated_at BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_site_settings_updated_at BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable RLS on all tables
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- PUBLIC READ policies (categories, services, site_settings are public-facing)
CREATE POLICY "Anyone can read categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Anyone can read active services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Anyone can read site settings" ON public.site_settings FOR SELECT USING (true);

-- ADMIN WRITE policies
CREATE POLICY "Admins can insert categories" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update categories" ON public.categories FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete categories" ON public.categories FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert services" ON public.services FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update services" ON public.services FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete services" ON public.services FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert site settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update site settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Profiles: users read own, admins read all
CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- User roles: only readable via has_role function, admin can manage
CREATE POLICY "Admins can read user roles" ON public.user_roles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can insert user roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete user roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Seed initial categories
INSERT INTO public.categories (name, slug, display_order) VALUES
  ('Pesquisa & IA', 'pesquisa-ia', 1),
  ('Metodologias Ativas', 'metodologias-ativas', 2),
  ('Avaliação', 'avaliacao', 3),
  ('Clínica', 'clinica', 4);

-- Seed initial services
INSERT INTO public.services (name, description, url, icon, category_id, display_order) VALUES
  ('ScholarAI', 'Pesquisa de artigos científicos, geração de imagens científicas e avaliação de citações.', 'https://scholarai.posologia.app', 'Search', (SELECT id FROM public.categories WHERE slug = 'pesquisa-ia'), 1),
  ('Agentes Posológicos', 'Diversos agentes de IA para várias atividades, com possibilidade de customização.', 'https://agentes-ai.posologia.app', 'Bot', (SELECT id FROM public.categories WHERE slug = 'pesquisa-ia'), 2),
  ('Prova Fácil', 'Sistema completo para criação, aplicação e gestão de provas.', 'https://provafacil.posologia.app', 'FileCheck', (SELECT id FROM public.categories WHERE slug = 'avaliacao'), 1),
  ('Posologia Clinical Hub', 'Hub com calculadoras clínicas, simuladores e geração de novas ferramentas com IA.', 'https://simulador.posologia.app', 'HeartPulse', (SELECT id FROM public.categories WHERE slug = 'clinica'), 1),
  ('TBL Digital', 'Plataforma completa para aplicação da metodologia Team Based Learning.', 'https://tbl.posologia.app', 'Users', (SELECT id FROM public.categories WHERE slug = 'metodologias-ativas'), 1),
  ('Flip Digital', 'Plataforma completa para aplicação da sala de aula invertida.', 'https://flip.posologia.app', 'RefreshCw', (SELECT id FROM public.categories WHERE slug = 'metodologias-ativas'), 2),
  ('PBL Virtual', 'Plataforma completa para aplicação da metodologia Problem Based Learning.', 'https://pbl.posologia.app', 'Lightbulb', (SELECT id FROM public.categories WHERE slug = 'metodologias-ativas'), 3);

-- Seed initial site settings
INSERT INTO public.site_settings (key, value) VALUES
  ('hero', '{"title": "Prof. Sérgio Araújo", "subtitle": "Hub de Serviços Educacionais", "description": "Plataformas inovadoras para ensino, pesquisa e prática clínica — tudo em um só lugar."}'),
  ('about', '{"title": "Sobre", "content": "Professor dedicado à inovação no ensino em saúde, utilizando tecnologia e inteligência artificial para transformar a experiência de aprendizagem."}'),
  ('theme', '{"primary": "220 70% 45%", "accent": "200 80% 55%"}');
