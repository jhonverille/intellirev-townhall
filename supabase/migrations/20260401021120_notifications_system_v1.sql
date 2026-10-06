-- 1. Create Notifications Table
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    source_id UUID,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id) WHERE is_read = FALSE;

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications" ON public.notifications
FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications" ON public.notifications
FOR UPDATE USING (auth.uid() = user_id);

-- 2. Create Post Likes Table to support Like notifications
CREATE TABLE IF NOT EXISTS public.post_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, post_id)
);

ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view likes" ON public.post_likes;
CREATE POLICY "Anyone can view likes" ON public.post_likes
FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Users can manage their own likes" ON public.post_likes;
CREATE POLICY "Users can manage their own likes" ON public.post_likes
FOR ALL USING (auth.uid() = user_id);

-- 3. Notification Triggers

-- Function: Notify on Connection
CREATE OR REPLACE FUNCTION public.notify_on_connection()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO public.notifications (user_id, type, message, source_id)
        VALUES (
            NEW.recipient_id,
            'connection_request',
            (SELECT full_name FROM public.profiles WHERE id = NEW.requester_id) || ' wants to connect with you.',
            NEW.id
        );
    ELSIF (TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status = 'pending') THEN
        INSERT INTO public.notifications (user_id, type, message, source_id)
        VALUES (
            NEW.requester_id,
            'connection_accepted',
            (SELECT full_name FROM public.profiles WHERE id = NEW.recipient_id) || ' accepted your connection request!',
            NEW.id
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_notify_on_connection ON public.connections;
CREATE TRIGGER tr_notify_on_connection
AFTER INSERT OR UPDATE ON public.connections
FOR EACH ROW EXECUTE FUNCTION public.notify_on_connection();

-- Function: Notify on Like
CREATE OR REPLACE FUNCTION public.notify_on_like()
RETURNS TRIGGER AS $$
DECLARE
    post_author_id UUID;
    liker_name TEXT;
BEGIN
    -- Get post author
    SELECT author_id INTO post_author_id FROM public.posts WHERE id = NEW.post_id;
    -- Get liker name
    SELECT full_name INTO liker_name FROM public.profiles WHERE id = NEW.user_id;

    -- Avoid notifying user of their own like
    IF (post_author_id != NEW.user_id) THEN
        INSERT INTO public.notifications (user_id, type, message, source_id)
        VALUES (post_author_id, 'post_like', liker_name || ' liked your post.', NEW.post_id);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_notify_on_like ON public.post_likes;
CREATE TRIGGER tr_notify_on_like
AFTER INSERT ON public.post_likes
FOR EACH ROW EXECUTE FUNCTION public.notify_on_like();

-- Function: Notify on New Perk (Broadcast)
CREATE OR REPLACE FUNCTION public.notify_on_new_perk()
RETURNS TRIGGER AS $$
BEGIN
    -- Broadcast to all active users
    INSERT INTO public.notifications (user_id, type, message, source_id)
    SELECT id, 'new_perk', 'New Office Perk available: ' || NEW.title, NEW.id
    FROM public.profiles
    WHERE is_active = TRUE;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_notify_on_new_perk ON public.internal_content;
CREATE TRIGGER tr_notify_on_new_perk
AFTER INSERT ON public.internal_content
FOR EACH ROW EXECUTE FUNCTION public.notify_on_new_perk();
;
