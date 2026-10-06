-- 1. SECURITY: Hardening handle_new_user search path
-- This prevents schema search path attacks
ALTER FUNCTION public.handle_new_user() SET search_path = public, auth;

-- 2. PERFORMANCE: Adding indexes to unindexed foreign keys
-- These indexes help with joins and cascade deletes as data grows
CREATE INDEX IF NOT EXISTS idx_connections_recipient_id ON public.connections(recipient_id);
CREATE INDEX IF NOT EXISTS idx_internal_content_created_by ON public.internal_content(created_by);
CREATE INDEX IF NOT EXISTS idx_ledger_user_id ON public.ledger(user_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_seller_id ON public.marketplace_items(seller_id);
CREATE INDEX IF NOT EXISTS idx_posts_author_id ON public.posts(author_id);
CREATE INDEX IF NOT EXISTS idx_purchases_content_id ON public.purchases(content_id);

-- 3. PERFORMANCE: RLS Policy Optimizations
-- Wrapping auth.uid() in a subquery allows Postgres to cache the ID
-- instead of re-calling the function for every Row in the scan.

-- Table: profiles
DROP POLICY IF EXISTS "Users can edit their own profiles." ON public.profiles;
CREATE POLICY "Users can edit their own profiles." ON public.profiles
FOR UPDATE USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile" ON public.profiles
FOR UPDATE USING (
  (SELECT role FROM public.profiles WHERE id = (select auth.uid())) = 'admin'::user_role
);

-- Table: posts
DROP POLICY IF EXISTS "Users can update their own posts" ON public.posts;
CREATE POLICY "Users can update their own posts" ON public.posts
FOR UPDATE USING ((select auth.uid()) = author_id);

DROP POLICY IF EXISTS "Users can create their own posts" ON public.posts;
CREATE POLICY "Users can create their own posts" ON public.posts
FOR INSERT WITH CHECK ((select auth.uid()) = author_id);

-- Table: connections
DROP POLICY IF EXISTS "Users can see their own connections" ON public.connections;
CREATE POLICY "Users can see their own connections" ON public.connections
FOR SELECT USING ((select auth.uid()) IN (requester_id, recipient_id));

DROP POLICY IF EXISTS "Users can create connection requests" ON public.connections;
CREATE POLICY "Users can create connection requests" ON public.connections
FOR INSERT WITH CHECK ((select auth.uid()) = requester_id);

DROP POLICY IF EXISTS "Recipient can accept connections" ON public.connections;
CREATE POLICY "Recipient can accept connections" ON public.connections
FOR UPDATE USING ((select auth.uid()) = recipient_id);

DROP POLICY IF EXISTS "Either party can delete a connection" ON public.connections;
CREATE POLICY "Either party can delete a connection" ON public.connections
FOR DELETE USING ((select auth.uid()) IN (requester_id, recipient_id));

-- Table: marketplace_items
DROP POLICY IF EXISTS "Users can manage their own marketplace items" ON public.marketplace_items;
CREATE POLICY "Users can manage their own marketplace items" ON public.marketplace_items
FOR ALL USING (seller_id = (select auth.uid()));

-- Table: ledger
DROP POLICY IF EXISTS "Users can view their own ledger" ON public.ledger;
CREATE POLICY "Users can view their own ledger" ON public.ledger
FOR SELECT USING (user_id = (select auth.uid()));

-- Table: purchases
DROP POLICY IF EXISTS "Users can view their own purchases" ON public.purchases;
CREATE POLICY "Users can view their own purchases" ON public.purchases
FOR SELECT USING (user_id = (select auth.uid()));

-- Table: internal_content
DROP POLICY IF EXISTS "Admins can manage internal content" ON public.internal_content;
CREATE POLICY "Admins can manage internal content" ON public.internal_content
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = (select auth.uid()) AND role = 'admin'::user_role
  )
);
;
