
export interface User {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface DocumentItem {
  id: number;
  original_filename: string;
  file_size: number;
  page_count: number;
  paper_size: string;
  orientation: string;
  file_hash: string;
  created_at: string;
  is_duplicate: boolean;
}

export interface RecentJob {
  id: number;
  filename: string;
  requested_impressions: number;
  printed_impressions: number;
  estimated_cost: string;
  actual_cost: string;
  status: string;
  created_at: string;
}

export interface DashboardData {
  total_documents: number;
  total_pdf_pages: number;
  total_requested_impressions: number;
  total_queued_impressions: number;
  total_printed_impressions: number;
  estimated_total_cost: string;
  actual_total_cost: string;
  recent_jobs: RecentJob[];
}

export interface PrintJob {
  id: number;
  document_id: number;
  filename: string;
  page_count: number;
  username: string;
  user_email: string;
  copies: number;
  color_mode: "bw" | "color";
  duplex_mode: "single" | "double";
  selected_pages: string;
  requested_impressions: number;
  printed_impressions: number;
  remaining_impressions: number;
  estimated_cost: string;
  actual_cost: string;
  status: string;
  print_instructions?: string | null;
  created_at: string;
}

export interface PricingRule {
  id: number;
  color_mode: "bw" | "color";
  duplex_mode: "single" | "double";
  price_per_impression: string;
}

export interface LedgerEntry {
  id: number;
  print_job_id: number | null;
  entry_type: string;
  impressions: number;
  amount: string;
  description: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationList {
  unread_count: number;
  items: NotificationItem[];
}

export interface AuditLogItem {
  id: number;
  administrator_id: number;
  admin_email: string;
  action: string;
  entity_type: string;
  entity_id: number;
  previous_value: string | null;
  new_value: string | null;
  remarks: string | null;
  created_at: string;
}

export interface AdminUserSummary {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: string;
  total_documents: number;
  total_uploaded_pages: number;
  total_requested_impressions: number;
  total_printed_impressions: number;
  estimated_total_cost: string;
  actual_total_cost: string;
}

export interface AdminUserDetail {
  user: AdminUserSummary;
  documents: DocumentItem[];
  print_jobs: PrintJob[];
}

export interface AdminAnalytics {
  total_users: number;
  total_documents: number;
  total_requested_impressions: number;
  total_printed_impressions: number;
  total_pending_impressions: number;
  pending_jobs_count: number;
  completed_jobs_count: number;
  total_estimated_cost: string;
  total_actual_cost: string;
  daily_stats: {
    day: string;
    jobs_count: number;
    requested_impressions: number;
    printed_impressions: number;
    actual_cost: string;
  }[];
  monthly_stats: {
    month: string;
    jobs_count: number;
    requested_impressions: number;
    printed_impressions: number;
    actual_cost: string;
  }[];
  top_users: {
    user_id: number;
    name: string;
    email: string;
    jobs_count: number;
    requested_impressions: number;
    printed_impressions: number;
    actual_cost: string;
  }[];
}

export interface SubscriptionHistoryItem {
  id: number;
  pages_allocated: number;
  remarks: string | null;
  created_at: string;
}

export interface SubscriptionStatus {
  has_subscription: boolean;
  total_subscribed_pages: number;
  pages_used: number;
  remaining_pages: number;
  is_blocked: boolean;
  block_reason: "no_subscription" | "limit_reached" | null;
  has_payment_qr?: boolean;
  payment_note?: string;
  history: SubscriptionHistoryItem[];
}

export interface AdminUserSubscriptionRow {
  user_id: number;
  name: string;
  email: string;
  role: string;
  total_subscribed_pages: number;
  pages_used: number;
  remaining_pages: number;
  status: "no_subscription" | "active" | "limit_reached";
}