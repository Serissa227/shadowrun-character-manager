import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { t } from '../i18n'
import Layout from '../components/Layout'

interface GroupedItems {
  [category: string]: any[]
}

const sourceLabels: Record<string, string> = {
  creation: '创建 Creation',
  purchase: '购买 Purchase',
  gm_gift: 'GM赠予 GM Gift',
}

export default function InventoryPage() {
  const { id: charId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [items, setItems] = useState<any[]>([])
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [formName, setFormName] = useState('')
  const [formCategory, setFormCategory] = useState('')
  const [formNotes, setFormNotes] = useState('')

  const isGm = user?.role === 'admin' || user?.role === 'gm'

  const reload = () => {
    if (!charId) return
    api.listInventory(charId).then(setItems).catch(e => setError(e.message))
  }

  useEffect(() => { reload() }, [charId])

  const grouped: GroupedItems = {}
  for (const item of items) {
    const cat = item.item_category || 'Other'
    if (!grouped[cat]) grouped[cat] = []
    grouped[cat].push(item)
  }
  const categories = Object.keys(grouped).sort()

  const handleAdd = async () => {
    if (!charId || !formName.trim()) return
    try {
      await api.addInventoryItem(charId, {
        item_name: formName.trim(),
        item_category: formCategory.trim() || 'Other',
        source: 'gm_gift',
        quantity: 1,
        notes: formNotes.trim(),
      })
      setFormName('')
      setFormCategory('')
      setFormNotes('')
      setShowForm(false)
      reload()
    } catch (e: any) {
      setError(e.message)
    }
  }

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(`/character/${charId}`)}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回角色卡
          </button>
          <h1 className="text-xl font-bold">{t('inventory.title')}</h1>
          {isGm && (
            <button onClick={() => setShowForm(!showForm)}
              className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm">
              + {t('inventory.add')}
            </button>
          )}
          {!isGm && <div />}
        </div>

        {error && <p className="text-[var(--color-danger)] mb-3 text-sm">{error}</p>}

        {/* GM add form */}
        {showForm && isGm && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h3 className="text-sm font-bold text-[var(--color-accent)] mb-3">添加物品 Add Item (GM)</h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">名称 Name</label>
                <input value={formName} onChange={e => setFormName(e.target.value)}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">类别 Category</label>
                <input value={formCategory} onChange={e => setFormCategory(e.target.value)} placeholder="Weapons, Armor, Gear..."
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
            </div>
            <div className="mb-3">
              <label className="block text-xs text-[var(--color-text-secondary)] mb-1">备注 Notes</label>
              <input value={formNotes} onChange={e => setFormNotes(e.target.value)}
                className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
            </div>
            <div className="flex gap-2">
              <button onClick={handleAdd} disabled={!formName.trim()}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm disabled:opacity-50">
                添加 Add
              </button>
              <button onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] text-sm">
                取消 Cancel
              </button>
            </div>
          </div>
        )}

        {/* Inventory grouped by category */}
        {categories.length > 0 ? (
          <div className="space-y-4">
            {categories.map(cat => (
              <div key={cat} className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                <h3 className="text-sm font-bold text-[var(--color-accent)] uppercase tracking-wider mb-3 border-b border-[var(--color-border)] pb-2">
                  {cat} ({grouped[cat].length})
                </h3>
                <div className="space-y-1">
                  {grouped[cat].map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between py-1.5 border-b border-[var(--color-border)]/30 last:border-0">
                      <div className="flex-1">
                        <span className="text-sm font-medium">{item.item_name}</span>
                        {item.quantity > 1 && (
                          <span className="ml-2 text-xs font-mono text-[var(--color-accent)]">x{item.quantity}</span>
                        )}
                        {item.notes && (
                          <span className="ml-2 text-xs text-[var(--color-text-muted)] italic">{item.notes}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs px-2 py-0.5 bg-[var(--color-bg-tertiary)] rounded text-[var(--color-text-secondary)]">
                          {sourceLabels[item.source] || item.source}
                        </span>
                        <span className="text-xs text-[var(--color-text-muted)]">
                          {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}
                        </span>
                        {useAuthStore.getState().isGmOrAbove() && (
                          <button onClick={async () => {
                            await api.deleteInventoryItem(item.id)
                            setItems(prev => prev.filter((i: any) => i.id !== item.id))
                          }} className="text-[var(--color-danger)] text-xs hover:underline">&times;</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-center text-[var(--color-text-muted)] py-8">物品栏为空 Inventory is empty</p>
        )}
      </div>
    </Layout>
  )
}
