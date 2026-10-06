/** One row of an aggregated post-reaction breakdown, from get_post_reaction_summary. */
export interface ReactionSummary {
  content_id: string | null;   // null if the sticker was deleted from the catalog
  sticker_title: string;
  sticker_url: string | null;
  reaction_count: number;
}

export interface Badge {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  tier: 'standard' | 'silver' | 'gold' | 'platinum';
  is_active: boolean;
  created_at: string;
}

/** A badge award. Revocation is soft, so always filter `revoked_at is null` when reading. */
export interface UserBadge {
  id: string;
  badge_id: string;
  user_id: string;
  granted_by?: string;
  reason?: string;
  granted_at: string;
  revoked_at?: string | null;
  badge?: Badge;
}

export interface Profile {
  id: string;
  email: string;
  role: 'employee' | 'admin';
  featured_badge_id?: string | null;
  featured_badge?: Badge | null;
  full_name?: string;
  job_title?: string;
  department?: string;
  balance: number;
  is_active: boolean;
  location?: string;
  skills?: string;
  interests?: string;
  bio?: string;
  avatar_url?: string;
}

export interface Post {
  id: string;
  author_id: string;
  content: string;
  image_url?: string;
  created_at: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  author?: Profile;
  shared_post_id?: string;
  shared_post?: Post;
  share_comment?: string;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id?: string;
  likes_count: number;
  user?: Profile;
  replies?: Comment[];
}

/** Mirrors the `content_type` Postgres enum. Keep in sync with src/lib/contentType.tsx. */
export type ContentType = 'movie' | 'game' | 'sticker';

export interface Perk {
  id: string;
  title: string;
  description: string;
  price: number;
  content_type: ContentType;
  thumbnail_url?: string;
  content_url?: string;   // streaming / redirect URL; optional — may not exist for all perks
  shortcode?: string | null;  // stickers only: the :name: used to type it inline
  transferable?: boolean; // false = recognition item, may never be listed for resale
  created_at: string;
}

/** A row from `user_inventory` joined with its catalog item. */
export interface InventoryItem {
  id?: string;            // absent on optimistic client-side patches — key on content_id instead
  user_id: string;
  content_id: string;
  acquired_at?: string;
  acquired_from?: string | null;  // null = bought from the company, not resold
  content?: Perk;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  color?: string;
  head?: { id: string; full_name?: string; job_title?: string };
  created_at: string;
}

export interface DepartmentMember {
  id: string;
  department_id: string;
  user_id: string;
  role: 'head' | 'member';
  status: 'pending' | 'approved' | 'accepted';
  created_at: string;
  profiles?: Profile;
  department?: Department;
  user?: Profile;
}

export interface LedgerLog {
  id: string;
  user_id: string;
  amount: number;
  transaction_type: string;
  description: string;
  created_at: string;
}

export interface PlatformFeature {
  id: string;
  key: string;
  is_active: boolean;
  label: string;
  category: string;
  description?: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  message: string;      // NOT NULL in the DB
  source_id?: string;   // post id, connection id, etc. — depends on `type`
  is_read: boolean;
  created_at: string;
}
