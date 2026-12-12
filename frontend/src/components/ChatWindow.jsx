import React, { useState, useEffect, useRef } from 'react';
import api, { socket } from '../services/api';
import { Send, X, MessageSquare } from 'lucide-react';

const ChatWindow = ({ caseId, appointmentId, currentUser, receiverId, receiverName, onClose }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const messagesEndRef = useRef(null);

  // Standardizing room to appointmentId as per requirement
  const roomId = appointmentId ? appointmentId.toString() : caseId;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const [isConnected, setIsConnected] = useState(socket.connected);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchHistory = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const identifier = appointmentId || caseId;
      const res = await api.get(`/chat/history/${identifier}${appointmentId ? '?isAppointment=true' : ''}`);
      setMessages(res.data.messages || []);
    } catch (err) {
      console.error("Error fetching chat history", err);
      setError("Failed to load message history. Retrying...");
    } finally {
      setLoading(false);
    }
  }, [appointmentId, caseId]);

  useEffect(() => {
    // 1. Join the specific room
    if (roomId) {
      socket.emit('join_room', roomId);
      fetchHistory();
    }

    // 2. Connection listeners
    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);
    
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    // 3. Listen for incoming messages
    socket.on('receive_message', (message) => {
      // Standardize check
      const isMatch = appointmentId 
        ? message.appointment_id === parseInt(appointmentId)
        : message.case_id === caseId;

      if (isMatch) {
        setMessages((prev) => [...prev, message]);
      }
    });

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('receive_message');
    };
  }, [roomId, appointmentId, caseId, fetchHistory]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const messageData = {
      senderId: currentUser.id,
      senderName: currentUser.name,
      receiverId: receiverId,
      content: newMessage,
      caseId: caseId,
      appointmentId: appointmentId,
      roomId: roomId
    };

    socket.emit('send_message', messageData);
    setNewMessage('');
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MessageSquare size={18} />
          <span>Chat with {receiverName}</span>
          <span style={{ 
            width: '8px', 
            height: '8px', 
            borderRadius: '50%', 
            backgroundColor: isConnected ? '#10b981' : '#ef4444',
            display: 'inline-block',
            marginLeft: '4px',
            boxShadow: isConnected ? '0 0 5px #10b981' : '0 0 5px #ef4444'
          }} title={isConnected ? 'Connected' : 'Disconnected'}></span>
        </div>
        <button className="chat-close" onClick={onClose}><X size={18} /></button>
      </div>
      
      <div className="chat-messages" style={{ display: 'flex', flexDirection: 'column', gap: '8px', minHeight: '300px' }}>
        {loading && <div style={{textAlign: 'center', color: '#666', padding: '1rem'}}>Loading history...</div>}
        {error && <div style={{textAlign: 'center', color: 'red', padding: '1rem', fontSize: '0.8rem'}}>{error}</div>}
        {!loading && messages.length === 0 && !error && (
          <div style={{ textAlign: 'center', color: '#999', marginTop: '2rem' }}>
             <MessageSquare size={48} style={{ opacity: 0.2, marginBottom: '1rem' }} />
             <p>No messages yet. Start the conversation!</p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div key={idx} className={`message-bubble ${msg.sender_id === currentUser.id ? 'sent' : 'received'}`} 
               style={{ 
                 maxWidth: '80%', 
                 padding: '8px 12px', 
                 borderRadius: '12px',
                 alignSelf: msg.sender_id === currentUser.id ? 'flex-end' : 'flex-start',
                 backgroundColor: msg.sender_id === currentUser.id ? '#dcf8c6' : '#fff',
                 boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                 position: 'relative'
               }}>
            <div className="message-content" style={{ color: '#303030' }}>{msg.message_text}</div>
            <div className="message-time" style={{ fontSize: '0.7rem', color: '#888', textAlign: 'right', marginTop: '4px' }}>
              {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input" onSubmit={handleSendMessage}>
        <input 
          type="text" 
          placeholder="Type a message..." 
          value={newMessage} 
          onChange={(e) => setNewMessage(e.target.value)}
        />
        <button type="submit" disabled={!newMessage.trim()}><Send size={18} /></button>
      </form>
    </div>
  );
};

export default ChatWindow;
