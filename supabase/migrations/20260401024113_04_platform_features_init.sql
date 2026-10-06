-- Platform Features Table for Navigation Toggles
CREATE TABLE IF NOT EXISTS public.platform_features (
    key TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('main', 'advertising', 'explore')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.platform_features ENABLE ROW LEVEL SECURITY;

-- Anyone can read
DROP POLICY IF EXISTS "Anyone can view platform features" ON public.platform_features;
CREATE POLICY "Anyone can view platform features" ON public.platform_features
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- Only admins can update
DROP POLICY IF EXISTS "Admins can update platform features" ON public.platform_features;
CREATE POLICY "Admins can update platform features" ON public.platform_features
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- Insert Default Layout based on Screenshot
INSERT INTO public.platform_features (key, label, category, is_active) VALUES
  ('news_feed', 'News Feed', 'main', true),
  ('recent_updates', 'Recent Updates', 'main', true),
  ('popular_posts', 'Popular Posts', 'main', true),
  ('discover_posts', 'Discover Posts', 'main', true),
  ('my_articles', 'My Articles', 'main', true),
  ('saved_posts', 'Saved Posts', 'main', true),
  ('memories', 'Memories', 'main', true),
  
  ('wallet', 'Wallet', 'advertising', true),
  
  ('people', 'People', 'explore', true),
  ('pages', 'Pages', 'explore', true),
  ('departments', 'Departments', 'explore', true),
  ('events', 'Events', 'explore', true),
  ('watch', 'Watch', 'explore', true),
  ('blogs', 'Blogs', 'explore', true),
  ('marketplace', 'Marketplace', 'explore', true),
  ('funding', 'Funding', 'explore', true),
  ('jobs', 'Jobs', 'explore', true),
  ('movies', 'Movies', 'explore', true)
ON CONFLICT (key) DO NOTHING;
;
