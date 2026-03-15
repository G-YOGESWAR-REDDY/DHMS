const prisma = require('../config/database');

const getChatHistory = async (req, res) => {
  try {
    const { identifier } = req.params; // Can be caseId OR appointmentId
    const { isAppointment } = req.query;

    const where = isAppointment === 'true' 
      ? { appointment_id: parseInt(identifier) }
      : { case_id: identifier };

    // Fetch messages for this context
    const messages = await prisma.message.findMany({
      where,
      orderBy: { timestamp: 'asc' }, // Changed from created_at
      include: {
        sender: { select: { id: true, name: true, role: true } }
      }
    });

    res.status(200).json({ messages });
  } catch (error) {
    console.error('Get Chat History Error:', error);
    res.status(500).json({ message: 'Error fetching chat history.' });
  }
};

const saveMessage = async (data) => {
  try {
    const { senderId, receiverId, content, caseId, appointmentId, messageId } = data;
    console.log(`[CHAT] Saving message from ${senderId} to ${receiverId} (Appt: ${appointmentId})`);
    
    if (!senderId || !receiverId) {
      console.error("[CHAT] Missing senderId or receiverId:", { senderId, receiverId });
      return null;
    }

    const message = await prisma.message.create({
      data: {
        message_id: messageId || null,
        sender_id: senderId,
        receiver_id: receiverId,
        message_text: content, // Map content -> message_text
        case_id: caseId,
        appointment_id: appointmentId ? parseInt(appointmentId) : null
      },
      include: {
        sender: { select: { id: true, name: true, role: true } }
      }
    });
    return message;
  } catch (error) {
    console.error('Save Message Error:', error);
    return null;
  }
};

module.exports = { getChatHistory, saveMessage };
