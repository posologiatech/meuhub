DELETE FROM public.wearable_vitals
WHERE patient_id = '58d9e651-cfec-4ac9-9c66-7c7408d6de44'
  AND user_id = 'afce1b46-d0ca-4d14-9ca7-22f5a759d0d8'
  AND created_at > now() - interval '24 hours'
  AND recorded_at >= '2026-03-05T00:00:00Z'
  AND recorded_at < '2026-03-08T00:00:00Z';