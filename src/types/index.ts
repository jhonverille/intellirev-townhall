export interface Profile {
  id: string;
  email: string;
  role: 'employee' | 'admin';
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

export interface Perk {
  id: string;
  title: string;
  description: string;
  price: number;
  content_type: string;
  thumbnail_url?: string;
  content_url?: string;   // streaming / redirect URL; optional — may not exist for all perks
  created_at: string;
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
  actor_id?: string;
  source_id?: string;
  type: string;
  content?: string;
  message?: string;
  link?: string;
  is_read: boolean;
  created_at: string;
  actor?: Profile;
}
