export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Category {
  id: number;
  name: string;
  post_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface Author {
  id: number;
  username: string;
  name: string;
  headline: string;
  avatar: string | null;
  bio?: string;
}

export type PostStatus = "Draft" | "Published";

export interface Post {
  id: number;
  title: string;
  slug: string;
  category: { id: number; name: string };
  author: Author;
  featured_image: string;
  featured_image_caption: string;
  short_description: string;
  status: PostStatus;
  is_featured: boolean;
  read_time: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
}

export interface PostDetail extends Post {
  blog_body: string;
}

export interface DashboardPostRow {
  id: number;
  title: string;
  slug: string;
  category: { id: number; name: string };
  author: Author;
  status: PostStatus;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: number;
  user: Author;
  comment: string;
  created_at: string;
}

export interface About {
  about_heading: string;
  about_description: string;
}

export interface SocialLink {
  id: number;
  platform: string;
  link: string;
}

export interface SiteInfo {
  about: About | null;
  social_links: SocialLink[];
  categories: Category[];
}

export interface HomeData extends SiteInfo {
  featured_posts: Post[];
  recent_posts: Post[];
}

export interface Me {
  id: number;
  username: string;
  email: string;
  email_verified: boolean;
  pending_email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  avatar: string | null;
  headline: string;
  bio: string;
  email_on_comment: boolean;
  password_changed_at: string | null;
  role: string;
  is_staff: boolean;
  is_superuser: boolean;
  permissions: string[];
  can_access_dashboard: boolean;
  has_usable_password: boolean;
  auth_provider: "google" | "password";
  published_count: number;
  date_joined: string;
}

export interface DashboardStats {
  category_count: number;
  blogs_count: number;
  published_count: number;
  draft_count: number;
  recent_posts: DashboardPostRow[];
}

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  groups: number[];
  group_names: string[];
  user_permissions: number[];
  date_joined: string;
  last_login: string | null;
}

export interface Group {
  id: number;
  name: string;
}

export interface PermissionItem {
  id: number;
  codename: string;
  label: string;
}
