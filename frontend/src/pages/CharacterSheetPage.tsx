import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { useWizardStore } from '../stores/wizardStore'
import { getZh } from '../i18n-game'
import { calcBreakdown } from '../stores/karmaCalc'
import Layout from '../components/Layout'
import type { PendingChange } from '../types'

export default function CharacterSheetPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [char, setChar] = useState<any>(null)
  const [error, setError] = useState('')
  const [karmaSummary, setKarmaSummary] = useState<any>(null)
  const [nuyenSummary, setNuyenSummary] = useState<any>(null)
  const [roomBudget, setRoomBudget] = useState<number>(800)
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [inventory, setInventory] = useState<any[]>([])

  useEffect(() => {
    if (!id) return
    api.getCharacter(id).then(c => {
      setChar(c)
      // Fetch room karma_budget
      if (c.room_id) api.getRoom(c.room_id).then(r => setRoomBudget(r.karma_budget || 800)).catch(() => {})
    }).catch(e => setError(e.message))
    api.characterKarma(id).then(setKarmaSummary).catch(() => {})
    api.characterNuyen(id).then(setNuyenSummary).catch(() => {})
    api.listPendingChanges(id).then(setPendingChanges).catch(() => {})
    api.listInventory(id).then(setInventory).catch(() => {})
  }, [id])

  if (error) return <Layout><p className="text-[var(--color-danger)]">{error}</p></Layout>
  if (!char) return <Layout><p className="text-[var(--color-text-muted)]">Loading...</p></Layout>

  const a = char.attributes || {}
  const ess = typeof char.essence === 'number' ? char.essence : 6.0
  const physLimit = Math.ceil(((a.strength || 1) * 2 + (a.body || 1) + (a.reaction || 1)) / 3)
  const mentLimit = Math.ceil(((a.logic || 1) * 2 + (a.intuition || 1) + (a.willpower || 1)) / 3)
  const socLimit = Math.ceil(((a.charisma || 1) * 2 + (a.willpower || 1) + ess) / 3)
  const init = (a.reaction || 1) + (a.intuition || 1)
  const physMon = Math.ceil((a.body || 1) / 2) + 8
  const stunMon = Math.ceil((a.willpower || 1) / 2) + 8

  const isOwner = char.user_id === user?.id || !char.user_id
  const isGmOrAdmin = user?.role === 'admin' || user?.role === 'gm'
  // Owner can edit drafts freely; owner can also edit submitted/approved chars (with restrictions enforced in wizard)
  const canEdit = isGmOrAdmin || isOwner

  // Compute karma breakdown from character data
  const karmaBreakdown = (() => {
    try {
      const mt = char.metatype
      if (!mt) return null
      return calcBreakdown({
        name: char.name || '', alias: char.alias || '', gender: char.gender || '',
        birth_date: char.birth_date || '', current_date: char.current_date || '',
        metatype: mt, attributes: a,
        edge: char.special_attributes?.edge || 1,
        magic: char.special_attributes?.magic ?? null,
        resonance: char.special_attributes?.resonance ?? null,
        awakened_type: char.awakened_type || null,
        tradition_name: char.tradition?.name || null,
        skills: char.skills || [], skill_groups: char.skill_groups || [],
        spells: char.spells || [], adept_powers: char.adept_powers || [],
        complex_forms: char.complex_forms || [], qualities: char.qualities || [],
        contacts: char.contacts || [], cyberware: char.cyberware || [],
        bioware: char.bioware || [], weapons: char.weapons || [],
        armor: char.armor || [], gear: char.gear || [],
        vehicles: char.vehicles || [], knowledge_skills: char.knowledge_skills || [],
        nuyen_from_karma: char.nuyen_from_karma || 0, nuyen_spent: char.nuyen_spent || 0,
        background: '', description: '', portrait: null,
      }, roomBudget + (karmaSummary?.total_earned || 0))
    } catch { return null }
  })()

  const handleEdit = () => {
    const store = useWizardStore.getState()
    store.reset()
    store.setEditingCharId(id || null)
    if (char.room_id) store.setRoomId(char.room_id)
    store.update({
      name: char.name || '',
      alias: char.alias || '',
      gender: char.gender || '',
      birth_date: char.birth_date || '2076-12-25',
      current_date: char.current_date || '2076-12-25T12:00:00',
      metatype: char.metatype || null,
      attributes: char.attributes || { body:1,agility:1,reaction:1,strength:1,willpower:1,logic:1,intuition:1,charisma:1 },
      edge: char.special_attributes?.edge || 1,
      magic: char.special_attributes?.magic ?? null,
      resonance: char.special_attributes?.resonance ?? null,
      awakened_type: char.awakened_type || null,
      tradition_name: char.tradition?.name || null,
      skills: char.skills || [],
      skill_groups: char.skill_groups || [],
      spells: char.spells || [],
      adept_powers: char.adept_powers || [],
      complex_forms: char.complex_forms || [],
      qualities: char.qualities || [],
      contacts: char.contacts || [],
      cyberware: char.cyberware || [],
      bioware: char.bioware || [],
      weapons: char.weapons || [],
      armor: char.armor || [],
      gear: char.gear || [],
      vehicles: char.vehicles || [],
      nuyen_from_karma: char.nuyen_from_karma || 0,
      nuyen_spent: char.nuyen_spent || 0,
      background: char.background || '',
      description: char.description || '',
      portrait: char.portrait || null,
    })
    const isNonDraft = char.status && char.status !== 'Draft'
    const allGearNames = new Set([
      ...(char.weapons || []).map((w: any) => w.name),
      ...(char.armor || []).map((a: any) => a.name),
      ...(char.gear || []).map((g: any) => g.name),
      ...(char.vehicles || []).map((v: any) => v.name),
      ...(char.cyberware || []).map((c: any) => c.name),
      ...(char.bioware || []).map((b: any) => b.name),
    ])
    useWizardStore.setState({
      baselineAttrs: char.attributes ? { ...char.attributes } : null,
      lockedSkills: new Set((char.skills || []).map((s: any) => s.name)),
      lockedSkillLevels: new Map((char.skills || []).map((s: any) => [s.name, s.level])),
      lockedSpells: new Set((char.spells || []).map((s: any) => s.name)),
      lockedQualities: new Set((char.qualities || []).map((q: any) => q.name)),
      lockedPowers: new Set((char.adept_powers || []).map((p: any) => p.name)),
      lockedComplexForms: new Set((char.complex_forms || []).map((f: any) => f.name)),
      lockedContacts: new Set((char.contacts || []).map((c: any) => c.name)),
      lockedGear: allGearNames,
      gearStepLocked: isNonDraft && !isGmOrAdmin,
      postCreation: isNonDraft && !isGmOrAdmin,
      baselineEdge: char.special_attributes?.edge || 1,
      baselineMagic: char.special_attributes?.magic ?? null,
      baselineResonance: char.special_attributes?.resonance ?? null,
    })
    const roomParam = char.room_id ? `?room=${char.room_id}` : ''
    navigate(`/character/new${roomParam}`)
  }

  const handleSubmitForReview = async () => {
    if (!id) return
    await api.updateCharacterStatus(id, 'Submitted')
    setChar({ ...char, status: 'Submitted' })
  }

  const Section = ({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) => (
    <div className={`p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)] ${className || ''}`}>
      <h3 className="text-sm font-bold text-[var(--color-accent)] uppercase tracking-wider mb-3 border-b border-[var(--color-border)] pb-2">{title}</h3>
      {children}
    </div>
  )

  const StatRow = ({ label, value, accent, warn }: { label: string; value: any; accent?: boolean; warn?: boolean }) => (
    <div className="flex justify-between py-0.5">
      <span className="text-[var(--color-text-secondary)] text-sm">{label}</span>
      <span className={`font-mono text-sm font-bold ${warn ? 'text-[var(--color-warning)]' : accent ? 'text-[var(--color-accent)]' : ''}`}>{value}</span>
    </div>
  )

  const fmt = (table: string, name: string) => { const zh = getZh(table, name); return zh !== name ? `${zh} (${name})` : name }

  // Nuyen calculations
  const isDraft = !char.status || char.status === 'Draft'
  const nuyenFromKarma = char.nuyen_from_karma || 0
  const nuyenTotal = nuyenFromKarma * 2000
  const nuyenSpent = char.nuyen_spent || 0
  // Draft: creation budget remaining
  // Non-draft: balance from server (carry_in + awarded - shop_spent)
  const nuyenBalance = isDraft
    ? (nuyenTotal - nuyenSpent)
    : (nuyenSummary?.balance ?? 5000)

  // Essence calculations
  const totalCyberEss = (char.cyberware || []).reduce((s: number, c: any) => s + (c.essence_cost || 0), 0)
  const totalBioEss = (char.bioware || []).reduce((s: number, b: any) => s + (b.essence_cost || 0), 0)
  const totalEssUsed = totalCyberEss + totalBioEss

  return (
    <Layout>
      <div className="max-w-5xl mx-auto pb-12" style={{ maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}>
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => {
            if (char?.room_id) navigate(`/rooms/${char.room_id}`)
            else navigate('/rooms')
          }}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回房间
          </button>
          <div className="flex gap-2">
            {canEdit && (
              <button onClick={handleEdit}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm">
                编辑角色
              </button>
            )}
            {isOwner && char.status === 'Draft' && (
              <button onClick={handleSubmitForReview}
                className="px-4 py-2 bg-[var(--color-warning)] text-black font-bold rounded-lg hover:opacity-90 text-sm">
                提交审核
              </button>
            )}
            {(isOwner || isGmOrAdmin) && (
              <button onClick={async () => {
                if (!confirm(`删除角色「${char.name}」？此操作不可撤销！`)) return
                await api.deleteCharacter(id!)
                if (char.room_id) navigate(`/rooms/${char.room_id}`)
                else navigate('/rooms')
              }}
                className="px-4 py-2 border border-[var(--color-danger)] text-[var(--color-danger)] rounded-lg hover:bg-[var(--color-danger)]/10 text-sm">
                删除角色
              </button>
            )}
            <button onClick={async () => {
              const srData = {
                format_version: '1.0',
                character: char,
                exported_at: new Date().toISOString(),
                checksum: 'none',
              }
              const jsonStr = JSON.stringify(srData, null, 2)
              const fileName = `${char.name || 'character'}.sr`
              try {
                const { save } = await import('@tauri-apps/plugin-dialog')
                const { writeTextFile } = await import('@tauri-apps/plugin-fs')
                const path = await save({ defaultPath: fileName, filters: [{ name: 'SR File', extensions: ['sr'] }] })
                if (path) { await writeTextFile(path, jsonStr); return }
              } catch {}
              const blob = new Blob([jsonStr], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a'); a.href = url; a.download = fileName; a.click()
              URL.revokeObjectURL(url)
            }}
              className="px-4 py-2 border border-[var(--color-accent)] text-[var(--color-accent)] rounded-lg hover:bg-[var(--color-accent)]/10 text-sm">
              导出 .SR
            </button>
            <button onClick={() => {
              const data = JSON.stringify({ format: 'srm', version: '1.0', template: char, exported_at: new Date().toISOString() }, null, 2)
              const blob = new Blob([data], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url; a.download = `${char.name || 'character'}.srm`; a.click()
              URL.revokeObjectURL(url)
            }}
              className="px-4 py-2 border border-[var(--color-accent-purple)] text-[var(--color-accent-purple)] rounded-lg hover:bg-[var(--color-accent-purple)]/10 text-sm">
              保存模板 .srm
            </button>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="flex gap-2 mb-4">
          <button onClick={() => navigate(`/character/${id}/sins`)} className="px-3 py-1.5 text-sm border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">SIN管理</button>
          <button onClick={() => navigate(`/character/${id}/calendar`)} className="px-3 py-1.5 text-sm border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">日历/日志</button>
          <button onClick={() => navigate(`/character/${id}/inventory`)} className="px-3 py-1.5 text-sm border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">物品栏</button>
        </div>

        {/* Header */}
        <div className="flex items-start gap-5 mb-6 p-6 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border)]">
          {char.portrait && (
            <div className="w-28 h-36 shrink-0 rounded-lg overflow-hidden border border-[var(--color-border)]">
              <img src={char.portrait} alt="Portrait" className="w-full h-full object-cover" />
            </div>
          )}
          <div className="flex-1">
            <h1 className="text-3xl font-bold">{char.name || 'Unnamed'}</h1>
            {char.alias && <p className="text-[var(--color-accent)] text-lg mt-1">"{char.alias}"</p>}
            <div className="flex flex-wrap gap-3 mt-2 text-sm text-[var(--color-text-secondary)]">
              <span>{char.metatype?.metatype_name || '?'}</span>
              {char.gender && <span>| {char.gender}</span>}
              {char.awakened_type && <span className="text-[var(--color-accent-purple)]">| {char.awakened_type}</span>}
              {char.tradition?.name && <span className="text-[var(--color-accent-purple)]">({char.tradition.name})</span>}
              {char.birth_date && char.current_date && (() => {
                const birth = new Date(char.birth_date)
                const now = new Date(char.current_date)
                const age = Math.floor((now.getTime() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
                return <span>| {age}岁 (生于 {char.birth_date})</span>
              })()}
            </div>
          </div>
          <div className="text-right space-y-2">
            <div className="flex items-center gap-2 justify-end">
              <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                char.status === 'Approved' ? 'bg-[var(--color-success)]/20 text-[var(--color-success)]'
                : char.status === 'Submitted' ? 'bg-[var(--color-warning)]/20 text-[var(--color-warning)]'
                : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]'
              }`}>{char.status || '草稿'}</span>
              {pendingChanges.length > 0 && (
                <span className="px-2 py-0.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded-full">
                  {pendingChanges.length} 待审核
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Karma & Nuyen summary bar */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h3 className="text-xs font-bold text-[var(--color-accent)] uppercase tracking-wider mb-2">Karma</h3>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-mono font-bold text-[var(--color-accent)]">
                {karmaBreakdown ? karmaBreakdown.remaining : '?'}
              </span>
              <span className="text-sm text-[var(--color-text-muted)]">剩余</span>
            </div>
            <div className="mt-2 text-xs text-[var(--color-text-muted)] space-y-0.5">
              {karmaBreakdown && (
                <div>车卡消耗: {karmaBreakdown.totalSpent} / {karmaBreakdown.budget}</div>
              )}
              {karmaSummary && karmaSummary.total_earned > 0 && (
                <div className="text-[var(--color-accent)]">GM发放: +{karmaSummary.total_earned}</div>
              )}
            </div>
          </div>
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h3 className="text-xs font-bold text-[var(--color-warning)] uppercase tracking-wider mb-2">Nuyen</h3>
            <div className="flex items-baseline gap-3">
              <span className={`text-2xl font-mono font-bold ${nuyenBalance >= 0 ? 'text-[var(--color-warning)]' : 'text-[var(--color-danger)]'}`}>
                {nuyenBalance.toLocaleString()}¥
              </span>
              <span className="text-sm text-[var(--color-text-muted)]">{isDraft ? '剩余' : '持有'}</span>
            </div>
            <div className="mt-2 text-xs text-[var(--color-text-muted)] space-y-0.5">
              {isDraft ? (
                <>
                  <div>装备花费: {nuyenSpent.toLocaleString()}¥ / {nuyenTotal.toLocaleString()}¥</div>
                  <div className="text-[var(--color-warning)]">建卡审核通过后仅保留5,000¥，多余作废</div>
                </>
              ) : nuyenSummary && (
                <>
                  <div>带入: {(nuyenSummary.carry_in || 0).toLocaleString()}¥</div>
                  {nuyenSummary.nuyen_awarded > 0 && <div>GM发放: +{nuyenSummary.nuyen_awarded.toLocaleString()}¥</div>}
                  {nuyenSummary.shop_spent > 0 && <div>商店消费: -{nuyenSummary.shop_spent.toLocaleString()}¥</div>}
                </>
              )}
              <div>精粹消耗: {totalEssUsed.toFixed(1)} / 6.0 (剩余 {ess.toFixed(1)})</div>
            </div>
          </div>
        </div>

        {/* Karma & Nuyen history (collapsible) */}
        {((karmaSummary?.awards?.length || 0) > 0 || (nuyenSummary?.nuyen_awarded || 0) > 0) && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <button onClick={() => setShowHistory(!showHistory)}
              className="w-full flex items-center justify-between text-sm font-bold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition">
              <span>Karma / Nuyen 记录 ({(karmaSummary?.awards?.length || 0) + (nuyenSummary?.nuyen_awarded ? 1 : 0)}条)</span>
              <span className="text-xs">{showHistory ? '▲ 收起' : '▼ 展开'}</span>
            </button>
            {showHistory && (
              <div className="mt-3 space-y-3">
                {karmaSummary?.awards?.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-[var(--color-accent)] mb-1">Karma</h4>
                    <div className="space-y-0.5 max-h-48 overflow-y-auto">
                      {karmaSummary.awards.map((a: any) => (
                        <div key={a.id} className="flex justify-between text-xs">
                          <span className="text-[var(--color-text-secondary)]">
                            {a.reason} <span className="text-[var(--color-text-muted)]">— {a.awarded_by} · {new Date(a.created_at).toLocaleDateString()}</span>
                          </span>
                          <span className={`font-mono ${a.amount > 0 ? 'text-[var(--color-accent)]' : 'text-[var(--color-danger)]'}`}>
                            {a.amount > 0 ? '+' : ''}{a.amount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Pending changes */}
        {pendingChanges.length > 0 && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-warning)]/50">
            <h3 className="text-sm font-bold text-[var(--color-warning)] mb-2 flex items-center gap-2">
              待审核变更
              <span className="px-1.5 py-0.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded-full">{pendingChanges.length}</span>
            </h3>
            <div className="space-y-2">
              {pendingChanges.map(pc => (
                <div key={pc.id} className="flex items-center justify-between p-2 bg-[var(--color-bg-tertiary)] rounded">
                  <div>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] mr-2">
                      {pc.change_type === 'edit' ? '编辑' : pc.change_type === 'date_sync' ? '日期同步' : pc.change_type === 'journal' ? '日志' : '生活费'}
                    </span>
                    <span className="text-sm text-[var(--color-text-secondary)]">{pc.description}</span>
                    <span className="text-xs text-[var(--color-text-muted)] ml-2">{new Date(pc.submitted_at).toLocaleString()}</span>
                  </div>
                  {(isOwner || isGmOrAdmin) && (
                    <div className="flex gap-1">
                      {isGmOrAdmin && (
                        <>
                          <button onClick={async () => {
                            await api.approveChange(pc.id)
                            api.listPendingChanges(id!).then(setPendingChanges).catch(() => {})
                            api.getCharacter(id!).then(setChar).catch(() => {})
                          }}
                            className="px-2 py-1 text-xs bg-[var(--color-success)] text-black font-bold rounded hover:opacity-80">批准</button>
                          <button onClick={async () => {
                            await api.rejectChange(pc.id)
                            api.listPendingChanges(id!).then(setPendingChanges).catch(() => {})
                          }}
                            className="px-2 py-1 text-xs bg-[var(--color-danger)] text-white font-bold rounded hover:opacity-80">驳回</button>
                        </>
                      )}
                      {isOwner && (
                        <button onClick={async () => {
                          await api.withdrawChange(pc.id)
                          api.listPendingChanges(id!).then(setPendingChanges).catch(() => {})
                        }}
                          className="px-2 py-1 text-xs border border-[var(--color-border)] text-[var(--color-text-secondary)] rounded hover:bg-[var(--color-bg-secondary)]">撤回</button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
          <Section title="核心属性">
            <StatRow label="体质 BOD" value={a.body} />
            <StatRow label="敏捷 AGI" value={a.agility} />
            <StatRow label="反应 REA" value={a.reaction} />
            <StatRow label="力量 STR" value={a.strength} />
            <StatRow label="意志 WIL" value={a.willpower} />
            <StatRow label="逻辑 LOG" value={a.logic} />
            <StatRow label="直觉 INT" value={a.intuition} />
            <StatRow label="魅力 CHA" value={a.charisma} />
          </Section>

          <Section title="特殊属性">
            <StatRow label="极限 Edge" value={char.special_attributes?.edge ?? '?'} accent />
            {char.special_attributes?.magic != null && <StatRow label="魔力 Magic" value={char.special_attributes.magic} accent />}
            {char.special_attributes?.resonance != null && <StatRow label="共鸣 Resonance" value={char.special_attributes.resonance} accent />}
            <StatRow label="精粹 Essence" value={ess.toFixed(1)} warn={totalEssUsed > 0} />
            <div className="border-t border-[var(--color-border)] mt-2 pt-2">
              <StatRow label="肉体极限" value={physLimit} />
              <StatRow label="精神极限" value={mentLimit} />
              <StatRow label="社交极限" value={socLimit} />
            </div>
          </Section>

          <Section title="战斗数据">
            <StatRow label="先攻值" value={`${init} + 1d6`} />
            <StatRow label="物理监控器" value={physMon} />
            <StatRow label="精神监控器" value={stunMon} />
            <StatRow label="沉着" value={(a.charisma || 0) + (a.willpower || 0)} />
            <StatRow label="判断意图" value={(a.charisma || 0) + (a.intuition || 0)} />
            <StatRow label="记忆力" value={(a.logic || 0) + (a.willpower || 0)} />
            <StatRow label="举起/携带" value={`${(a.strength || 0) * 15}kg / ${(a.strength || 0) * 10}kg`} />
          </Section>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {/* Skills */}
          {char.skills?.length > 0 && (
            <Section title={`主动技能 (${char.skills.length})`}>
              <div className="space-y-0.5 max-h-60 overflow-y-auto">
                {char.skills.map((s: any, i: number) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>{fmt('skills', s.name)}{s.specialization ? <span className="text-[var(--color-accent)] text-xs ml-1">[{s.specialization}]</span> : ''}</span>
                    <span className="font-mono font-bold">{s.level}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Knowledge Skills */}
          {char.knowledge_skills?.length > 0 && (
            <Section title={`知识技能 (${char.knowledge_skills.length})`}>
              <div className="space-y-0.5 max-h-40 overflow-y-auto">
                {char.knowledge_skills.map((ks: any, i: number) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span>
                      {ks.name}
                      <span className="text-[var(--color-text-muted)] text-xs ml-1">[{ks.category}]</span>
                    </span>
                    <span className="font-mono font-bold">{ks.level}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Qualities */}
          {char.qualities?.length > 0 && (
            <Section title={`优劣势 (${char.qualities.length})`}>
              {char.qualities.map((q: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{fmt('qualities', q.name)}</span>
                  <span className={`font-mono text-xs ${q.karma_cost < 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-text-secondary)]'}`}>
                    {q.karma_cost > 0 ? `-${q.karma_cost}` : `+${Math.abs(q.karma_cost)}`}
                  </span>
                </div>
              ))}
            </Section>
          )}

          {/* Spells */}
          {char.spells?.length > 0 && (
            <Section title={`法术 (${char.spells.length})`}>
              {char.spells.map((s: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{fmt('spells', s.name)}</span>
                  <span className="text-[var(--color-text-muted)] text-xs">
                    {s.category} | {s.spell_type} | {s.range} | {s.drain}
                  </span>
                </div>
              ))}
            </Section>
          )}

          {/* Adept Powers */}
          {char.adept_powers?.length > 0 && (
            <Section title={`武道力量 (${char.adept_powers.length})`}>
              {char.adept_powers.map((p: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{fmt('adept_powers', p.name)}{p.level > 1 ? ` Lv.${p.level}` : ''}</span>
                  <span className="font-mono text-xs text-[var(--color-accent-purple)]">{p.total_cost} PP</span>
                </div>
              ))}
              <div className="border-t border-[var(--color-border)] mt-2 pt-1 text-right text-xs font-mono text-[var(--color-text-muted)]">
                合计: {char.adept_powers.reduce((s: number, p: any) => s + (p.total_cost || 0), 0).toFixed(1)} / {char.special_attributes?.magic ?? 0} PP
              </div>
            </Section>
          )}

          {/* Complex Forms */}
          {char.complex_forms?.length > 0 && (
            <Section title={`复合程式 (${char.complex_forms.length})`}>
              {char.complex_forms.map((cf: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{fmt('complexforms', cf.name)}</span>
                  <span className="text-[var(--color-text-muted)] text-xs">
                    {cf.target} | {cf.duration} | {cf.fade}
                  </span>
                </div>
              ))}
            </Section>
          )}

          {/* Contacts */}
          {char.contacts?.length > 0 && (
            <Section title={`人脉 (${char.contacts.length})`}>
              {char.contacts.map((c: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span className="font-medium">{c.name} <span className="text-[var(--color-text-muted)] text-xs">{c.description}</span></span>
                  <span className="font-mono text-xs">L{c.loyalty}/C{c.connection}</span>
                </div>
              ))}
            </Section>
          )}

          {/* Cyberware */}
          {char.cyberware?.length > 0 && (
            <Section title={`义体 (${char.cyberware.length})`}>
              {char.cyberware.map((c: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{c.name} <span className="text-[var(--color-text-muted)] text-xs">{c.grade}</span></span>
                  <span className="font-mono text-xs text-[var(--color-danger)]">-{c.essence_cost}E</span>
                </div>
              ))}
            </Section>
          )}

          {/* Bioware */}
          {char.bioware?.length > 0 && (
            <Section title={`生体改造 (${char.bioware.length})`}>
              {char.bioware.map((b: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{b.name} <span className="text-[var(--color-text-muted)] text-xs">{b.grade}</span></span>
                  <span className="font-mono text-xs text-[var(--color-danger)]">-{b.essence_cost}E</span>
                </div>
              ))}
            </Section>
          )}

          {/* Weapons */}
          {char.weapons?.length > 0 && (
            <Section title={`武器 (${char.weapons.length})`}>
              {char.weapons.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{item.name}</span>
                  {item.nuyen_cost > 0 && <span className="font-mono text-xs text-[var(--color-text-muted)]">{item.nuyen_cost.toLocaleString()}¥</span>}
                </div>
              ))}
            </Section>
          )}

          {/* Armor */}
          {char.armor?.length > 0 && (
            <Section title={`护甲 (${char.armor.length})`}>
              {char.armor.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{item.name}</span>
                  {item.nuyen_cost > 0 && <span className="font-mono text-xs text-[var(--color-text-muted)]">{item.nuyen_cost.toLocaleString()}¥</span>}
                </div>
              ))}
            </Section>
          )}

          {/* Gear */}
          {char.gear?.length > 0 && (
            <Section title={`装备 (${char.gear.length})`}>
              {char.gear.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{item.name}{item.quantity > 1 ? ` x${item.quantity}` : ''}</span>
                  {item.nuyen_cost > 0 && <span className="font-mono text-xs text-[var(--color-text-muted)]">{item.nuyen_cost.toLocaleString()}¥</span>}
                </div>
              ))}
            </Section>
          )}

          {/* Vehicles */}
          {char.vehicles?.length > 0 && (
            <Section title={`载具 (${char.vehicles.length})`}>
              {char.vehicles.map((item: any, i: number) => (
                <div key={i} className="flex justify-between text-sm py-0.5">
                  <span>{item.name}</span>
                  {item.nuyen_cost > 0 && <span className="font-mono text-xs text-[var(--color-text-muted)]">{item.nuyen_cost.toLocaleString()}¥</span>}
                </div>
              ))}
            </Section>
          )}

          {/* Inventory (from shop purchases) */}
          {inventory.length > 0 && (
            <Section title={`物品栏 (${inventory.length})`} className="md:col-span-2">
              <div className="space-y-0.5 max-h-60 overflow-y-auto">
                {inventory.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-sm py-0.5">
                    <span>
                      {item.item_name}
                      {item.quantity > 1 && <span className="text-[var(--color-text-muted)]"> x{item.quantity}</span>}
                      {item.item_category && <span className="text-[var(--color-text-muted)] text-xs ml-1">[{item.item_category}]</span>}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {item.source === 'purchase' ? '商店' : item.source === 'gm_grant' ? 'GM' : item.source}
                      </span>
                      {isGmOrAdmin && (
                        <button onClick={async () => {
                          await api.deleteInventoryItem(item.id)
                          setInventory(prev => prev.filter(i => i.id !== item.id))
                        }}
                          className="text-[var(--color-danger)] text-xs hover:underline">&times;</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>

        {(char.background || char.description) && (
          <Section title="背景">
            {char.description && <p className="text-sm mb-2 italic text-[var(--color-text-secondary)]">{char.description}</p>}
            {char.background && <p className="text-sm whitespace-pre-wrap">{char.background}</p>}
          </Section>
        )}
      </div>
    </Layout>
  )
}
