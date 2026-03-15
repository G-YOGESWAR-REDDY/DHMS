const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

// Import Routes
const authRoutes = require('./routes/authRoutes');
const patientRoutes = require('./routes/patientRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const path = require('path');
const billingRoutes = require('./routes/billingRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const chatRoutes = require('./routes/chatRoutes');
const labRoutes = require('./routes/labRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const labStaffRoutes = require('./routes/labStaffRoutes');
const { saveMessage } = require('./controllers/chatController');

// Create the Express app
const app = express();
// Serve static files from the uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware (Helpers that run before our routes)
app.use(helmet()); // Security headers
app.use(cors()); // Allows our frontend to talk to our backend
app.use(express.json()); // Allows our server to understand JSON data

// Rate Limiting: Prevent brute force/DOS
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  max: 500, 
  message: { message: "Too many requests from this IP, please try again later." }
});
app.use('/api/', limiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/lab', labRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/lab-staff', labStaffRoutes);




// Socket.io Logic
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('join_room', (roomId) => {
    socket.join(roomId);
    console.log(`User ${socket.id} joined room: ${roomId}`);
  });

  socket.on('send_message', async (data) => {
    // data = { senderId, receiverId, content, caseId, appointmentId, roomId }
    const savedMsg = await saveMessage(data);
    if (savedMsg) {
      const roomToEmit = data.roomId || (data.appointmentId ? `appt:${data.appointmentId}` : data.caseId);
      io.to(roomToEmit).emit('receive_message', savedMsg);
    }
  });

  socket.on('start_call', (data) => {
    // data = { roomId, meetingLink }
    console.log(`Call started in room: ${data.roomId}`);
    io.to(data.roomId).emit('incoming_call', { 
      meetingLink: data.meetingLink,
      roomId: data.roomId 
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

// Global Error Handler (Production Readiness)
app.use((err, req, res, next) => {
    console.error('SERVER_ERROR:', err.stack);
    const status = err.status || 500;
    const message = (process.env.NODE_ENV === 'production' && status === 500) 
        ? 'Internal Server Error. Please contact support.' 
        : err.message;
    
    res.status(status).json({ success: false, message });
});

// A simple test route to make sure it works!
app.get('/', (req, res) => {
    res.send('Welcome to the DHMS Backend Server with Real-time Chat! 🚀');
});

// Decide what port the server will run on (default to 5000)
const PORT = process.env.PORT || 5000;

// Start the server
server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
