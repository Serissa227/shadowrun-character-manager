// Detect Tauri: loads from tauri.localhost or custom protocol
const isTauri = window.location.hostname === 'tauri.localhost'
  || window.location.protocol === 'tauri:'
  || !window.location.port

/** Get active server URL from localStorage or default */
function getBase(): string {
  if (!isTauri) return '' // Dev mode: Vite proxy
  return localStorage.getItem('activeServer') || 'http://localhost:3000'
}

function getToken(): string | null {
  return localStorage.getItem('token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Version': '0.2.0',
    ...((options.headers as Record<string, string>) || {}),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${getBase()}${path}`, { ...options, headers })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export const api = {
  // Generic request (for direct endpoint calls)
  get: <T>(path: string) => request<T>(path),
  // Version check (no auth)
  getVersion: () => request<{ server_version: string; min_client_version: string; latest_client_version: string }>('/api/version'),
  // Auth
  register: (username: string, password: string, display_name: string) =>
    request<import('../types').AuthResponse>('/api/auth/register', {
      method: 'POST', body: JSON.stringify({ username, password, display_name }),
    }),
  login: (username: string, password: string) =>
    request<import('../types').AuthResponse>('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ username, password }),
    }),

  // Admin
  listUsers: () => request<import('../types').UserAdminInfo[]>('/api/admin/users'),
  setUserRole: (id: string, role: string) =>
    request('/api/admin/users/' + id + '/role', { method: 'PUT', body: JSON.stringify({ role }) }),
  approveUser: (id: string) =>
    request('/api/admin/users/' + id + '/approve', { method: 'PUT' }),
  listInvites: () => request<import('../types').InviteCode[]>('/api/admin/invites'),
  createInvite: (room_id: string, max_uses: number) =>
    request<import('../types').InviteCode>('/api/admin/invites', {
      method: 'POST', body: JSON.stringify({ room_id, max_uses }),
    }),
  deactivateInvite: (code: string) =>
    request('/api/admin/invites/' + code, { method: 'DELETE' }),

  // Rooms
  listRooms: () => request<{ rooms: import('../types').Room[] }>('/api/rooms'),
  createRoom: (name: string, gm_user_id?: string, karma_budget?: number, billing_start?: string) =>
    request<import('../types').Room>('/api/rooms', {
      method: 'POST', body: JSON.stringify({ name, gm_user_id, karma_budget, billing_start }),
    }),
  joinRoom: (invite_code: string) =>
    request<import('../types').Room>('/api/rooms/join', {
      method: 'POST', body: JSON.stringify({ invite_code }),
    }),
  getRoom: (id: string) => request<import('../types').Room>('/api/rooms/' + id),
  deleteRoom: (id: string) => request('/api/rooms/' + id, { method: 'DELETE' }),

  // Characters
  listRoomCharacters: (roomId: string) =>
    request<import('../types').CharacterSummary[]>('/api/rooms/' + roomId + '/characters'),
  getCharacter: (id: string) => request<any>('/api/characters/' + id),
  createCharacter: (roomId: string | null, character: any) =>
    request('/api/characters', { method: 'POST', body: JSON.stringify({ room_id: roomId, character }) }),
  updateCharacter: (id: string, character: any) =>
    request('/api/characters/' + id, { method: 'PUT', body: JSON.stringify({ character }) }),
  deleteCharacter: (id: string) =>
    request('/api/characters/' + id, { method: 'DELETE' }),
  updateCharacterStatus: (id: string, status: string, gm_notes?: string) =>
    request('/api/characters/' + id + '/status', {
      method: 'PUT', body: JSON.stringify({ status, gm_notes }),
    }),

  // Karma awards
  awardKarma: (roomId: string, character_id: string, amount: number, reason: string) =>
    request<any>('/api/rooms/' + roomId + '/karma', {
      method: 'POST', body: JSON.stringify({ character_id, amount, reason }),
    }),
  listKarmaAwards: (roomId: string) =>
    request<any[]>('/api/rooms/' + roomId + '/karma'),
  characterKarma: (charId: string) =>
    request<any>('/api/characters/' + charId + '/karma'),

  // Nuyen awards
  awardNuyen: (roomId: string, character_id: string, amount: number, reason: string) =>
    request<any>('/api/rooms/' + roomId + '/nuyen', {
      method: 'POST', body: JSON.stringify({ character_id, amount, reason }),
    }),
  listNuyenAwards: (roomId: string) =>
    request<any[]>('/api/rooms/' + roomId + '/nuyen'),
  characterNuyen: (charId: string) =>
    request<any>('/api/characters/' + charId + '/nuyen'),

  // Game Data — auto-paginate to fetch ALL items
  searchData: async (table: string, q?: string, category?: string, _limit?: number, opts?: { exclude_categories?: string; creation_mode?: boolean }) => {
    const BATCH = 2000
    const baseParams = new URLSearchParams()
    if (q) baseParams.set('q', q)
    if (category) baseParams.set('category', category)
    if (opts?.exclude_categories) baseParams.set('exclude_categories', opts.exclude_categories)
    if (opts?.creation_mode) baseParams.set('creation_mode', 'true')
    baseParams.set('limit', String(BATCH))

    // First batch
    const first = await request<import('../types').DataListResponse>(`/api/data/${table}?${baseParams}`)
    if (first.items.length >= first.total) return first

    // Need more batches
    const allItems = [...first.items]
    const total = first.total
    const batches: Promise<import('../types').DataListResponse>[] = []
    for (let offset = BATCH; offset < total; offset += BATCH) {
      const p = new URLSearchParams(baseParams)
      p.set('offset', String(offset))
      batches.push(request<import('../types').DataListResponse>(`/api/data/${table}?${p}`))
    }
    const results = await Promise.all(batches)
    for (const r of results) allItems.push(...r.items)
    return { items: allItems, total }
  },
  /** Get distinct categories for a game data table */
  listCategories: (table: string) =>
    request<{ categories: { name: string; count: number }[] }>(`/api/data/${table}/categories`),
  /** Admin: update a game data item */
  updateGameItem: (table: string, id: string, fields: Record<string, any>) =>
    request(`/api/admin/data/${table}/${id}`, { method: 'PUT', body: JSON.stringify(fields) }),
  /** Admin: delete a game data item */
  deleteGameItem: (table: string, id: string) =>
    request(`/api/admin/data/${table}/${id}`, { method: 'DELETE' }),
  /** Admin: create a new game data item */
  createGameItem: (table: string, fields: Record<string, any>) =>
    request<{ id: string }>(`/api/admin/data/${table}`, { method: 'POST', body: JSON.stringify(fields) }),

  // Snapshots
  createSnapshot: (roomId: string, name: string) =>
    request('/api/rooms/' + roomId + '/snapshots', { method: 'POST', body: JSON.stringify({ name }) }),
  listSnapshots: (roomId: string) =>
    request<any[]>('/api/rooms/' + roomId + '/snapshots'),

  // SIN Cards
  createSin: (charId: string, data: any) =>
    request<any>('/api/characters/' + charId + '/sins', { method: 'POST', body: JSON.stringify(data) }),
  listSins: (charId: string) =>
    request<any[]>('/api/characters/' + charId + '/sins'),
  updateSin: (sinId: string, data: any) =>
    request<any>('/api/sins/' + sinId, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSin: (sinId: string) =>
    request('/api/sins/' + sinId, { method: 'DELETE' }),

  // Lifestyle / Calendar
  advanceDate: (charId: string, new_date: string) =>
    request('/api/characters/' + charId + '/date', { method: 'PUT', body: JSON.stringify({ current_date: new_date }) }),
  recordLifestyle: (charId: string, game_month: string, lifestyle_level: string, cost: number) =>
    request('/api/characters/' + charId + '/lifestyle', { method: 'POST', body: JSON.stringify({ game_month, lifestyle_level, cost }) }),
  getLifestyleHistory: (charId: string) =>
    request<any[]>('/api/characters/' + charId + '/lifestyle'),
  getNuyenBalance: (charId: string) =>
    request<{ balance: number }>('/api/characters/' + charId + '/balance'),

  // Journal
  createJournalEntry: (charId: string, game_date: string, content: string) =>
    request<any>('/api/characters/' + charId + '/journal', { method: 'POST', body: JSON.stringify({ game_date, content }) }),
  listJournalEntries: (charId: string) =>
    request<any[]>('/api/characters/' + charId + '/journal'),
  updateJournalEntry: (entryId: string, content: string) =>
    request('/api/journal/' + entryId, { method: 'PUT', body: JSON.stringify({ content }) }),
  deleteJournalEntry: (entryId: string) =>
    request('/api/journal/' + entryId, { method: 'DELETE' }),
  createRoomJournal: (roomId: string, game_date: string, content: string) =>
    request<any>('/api/rooms/' + roomId + '/journal', { method: 'POST', body: JSON.stringify({ game_date, content }) }),
  listRoomJournal: (roomId: string) =>
    request<any[]>('/api/rooms/' + roomId + '/journal'),
  updateRoomJournal: (entryId: string, content: string) =>
    request('/api/room-journal/' + entryId, { method: 'PUT', body: JSON.stringify({ content }) }),
  deleteRoomJournal: (entryId: string) =>
    request('/api/room-journal/' + entryId, { method: 'DELETE' }),

  // Shops
  createShop: (roomId: string, name: string, description?: string) =>
    request<any>('/api/rooms/' + roomId + '/shops', { method: 'POST', body: JSON.stringify({ name, description }) }),
  listShops: (roomId: string) =>
    request<any[]>('/api/rooms/' + roomId + '/shops'),
  updateShop: (shopId: string, data: any) =>
    request('/api/shops/' + shopId, { method: 'PUT', body: JSON.stringify(data) }),
  deleteShop: (shopId: string) =>
    request('/api/shops/' + shopId, { method: 'DELETE' }),
  addShopItem: (shopId: string, data: any) =>
    request<any>('/api/shops/' + shopId + '/items', { method: 'POST', body: JSON.stringify(data) }),
  removeShopItem: (itemId: string) =>
    request('/api/shop-items/' + itemId, { method: 'DELETE' }),
  grantShopAccess: (shopId: string, character_id: string) =>
    request('/api/shops/' + shopId + '/access', { method: 'POST', body: JSON.stringify({ character_id }) }),
  revokeShopAccess: (shopId: string, charId: string) =>
    request('/api/shops/' + shopId + '/access/' + charId, { method: 'DELETE' }),

  // Black market level
  setMarketLevel: (charId: string, level: number) =>
    request('/api/characters/' + charId + '/market-level', { method: 'PUT', body: JSON.stringify({ level }) }),
  getMarketLevel: (charId: string) =>
    request<{ level: number }>('/api/characters/' + charId + '/market-level'),

  // Purchases
  createPurchase: (charId: string, data: any) =>
    request<any>('/api/characters/' + charId + '/purchases', { method: 'POST', body: JSON.stringify(data) }),
  listPurchases: (charId: string) =>
    request<any[]>('/api/characters/' + charId + '/purchases'),
  approvePurchase: (purchaseId: string) =>
    request('/api/purchases/' + purchaseId + '/approve', { method: 'PUT' }),
  rejectPurchase: (purchaseId: string) =>
    request('/api/purchases/' + purchaseId + '/reject', { method: 'PUT' }),

  // Inventory
  listInventory: (charId: string) =>
    request<any[]>('/api/characters/' + charId + '/inventory'),
  addInventoryItem: (charId: string, data: any) =>
    request<any>('/api/characters/' + charId + '/inventory', { method: 'POST', body: JSON.stringify(data) }),
  deleteInventoryItem: (itemId: string) =>
    request('/api/inventory/' + itemId, { method: 'DELETE' }),

  // Price fluctuation
  listPricedItems: (roomId: string, table: string, shopType: string, characterId: string, q?: string, category?: string) => {
    const params = new URLSearchParams({ table, shop_type: shopType, character_id: characterId })
    if (q) params.set('q', q)
    if (category) params.set('category', category)
    params.set('limit', '500')
    return request<{ items: any[], total: number, cpi: number, game_month: string }>(`/api/rooms/${roomId}/priced-items?${params}`)
  },
  getRoomCpi: (roomId: string, gameMonth: string) =>
    request<{ cpi: number, is_override: boolean, label: string, game_month: string }>(`/api/rooms/${roomId}/cpi?game_month=${gameMonth}`),
  createPriceOverride: (roomId: string, data: { game_month: string, cpi_min: number, cpi_max: number, label?: string }) =>
    request(`/api/rooms/${roomId}/price-overrides`, { method: 'POST', body: JSON.stringify(data) }),
  listPriceOverrides: (roomId: string) =>
    request<any[]>(`/api/rooms/${roomId}/price-overrides`),
  deletePriceOverride: (id: string) =>
    request(`/api/price-overrides/${id}`, { method: 'DELETE' }),

  // Approval queue
  submitChange: (charId: string, change_type: string, description: string, new_data: any, old_data?: any) =>
    request<import('../types').PendingChange>('/api/characters/' + charId + '/submit-change', {
      method: 'POST', body: JSON.stringify({ change_type, description, new_data, old_data }),
    }),
  listPendingChanges: (charId: string) =>
    request<import('../types').PendingChange[]>('/api/characters/' + charId + '/pending'),
  listRoomPendingChanges: (roomId: string) =>
    request<import('../types').PendingChange[]>('/api/rooms/' + roomId + '/pending'),
  approveChange: (changeId: string) =>
    request<any>('/api/pending/' + changeId + '/approve', { method: 'PUT' }),
  rejectChange: (changeId: string) =>
    request<any>('/api/pending/' + changeId + '/reject', { method: 'PUT' }),
  withdrawChange: (changeId: string) =>
    request('/api/pending/' + changeId, { method: 'DELETE' }),
}
