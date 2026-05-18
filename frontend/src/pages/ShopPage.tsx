import { useEffect, useState } from 'react'
import { useParams, useSearchParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { t } from '../i18n'
import { getZh, getDesc } from '../i18n-game'
import { isWeaponPurchasable, isItemPurchasable } from '../data/item-filters'
import { showToast } from '../components/CyberToast'
import Layout from '../components/Layout'

type ShopTab = 'legal' | 'blackmarket' | 'gmshops'

const DATA_CATEGORIES = [
  { key: 'weapons', label: '武器 Weapons' },
  { key: 'armor', label: '护甲 Armor' },
  { key: 'cyberware', label: '义体 Cyberware' },
  { key: 'bioware', label: '生体 Bioware' },
  { key: 'gear', label: '装备 Gear' },
  { key: 'vehicles', label: '载具 Vehicles' },
]

function isLegalItem(item: Record<string, string>): boolean {
  const avail = item.avail || item.availability || ''
  if (/[RF]/i.test(avail)) return false
  const num = parseInt(avail.replace(/[^0-9]/g, ''), 10)
  if (!isNaN(num) && num > 4) return false
  return true
}

function getAvailLevel(item: Record<string, string>): number {
  const avail = item.avail || item.availability || ''
  const num = parseInt(avail.replace(/[^0-9]/g, ''), 10)
  return isNaN(num) ? 0 : num
}

function availColor(level: number): string {
  if (level <= 6) return 'text-[var(--color-success)]'
  if (level <= 12) return 'text-[var(--color-warning)]'
  return 'text-[var(--color-danger)]'
}

/** Item row with description toggle and price fluctuation */
function ItemRow({ item, dataCategory, onBuy, shopType, accentColor }: {
  item: Record<string, string>
  dataCategory: string
  onBuy: (item: Record<string, string>, shopType: string) => void
  shopType: string
  accentColor: 'accent' | 'danger' | 'accent-purple'
}) {
  const [showDesc, setShowDesc] = useState(false)
  const rawName = item.name || item.item_name || ''
  const zh = getZh(dataCategory, rawName)
  const displayName = zh !== rawName ? `${zh} (${rawName})` : rawName
  const desc = getDesc(dataCategory, rawName)
  const level = getAvailLevel(item)
  const btnClass = accentColor === 'danger'
    ? 'bg-[var(--color-danger)] text-white'
    : accentColor === 'accent-purple'
    ? 'bg-[var(--color-accent-purple)] text-white'
    : 'bg-[var(--color-accent)] text-black'

  // Price fluctuation data (from priced-items API)
  const basePrice = item.base_price ? parseInt(item.base_price, 10) : 0
  const finalPrice = item.final_price ? parseInt(item.final_price, 10) : 0
  const fluctPct = item.fluctuation_pct ? parseFloat(item.fluctuation_pct) : 0
  const hasPricing = !!item.final_price && finalPrice !== basePrice

  return (
    <div>
      <div className="flex items-center justify-between p-2 bg-[var(--color-bg-card)] rounded border border-[var(--color-border)]/50 hover:border-[var(--color-accent-dim)] transition">
        <div className="flex-1 min-w-0 flex items-center gap-1">
          <span className="text-sm font-medium truncate">{displayName}</span>
          {desc && (
            <button onClick={() => setShowDesc(!showDesc)}
              className="text-[var(--color-accent)] text-xs px-1 py-0.5 hover:bg-[var(--color-accent)]/10 rounded shrink-0">?</button>
          )}
        </div>
        <div className="flex items-center gap-3 ml-2">
          {item.ess && parseFloat(item.ess) > 0 && (
            <span className="text-xs font-mono text-[var(--color-danger)]">-{item.ess}E</span>
          )}
          {/* Price display with fluctuation */}
          {hasPricing ? (
            <div className="flex items-center gap-1">
              <span className="text-xs font-mono text-[var(--color-text-muted)] line-through">{basePrice.toLocaleString()}</span>
              <span className="text-xs font-mono font-bold text-[var(--color-text-primary)]">{finalPrice.toLocaleString()}</span>
              <span className={`text-xs font-mono font-bold ${fluctPct > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}>
                {fluctPct > 0 ? `+${fluctPct.toFixed(0)}%` : `${fluctPct.toFixed(0)}%`}
              </span>
            </div>
          ) : (
            <span className="text-xs font-mono text-[var(--color-text-secondary)]">{item.final_price ? finalPrice.toLocaleString() : (item.cost || '--')}</span>
          )}
          {shopType === 'blackmarket' ? (
            <span className={`text-xs font-mono font-bold ${availColor(level)}`}>
              {item.avail || item.availability || '--'}
            </span>
          ) : (
            <span className="text-xs font-mono text-[var(--color-text-muted)]">{item.avail || item.availability || '--'}</span>
          )}
          <button onClick={() => onBuy(item, shopType)}
            className={`px-2 py-1 text-xs font-bold rounded hover:opacity-80 ${btnClass}`}>
            {t('shop.buy')}
          </button>
        </div>
      </div>
      {showDesc && desc && (
        <p className="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] px-3 py-2 rounded mx-2 mb-1 mt-0.5 leading-relaxed">{desc}</p>
      )}
    </div>
  )
}

export default function ShopPage() {
  const { id: roomId } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const charIdParam = searchParams.get('character') || ''
  const [selectedCharId, setSelectedCharId] = useState(charIdParam)
  const charId = selectedCharId
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)

  const [tab, setTab] = useState<ShopTab>('legal')
  const [error, setError] = useState('')

  // Legal tab
  const [dataCategory, setDataCategory] = useState('weapons')
  const [searchQ, setSearchQ] = useState('')
  const [dataItems, setDataItems] = useState<Record<string, string>[]>([])
  const [dataLoading, setDataLoading] = useState(false)

  // Gear subcategory filter
  const [gearSubcategories, setGearSubcategories] = useState<{ name: string; count: number }[]>([])
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('')

  // Black market
  const [marketLevel, setMarketLevel] = useState(0)

  // GM Shops
  const [shops, setShops] = useState<any[]>([])
  const [selectedShop, setSelectedShop] = useState<string | null>(null)
  const [shopItems, setShopItems] = useState<any[]>([])

  // GM shop management
  const [newShopName, setNewShopName] = useState('')
  const [newShopDesc, setNewShopDesc] = useState('')
  const [showCreateShop, setShowCreateShop] = useState(false)

  // GM shop item adding
  const [addItemSearch, setAddItemSearch] = useState('')
  const [addItemResults, setAddItemResults] = useState<Record<string, string>[]>([])
  const [addItemCategory, setAddItemCategory] = useState('weapons')

  // Custom item creation
  const [showCustomItem, setShowCustomItem] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customCost, setCustomCost] = useState('')
  const [customAvail, setCustomAvail] = useState('')
  const [customDesc, setCustomDesc] = useState('')

  // GM market level controls
  const [mlCharId, setMlCharId] = useState('')
  const [mlLevel, setMlLevel] = useState(0)
  const [characters, setCharacters] = useState<any[]>([])

  // Purchases (cart)
  const [purchases, setPurchases] = useState<any[]>([])

  // Price fluctuation
  const [currentCpi, setCurrentCpi] = useState(1.0)
  const [gameMonth, setGameMonth] = useState('')
  const [priceOverrides, setPriceOverrides] = useState<any[]>([])
  const [overrideMonth, setOverrideMonth] = useState('2077-03')
  const [overrideCpiMin, setOverrideCpiMin] = useState(0.95)
  const [overrideCpiMax, setOverrideCpiMax] = useState(1.15)
  const [overrideLabel, setOverrideLabel] = useState('')
  const [showPriceControl, setShowPriceControl] = useState(false)

  const isGm = user?.role === 'admin' || user?.role === 'gm'

  useEffect(() => {
    if (roomId) {
      api.listShops(roomId).then(setShops).catch(() => {})
      api.listRoomCharacters(roomId).then(setCharacters).catch(() => {})
      api.listPriceOverrides(roomId).then(setPriceOverrides).catch(() => {})
    }
    if (charId) {
      api.getMarketLevel(charId).then(r => setMarketLevel(r.level)).catch(() => setMarketLevel(0))
      api.listPurchases(charId).then(setPurchases).catch(() => {})
    }
  }, [roomId, charId])

  // Load subcategories when gear tab is selected
  useEffect(() => {
    if (dataCategory === 'gear') {
      api.listCategories('gear').then(r => {
        setGearSubcategories(r.categories)
      }).catch(() => setGearSubcategories([]))
    } else {
      setGearSubcategories([])
      setSelectedSubcategory('')
    }
  }, [dataCategory])

  const searchData = async () => {
    // Gear requires subcategory selection (too many items to dump all)
    if (dataCategory === 'gear' && !selectedSubcategory && !searchQ) {
      setDataItems([])
      setDataLoading(false)
      return
    }
    setDataLoading(true)
    try {
      const shopType = tab === 'blackmarket' ? 'blackmarket' : 'legal'
      // Use priced-items API for legal/blackmarket when we have a room + character
      if (roomId && charId && (tab === 'legal' || tab === 'blackmarket')) {
        const category = selectedSubcategory || undefined
        const res = await api.listPricedItems(roomId, dataCategory, shopType, charId, searchQ || undefined, category)
        setCurrentCpi(res.cpi)
        if (res.game_month) setGameMonth(res.game_month)
        // Client-side safety filter (keep existing logic)
        const filtered = res.items.filter((item: any) => {
          if (!isItemPurchasable(item)) return false
          if (dataCategory === 'weapons') return isWeaponPurchasable(item)
          return true
        })
        setDataItems(filtered)
      } else {
        // Fallback: direct data query (no pricing)
        const category = selectedSubcategory || undefined
        const res = await api.searchData(dataCategory, searchQ || undefined, category)
        const filtered = res.items.filter(item => {
          if (!isItemPurchasable(item)) return false
          if (dataCategory === 'weapons') return isWeaponPurchasable(item)
          return true
        })
        setDataItems(filtered)
      }
    } catch (e: any) {
      setError(e.message)
    }
    setDataLoading(false)
  }

  useEffect(() => { searchData() }, [dataCategory, selectedSubcategory, tab, charId])

  const handleBuy = async (item: Record<string, string>, shopType: string) => {
    if (!charId) {
      setError('请先选择角色 Please select a character')
      return
    }
    try {
      // Use final_price from server pricing if available, otherwise fall back to raw cost
      const cost = item.final_price
        ? parseInt(item.final_price, 10)
        : parseInt(item.cost || item.item_cost || '0', 10)
      await api.createPurchase(charId, {
        shop_type: shopType,
        item_name: item.name || item.item_name || 'Unknown',
        cost,
      })
      api.listPurchases(charId).then(setPurchases).catch(() => {})
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleSubmitPurchases = async () => {
    if (!charId || pendingPurchases.length === 0) return
    // Approve all pending purchases at once (GM) or just notify (player)
    if (isGm) {
      let failed = 0
      for (const p of pendingPurchases) {
        try {
          await api.approvePurchase(p.id)
        } catch {
          failed++
        }
      }
      api.listPurchases(charId).then(setPurchases).catch(() => {})
      if (failed > 0) {
        showToast(`${pendingPurchases.length - failed} 项已批准, ${failed} 项失败 ${failed} failed`, 'error')
      } else {
        showToast(`${pendingPurchases.length} 项已全部批准 All approved`, 'success')
      }
    } else {
      showToast(`${pendingPurchases.length} 项购买已提交审核 (${pendingTotal.toLocaleString()}) Submitted for review`, 'success')
    }
  }

  // GM: approve/reject purchases
  const handleApprovePurchase = async (pId: string) => {
    try {
      await api.approvePurchase(pId)
      if (charId) api.listPurchases(charId).then(setPurchases).catch(() => {})
    } catch (e: any) { setError(e.message) }
  }
  const handleRejectPurchase = async (pId: string) => {
    try {
      await api.rejectPurchase(pId)
      if (charId) api.listPurchases(charId).then(setPurchases).catch(() => {})
    } catch (e: any) { setError(e.message) }
  }

  // GM shop management
  const handleCreateShop = async () => {
    if (!roomId || !newShopName.trim()) return
    try {
      await api.createShop(roomId, newShopName.trim(), newShopDesc.trim() || undefined)
      setNewShopName('')
      setNewShopDesc('')
      setShowCreateShop(false)
      api.listShops(roomId).then(setShops).catch(() => {})
    } catch (e: any) { setError(e.message) }
  }

  const handleDeleteShop = async (shopId: string) => {
    try {
      await api.deleteShop(shopId)
      if (roomId) api.listShops(roomId).then(setShops).catch(() => {})
      if (selectedShop === shopId) { setSelectedShop(null); setShopItems([]) }
    } catch (e: any) { setError(e.message) }
  }

  const loadShopItems = async (shopId: string) => {
    setSelectedShop(shopId)
    try {
      const items = await api.get<any[]>(`/api/shops/${shopId}/items`)
      setShopItems(Array.isArray(items) ? items : [])
    } catch {
      setShopItems([])
    }
  }

  const handleToggleShop = async (shop: any) => {
    try {
      await api.updateShop(shop.id, { is_active: !shop.is_active })
      if (roomId) api.listShops(roomId).then(setShops).catch(() => {})
      showToast(shop.is_active ? '已关闭商店' : '已开启商店', 'success')
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const handleAddCustomItem = async () => {
    if (!selectedShop || !customName.trim()) return
    try {
      await api.addShopItem(selectedShop, {
        item_name: customName.trim(),
        item_category: 'custom',
        item_cost: parseInt(customCost) || 0,
        item_avail: customAvail.trim(),
        item_data: JSON.stringify({ description: customDesc.trim() }),
        is_custom: true,
      })
      setCustomName(''); setCustomCost(''); setCustomAvail(''); setCustomDesc('')
      setShowCustomItem(false)
      loadShopItems(selectedShop)
      showToast('自定义物品已添加', 'success')
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const handleSearchAddItem = async () => {
    if (!addItemSearch.trim()) return
    try {
      const res = await api.searchData(addItemCategory, addItemSearch)
      setAddItemResults(res.items)
    } catch (e: any) { setError(e.message) }
  }

  const handleAddItemToShop = async (item: Record<string, string>) => {
    if (!selectedShop) return
    try {
      await api.addShopItem(selectedShop, {
        item_name: item.name || 'Unknown',
        item_category: addItemCategory,
        item_cost: parseInt(item.cost || '0', 10),
        item_avail: item.avail || item.availability || '',
        item_data: JSON.stringify(item),
        is_custom: false,
      })
      loadShopItems(selectedShop)
    } catch (e: any) { setError(e.message) }
  }

  const handleSetMarketLevel = async () => {
    if (!mlCharId) return
    try {
      await api.setMarketLevel(mlCharId, mlLevel)
      if (mlCharId === charId) setMarketLevel(mlLevel)
    } catch (e: any) { setError(e.message) }
  }

  const pendingPurchases = purchases.filter(p => p.status === 'Pending')
  const pendingTotal = pendingPurchases.reduce((sum, p) => sum + (p.cost || 0), 0)

  // When using priced-items API, items are already server-filtered by shop type.
  // Fallback client-side filtering for when priced-items API is not used.
  const usesServerPricing = !!(roomId && charId)
  const legalItems = usesServerPricing ? dataItems : dataItems.filter(isLegalItem)
  const blackMarketItems = usesServerPricing ? dataItems : dataItems.filter(item => !isLegalItem(item) && getAvailLevel(item) <= (marketLevel >= 10 ? 999 : 4 + marketLevel * 2))

  // Group gear subcategories into major groups for display
  const GEAR_GROUPS: { label: string; categories: string[] }[] = [
    { label: '通讯 Comms', categories: ['Commlinks', 'Commlink Accessories', 'Commlink Apps', 'Communications and Countermeasures'] },
    { label: '电子 Electronics', categories: ['Electronics Accessories', 'Electronic Modification', 'Electronic Parts', 'Sensors', 'Sensor Functions', 'Sensor Housings'] },
    { label: '碟板 Cyberdecks', categories: ['Cyberdecks', 'Cyberdeck Modules', 'Hacking Programs', 'Common Programs', 'Software', 'Software Tweaks'] },
    { label: '自动软件 Autosofts', categories: ['Autosofts', 'Skillsofts', 'Booster Chips'] },
    { label: 'RCC', categories: ['Rigger Command Consoles'] },
    { label: '武器配件 Weapon Acc.', categories: ['Ammunition', 'Explosives'] },
    { label: '医疗 Medical', categories: ['Biotech'] },
    { label: '化学 Chemical', categories: ['Chemicals', 'Drugs', 'Drug Grades', 'Toxins'] },
    { label: '魔法 Magic', categories: ['Foci', 'Formulae', 'Magical Compounds', 'Magical Supplies', 'Magical Plants', 'Alchemical Preperations', 'Alchemical Tools'] },
    { label: '安防 Security', categories: ['Security Devices', 'Breaking and Entering Gear', 'RFID Tags'] },
    { label: '工具 Tools', categories: ['Tools', 'Tools of the Trade'] },
    { label: '视觉 Vision', categories: ['Vision Devices', 'Vision Enhancements'] },
    { label: '音频 Audio', categories: ['Audio Devices', 'Audio Enhancements'] },
    { label: '生存 Survival', categories: ['Survival Gear', 'Grapple Gun', 'Climbing Gear'] },
    { label: '伪装 Disguise', categories: ['Disguises', 'Appearance Modification', 'Tailored Perfume/Cologne'] },
    { label: '身份 ID', categories: ['ID/Credsticks', 'Currency'] },
    { label: '纳米 Nano', categories: ['Nanogear'] },
    { label: '日常 Daily', categories: ['Food', 'Housewares', 'Entertainment', 'Musical Instruments', 'Printing'] },
    { label: '矩阵配件 Matrix', categories: ['Matrix Accessories', 'Commlink/Cyberdeck Form Factors', 'PI-Tac', 'PI-Tac Programs'] },
    { label: '其他 Other', categories: ['Miscellany', 'Contracts/Upkeep', 'Services', 'Reporter Gear', 'Critter Gear', 'Animals', 'Metatype-Specific', 'Paydata', 'BTLs', 'Extraction Devices', 'Armor Enhancements', 'Tir Tairngire Beverages', 'Custom', 'Custom Cyberdeck Attributes', 'Cyberterminals'] },
  ]

  return (
    <Layout>
      <div className="max-w-5xl mx-auto pb-12" style={{ maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}>
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(`/rooms/${roomId}`)}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回房间
          </button>
          <h1 className="text-xl font-bold">{t('shop.title')}</h1>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--color-text-secondary)]">购买角色:</span>
            <select value={selectedCharId} onChange={e => setSelectedCharId(e.target.value)}
              className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)]">
              <option value="">选择角色...</option>
              {characters.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {!charId && (
            <span className="text-xs text-[var(--color-warning)]">请先选择角色</span>
          )}
        </div>

        {error && <p className="text-[var(--color-danger)] mb-3 text-sm">{error}</p>}

        {/* Tabs */}
        <div className="flex gap-1 mb-4">
          {([
            { key: 'legal' as const, label: t('shop.legal') },
            { key: 'blackmarket' as const, label: t('shop.blackmarket') },
            { key: 'gmshops' as const, label: t('shop.gmshops') },
          ]).map(item => (
            <button key={item.key} onClick={() => setTab(item.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                tab === item.key
                  ? 'bg-[var(--color-accent)] text-black'
                  : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}>
              {item.label}
            </button>
          ))}
        </div>

        {/* CPI Indicator Bar */}
        {(tab === 'legal' || tab === 'blackmarket') && gameMonth && (
          <div className={`mb-3 px-4 py-2 rounded-lg border flex items-center justify-between text-sm ${
            currentCpi < 1.0
              ? 'bg-[var(--color-success)]/10 border-[var(--color-success)]/30'
              : currentCpi <= 1.10
              ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30'
              : 'bg-[var(--color-danger)]/10 border-[var(--color-danger)]/30'
          }`}>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--color-text-secondary)]">{gameMonth}</span>
              <span className="font-mono font-bold">
                {t('shop.cpi')}: <span className={
                  currentCpi < 1.0 ? 'text-[var(--color-success)]'
                  : currentCpi <= 1.10 ? 'text-[var(--color-warning)]'
                  : 'text-[var(--color-danger)]'
                }>{(currentCpi * 100).toFixed(1)}%</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {currentCpi > 1.10 && <span className="text-xs text-[var(--color-danger)]">{t('shop.inflation')}</span>}
              {currentCpi < 0.98 && <span className="text-xs text-[var(--color-success)]">{t('shop.deflation')}</span>}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main content area - 2 cols */}
          <div className="lg:col-span-2">

            {/* LEGAL TAB */}
            {tab === 'legal' && (
              <div>
                {/* Category sub-tabs */}
                <div className="flex flex-wrap gap-1 mb-3">
                  {DATA_CATEGORIES.map(cat => (
                    <button key={cat.key} onClick={() => { setDataCategory(cat.key); setSelectedSubcategory('') }}
                      className={`px-3 py-1 rounded text-xs transition ${
                        dataCategory === cat.key
                          ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] border border-[var(--color-accent)]'
                          : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] border border-transparent hover:border-[var(--color-border)]'
                      }`}>
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Gear subcategory selector */}
                {dataCategory === 'gear' && gearSubcategories.length > 0 && (
                  <div className="mb-3">
                    <div className="flex flex-wrap gap-1">
                      {/* No "All" button — must pick a subcategory */}
                      {GEAR_GROUPS.map(group => {
                        const count = gearSubcategories
                          .filter(c => group.categories.includes(c.name))
                          .reduce((s, c) => s + c.count, 0)
                        if (count === 0) return null
                        const isActive = group.categories.includes(selectedSubcategory)
                        return (
                          <div key={group.label} className="relative group">
                            <button
                              className={`px-2 py-0.5 rounded text-xs transition ${
                                isActive
                                  ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] border border-[var(--color-accent)]'
                                  : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] border border-transparent hover:border-[var(--color-border)]'
                              }`}>
                              {group.label} ({count})
                            </button>
                            {/* Dropdown for sub-subcategories */}
                            <div className="absolute z-20 left-0 top-full mt-0.5 hidden group-hover:block bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg shadow-lg min-w-[200px] py-1 max-h-60 overflow-y-auto">
                              {group.categories.map(cat => {
                                const catInfo = gearSubcategories.find(c => c.name === cat)
                                if (!catInfo) return null
                                return (
                                  <button key={cat} onClick={() => setSelectedSubcategory(cat)}
                                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[var(--color-bg-tertiary)] transition ${
                                      selectedSubcategory === cat ? 'text-[var(--color-accent)] font-bold' : 'text-[var(--color-text-secondary)]'
                                    }`}>
                                    {cat} ({catInfo.count})
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    {selectedSubcategory && (
                      <div className="mt-1 flex items-center gap-1">
                        <span className="text-xs text-[var(--color-accent)]">{selectedSubcategory}</span>
                        <button onClick={() => setSelectedSubcategory('')} className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)]">&times; 清除</button>
                      </div>
                    )}
                  </div>
                )}

                {/* Search */}
                <div className="flex gap-2 mb-3">
                  <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && searchData()}
                    placeholder="搜索 Search..."
                    className="flex-1 px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                  <button onClick={searchData}
                    className="px-3 py-1.5 bg-[var(--color-accent)] text-black font-bold rounded text-sm hover:opacity-90">
                    搜索
                  </button>
                </div>

                {/* Items list */}
                {dataCategory === 'gear' && !selectedSubcategory && !searchQ ? (
                  <div className="text-center py-8">
                    <p className="text-[var(--color-text-muted)]">请先选择装备分类 Please select a gear subcategory above</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">或使用搜索 Or use the search bar</p>
                  </div>
                ) : dataLoading ? (
                  <p className="text-[var(--color-text-muted)] text-center py-4">Loading...</p>
                ) : (
                  <div className="space-y-1">
                    {legalItems.map((item, i) => (
                      <ItemRow key={i} item={item} dataCategory={dataCategory} onBuy={handleBuy} shopType="legal" accentColor="accent" />
                    ))}
                    {legalItems.length === 0 && (
                      <p className="text-center text-[var(--color-text-muted)] py-4">无合法物品 No legal items found</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* BLACK MARKET TAB */}
            {tab === 'blackmarket' && (
              <div>
                <div className="mb-3 p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                  <span className="text-sm text-[var(--color-text-secondary)]">{t('shop.level')}: </span>
                  <span className="font-mono font-bold text-[var(--color-accent)]">{marketLevel}</span>
                </div>

                {marketLevel === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-lg text-[var(--color-text-muted)]">{t('shop.noaccess')}</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-2">黑市等级为0，请联系GM获取黑市访问权 Market level is 0</p>
                  </div>
                ) : (
                  <div>
                    {/* Category sub-tabs */}
                    <div className="flex flex-wrap gap-1 mb-3">
                      {DATA_CATEGORIES.map(cat => (
                        <button key={cat.key} onClick={() => { setDataCategory(cat.key); setSelectedSubcategory('') }}
                          className={`px-3 py-1 rounded text-xs transition ${
                            dataCategory === cat.key
                              ? 'bg-[var(--color-danger)]/20 text-[var(--color-danger)] border border-[var(--color-danger)]'
                              : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] border border-transparent hover:border-[var(--color-border)]'
                          }`}>
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {/* Gear subcategory selector (black market: no counts since they'd be misleading) */}
                    {dataCategory === 'gear' && gearSubcategories.length > 0 && (
                      <div className="mb-3">
                        <div className="flex flex-wrap gap-1">
                          {GEAR_GROUPS.map(group => {
                            const hasCategories = gearSubcategories.some(c => group.categories.includes(c.name))
                            if (!hasCategories) return null
                            const isActive = group.categories.includes(selectedSubcategory)
                            return (
                              <div key={group.label} className="relative group">
                                <button className={`px-2 py-0.5 rounded text-xs transition ${
                                  isActive
                                    ? 'bg-[var(--color-danger)]/20 text-[var(--color-danger)] border border-[var(--color-danger)]'
                                    : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] border border-transparent hover:border-[var(--color-border)]'
                                }`}>
                                  {group.label}
                                </button>
                                <div className="absolute z-20 left-0 top-full mt-0.5 hidden group-hover:block bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg shadow-lg min-w-[200px] py-1 max-h-60 overflow-y-auto">
                                  {group.categories.map(cat => {
                                    const catInfo = gearSubcategories.find(c => c.name === cat)
                                    if (!catInfo) return null
                                    return (
                                      <button key={cat} onClick={() => setSelectedSubcategory(cat)}
                                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[var(--color-bg-tertiary)] transition ${
                                          selectedSubcategory === cat ? 'text-[var(--color-danger)] font-bold' : 'text-[var(--color-text-secondary)]'
                                        }`}>
                                        {cat}
                                      </button>
                                    )
                                  })}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                        {selectedSubcategory && (
                          <div className="mt-1 flex items-center gap-1">
                            <span className="text-xs text-[var(--color-danger)]">{selectedSubcategory}</span>
                            <button onClick={() => setSelectedSubcategory('')} className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)]">&times;</button>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2 mb-3">
                      <input value={searchQ} onChange={e => setSearchQ(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && searchData()}
                        placeholder="搜索黑市物品 Search..."
                        className="flex-1 px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                      <button onClick={searchData}
                        className="px-3 py-1.5 bg-[var(--color-danger)] text-white font-bold rounded text-sm hover:opacity-90">
                        搜索
                      </button>
                    </div>

                    <div className="space-y-1">
                      {blackMarketItems.map((item, i) => (
                        <ItemRow key={i} item={item} dataCategory={dataCategory} onBuy={handleBuy} shopType="blackmarket" accentColor="danger" />
                      ))}
                      {blackMarketItems.length === 0 && (
                        <p className="text-center text-[var(--color-text-muted)] py-4">无可用黑市物品 No black market items at your level</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* GM SHOPS TAB */}
            {tab === 'gmshops' && (
              <div>
                {/* GM: Create shop */}
                {isGm && (
                  <div className="mb-3">
                    {showCreateShop ? (
                      <div className="p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                        <h3 className="text-sm font-bold text-[var(--color-accent-purple)] mb-2">创建商店 Create Shop</h3>
                        <div className="space-y-2 mb-2">
                          <input value={newShopName} onChange={e => setNewShopName(e.target.value)} placeholder="商店名称 Shop name"
                            className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                          <input value={newShopDesc} onChange={e => setNewShopDesc(e.target.value)} placeholder="描述 Description (optional)"
                            className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                        </div>
                        <div className="flex gap-2">
                          <button onClick={handleCreateShop}
                            className="px-3 py-1.5 bg-[var(--color-accent-purple)] text-white font-bold rounded text-sm hover:opacity-90">创建</button>
                          <button onClick={() => setShowCreateShop(false)}
                            className="px-3 py-1.5 border border-[var(--color-border)] rounded text-sm hover:bg-[var(--color-bg-tertiary)]">取消</button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => setShowCreateShop(true)}
                        className="px-4 py-2 bg-[var(--color-accent-purple)] text-white font-bold rounded-lg hover:opacity-90 text-sm">
                        + 创建商店 Create Shop
                      </button>
                    )}
                  </div>
                )}

                {/* Shop list */}
                <div className="space-y-2 mb-4">
                  {shops.map(shop => (
                    <div key={shop.id}
                      onClick={() => loadShopItems(shop.id)}
                      className={`p-3 bg-[var(--color-bg-card)] rounded-lg border cursor-pointer transition ${
                        selectedShop === shop.id
                          ? 'border-[var(--color-accent-purple)]'
                          : 'border-[var(--color-border)] hover:border-[var(--color-accent-dim)]'
                      }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-medium">{shop.name}</h4>
                          {shop.description && <p className="text-xs text-[var(--color-text-muted)]">{shop.description}</p>}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2 py-0.5 rounded ${shop.is_active ? 'bg-[var(--color-success)]/20 text-[var(--color-success)]' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)]'}`}>
                            {shop.is_active ? '营业中' : '关闭'}
                          </span>
                          {isGm && (
                            <div className="flex gap-1">
                              <button onClick={(e) => { e.stopPropagation(); handleToggleShop(shop) }}
                                className={`px-2 py-1 text-xs rounded ${shop.is_active ? 'border border-[var(--color-warning)]/30 text-[var(--color-warning)] hover:bg-[var(--color-warning)]/10' : 'border border-[var(--color-success)]/30 text-[var(--color-success)] hover:bg-[var(--color-success)]/10'}`}>
                                {shop.is_active ? '关闭' : '开启'}
                              </button>
                              <button onClick={(e) => { e.stopPropagation(); handleDeleteShop(shop.id) }}
                                className="px-2 py-1 text-xs border border-[var(--color-danger)]/30 text-[var(--color-danger)] rounded hover:bg-[var(--color-danger)]/10">
                                删除
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {shops.length === 0 && (
                    <p className="text-center text-[var(--color-text-muted)] py-4">暂无GM商店 No GM shops</p>
                  )}
                </div>

                {/* Selected shop items */}
                {selectedShop && (
                  <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                    <h3 className="text-sm font-bold text-[var(--color-accent-purple)] mb-3">商品列表 Shop Items</h3>

                    {/* GM: Add item to shop */}
                    {isGm && (
                      <div className="mb-3 p-3 bg-[var(--color-bg-tertiary)] rounded border border-[var(--color-border)]">
                        <div className="flex gap-2 mb-2">
                          <select value={addItemCategory} onChange={e => setAddItemCategory(e.target.value)}
                            className="px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                            {DATA_CATEGORIES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                          </select>
                          <input value={addItemSearch} onChange={e => setAddItemSearch(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleSearchAddItem()}
                            placeholder="搜索物品添加到商店..."
                            className="flex-1 px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                          <button onClick={handleSearchAddItem}
                            className="px-2 py-1 bg-[var(--color-accent)] text-black text-xs font-bold rounded hover:opacity-80">搜索</button>
                        </div>
                        {addItemResults.length > 0 && (
                          <div className="max-h-32 overflow-y-auto space-y-0.5">
                            {addItemResults.map((item, i) => (
                              <div key={i} className="flex justify-between items-center text-xs p-1 hover:bg-[var(--color-bg-primary)] rounded">
                                <span>{getZh(addItemCategory, item.name) !== item.name ? `${getZh(addItemCategory, item.name)} (${item.name})` : item.name}</span>
                                <button onClick={() => handleAddItemToShop(item)}
                                  className="px-1.5 py-0.5 bg-[var(--color-accent-purple)] text-white rounded hover:opacity-80">+添加</button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* GM: Create custom item */}
                    {isGm && (
                      <div className="mb-3 p-3 bg-[var(--color-bg-tertiary)] rounded border border-[var(--color-border)]">
                        {showCustomItem ? (
                          <div className="space-y-2">
                            <p className="text-xs font-bold text-[var(--color-accent-purple)]">创建自定义物品</p>
                            <input value={customName} onChange={e => setCustomName(e.target.value)} placeholder="物品名称 *"
                              className="w-full px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                            <div className="flex gap-2">
                              <input value={customCost} onChange={e => setCustomCost(e.target.value)} placeholder="价格 (¥)" type="number"
                                className="flex-1 px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                              <input value={customAvail} onChange={e => setCustomAvail(e.target.value)} placeholder="可用度 (如 8R)"
                                className="flex-1 px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                            </div>
                            <textarea value={customDesc} onChange={e => setCustomDesc(e.target.value)} placeholder="描述 (可选)" rows={2}
                              className="w-full px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none" />
                            <div className="flex gap-2">
                              <button onClick={handleAddCustomItem} disabled={!customName.trim()}
                                className="px-3 py-1 bg-[var(--color-accent-purple)] text-white text-xs font-bold rounded hover:opacity-90 disabled:opacity-40">添加</button>
                              <button onClick={() => setShowCustomItem(false)}
                                className="px-3 py-1 border border-[var(--color-border)] text-xs rounded hover:bg-[var(--color-bg-primary)]">取消</button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setShowCustomItem(true)}
                            className="text-xs text-[var(--color-accent-purple)] hover:underline">+ 创建自定义物品</button>
                        )}
                      </div>
                    )}

                    <div className="space-y-1">
                      {shopItems.map((item: any) => (
                        <div key={item.id || item.item_name} className="flex items-center justify-between p-2 bg-[var(--color-bg-secondary)] rounded">
                          <div className="flex-1 min-w-0">
                            <span className="text-sm">{item.item_name || item.name}</span>
                            {item.is_custom && <span className="ml-1 text-[10px] px-1 py-0.5 bg-[var(--color-accent-purple)]/20 text-[var(--color-accent-purple)] rounded">自定义</span>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-mono text-[var(--color-warning)]">{(item.item_cost || 0).toLocaleString()}¥</span>
                            <button onClick={() => handleBuy({ ...item, name: item.item_name, cost: String(item.item_cost) }, 'gmshop')}
                              className="px-2 py-1 text-xs bg-[var(--color-accent-purple)] text-white font-bold rounded hover:opacity-80">
                              {t('shop.buy')}
                            </button>
                            {isGm && (
                              <button onClick={async () => { await api.removeShopItem(item.id); if (selectedShop) loadShopItems(selectedShop) }}
                                className="px-1.5 py-1 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 rounded">✕</button>
                            )}
                          </div>
                        </div>
                      ))}
                      {shopItems.length === 0 && (
                        <p className="text-xs text-[var(--color-text-muted)] text-center py-2">商店暂无商品</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right sidebar: Cart + GM controls */}
          <div className="space-y-4">
            {/* Purchase cart */}
            <div className="p-3 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
              <h3 className="text-xs font-bold text-[var(--color-accent)] uppercase mb-2">{t('shop.cart')}</h3>
              {pendingPurchases.length > 0 ? (
                <div className="space-y-1 max-h-60 overflow-y-auto mb-2">
                  {pendingPurchases.map(p => (
                    <div key={p.id} className="flex justify-between text-xs p-1 border-b border-[var(--color-border)]/30">
                      <span className="truncate flex-1">
                        {p.shop_type === 'blackmarket' && (
                          <span className="text-[var(--color-danger)] mr-0.5" title={t('shop.blackmarket')}>[BM]</span>
                        )}
                        {p.item_name}
                      </span>
                      <div className="flex items-center gap-2 ml-1">
                        <span className="font-mono">{p.cost?.toLocaleString()}</span>
                        {isGm && (
                          <div className="flex gap-0.5">
                            <button onClick={() => handleApprovePurchase(p.id)}
                              className="px-1 text-[var(--color-success)] hover:opacity-70" title="Approve">V</button>
                            <button onClick={() => handleRejectPurchase(p.id)}
                              className="px-1 text-[var(--color-danger)] hover:opacity-70" title="Reject">X</button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)] py-2">空 Empty</p>
              )}

              <div className="flex justify-between text-sm font-bold border-t border-[var(--color-border)] pt-2 mt-1">
                <span>合计 Total</span>
                <span className="font-mono">{pendingTotal.toLocaleString()}</span>
              </div>

              {pendingPurchases.length > 0 && (
                <button onClick={handleSubmitPurchases}
                  className="w-full mt-2 px-3 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg text-sm hover:opacity-90">
                  {isGm ? `全部批准 Approve All (${pendingPurchases.length})` : `${t('shop.submit')} (${pendingPurchases.length})`}
                </button>
              )}
            </div>

            {/* Purchase history */}
            {purchases.filter(p => p.status !== 'Pending').length > 0 && (
              <div className="p-3 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
                <h3 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase mb-2">购买记录 History</h3>
                <div className="space-y-0.5 max-h-40 overflow-y-auto">
                  {purchases.filter(p => p.status !== 'Pending').map(p => (
                    <div key={p.id} className="flex justify-between text-xs">
                      <span className="truncate flex-1">
                        {p.shop_type === 'blackmarket' && (
                          <span className="text-[var(--color-danger)] mr-1" title={t('shop.blackmarket')}>[BM]</span>
                        )}
                        {p.item_name}
                      </span>
                      <span className={`font-mono ml-1 ${p.status === 'Approved' ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                        {p.status === 'Approved' ? 'OK' : 'REJ'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GM: Set market level */}
            {isGm && characters.length > 0 && (
              <div className="p-3 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
                <h3 className="text-xs font-bold text-[var(--color-warning)] uppercase mb-2">设置黑市等级 Set Market Level</h3>
                <select value={mlCharId} onChange={e => setMlCharId(e.target.value)}
                  className="w-full px-2 py-1 mb-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                  <option value="">选择角色...</option>
                  {characters.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <div className="flex gap-1 mb-1.5">
                  <input type="number" min={0} max={10} value={mlLevel} onChange={e => setMlLevel(+e.target.value)}
                    className="w-16 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)]" />
                  <button onClick={handleSetMarketLevel}
                    className="flex-1 px-2 py-1 bg-[var(--color-warning)] text-black text-xs font-bold rounded hover:opacity-80">
                    设置
                  </button>
                </div>
              </div>
            )}

            {/* GM: Price Override Control */}
            {isGm && roomId && (
              <div className="p-3 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
                <button onClick={() => setShowPriceControl(!showPriceControl)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[var(--color-accent)] uppercase mb-1">
                  <span>{t('shop.priceControl')}</span>
                  <span>{showPriceControl ? '-' : '+'}</span>
                </button>
                {showPriceControl && (
                  <div className="space-y-2 mt-2">
                    {/* Create override form */}
                    <div className="space-y-1.5">
                      <div className="flex gap-1">
                        <div className="flex-1">
                          <label className="text-xs text-[var(--color-text-muted)]">{t('shop.overrideMonth')}</label>
                          <input value={overrideMonth} onChange={e => setOverrideMonth(e.target.value)}
                            placeholder="2077-03"
                            className="w-full px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <div className="flex-1">
                          <label className="text-xs text-[var(--color-text-muted)]">{t('shop.overrideCpiMin')}</label>
                          <input type="number" min={0.5} max={2.0} step={0.05} value={overrideCpiMin}
                            onChange={e => setOverrideCpiMin(parseFloat(e.target.value) || 0.95)}
                            className="w-full px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                        </div>
                        <div className="flex-1">
                          <label className="text-xs text-[var(--color-text-muted)]">{t('shop.overrideCpiMax')}</label>
                          <input type="number" min={0.5} max={2.0} step={0.05} value={overrideCpiMax}
                            onChange={e => setOverrideCpiMax(parseFloat(e.target.value) || 1.15)}
                            className="w-full px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs text-[var(--color-text-muted)]">{t('shop.overrideLabel')}</label>
                        <input value={overrideLabel} onChange={e => setOverrideLabel(e.target.value)}
                          placeholder={`${t('shop.inflation')} / ${t('shop.deflation')}`}
                          className="w-full px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                      </div>
                      <button onClick={async () => {
                        if (!roomId) return
                        try {
                          await api.createPriceOverride(roomId, {
                            game_month: overrideMonth,
                            cpi_min: overrideCpiMin,
                            cpi_max: overrideCpiMax,
                            label: overrideLabel || undefined,
                          })
                          api.listPriceOverrides(roomId).then(setPriceOverrides).catch(() => {})
                          setOverrideLabel('')
                          showToast('CPI override saved', 'success')
                        } catch (e: any) { setError(e.message) }
                      }}
                        className="w-full px-2 py-1.5 bg-[var(--color-accent)] text-black text-xs font-bold rounded hover:opacity-80">
                        Save
                      </button>
                    </div>

                    {/* Existing overrides */}
                    {priceOverrides.length > 0 && (
                      <div className="mt-2 border-t border-[var(--color-border)] pt-2">
                        <p className="text-xs text-[var(--color-text-muted)] mb-1">Overrides:</p>
                        <div className="space-y-0.5 max-h-32 overflow-y-auto">
                          {priceOverrides.map((po: any) => (
                            <div key={po.id} className="flex items-center justify-between text-xs bg-[var(--color-bg-tertiary)] px-2 py-1 rounded">
                              <div>
                                <span className="font-mono">{po.game_month}</span>
                                <span className="text-[var(--color-text-muted)] ml-1">{po.cpi_min.toFixed(2)}-{po.cpi_max.toFixed(2)}</span>
                                {po.label && <span className="text-[var(--color-accent)] ml-1">{po.label}</span>}
                              </div>
                              <button onClick={async () => {
                                try {
                                  await api.deletePriceOverride(po.id)
                                  if (roomId) api.listPriceOverrides(roomId).then(setPriceOverrides).catch(() => {})
                                } catch (e: any) { setError(e.message) }
                              }}
                                className="text-[var(--color-danger)] hover:opacity-70 px-1">X</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* GM: Grant shop access */}
            {isGm && selectedShop && characters.length > 0 && (
              <div className="p-3 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
                <h3 className="text-xs font-bold text-[var(--color-accent-purple)] uppercase mb-2">商店访问权 Shop Access</h3>
                {characters.map((c: any) => (
                  <div key={c.id} className="flex justify-between items-center text-xs py-1">
                    <span>{c.name}</span>
                    <div className="flex gap-1">
                      <button onClick={() => api.grantShopAccess(selectedShop!, c.id).catch(() => {})}
                        className="px-1.5 py-0.5 bg-[var(--color-success)] text-black rounded hover:opacity-80">+</button>
                      <button onClick={() => api.revokeShopAccess(selectedShop!, c.id).catch(() => {})}
                        className="px-1.5 py-0.5 bg-[var(--color-danger)] text-white rounded hover:opacity-80">-</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  )
}
