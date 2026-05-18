import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { t } from '../i18n'
import Layout from '../components/Layout'
import type { SinCard } from '../types'

const SIN_TYPES = ['National', 'Corporate', 'Criminal', 'Fake'] as const

const statusColors: Record<string, string> = {
  Active: 'bg-[var(--color-success)]/20 text-[var(--color-success)]',
  Flagged: 'bg-[var(--color-warning)]/20 text-[var(--color-warning)]',
  Burned: 'bg-[var(--color-danger)]/20 text-[var(--color-danger)]',
  Frozen: 'bg-blue-500/20 text-blue-400',
}

const typeLabels: Record<string, string> = {
  National: '国民 National',
  Corporate: '企业 Corporate',
  Criminal: '犯罪 Criminal',
  Fake: '假造 Fake',
}

const defaultSin = (): Partial<SinCard> => ({
  name: '',
  rating: 1,
  sin_type: 'National',
  licenses: [],
  status: 'Active',
  issuer: '',
  lifestyle: '',
  credit_account_name: '',
  credit_balance: 0,
  criminal_record: '',
  notes: '',
})

export default function SINPage() {
  const { id: charId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [sins, setSins] = useState<SinCard[]>([])
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<Partial<SinCard>>(defaultSin())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [licenseInput, setLicenseInput] = useState('')

  const reload = () => {
    if (!charId) return
    api.listSins(charId).then(setSins).catch(e => setError(e.message))
  }

  useEffect(() => { reload() }, [charId])

  const handleSave = async () => {
    if (!charId || !form.name?.trim()) return
    try {
      if (editingId) {
        await api.updateSin(editingId, form)
      } else {
        await api.createSin(charId, form)
      }
      setForm(defaultSin())
      setEditingId(null)
      setShowForm(false)
      reload()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleDelete = async (sinId: string) => {
    try {
      await api.deleteSin(sinId)
      reload()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleEdit = (sin: SinCard) => {
    setForm({ ...sin })
    setEditingId(sin.id)
    setShowForm(true)
  }

  const applyPreset = (preset: 'national' | 'corporate' | 'fake') => {
    if (preset === 'national') {
      setForm({ ...defaultSin(), name: 'National SIN', sin_type: 'National', rating: 4 })
    } else if (preset === 'corporate') {
      setForm({ ...defaultSin(), name: 'Corporate SIN', sin_type: 'Corporate', rating: 4 })
    } else {
      setForm({ ...defaultSin(), name: 'Fake SIN', sin_type: 'Fake', rating: 1 })
    }
    setEditingId(null)
    setShowForm(true)
  }

  const addLicense = () => {
    if (!licenseInput.trim()) return
    setForm(f => ({ ...f, licenses: [...(f.licenses || []), licenseInput.trim()] }))
    setLicenseInput('')
  }

  const removeLicense = (idx: number) => {
    setForm(f => ({ ...f, licenses: (f.licenses || []).filter((_, i) => i !== idx) }))
  }

  const hasMoneyAtRisk = sins.some(s => s.credit_balance > 0 && s.status !== 'Active')

  return (
    <Layout>
      <div className="max-w-4xl mx-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(`/character/${charId}`)}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回角色卡
          </button>
          <h1 className="text-xl font-bold">{t('sin.title')}</h1>
          <div className="flex gap-2">
            <button onClick={() => applyPreset('national')}
              className="px-2 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">
              标准国民SIN
            </button>
            <button onClick={() => applyPreset('corporate')}
              className="px-2 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">
              企业SIN
            </button>
            <button onClick={() => applyPreset('fake')}
              className="px-2 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">
              假SIN (R1-4)
            </button>
          </div>
        </div>

        {error && <p className="text-[var(--color-danger)] mb-3 text-sm">{error}</p>}

        {/* Warning banner */}
        {hasMoneyAtRisk && (
          <div className="mb-4 p-3 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 rounded-lg text-[var(--color-warning)] text-sm">
            {t('sin.warning')}
          </div>
        )}

        {/* Add button */}
        {!showForm && (
          <button onClick={() => { setForm(defaultSin()); setEditingId(null); setShowForm(true) }}
            className="mb-4 px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm">
            + {t('sin.add')}
          </button>
        )}

        {/* Add/Edit form */}
        {showForm && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h3 className="text-sm font-bold text-[var(--color-accent)] mb-3">
              {editingId ? '编辑 SIN Edit SIN' : '添加 SIN Add SIN'}
            </h3>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">名称 Name</label>
                <input value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">等级 Rating (1-6)</label>
                <input type="range" min={1} max={6} value={form.rating || 1}
                  onChange={e => setForm(f => ({ ...f, rating: +e.target.value }))}
                  className="w-full" />
                <span className="text-sm font-mono text-[var(--color-accent)]">{form.rating}</span>
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">类型 Type</label>
                <select value={form.sin_type || 'National'} onChange={e => setForm(f => ({ ...f, sin_type: e.target.value as SinCard['sin_type'] }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)]">
                  {SIN_TYPES.map(t => <option key={t} value={t}>{typeLabels[t]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">签发者 Issuer</label>
                <input value={form.issuer || ''} onChange={e => setForm(f => ({ ...f, issuer: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">关联生活方式 Lifestyle</label>
                <input value={form.lifestyle || ''} onChange={e => setForm(f => ({ ...f, lifestyle: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">信用账户 Credit Account</label>
                <input value={form.credit_account_name || ''} onChange={e => setForm(f => ({ ...f, credit_account_name: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">信用余额 Credit Balance</label>
                <input type="number" value={form.credit_balance || 0} onChange={e => setForm(f => ({ ...f, credit_balance: +e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs text-[var(--color-text-secondary)] mb-1">犯罪记录 Criminal Record</label>
                <input value={form.criminal_record || ''} onChange={e => setForm(f => ({ ...f, criminal_record: e.target.value }))}
                  className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
            </div>
            <div className="mb-3">
              <label className="block text-xs text-[var(--color-text-secondary)] mb-1">备注 Notes</label>
              <textarea value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                className="w-full px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none" />
            </div>

            {/* Licenses */}
            <div className="mb-3">
              <label className="block text-xs text-[var(--color-text-secondary)] mb-1">许可证 Licenses</label>
              <div className="flex gap-1 mb-1">
                <input value={licenseInput} onChange={e => setLicenseInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addLicense()}
                  placeholder="许可证名称..."
                  className="flex-1 px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                <button onClick={addLicense}
                  className="px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm hover:bg-[var(--color-accent)] hover:text-black transition">+</button>
              </div>
              {(form.licenses || []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {(form.licenses || []).map((lic, i) => (
                    <span key={i} className="px-2 py-0.5 bg-[var(--color-bg-tertiary)] rounded text-xs flex items-center gap-1">
                      {lic}
                      <button onClick={() => removeLicense(i)} className="text-[var(--color-danger)] hover:opacity-70">&times;</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button onClick={handleSave}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm">
                {editingId ? '保存 Save' : '添加 Add'}
              </button>
              <button onClick={() => { setShowForm(false); setEditingId(null); setForm(defaultSin()) }}
                className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] text-sm">
                取消 Cancel
              </button>
            </div>
          </div>
        )}

        {/* SIN Cards list */}
        <div className="space-y-3">
          {sins.map(sin => (
            <div key={sin.id} className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-bold text-lg">{sin.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs px-2 py-0.5 rounded bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]">
                      {typeLabels[sin.sin_type] || sin.sin_type}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded font-bold ${statusColors[sin.status] || ''}`}>
                      {sin.status}
                    </span>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      R{sin.rating} {'*'.repeat(sin.rating)}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => handleEdit(sin)}
                    className="px-2 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">
                    编辑
                  </button>
                  <button onClick={() => handleDelete(sin.id)}
                    className="px-2 py-1 text-xs border border-[var(--color-danger)]/30 text-[var(--color-danger)] rounded hover:bg-[var(--color-danger)]/10">
                    删除
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {sin.issuer && (
                  <div className="flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">签发者 Issuer</span>
                    <span>{sin.issuer}</span>
                  </div>
                )}
                {sin.lifestyle && (
                  <div className="flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">生活方式 Lifestyle</span>
                    <span>{sin.lifestyle}</span>
                  </div>
                )}
                {sin.credit_account_name && (
                  <div className="flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">信用账户</span>
                    <span>{sin.credit_account_name}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[var(--color-text-secondary)]">信用余额</span>
                  <span className="font-mono">{sin.credit_balance?.toLocaleString() || 0}</span>
                </div>
                {sin.criminal_record && (
                  <div className="col-span-2 flex justify-between">
                    <span className="text-[var(--color-text-secondary)]">犯罪记录</span>
                    <span className="text-[var(--color-danger)]">{sin.criminal_record}</span>
                  </div>
                )}
              </div>

              {/* Licenses */}
              {sin.licenses && sin.licenses.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[var(--color-border)]">
                  <span className="text-xs text-[var(--color-text-secondary)]">许可证 Licenses: </span>
                  {sin.licenses.map((lic, i) => (
                    <span key={i} className="inline-block px-2 py-0.5 bg-[var(--color-bg-tertiary)] rounded text-xs mr-1 mt-1">{lic}</span>
                  ))}
                </div>
              )}

              {sin.notes && (
                <p className="mt-2 pt-2 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)] italic">{sin.notes}</p>
              )}
            </div>
          ))}

          {sins.length === 0 && (
            <p className="text-center text-[var(--color-text-muted)] py-8">暂无 SIN 身份卡 No SIN cards yet</p>
          )}
        </div>
      </div>
    </Layout>
  )
}
