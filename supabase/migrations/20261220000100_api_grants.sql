-- Lets the Data API (PostgREST) see Keepwai's tables. Newer Supabase projects
-- no longer grant this automatically. Row Level Security still limits every
-- signed-in user to their own rows; signed-out visitors get nothing.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.boards, public.items, public.push_subscriptions to authenticated;
revoke all on public.boards, public.items, public.push_subscriptions from anon;

-- Make the API pick up the new tables now.
notify pgrst, 'reload schema';
