-- Allow "content" to be NULL if it is a shared post, or just always allow it to be NULL for flexibility
ALTER TABLE public.posts ALTER COLUMN content DROP NOT NULL;
;
