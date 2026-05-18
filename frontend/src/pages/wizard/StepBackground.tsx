import { useRef } from 'react'
import { useWizardStore } from '../../stores/wizardStore'
import { t } from '../../i18n'
import { showToast } from '../../components/CyberToast'

export default function StepBackground() {
  const { draft, update } = useWizardStore()
  const fileRef = useRef<HTMLInputElement>(null)

  const handlePortrait = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    // Max 2MB
    if (file.size > 2 * 1024 * 1024) {
      showToast('图片过大，最大2MB', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      update({ portrait: reader.result as string })
    }
    reader.readAsDataURL(file)
  }

  const removePortrait = () => {
    update({ portrait: null })
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('bg.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-6">{t('bg.desc')}</p>

      <div className="grid grid-cols-3 gap-6">
        {/* Left: Portrait */}
        <div className="col-span-1">
          <label className="text-xs text-[var(--color-text-secondary)] block mb-2">角色立绘</label>
          <div className="aspect-[3/4] bg-[var(--color-bg-tertiary)] border-2 border-dashed border-[var(--color-border)] rounded-lg overflow-hidden relative group">
            {draft.portrait ? (
              <>
                <img src={draft.portrait} alt="Portrait" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                  <button onClick={() => fileRef.current?.click()}
                    className="px-3 py-1.5 bg-[var(--color-accent)] text-black text-xs font-bold rounded hover:opacity-80">
                    更换
                  </button>
                  <button onClick={removePortrait}
                    className="px-3 py-1.5 bg-[var(--color-danger)] text-white text-xs font-bold rounded hover:opacity-80">
                    删除
                  </button>
                </div>
              </>
            ) : (
              <button onClick={() => fileRef.current?.click()}
                className="w-full h-full flex flex-col items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-accent)] transition">
                <svg className="w-10 h-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" />
                </svg>
                <span className="text-xs">点击上传立绘</span>
                <span className="text-xs mt-1 opacity-50">JPG/PNG, 最大2MB</span>
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePortrait} className="hidden" />
        </div>

        {/* Right: Text fields */}
        <div className="col-span-2 space-y-4">
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-[var(--color-text-secondary)] block mb-1">{t('bg.name')}</label>
              <input value={draft.name} onChange={e => update({ name: e.target.value })}
                placeholder={t('bg.name')}
                className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-[var(--color-text-secondary)] block mb-1">{t('bg.alias')}</label>
              <input value={draft.alias} onChange={e => update({ alias: e.target.value })}
                placeholder={t('bg.alias')}
                className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-[var(--color-text-secondary)] block mb-1">性别 Gender</label>
              <input value={draft.gender} onChange={e => update({ gender: e.target.value })}
                placeholder="自由填写"
                className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
            </div>
            <div>
              <label className="text-xs text-[var(--color-text-secondary)] block mb-1">年龄 Age</label>
              {(() => {
                const age = draft.birth_date ? Math.floor((new Date('2076-12-25').getTime() - new Date(draft.birth_date).getTime()) / (365.25*24*3600*1000)) : 25
                const setAge = (a: number) => {
                  const clamped = Math.max(16, Math.min(200, a))
                  const old = draft.birth_date || ''
                  const md = old.length >= 10 ? old.slice(5) : '06-15'
                  update({ birth_date: `${2076 - clamped}-${md}` })
                }
                return (
                  <div className="inline-flex items-center bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg">
                    <button type="button" onClick={() => setAge(age - 1)}
                      className="px-2.5 py-1.5 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10 font-mono text-sm transition opacity-60 hover:opacity-100 select-none">‹</button>
                    <span className="px-1 py-1.5 font-mono text-lg font-bold text-[var(--color-text-primary)] min-w-[2.5rem] text-center">{age}</span>
                    <button type="button" onClick={() => setAge(age + 1)}
                      className="px-2.5 py-1.5 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10 font-mono text-sm transition opacity-60 hover:opacity-100 select-none">›</button>
                  </div>
                )
              })()}
              <div className="mt-1 flex gap-1">
                <input
                  value={draft.birth_date ? draft.birth_date.slice(5, 7) : ''}
                  onChange={e => {
                    const old = draft.birth_date || '2051-01-01'
                    const m = e.target.value.padStart(2, '0').slice(0, 2)
                    update({ birth_date: old.slice(0, 5) + m + old.slice(7) })
                  }}
                  placeholder="月" maxLength={2}
                  className="w-10 px-1 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] font-mono text-xs text-center focus:border-[var(--color-accent)] focus:outline-none" />
                <span className="text-[var(--color-text-muted)] text-xs self-center">月</span>
                <input
                  value={draft.birth_date ? draft.birth_date.slice(8, 10) : ''}
                  onChange={e => {
                    const old = draft.birth_date || '2051-01-01'
                    const d = e.target.value.padStart(2, '0').slice(0, 2)
                    update({ birth_date: old.slice(0, 8) + d })
                  }}
                  placeholder="日" maxLength={2}
                  className="w-10 px-1 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)] font-mono text-xs text-center focus:border-[var(--color-accent)] focus:outline-none" />
                <span className="text-[var(--color-text-muted)] text-xs self-center">日</span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs text-[var(--color-text-secondary)] block mb-1">{t('bg.appearance')}</label>
            <textarea value={draft.description} onChange={e => update({ description: e.target.value })}
              placeholder={t('bg.appearancePlaceholder')} rows={3}
              className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none" />
          </div>

          <div>
            <label className="text-xs text-[var(--color-text-secondary)] block mb-1">{t('bg.story')}</label>
            <textarea value={draft.background} onChange={e => update({ background: e.target.value })}
              placeholder={t('bg.storyPlaceholder')} rows={7}
              className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none" />
          </div>
        </div>
      </div>
    </div>
  )
}
