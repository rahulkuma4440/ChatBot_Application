import { useState } from 'react'

function MessageInput({ activeSessionId, setActiveSessionId, messages, setMessages, setConversations }) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [provider, setProvider] = useState('groq')

  const sendMessage = async () => {
    if (!input.trim() || loading) return

    const userMessage = { role: 'user', content: input }
    const updatedMessages = [...messages, userMessage]
    setMessages(updatedMessages)
    const currentInput = input
    setInput('')
    setLoading(true)

    const conversationHistory = updatedMessages
      .slice(0, -1)
      .map(({ role, content }) => ({ role, content }))

    try {
      const response = await fetch('http://localhost:4000/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: currentInput, sessionId: activeSessionId, conversationHistory, provider }),
      })

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let assistantContent = ''
      let sessionSet = false

      setMessages([...updatedMessages, { role: 'assistant', content: '' }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const text = decoder.decode(value)
        const lines = text.split('\n').filter(l => l.startsWith('data: '))

        for (const line of lines) {
          const data = line.replace('data: ', '').trim()
          if (data === '[DONE]') break

          const parsed = JSON.parse(data)

          if (parsed.sessionId && !sessionSet && !activeSessionId) {
            sessionSet = true
            setActiveSessionId(parsed.sessionId)
            setConversations(prev => [
              { id: parsed.sessionId, title: currentInput.slice(0, 40) },
              ...prev,
            ])
          }

          if (parsed.chunk) {
            assistantContent += parsed.chunk
            setMessages([...updatedMessages, { role: 'assistant', content: assistantContent }])
          }
        }
      }
    } catch (err) {
      setMessages([...updatedMessages, { role: 'assistant', content: 'Error: could not get a response.' }])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div style={{ backgroundColor: '#121212', borderTop: '1px solid #2a2a2a' }}>
      <div style={{ padding: '8px 16px 0', display: 'flex', gap: '8px', alignItems: 'center' }}>
        <span style={{ color: '#888', fontSize: '12px' }}>Provider:</span>
        {['groq', 'openai'].map(p => (
          <button
            key={p}
            onClick={() => setProvider(p)}
            style={{
              padding: '4px 12px',
              borderRadius: '20px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              backgroundColor: provider === p ? '#0070f3' : '#2a2a2a',
              color: '#fff',
            }}
          >
            {p}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', padding: '10px 16px 16px', gap: '10px' }}>
      <textarea
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a message... (Enter to send)"
        rows={2}
        style={{
          flex: 1,
          padding: '10px',
          borderRadius: '8px',
          border: '1px solid #333',
          resize: 'none',
          fontSize: '14px',
          backgroundColor: '#2a2a2a',
          color: '#fff',
        }}
      />
      <button
        onClick={sendMessage}
        disabled={loading || !input.trim()}
        style={{
          padding: '0 20px',
          backgroundColor: '#0070f3',
          color: '#fff',
          border: 'none',
          borderRadius: '8px',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: '14px',
          opacity: loading || !input.trim() ? 0.6 : 1,
        }}
      >
        {loading ? '...' : 'Send'}
      </button>
    </div>
    </div>
  )
}

export default MessageInput
