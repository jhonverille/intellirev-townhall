-- Must be its own migration: Postgres forbids referencing a newly added enum value inside the
-- same transaction that added it, and Supabase wraps each migration in a transaction.
alter type public.content_type add value if not exists 'sticker';;
