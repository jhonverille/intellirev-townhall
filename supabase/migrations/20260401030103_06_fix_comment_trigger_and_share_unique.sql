-- Fix 1: Repair the broken comment count trigger (MAX is not scalar in UPDATE)
CREATE OR REPLACE FUNCTION public.handle_comment_count()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
        
        -- Notify post author (skip self-comments)
        INSERT INTO public.notifications (user_id, type, message, metadata)
        SELECT p.author_id,
               'post_comment',
               (SELECT full_name FROM public.profiles WHERE id = NEW.user_id) || ' commented on your post',
               jsonb_build_object('post_id', NEW.post_id, 'comment_id', NEW.id)
        FROM public.posts p
        WHERE p.id = NEW.post_id AND p.author_id != NEW.user_id;

    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.posts 
        SET comments_count = GREATEST(0, comments_count - 1) 
        WHERE id = OLD.post_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fix 2: Fix the INSERT RLS policy to include WITH CHECK
DROP POLICY IF EXISTS "Users can add comments" ON public.post_comments;
CREATE POLICY "Users can add comments" ON public.post_comments
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Fix 3: Add unique constraint so each user can only share a post once
-- First remove duplicates if any exist
DELETE FROM public.post_shares a
USING public.post_shares b
WHERE a.id > b.id AND a.post_id = b.post_id AND a.user_id = b.user_id;

-- Add unique constraint
ALTER TABLE public.post_shares 
  DROP CONSTRAINT IF EXISTS post_shares_post_id_user_id_key;
ALTER TABLE public.post_shares 
  ADD CONSTRAINT post_shares_post_id_user_id_key UNIQUE (post_id, user_id);
;
