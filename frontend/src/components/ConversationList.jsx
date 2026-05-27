function ConversationList({ conversations, activeSessionId, setActiveSessionId, setMessages, setConversations }) {

  const startNewChat = () => {
    setActiveSessionId(null)
    setMessages([])
  }

  const resumeConversation = async (conv) => {
    setActiveSessionId(conv.id)
    try {
      const res = await fetch(`http://localhost:4000/api/chat/conversations/${conv.id}/messages`)
      const messages = await res.json()
      setMessages(messages)
    } catch (err) {
      setMessages([])
    }
  }

  const cancelConversation = async (e, convId) => {
    e.stopPropagation()
    try {
      await fetch(`http://localhost:4000/api/chat/conversations/${convId}`, { method: 'DELETE' })
    } catch (err) {
      console.error('Failed to delete conversation:', err)
    }
    setConversations(prev => prev.filter(c => c.id !== convId))
    if (activeSessionId === convId) {
      setActiveSessionId(null)
      setMessages([])
    }
  }

  return (
    <div style={{
      width: '260px',
      backgroundColor: '#1e1e1e',
      color: '#fff',
      display: 'flex',
      flexDirection: 'column',
      padding: '16px',
      gap: '8px',
      overflowY: 'auto',
    }}>
      <h2 style={{ margin: 0, fontSize: '16px', color: '#fff' }}>Conversations</h2>

      <button
        onClick={startNewChat}
        style={{
          padding: '10px',
          backgroundColor: '#0070f3',
          color: '#fff',
          border: 'none',
          borderRadius: '8px',
          cursor: 'pointer',
          fontWeight: 'bold',
        }}
      >
        + New Chat
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
        {conversations.length === 0 && (
          <p style={{ color: '#666', fontSize: '13px' }}>No conversations yet</p>
        )}
        {conversations.map(conv => (
          <div
            key={conv.id}
            onClick={() => resumeConversation(conv)}
            style={{
              padding: '10px',
              borderRadius: '8px',
              backgroundColor: activeSessionId === conv.id ? '#333' : 'transparent',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              border: activeSessionId === conv.id ? '1px solid #555' : '1px solid transparent',
            }}
          >
            <span style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {conv.title || 'Untitled'}
            </span>
            <button
              onClick={(e) => cancelConversation(e, conv.id)}
              style={{
                background: 'none',
                border: 'none',
                color: '#ff4444',
                cursor: 'pointer',
                fontSize: '16px',
                padding: '0 4px',
                flexShrink: 0,
              }}
              title="Cancel conversation"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default ConversationList
