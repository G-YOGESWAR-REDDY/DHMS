const express = require('express');
const router = express.Router();
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');
const {
  registerDoctor,
  getAllDoctors,
  getDoctorAppointments,
  getDoctorPatients,
  updateAppointmentStatus,
  getMyDoctorProfile,
  updateDoctorProfile
} = require('../controllers/doctorController');

// Static routes FIRST
// POST /api/doctors/register
router.post('/register', verifyJWT, checkRole(['DOCTOR', 'ADMIN']), registerDoctor);

// GET /api/doctors/all
router.get('/all', verifyJWT, getAllDoctors);

// GET /api/doctors/me
router.get('/me', verifyJWT, checkRole(['DOCTOR']), getMyDoctorProfile);

// GET /api/doctors/appointments
router.get('/appointments', verifyJWT, checkRole(['DOCTOR']), getDoctorAppointments);

// GET /api/doctors/patients
router.get('/patients', verifyJWT, checkRole(['DOCTOR']), getDoctorPatients);

// PUT /api/doctors/update-appointment/:id
router.put('/update-appointment/:id', verifyJWT, checkRole(['DOCTOR']), updateAppointmentStatus);

// PUT /api/doctors/update-profile
router.put('/update-profile', verifyJWT, checkRole(['DOCTOR']), updateDoctorProfile);

module.exports = router;
