-- Remove feature flags for sections that were cut from the UI on 2026-10-06:
-- nine never-built stubs, two redundant feed sub-tabs (Recent Updates duplicated
-- News Feed; Discover was a shuffle of the same posts) and My Articles (now the
-- Posts count on the Profile page). Safe to re-add a row when a section is real.
delete from public.platform_features
 where key in (
   'memories', 'pages', 'events', 'watch', 'blogs', 'marketplace', 'funding', 'jobs', 'movies',
   'recent_updates', 'discover_posts', 'my_articles'
 );
