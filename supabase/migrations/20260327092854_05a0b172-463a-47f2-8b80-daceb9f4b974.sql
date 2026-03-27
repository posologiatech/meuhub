ALTER TABLE public.system_updates ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium';
ALTER TABLE public.system_updates ADD COLUMN IF NOT EXISTS auto_generated boolean NOT NULL DEFAULT false;
ALTER TABLE public.system_updates ADD COLUMN IF NOT EXISTS last_batch_at timestamp with time zone;