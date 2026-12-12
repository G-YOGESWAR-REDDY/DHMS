const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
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

const allowedOrigins = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173'];

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});

// Middleware (Helpers that run before our routes)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // Security headers
app.use(cors({ origin: allowedOrigins })); // Restrict CORS to configured frontend origins
app.use(express.json()); // Allows our server to understand JSON data

// Protect uploaded PHI/files with JWT (supports Authorization header or ?token= for img/links)
const verifyUploadAccess = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = (authHeader && authHeader.split(' ')[1]) || req.query.token;
  if (!token) {
    return res.status(401).json({ message: 'Access denied. Authentication required.' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(403).json({ message: 'Invalid or expired token.' });
  }
};

// Serve static files from the uploads folder behind authentication
app.use('/uploads', verifyUploadAccess, express.static(path.join(__dirname, 'uploads')));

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




// Socket.io JWT Authentication
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
  if (!token) {
    return next(new Error('Authentication required'));
  }
  try {
    socket.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    next(new Error('Invalid or expired token'));
  }
});

// Socket.io Logic
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id, 'User:', socket.user?.id);

  socket.on('join_room', (roomId) => {
    socket.join(roomId);
  });

  socket.on('send_message', async (data) => {
    // Enforce authenticated senderId from JWT rather than trusting client payload
    const savedMsg = await saveMessage({
      ...data,
      senderId: socket.user.id,
    });
    if (savedMsg) {
      const roomToEmit = data.roomId || (data.appointmentId ? `appt:${data.appointmentId}` : data.caseId);
      io.to(roomToEmit).emit('receive_message', savedMsg);
    }
  });

  socket.on('start_call', (data) => {
    if (socket.user.role !== 'DOCTOR' && socket.user.role !== 'ADMIN') return;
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
