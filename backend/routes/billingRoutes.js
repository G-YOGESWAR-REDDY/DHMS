const express = require('express');
const router = express.Router();
const verifyJWT = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');

const {
  getInvoice,
  createRazorpayOrder,
  verifyPayment,
  razorpayWebhook,
  submitManualPayment,
  verifyPaymentAdmin
} = require('../controllers/billingController');
const upload = require('../middleware/uploadMiddleware');
// Duplicate checkRole removed

// 1. PUBLIC ROUTES (No JWT) - Webhooks from Razorpay
router.post('/webhook', razorpayWebhook);

// 2. PROTECTED ROUTES (Requires JWT)
router.use(verifyJWT);

// GET /api/billing/invoice/:appointmentId  --> View bill
router.get('/invoice/:appointmentId', getInvoice);

// POST /api/billing/create-order  --> Trigger Razorpay order creation
router.post('/create-order', createRazorpayOrder);

// POST /api/billing/verify-payment --> Verify sign and update status
router.post('/verify-payment', verifyPayment);

// POST /api/billing/submit-manual-payment --> Submit screenshot and ref
router.post('/submit-manual-payment', upload.single('screenshot'), submitManualPayment);

// POST /api/billing/verify-admin --> Admin approves/rejects
router.post('/verify-admin', checkRole(['ADMIN']), verifyPaymentAdmin);

module.exports = router;
