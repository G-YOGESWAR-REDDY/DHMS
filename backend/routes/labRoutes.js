const express = require('express');
const router = express.Router();
const labController = require('../controllers/labController');
const verifyJWT = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Routes
router.post('/upload', verifyJWT, upload.single('report'), labController.uploadLabReport);
router.get('/my-reports', verifyJWT, labController.getMyReports);
router.get('/patient-reports/:patientId', verifyJWT, labController.getPatientReportsForDoctor);
router.post('/order', verifyJWT, labController.createLabOrder);
router.get('/orders/:appointmentId', verifyJWT, labController.getLabOrders);

module.exports = router;
