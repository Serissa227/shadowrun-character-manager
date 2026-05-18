import { useState } from 'react'
import { useWizardStore } from '../../stores/wizardStore'
import { t } from '../../i18n'
import type { Contact } from '../../types/character'

export default function StepContacts() {
  const { draft, update } = useWizardStore()
  const [name, setName] = useState('')
  const [loyalty, setLoyalty] = useState(1)
  const [connection, setConnection] = useState(1)
  const [desc, setDesc] = useState('')

  const lockedContacts = useWizardStore(s => s.lockedContacts)
  const totalKarma = draft.contacts.reduce((s, c) => s + c.loyalty + c.connection, 0)

  const addContact = () => {
    if (!name.trim()) return
    const contact: Contact = { name: name.trim(), loyalty, connection, description: desc.trim() }
    update({ contacts: [...draft.contacts, contact] })
    setName(''); setLoyalty(1); setConnection(1); setDesc('')
  }

  const removeContact = (i: number) => {
    const c = draft.contacts[i]
    if (c && lockedContacts.has(c.name)) return
    update({ contacts: draft.contacts.filter((_, idx) => idx !== i) })
  }

  const loyaltyLabels = ['', t('contacts.l1'), t('contacts.l2'), t('contacts.l3'), t('contacts.l4'), t('contacts.l5'), t('contacts.l6')]
  const connectionLabels = ['', t('contacts.c1'), t('contacts.c2'), t('contacts.c3'), t('contacts.c4'), t('contacts.c5'), t('contacts.c6')]

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('contacts.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-4">
        {t('contacts.desc')} — 合计: <span className="font-mono text-[var(--color-accent)]">{totalKarma}</span> Karma
      </p>

      {/* Contact list */}
      {draft.contacts.length > 0 && (
        <div className="space-y-2 mb-6">
          {draft.contacts.map((c, i) => {
            const isLocked = lockedContacts.has(c.name)
            return (
            <div key={i} className="flex items-center justify-between p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
              <div>
                <span className="font-medium">{c.name}</span>
                <span className="text-[var(--color-text-secondary)] text-xs ml-2">{c.description}</span>
                {isLocked && <span className="text-[var(--color-text-muted)] text-xs ml-1">[locked]</span>}
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono">L{c.loyalty} C{c.connection}</span>
                <span className="text-xs font-mono text-[var(--color-accent)]">{c.loyalty + c.connection}K</span>
                {!isLocked && (
                  <button onClick={() => removeContact(i)} className="text-[var(--color-danger)] text-xs">&times;</button>
                )}
              </div>
            </div>
            )
          })}
        </div>
      )}

      {/* Add form */}
      <div className="p-4 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] space-y-3">
        <input value={name} onChange={e => setName(e.target.value)} placeholder={t('contacts.name')}
          className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
        <input value={desc} onChange={e => setDesc(e.target.value)} placeholder={t('contacts.desc2')}
          className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-[var(--color-text-secondary)] block mb-1">
              {t('contacts.loyalty')}: {loyalty} — {loyaltyLabels[loyalty]}
            </label>
            <input type="range" min={1} max={6} value={loyalty} onChange={e => setLoyalty(+e.target.value)}
              className="w-full accent-[var(--color-accent)]" />
          </div>
          <div>
            <label className="text-xs text-[var(--color-text-secondary)] block mb-1">
              {t('contacts.connection')}: {connection} — {connectionLabels[connection]}
            </label>
            <input type="range" min={1} max={6} value={connection} onChange={e => setConnection(+e.target.value)}
              className="w-full accent-[var(--color-accent)]" />
          </div>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-sm font-mono">{t('contacts.cost')}: {loyalty + connection} Karma</span>
          <button onClick={addContact}
            className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded hover:opacity-90 text-sm">
            {t('contacts.add')}
          </button>
        </div>
      </div>
    </div>
  )
}
