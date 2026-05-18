import { useEffect, useRef, useCallback, useState } from 'react'
import { useAuthStore } from './authStore'

export interface WsMessage {
  type: string
  [key: string]: any
}

/**
 * WebSocket hook for room real-time sync.
 * Auto-connects when roomId is provided, auto-reconnects on disconnect.
 */
export function useWebSocket(roomId: string | null, onMessage?: (msg: WsMessage) => void) {
  const token = useAuthStore(s => s.token)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [connected, setConnected] = useState(false)
  const [messages, setMessages] = useState<WsMessage[]>([])

  const connect = useCallback(() => {
    if (!roomId || !token) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const url = `${protocol}//${host}/ws?token=${encodeURIComponent(token)}&room_id=${encodeURIComponent(roomId)}`

    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      console.log('[WS] Connected to room', roomId)
    }

    ws.onmessage = (event) => {
      try {
        const msg: WsMessage = JSON.parse(event.data)
        setMessages(prev => [...prev.slice(-99), msg])
        onMessage?.(msg)
      } catch (e) {
        console.warn('[WS] Invalid message:', event.data)
      }
    }

    ws.onclose = () => {
      setConnected(false)
      console.log('[WS] Disconnected, reconnecting in 3s...')
      reconnectTimer.current = setTimeout(connect, 3000)
    }

    ws.onerror = (err) => {
      console.error('[WS] Error:', err)
      ws.close()
    }
  }, [roomId, token, onMessage])

  useEffect(() => {
    connect()
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  const send = useCallback((msg: WsMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg))
    }
  }, [])

  return { connected, messages, send }
}
