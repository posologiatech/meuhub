ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS database_url text,
  ADD COLUMN IF NOT EXISTS database_account text,
  ADD COLUMN IF NOT EXISTS repository_url text,
  ADD COLUMN IF NOT EXISTS repository_account text;