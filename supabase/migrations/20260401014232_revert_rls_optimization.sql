-- Table: profiles
DROP POLICY IF EXISTS "Users can edit their own profiles." ON public.profiles;
CREATE POLICY "Users can edit their own profiles." ON public.profiles
FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile" ON public.profiles
FOR UPDATE USING (
  (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'admin'::user_role
);

-- Table: posts
DROP POLICY IF EXISTS "Users can update their own posts" ON public.posts;
CREATE POLICY "Users can update their own posts" ON public.posts
FOR UPDATE USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "Users can create their own posts" ON public.posts;
CREATE POLICY "Users can create their own posts" ON public.posts
FOR INSERT WITH CHECK (auth.uid() = author_id);

-- Table: connections
DROP POLICY IF EXISTS "Users can see their own connections" ON public.connections;
CREATE POLICY "Users can see their own connections" ON public.connections
FOR SELECT USING (auth.uid() IN (requester_id, recipient_id));

DROP POLICY IF EXISTS "Users can create connection requests" ON public.connections;
CREATE POLICY "Users can create connection requests" ON public.connections
FOR INSERT WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS "Recipient can accept connections" ON public.connections;
CREATE POLICY "Recipient can accept connections" ON public.connections
FOR UPDATE USING (auth.uid() = recipient_id);

DROP POLICY IF EXISTS "Either party can delete a connection" ON public.connections;
CREATE POLICY "Either party can delete a connection" ON public.connections
FOR DELETE USING (auth.uid() IN (requester_id, recipient_id));

-- Table: marketplace_items
DROP POLICY IF EXISTS "Users can manage their own marketplace items" ON public.marketplace_items;
CREATE POLICY "Users can manage their own marketplace items" ON public.marketplace_items
FOR ALL USING (seller_id = auth.uid());

-- Table: ledger
DROP POLICY IF EXISTS "Users can view their own ledger" ON public.ledger;
CREATE POLICY "Users can view their own ledger" ON public.ledger
FOR SELECT USING (user_id = auth.uid());

-- Table: purchases
DROP POLICY IF EXISTS "Users can view their own purchases" ON public.purchases;
CREATE POLICY "Users can view their own purchases" ON public.purchases
FOR SELECT USING (user_id = auth.uid());

-- Table: internal_content
DROP POLICY IF EXISTS "Admins can manage internal content" ON public.internal_content;
CREATE POLICY "Admins can manage internal content" ON public.internal_content
FOR ALL USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'::user_role
  )
);
;
