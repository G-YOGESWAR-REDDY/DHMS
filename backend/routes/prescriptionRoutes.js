const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { getPrescription, getMyPrescriptionHistory } = require('../controllers/prescriptionController');

// Get prescription for a specific appointment
// (Only accessible to the patient who owns the appointment)
router.get('/:appointmentId', auth, getPrescription);
router.get('/my/history', auth, getMyPrescriptionHistory);

module.exports = router;

module.exports = router;
