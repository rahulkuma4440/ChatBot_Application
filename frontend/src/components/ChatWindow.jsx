import { useEffect, useRef } from 'react'

function ChatWindow({ messages }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div style={{
      flex: 1,
      overflowY: 'auto',
      padding: '20px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      backgroundColor: '#121212',
    }}>
      {messages.length === 0 && (
        <p style={{ color: '#555', textAlign: 'center', marginTop: '40px' }}>
          Start a conversation...
        </p>
      )}
      {messages.map((msg, i) => (
        <div key={i} style={{
          alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
          backgroundColor: msg.role === 'user' ? '#0070f3' : '#2a2a2a',
          color: '#fff',
          padding: '10px 16px',
          borderRadius: '18px',
          maxWidth: '70%',
          whiteSpace: 'pre-wrap',
        }}>
          {msg.content}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )
}

export default ChatWindow
