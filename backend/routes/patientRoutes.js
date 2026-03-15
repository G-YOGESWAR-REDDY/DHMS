const express = require('express');
const router = express.Router();
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');
const {
  registerPatient,
  getMyProfile,
  updateProfile,
  getPatientById,
} = require('../controllers/patientController');

// Static routes FIRST (must come before dynamic /:patientId)
// POST /api/patients/register
router.post('/register', verifyJWT, checkRole(['PATIENT']), registerPatient);

// GET /api/patients/me
router.get('/me', verifyJWT, checkRole(['PATIENT']), getMyProfile);

// PUT /api/patients/update
router.put('/update', verifyJWT, checkRole(['PATIENT']), updateProfile);

// Dynamic route LAST to avoid capturing static paths
// GET /api/patients/:patientId
router.get('/:patientId', verifyJWT, checkRole(['DOCTOR', 'ADMIN']), getPatientById);

module.exports = router;

