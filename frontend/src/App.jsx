import { useState, useEffect } from 'react'
import ConversationList from './components/ConversationList'
import ChatWindow from './components/ChatWindow'
import MessageInput from './components/MessageInput'
import Dashboard from './components/Dashboard'

function App() {
  const [conversations, setConversations] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([])
  const [activeTab, setActiveTab] = useState('chat')

  useEffect(() => {
    fetch('http://localhost:4000/api/chat/conversations')
      .then(res => res.json())
      .then(data => setConversations(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [])

  const tabStyle = (tab) => ({
    padding: '8px 20px',
    cursor: 'pointer',
    border: 'none',
    borderBottom: activeTab === tab ? '2px solid #0070f3' : '2px solid transparent',
    backgroundColor: 'transparent',
    color: activeTab === tab ? '#fff' : '#888',
    fontSize: '14px',
    fontWeight: activeTab === tab ? 'bold' : 'normal',
  })

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif', backgroundColor: '#121212' }}>
      <ConversationList
        conversations={conversations}
        activeSessionId={activeSessionId}
        setActiveSessionId={setActiveSessionId}
        setMessages={setMessages}
        setConversations={setConversations}
      />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', borderBottom: '1px solid #2a2a2a', backgroundColor: '#121212' }}>
          <button style={tabStyle('chat')} onClick={() => setActiveTab('chat')}>Chat</button>
          <button style={tabStyle('dashboard')} onClick={() => setActiveTab('dashboard')}>Dashboard</button>
        </div>

        {activeTab === 'chat' ? (
          <>
            <ChatWindow messages={messages} />
            <MessageInput
              activeSessionId={activeSessionId}
              setActiveSessionId={setActiveSessionId}
              messages={messages}
              setMessages={setMessages}
              setConversations={setConversations}
            />
          </>
        ) : (
          <Dashboard />
        )}
      </div>
    </div>
  )
}

export default App
