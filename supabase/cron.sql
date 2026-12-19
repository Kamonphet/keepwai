-- Morning reminders: run once in the SQL Editor, after deploying the
-- send-due-reminders function and running secrets.local.sql.
-- Calls the function every day at 01:00 UTC (08:00 in Thailand).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('keepwai-due-reminders')
where exists (select 1 from cron.job where jobname = 'keepwai-due-reminders');

select cron.schedule(
  'keepwai-due-reminders',
  '0 1 * * *',
  $$
  select net.http_post(
    url := 'https://dqtxfjmxmanpgggmxkmj.supabase.co/functions/v1/send-due-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'keepwai_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
