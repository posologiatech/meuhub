
SELECT cron.schedule(
  'generate-blog-posts-hourly',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://slmnpcabhjsqithkmkxn.supabase.co/functions/v1/generate-blog-post',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsbW5wY2FiaGpzcWl0aGtta3huIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwMzI0NzIsImV4cCI6MjA4NzYwODQ3Mn0.4RMTxoj7awSlH4GrwhBEUbf-DPZe6hc_9CrvZrQO-dA"}'::jsonb,
    body := '{"mode": "cron"}'::jsonb
  ) AS request_id;
  $$
);
