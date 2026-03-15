const express = require('express');
const router = express.Router();
const labStaffController = require('../controllers/labStaffController');
const verifyJWT = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');

// Configure Multer for lab reports
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/reports/');
  },
  filename: (req, file, cb) => {
    cb(null, `lab-result-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const upload = multer({ storage: storage });

router.get('/orders', verifyJWT, labStaffController.getAllLabOrders);
router.post('/complete', verifyJWT, upload.single('report'), labStaffController.completeLabOrder);

module.exports = router;
