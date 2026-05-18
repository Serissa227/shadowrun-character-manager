import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { UserAdminInfo, InviteCode, Room } from '../types'
import Layout from '../components/Layout'

/** Room item with two-click delete */
function RoomItem({ room: r, onDelete }: { room: Room; onDelete: () => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <div className="flex items-center justify-between p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
      <div>
        <div className="font-medium">{r.name}</div>
        <div className="text-[var(--color-text-secondary)] text-sm font-mono mt-1">
          Karma: {r.karma_budget} | Code: {r.invite_code}
        </div>
      </div>
      {confirmDelete ? (
        <div className="flex gap-1">
          <button onClick={() => { onDelete(); setConfirmDelete(false) }}
            className="px-3 py-1 text-xs bg-[var(--color-danger)] text-white rounded hover:opacity-80">
            确认删除
          </button>
          <button onClick={() => setConfirmDelete(false)}
            className="px-3 py-1 text-xs border border-[var(--color-border)] text-[var(--color-text-secondary)] rounded hover:bg-[var(--color-bg-tertiary)]">
            取消
          </button>
        </div>
      ) : (
        <button onClick={() => setConfirmDelete(true)}
          className="px-3 py-1 text-xs text-[var(--color-danger)] border border-[var(--color-danger)] rounded hover:bg-[var(--color-danger)] hover:text-white transition">
          删除
        </button>
      )}
    </div>
  )
}

export default function AdminPage() {
  const [users, setUsers] = useState<UserAdminInfo[]>([])
  const [invites, setInvites] = useState<InviteCode[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [newRoomName, setNewRoomName] = useState('')
  const [newRoomKarma, setNewRoomKarma] = useState(800)
  const [newRoomBilling, setNewRoomBilling] = useState('2077-02')
  const [inviteRoomId, setInviteRoomId] = useState('')
  const [inviteMaxUses, setInviteMaxUses] = useState(5)
  const [tab, setTab] = useState<'users' | 'rooms' | 'invites'>('users')

  const reload = async () => {
    try {
      const [u, i, r] = await Promise.all([api.listUsers(), api.listInvites(), api.listRooms()])
      setUsers(u)
      setInvites(i)
      setRooms(r.rooms)
    } catch (e) { console.error(e) }
  }

  useEffect(() => { reload() }, [])

  const handleCreateRoom = async () => {
    if (!newRoomName.trim()) return
    await api.createRoom(newRoomName.trim(), undefined, newRoomKarma, newRoomBilling)
    setNewRoomName('')
    reload()
  }

  const handleCreateInvite = async () => {
    if (!inviteRoomId) return
    await api.createInvite(inviteRoomId, inviteMaxUses)
    reload()
  }

  const tabs = [
    { key: 'users', label: 'Users' },
    { key: 'rooms', label: 'Rooms' },
    { key: 'invites', label: 'Invites' },
  ] as const

  return (
    <Layout>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">Admin Panel</h1>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-[var(--color-border)]">
          {tabs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2 text-sm font-medium transition ${tab === t.key
                ? 'text-[var(--color-accent)] border-b-2 border-[var(--color-accent)]'
                : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Users Tab */}
        {tab === 'users' && (
          <div className="space-y-2">
            {users.map(u => (
              <div key={u.id} className="flex items-center justify-between p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                <div>
                  <span className="font-medium">{u.display_name}</span>
                  <span className="text-[var(--color-text-secondary)] text-sm ml-2">@{u.username}</span>
                  <span className={`ml-2 px-2 py-0.5 rounded text-xs font-mono ${
                    u.role === 'admin' ? 'bg-[var(--color-accent-purple)] text-white'
                    : u.role === 'gm' ? 'bg-[var(--color-accent)] text-black'
                    : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]'
                  }`}>{u.role}</span>
                  {!u.is_approved && <span className="ml-2 text-[var(--color-warning)] text-xs">Pending</span>}
                </div>
                {u.role !== 'admin' && (
                  <div className="flex gap-2">
                    {!u.is_approved && (
                      <button onClick={() => { api.approveUser(u.id).then(reload) }}
                        className="px-3 py-1 text-xs bg-[var(--color-success)] text-black rounded hover:opacity-80">
                        Approve
                      </button>
                    )}
                    <select value={u.role} onChange={e => { api.setUserRole(u.id, e.target.value).then(reload) }}
                      className="px-2 py-1 text-xs bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-[var(--color-text-primary)]">
                      <option value="player">Player</option>
                      <option value="gm">GM</option>
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Rooms Tab */}
        {tab === 'rooms' && (
          <div>
            <div className="flex gap-2 mb-4 items-end">
              <div className="flex-1">
                <label className="text-xs text-[var(--color-text-secondary)] mb-1 block">房间名称</label>
                <input value={newRoomName} onChange={e => setNewRoomName(e.target.value)}
                  placeholder="Room name" className="w-full px-4 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <div className="w-28">
                <label className="text-xs text-[var(--color-text-secondary)] mb-1 block">Karma</label>
                <input type="number" value={newRoomKarma} onChange={e => setNewRoomKarma(+e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] font-mono" />
              </div>
              <div className="w-28">
                <label className="text-xs text-[var(--color-text-secondary)] mb-1 block">开始计费</label>
                <input value={newRoomBilling} onChange={e => setNewRoomBilling(e.target.value)}
                  placeholder="2077-02"
                  className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] font-mono text-xs" />
              </div>
              <button onClick={handleCreateRoom}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90">
                创建房间
              </button>
            </div>
            <div className="space-y-2">
              {rooms.map(r => (
                <RoomItem key={r.id} room={r} onDelete={async () => { await api.deleteRoom(r.id); reload() }} />
              ))}
            </div>
          </div>
        )}

        {/* Invites Tab */}
        {tab === 'invites' && (
          <div>
            <div className="flex gap-2 mb-4 items-end">
              <div className="flex-1">
                <label className="text-xs text-[var(--color-text-secondary)] mb-1 block">Room</label>
                <select value={inviteRoomId} onChange={e => setInviteRoomId(e.target.value)}
                  className="w-full px-4 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)]">
                  <option value="">Select room...</option>
                  {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div className="w-24">
                <label className="text-xs text-[var(--color-text-secondary)] mb-1 block">Max Uses</label>
                <input type="number" value={inviteMaxUses} onChange={e => setInviteMaxUses(+e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)]" />
              </div>
              <button onClick={handleCreateInvite}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90">
                Generate
              </button>
            </div>
            <div className="space-y-2">
              {invites.map(inv => (
                <div key={inv.code} className={`flex items-center justify-between p-3 rounded-lg border ${
                  inv.is_active ? 'bg-[var(--color-bg-card)] border-[var(--color-border)]' : 'bg-[var(--color-bg-tertiary)] border-transparent opacity-50'
                }`}>
                  <div>
                    <span className="font-mono text-lg font-bold text-[var(--color-accent)] tracking-wider">{inv.code}</span>
                    <span className="text-[var(--color-text-secondary)] text-sm ml-3">
                      {inv.room_name || 'No room'} | {inv.used_count}/{inv.max_uses} used
                    </span>
                  </div>
                  {inv.is_active && (
                    <button onClick={() => { api.deactivateInvite(inv.code).then(reload) }}
                      className="px-3 py-1 text-xs text-[var(--color-danger)] border border-[var(--color-danger)] rounded hover:bg-[var(--color-danger)] hover:text-white transition">
                      Deactivate
                    </button>
                  )}
                </div>
              ))}
              {invites.length === 0 && (
                <p className="text-[var(--color-text-muted)] text-center py-8">No invite codes yet</p>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
