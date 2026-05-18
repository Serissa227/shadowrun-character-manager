import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import type { Room } from '../types'
import Layout from '../components/Layout'

export default function RoomsPage() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)

  useEffect(() => {
    api.listRooms().then(r => setRooms(r.rooms)).catch(console.error)
  }, [])

  const handleJoin = async () => {
    if (!inviteCode.trim()) return
    setError('')
    try {
      const room = await api.joinRoom(inviteCode.trim().toUpperCase())
      setRooms(prev => [room, ...prev.filter(r => r.id !== room.id)])
      setInviteCode('')
    } catch (e: any) {
      setError(e.message)
    }
  }

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold mb-6">My Rooms</h1>

        {/* Join Room */}
        <div className="mb-6 p-4 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)]">
          <h2 className="text-sm font-medium text-[var(--color-text-secondary)] mb-2">Join Room</h2>
          <div className="flex gap-2">
            <input value={inviteCode} onChange={e => setInviteCode(e.target.value)}
              placeholder="Enter invite code" maxLength={6}
              className="flex-1 px-4 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] font-mono text-lg tracking-widest uppercase focus:border-[var(--color-accent)] focus:outline-none"
              onKeyDown={e => e.key === 'Enter' && handleJoin()} />
            <button onClick={handleJoin}
              className="px-6 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90">
              Join
            </button>
          </div>
          {error && <p className="text-[var(--color-danger)] text-sm mt-2">{error}</p>}
        </div>

        {/* Room List */}
        <div className="space-y-3">
          {rooms.map(r => (
            <button key={r.id} onClick={() => navigate(`/rooms/${r.id}`)}
              className="w-full text-left p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)] hover:border-[var(--color-accent)] transition">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-lg">{r.name}</h3>
                  <p className="text-[var(--color-text-secondary)] text-sm">
                    {r.gm_id === user?.id ? 'You are the GM' : 'Player'}
                  </p>
                </div>
                <span className="text-[var(--color-accent)]">&rarr;</span>
              </div>
            </button>
          ))}
          {rooms.length === 0 && (
            <p className="text-[var(--color-text-muted)] text-center py-12">
              No rooms yet. Enter an invite code above to join.
            </p>
          )}
        </div>
      </div>
    </Layout>
  )
}
