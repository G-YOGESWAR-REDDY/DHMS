const express = require('express');
const router = express.Router();
const labStaffController = require('../controllers/labStaffController');
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

router.use(verifyJWT, checkRole(['LAB_STAFF', 'ADMIN']));

router.get('/orders', labStaffController.getAllLabOrders);
router.post('/complete', upload.single('report'), labStaffController.completeLabOrder);

module.exports = router;
