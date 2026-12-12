const express = require('express');
const router = express.Router();
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');

const {
  getAvailableSlots,
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus
} = require('../controllers/appointmentController');

// GET /api/appointments/slots/:doctorId?date=YYYY-MM-DD
// Available for anyone logged in (Patient or Doctor)
router.get('/slots/:doctorId', verifyJWT, getAvailableSlots);

// POST /api/appointments/book  --> Patient books a slot
router.post('/book', verifyJWT, checkRole(['PATIENT']), bookAppointment);

// GET /api/appointments/my-appointments  --> Patient views their own bookings
router.get('/my-appointments', verifyJWT, checkRole(['PATIENT']), getMyAppointments);

// PUT /api/appointments/cancel/:id  --> Cancel a booking
router.put('/cancel/:id', verifyJWT, cancelAppointment);

// PUT /api/appointments/update/:id  --> General update (Doctor or Admin only)
router.put('/update/:id', verifyJWT, checkRole(['DOCTOR', 'ADMIN']), updateAppointmentStatus);

module.exports = router;
