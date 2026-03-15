const express = require('express');
const router = express.Router();
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');

const {
  getDashboardStats,
  getAllUsers,
  getAllAppointments,
  updateUser,
} = require('../controllers/adminController');

// All admin routes require authentication and the ADMIN role
router.use(verifyJWT, checkRole(['ADMIN']));

// GET /api/admin/dashboard  --> High-level statistics
router.get('/dashboard', getDashboardStats);

// GET /api/admin/users  --> List all users in the system
router.get('/users', getAllUsers);

// GET /api/admin/appointments  --> List all appointments
router.get('/appointments', getAllAppointments);

// PUT /api/admin/update-user/:id  --> Update user role
router.put('/update-user/:id', updateUser);

module.exports = router;
