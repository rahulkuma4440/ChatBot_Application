import { useState, useEffect } from 'react'
import ConversationList from './components/ConversationList'
import ChatWindow from './components/ChatWindow'
import MessageInput from './components/MessageInput'

function App() {
  const [conversations, setConversations] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [messages, setMessages] = useState([])

  useEffect(() => {
    fetch('http://localhost:4000/api/chat/conversations')
      .then(res => res.json())
      .then(data => setConversations(data))
      .catch(() => {})
  }, [])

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
        <ChatWindow messages={messages} />
        <MessageInput
          activeSessionId={activeSessionId}
          setActiveSessionId={setActiveSessionId}
          messages={messages}
          setMessages={setMessages}
          setConversations={setConversations}
        />
      </div>
    </div>
  )
}

export default App
