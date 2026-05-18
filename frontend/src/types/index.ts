// ── Auth Types ──
export interface UserInfo {
  id: string
  username: string
  display_name: string
  role: 'admin' | 'gm' | 'player'
}

export interface AuthResponse {
  token: string
  user: UserInfo
}

// ── Room Types ──
export interface Room {
  id: string
  name: string
  gm_id: string
  invite_code: string
  karma_budget: number
  billing_start: string
  created_at: string
}

// ── Admin Types ──
export interface UserAdminInfo {
  id: string
  username: string
  display_name: string
  role: string
  is_approved: boolean
  created_at: string
}

export interface InviteCode {
  code: string
  room_id: string | null
  room_name: string | null
  max_uses: number
  used_count: number
  is_active: boolean
  created_at: string
}

// ── Character Types ──
export interface CharacterSummary {
  id: string
  name: string
  user_id: string
  room_id: string | null
  status: string
  updated_at: string
}

// ── Game Data Types ──
export interface DataListResponse {
  items: Record<string, string>[]
  total: number
}

// ── SIN Card ──
export interface SinCard {
  id: string
  character_id: string
  name: string
  rating: number
  sin_type: 'National' | 'Corporate' | 'Criminal' | 'Fake'
  licenses: string[]
  status: 'Active' | 'Flagged' | 'Burned' | 'Frozen'
  issuer: string
  lifestyle: string
  credit_account_name: string
  credit_balance: number
  criminal_record: string
  notes: string
}

// ── Lifestyle ──
export interface LifestyleRecord {
  id: string
  character_id: string
  game_month: string
  lifestyle_level: string
  cost: number
  notes: string
  created_at: string
}

// ── Journal ──
export interface JournalEntry {
  id: string
  game_date: string
  content: string
  created_at: string
}

export interface RoomJournalEntry {
  id: string
  author_name: string
  game_date: string
  content: string
  created_at: string
}

// ── Shop ──
export interface Shop {
  id: string
  room_id: string
  name: string
  description: string
  is_active: boolean
  created_at: string
}

export interface ShopItem {
  id: string
  item_name: string
  item_category: string
  item_cost: number
  item_avail: string
  item_data: string
  is_custom: boolean
}

export interface Purchase {
  id: string
  character_id: string
  shop_type: string
  item_name: string
  cost: number
  status: 'Pending' | 'Approved' | 'Rejected'
  created_at: string
}

export interface InventoryItem {
  id: string
  item_name: string
  item_category: string
  source: string
  quantity: number
  notes: string
  created_at: string
}

// ── Approval Queue ──
export interface PendingChange {
  id: string
  character_id: string
  character_name: string
  change_type: 'edit' | 'date_sync' | 'journal' | 'lifestyle'
  description: string
  old_data: string | null
  new_data: string
  status: 'Pending' | 'Approved' | 'Rejected'
  submitted_by: string
  submitted_by_name: string
  reviewed_by: string | null
  submitted_at: string
  reviewed_at: string | null
}
