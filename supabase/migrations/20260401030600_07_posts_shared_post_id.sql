-- Add shared_post_id to posts table for proper in-app sharing
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS shared_post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL;

-- Add optional share_comment for the sharer's added text
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS share_comment TEXT;
;
