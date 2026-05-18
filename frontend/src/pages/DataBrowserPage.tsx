import { useEffect, useState, useCallback, useRef } from 'react'
import { api } from '../api/client'
import { getZh, getDesc } from '../i18n-game'
import { useAuthStore } from '../stores/authStore'
import { showToast } from '../components/CyberToast'
import Layout from '../components/Layout'

const TABLES = [
  { key: 'weapons', label: '武器' },
  { key: 'armor', label: '护甲' },
  { key: 'cyberware', label: '义体' },
  { key: 'bioware', label: '生体' },
  { key: 'gear', label: '装备' },
  { key: 'vehicles', label: '载具' },
  { key: 'spells', label: '法术' },
  { key: 'qualities', label: '优劣势' },
  { key: 'adept_powers', label: '武道力量' },
  { key: 'complex_forms', label: '复合程式' },
  { key: 'skills', label: '技能' },
  { key: 'metatypes', label: '种族' },
  { key: 'traditions', label: '传统' },
]

const TABLE_COLUMNS: Record<string, string[]> = {
  weapons: ['name', 'damage', 'ap', 'accuracy', 'avail', 'cost', 'category'],
  armor: ['name', 'armor', 'avail', 'cost', 'category'],
  cyberware: ['name', 'ess', 'avail', 'cost', 'category'],
  bioware: ['name', 'ess', 'avail', 'cost', 'category'],
  gear: ['name', 'avail', 'cost', 'category'],
  vehicles: ['name', 'handling', 'speed', 'armor', 'body', 'avail', 'cost', 'category'],
  spells: ['name', 'category', 'spell_type', 'range', 'damage', 'duration', 'drain'],
  qualities: ['name', 'karma', 'category'],
  adept_powers: ['name', 'points'],
  complex_forms: ['name', 'target', 'duration', 'fade'],
  skills: ['name', 'attribute', 'category', 'skillgroup'],
  metatypes: ['name', 'bodmin', 'bodmax', 'agimin', 'agimax', 'reamin', 'reamax', 'strmin', 'strmax', 'karma'],
  traditions: ['name', 'drain', 'spiritcombat', 'spiritdetection', 'spirithealth', 'spiritillusion', 'spiritmanipulation'],
}

const COL_LABELS: Record<string, string> = {
  name: '名称', damage: '伤害', ap: 'AP', accuracy: '精度', avail: '可用度',
  cost: '价格', category: '分类', armor: '护甲', ess: '精粹', handling: '操控',
  speed: '速度', body: '车身', karma: '业力', points: '点数', spell_type: '类型',
  range: '范围', duration: '持续', drain: '耗竭', fade: '衰退', target: '目标',
  attribute: '属性', skillgroup: '技能组',
  bodmin: '体min', bodmax: '体max', agimin: '敏min', agimax: '敏max',
  reamin: '反min', reamax: '反max', strmin: '力min', strmax: '力max',
}

/** Fetch ALL items — searchData now auto-paginates internally */
function fetchAll(table: string, category?: string, q?: string): Promise<{ items: any[], total: number }> {
  return api.searchData(table, q, category)
}

export default function DataBrowserPage() {
  const isGm = useAuthStore(s => s.isGmOrAbove)()
  const isAdmin = useAuthStore(s => s.isAdmin)()
  const [table, setTable] = useState('weapons')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingItem, setEditingItem] = useState<any | null>(null)
  const [editFields, setEditFields] = useState<Record<string, string>>({})
  const [showCreate, setShowCreate] = useState(false)
  const [createFields, setCreateFields] = useState<Record<string, string>>({})
  const loadIdRef = useRef(0) // prevent stale responses

  const [categories, setCategories] = useState<{ name: string; count: number }[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [gearSubs, setGearSubs] = useState<{ name: string; count: number }[]>([])
  const [selectedGearSub, setSelectedGearSub] = useState('')

  const [shops, setShops] = useState<any[]>([])
  const [targetShop, setTargetShop] = useState('')

  // Core data loading function
  const loadData = useCallback(async (tbl: string, cat?: string, q?: string) => {
    const id = ++loadIdRef.current
    setLoading(true)
    setExpandedId(null)
    try {
      const res = await fetchAll(tbl, cat, q)
      if (loadIdRef.current !== id) return // stale
      setItems(res.items)
      setTotal(res.total)
    } catch {
      if (loadIdRef.current === id) { setItems([]); setTotal(0) }
    }
    if (loadIdRef.current === id) setLoading(false)
  }, [])

  // On table change: reset, load categories, auto-load data (except gear needs subcategory)
  useEffect(() => {
    setSelectedCategory('')
    setSelectedGearSub('')
    setSearch('')
    setEditingItem(null)
    setShowCreate(false)
    api.listCategories(table).then(r => setCategories(r.categories || [])).catch(() => setCategories([]))
    if (table === 'gear') {
      setItems([]); setTotal(0)
      api.listCategories('gear').then(r => setGearSubs(r.categories || [])).catch(() => setGearSubs([]))
    } else {
      loadData(table)
    }
  }, [table, loadData])

  // On category change: reload
  useEffect(() => {
    if (table === 'gear') {
      if (selectedGearSub) loadData('gear', selectedGearSub)
    } else if (selectedCategory) {
      loadData(table, selectedCategory)
    }
    // "全部" (empty category) for non-gear triggers a full reload — handled by clicking the button
  }, [selectedCategory, selectedGearSub, table, loadData])

  // Load shops
  useEffect(() => {
    const roomId = localStorage.getItem('lastRoomId')
    if (roomId) api.listShops(roomId).then(setShops).catch(() => {})
  }, [])

  const doSearch = () => {
    const cat = table === 'gear' ? selectedGearSub : selectedCategory
    loadData(table, cat || undefined, search || undefined)
  }

  const handleSelectAll = () => {
    setSelectedCategory('')
    setSelectedGearSub('')
    if (table !== 'gear') loadData(table)
    else { setItems([]); setTotal(0) }
  }

  const columns = TABLE_COLUMNS[table] || ['name', 'category', 'avail', 'cost']

  const handleAddToShop = async (item: any) => {
    if (!targetShop) { showToast('请先选择目标商店', 'error'); return }
    try {
      await api.addShopItem(targetShop, {
        item_name: item.name || 'Unknown', item_category: table,
        item_cost: parseInt(item.cost || '0', 10),
        item_avail: item.avail || '', item_data: JSON.stringify(item), is_custom: false,
      })
      showToast(`已添加 ${getZh(table, item.name)}`, 'success')
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const handleEdit = (item: any) => {
    setEditingItem(item)
    const fields: Record<string, string> = {}
    for (const [k, v] of Object.entries(item)) { if (k !== 'id') fields[k] = String(v ?? '') }
    setEditFields(fields)
  }

  const handleSaveEdit = async () => {
    if (!editingItem?.id) return
    try {
      await api.updateGameItem(table, editingItem.id, editFields)
      showToast('已保存', 'success')
      setEditingItem(null)
      // Update locally
      setItems(prev => prev.map(it => it.id === editingItem.id ? { ...it, ...editFields } : it))
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const handleDelete = async (item: any) => {
    if (!item.id) return
    try {
      await api.deleteGameItem(table, item.id)
      showToast(`已删除 ${item.name}`, 'success')
      setItems(prev => prev.filter(i => i.id !== item.id))
      setTotal(prev => prev - 1)
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const handleCreate = async () => {
    if (!createFields.name?.trim()) { showToast('名称不能为空', 'error'); return }
    try {
      await api.createGameItem(table, createFields)
      showToast(`已添加 ${createFields.name}`, 'success')
      setShowCreate(false); setCreateFields({})
      const cat = table === 'gear' ? selectedGearSub : selectedCategory
      loadData(table, cat || undefined)
    } catch (e: any) { showToast(e.message, 'error') }
  }

  const fmt = (name: string) => {
    const zh = getZh(table, name)
    return zh !== name ? `${zh} (${name})` : name
  }

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4" style={{ maxHeight: 'calc(100vh - 100px)', overflowY: 'auto', paddingBottom: '4rem' }}>
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">游戏数据浏览器</h1>
          {isGm && shops.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--color-text-muted)]">添加到:</span>
              <select value={targetShop} onChange={e => setTargetShop(e.target.value)}
                className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                <option value="">选择商店...</option>
                {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
        </div>

        {/* Table tabs */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {TABLES.map(t => (
            <button key={t.key} onClick={() => setTable(t.key)}
              className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                table === t.key
                  ? 'bg-[var(--color-accent)] text-black border-[var(--color-accent)] font-bold'
                  : 'border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-accent-dim)] hover:text-[var(--color-text-primary)]'
              }`}>{t.label}</button>
          ))}
        </div>

        {/* Categories — non-gear tables with categories */}
        {categories.length > 0 && table !== 'gear' && (
          <div className="flex flex-wrap gap-1 mb-3">
            <button onClick={handleSelectAll}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors ${!selectedCategory ? 'bg-[var(--color-accent)] text-black font-bold' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}>
              全部 ({categories.reduce((s, c) => s + c.count, 0)})
            </button>
            {categories.map(c => (
              <button key={c.name} onClick={() => setSelectedCategory(c.name)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${selectedCategory === c.name ? 'bg-[var(--color-accent)] text-black font-bold' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}>
                {c.name} ({c.count})
              </button>
            ))}
          </div>
        )}

        {/* Gear subcategories */}
        {table === 'gear' && gearSubs.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {gearSubs.map(c => (
              <button key={c.name} onClick={() => setSelectedGearSub(c.name)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${selectedGearSub === c.name ? 'bg-[var(--color-accent)] text-black font-bold' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'}`}>
                {c.name} ({c.count})
              </button>
            ))}
          </div>
        )}

        {/* Search bar */}
        <div className="flex gap-2 mb-4">
          <input value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && doSearch()}
            placeholder="搜索名称（中英文均可）..."
            className="flex-1 px-4 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
          <button onClick={doSearch} disabled={loading}
            className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 disabled:opacity-50 text-sm">
            {loading ? '加载中...' : '搜索'}
          </button>
          {isAdmin && (
            <button onClick={() => { setShowCreate(true); setCreateFields({ name: '' }) }}
              className="px-4 py-2 bg-[var(--color-success)] text-white font-bold rounded-lg hover:opacity-90 text-sm">
              + 新建
            </button>
          )}
        </div>

        {/* Edit Modal */}
        {editingItem && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-warning)]/50">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-[var(--color-warning)]">编辑: {editingItem.name}</h3>
              <button onClick={() => setEditingItem(null)} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {Object.entries(editFields).map(([key, val]) => (
                <div key={key} className="flex flex-col">
                  <label className="text-[10px] text-[var(--color-text-muted)] mb-0.5">{COL_LABELS[key] || key}</label>
                  <input value={val} onChange={e => setEditFields(prev => ({ ...prev, [key]: e.target.value }))}
                    className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-warning)] focus:outline-none" />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveEdit} className="px-3 py-1.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded hover:opacity-90">保存</button>
              <button onClick={() => setEditingItem(null)} className="px-3 py-1.5 border border-[var(--color-border)] text-xs rounded hover:bg-[var(--color-bg-tertiary)]">取消</button>
            </div>
          </div>
        )}

        {/* Create Form */}
        {showCreate && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-success)]/50">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-sm font-bold text-[var(--color-success)]">新建条目 ({TABLES.find(t => t.key === table)?.label})</h3>
              <button onClick={() => setShowCreate(false)} className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {['name', ...columns.filter(c => c !== 'name')].map(col => (
                <div key={col} className="flex flex-col">
                  <label className="text-[10px] text-[var(--color-text-muted)] mb-0.5">{COL_LABELS[col] || col}{col === 'name' ? ' *' : ''}</label>
                  <input value={createFields[col] || ''} onChange={e => setCreateFields(prev => ({ ...prev, [col]: e.target.value }))}
                    className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] focus:border-[var(--color-success)] focus:outline-none" />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={handleCreate} className="px-3 py-1.5 bg-[var(--color-success)] text-white text-xs font-bold rounded hover:opacity-90">创建</button>
              <button onClick={() => setShowCreate(false)} className="px-3 py-1.5 border border-[var(--color-border)] text-xs rounded hover:bg-[var(--color-bg-tertiary)]">取消</button>
            </div>
          </div>
        )}

        {/* Results info */}
        {total > 0 && (
          <p className="text-xs text-[var(--color-text-muted)] mb-2">
            共 {total} 条{items.length < total ? ` (已加载 ${items.length})` : ''}{loading ? ' — 加载中...' : ''}
          </p>
        )}

        {/* Data table */}
        {items.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[var(--color-bg-tertiary)]">
                  {columns.map(col => (
                    <th key={col} className="text-left px-3 py-2 text-xs text-[var(--color-text-secondary)] font-medium border-b border-[var(--color-border)]">
                      {COL_LABELS[col] || col}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-xs text-[var(--color-text-secondary)] font-medium border-b border-[var(--color-border)] w-24">操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => {
                  const desc = getDesc(table, item.name)
                  const isExpanded = expandedId === (item.id || String(i))
                  return (
                    <>
                      <tr key={item.id || i} className="border-b border-[var(--color-border)]/20 hover:bg-[var(--color-bg-tertiary)]/50">
                        {columns.map(col => (
                          <td key={col} className="px-3 py-1.5 text-xs max-w-60 truncate">
                            {col === 'name' ? (
                              <span className="font-medium text-[var(--color-text-primary)]">{fmt(item.name)}</span>
                            ) : col === 'cost' ? (
                              <span className="font-mono text-[var(--color-warning)]">{parseInt(item.cost || '0').toLocaleString()}¥</span>
                            ) : col === 'karma' ? (
                              <span className={`font-mono ${parseInt(item.karma) > 0 ? 'text-[var(--color-accent)]' : parseInt(item.karma) < 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-text-muted)]'}`}>
                                {item.karma || '-'}
                              </span>
                            ) : col === 'avail' ? (
                              <span className={`font-mono ${/F/.test(item.avail || '') ? 'text-[var(--color-danger)]' : /R/.test(item.avail || '') ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-secondary)]'}`}>
                                {item.avail || '-'}
                              </span>
                            ) : (
                              <span className="text-[var(--color-text-secondary)]">{item[col] || '-'}</span>
                            )}
                          </td>
                        ))}
                        <td className="px-3 py-1.5">
                          <div className="flex gap-1">
                            {desc && (
                              <button onClick={() => setExpandedId(isExpanded ? null : (item.id || String(i)))}
                                className="text-[var(--color-accent)] text-xs px-1 hover:bg-[var(--color-accent)]/10 rounded">?</button>
                            )}
                            {isGm && targetShop && (
                              <button onClick={() => handleAddToShop(item)}
                                className="text-[var(--color-accent-purple)] text-xs px-1 hover:bg-[var(--color-accent-purple)]/10 rounded">+店</button>
                            )}
                            {isAdmin && (
                              <>
                                <button onClick={() => handleEdit(item)}
                                  className="text-[var(--color-warning)] text-xs px-1 hover:bg-[var(--color-warning)]/10 rounded">编辑</button>
                                <button onClick={() => handleDelete(item)}
                                  className="text-[var(--color-danger)] text-xs px-1 hover:bg-[var(--color-danger)]/10 rounded">删除</button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && desc && (
                        <tr key={`desc-${item.id || i}`} className="bg-[var(--color-bg-tertiary)]/30">
                          <td colSpan={columns.length + 1} className="px-6 py-2">
                            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{desc}</p>
                          </td>
                        </tr>
                      )}
                    </>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Loading indicator */}
        {loading && items.length === 0 && (
          <div className="text-center py-12">
            <div className="inline-block w-6 h-6 border-2 border-[var(--color-accent)] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-[var(--color-text-muted)] mt-2">加载中...</p>
          </div>
        )}

        {/* Empty state */}
        {items.length === 0 && !loading && (
          <p className="text-[var(--color-text-muted)] text-center py-12 text-sm">
            {table === 'gear' && !selectedGearSub ? '请选择装备分类' : '无数据'}
          </p>
        )}
      </div>
    </Layout>
  )
}
