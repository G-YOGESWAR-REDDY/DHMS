const prisma = require('../config/database');
const Razorpay = require('razorpay');
const crypto = require('crypto');

let razorpay;
try {
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_ID !== 'rzp_test_placeholder') {
    razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  } else {
    console.warn("billingController: Razorpay keys missing/placeholder. Online payments will be disabled.");
  }
} catch (e) {
  console.error("billingController: Razorpay initialization failed:", e.message);
}

// -----------------------------------------------
// GET Invoice Details for an Appointment
// -----------------------------------------------
const getInvoice = async (req, res) => {
  try {
    const apptId = parseInt(req.params.appointmentId);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const appointment = await prisma.appointment.findUnique({
      where: { id: apptId },
      include: {
        patient: { include: { user: { select: { id: true, name: true, phone: true } } } },
        doctor: { select: { user_id: true, consultation_fee: true, user: { select: { name: true } } } },
      },
    });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    const isAuthorized =
      req.user.role === 'ADMIN' ||
      appointment.patient.user.id === req.user.id ||
      appointment.doctor.user_id === req.user.id;
    if (!isAuthorized) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    // Use dynamic fee from doctor profile or fallback to 500
    const consultationFee = (appointment.doctor?.consultation_fee > 0) 
      ? appointment.doctor.consultation_fee 
      : 500.00;
      
    const taxRate = 0.18; // 18% Tax
    const taxAmount = consultationFee * taxRate;
    const totalAmount = consultationFee + taxAmount;

    res.status(200).json({
      invoice: {
        appointment_id: appointment.id,
        patient_name: appointment.patient.user.name,
        doctor_name: appointment.doctor.user.name,
        department: appointment.department,
        date: appointment.slot_time,
        payment_status: appointment.payment_status,
        fees: {
          consultation: consultationFee,
          tax: taxAmount,
          total: totalAmount,
        }
      }
    });

  } catch (error) {
    console.error('Get Invoice Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// POST Create Razorpay Order
// -----------------------------------------------
const createRazorpayOrder = async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(503).json({ message: 'Online payment gateway is not configured.' });
    }

    const { appointmentId } = req.body;
    const apptId = parseInt(appointmentId);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const appointment = await prisma.appointment.findUnique({
      where: { id: apptId },
      include: { doctor: true, patient: true }
    });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    if (req.user.role !== 'ADMIN' && appointment.patient.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    if (appointment.payment_status === 'PAID') {
      return res.status(400).json({ message: 'Appointment is already paid.' });
    }

    const consultationFee = (appointment.doctor?.consultation_fee > 0) 
      ? appointment.doctor.consultation_fee 
      : 500.00;
    
    // Amount in paise (multiply by 100)
    const amount = Math.round((consultationFee * 1.18) * 100); 

    const options = {
      amount: amount, 
      currency: "INR",
      receipt: `receipt_${apptId}_${Date.now()}`,
    };

    const order = await razorpay.orders.create(options);

    res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID,
      appointment_id: apptId
    });

  } catch (error) {
    console.error('Create Razorpay Order Error:', error);
    res.status(500).json({ message: 'Failed to create payment order.' });
  }
};

// -----------------------------------------------
// POST Verify Razorpay Payment (Webhook or Direct)
// -----------------------------------------------
const verifyPayment = async (req, res) => {
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: 'Payment verification secret is not configured.' });
    }

    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature,
      appointmentId 
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !appointmentId) {
      return res.status(400).json({ message: 'Missing payment verification fields.' });
    }

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");

    if (razorpay_signature === expectedSign) {
      // Payment is genuine
      await prisma.appointment.update({
        where: { id: parseInt(appointmentId) },
        data: { 
            payment_status: 'PAID',
            // Store transaction details if needed
        },
      });

      return res.status(200).json({ message: "Payment verified successfully!" });
    } else {
      return res.status(400).json({ message: "Invalid payment signature!" });
    }

  } catch (error) {
    console.error('Verify Payment Error:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

// -----------------------------------------------
// POST Razorpay Webhook (Formal Verification)
// -----------------------------------------------
const razorpayWebhook = async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

    const shasum = crypto.createHmac('sha256', secret);
    shasum.update(JSON.stringify(req.body));
    const digest = shasum.digest('hex');

    if (digest === req.headers['x-razorpay-signature']) {
        console.log('Razorpay Webhook Verified');
        const event = req.body.event;
        
        if (event === 'payment.captured') {
            const payment = req.body.payload.payment.entity;
            const orderId = payment.order_id;
            
            // In a real scenario, you'd map orderId back to appointmentId via database or metadata
            // For now, we rely on the direct verification in verifyPayment for UI flow, 
            // and use Webhook as a fallback/record-keeper.
        }
        
        res.status(200).json({ status: 'ok' });
    } else {
        res.status(403).json({ message: 'Invalid webhook signature' });
    }
};

const submitManualPayment = async (req, res) => {
  try {
    const { appointmentId, paymentMethod, paymentReference } = req.body;
    const apptId = parseInt(appointmentId);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const screenshotPath = req.file ? `/uploads/payments/${req.file.filename}` : null;

    if (!paymentReference) {
      return res.status(400).json({ message: 'Payment reference is required.' });
    }

    const existing = await prisma.appointment.findUnique({
      where: { id: apptId },
      include: { patient: true }
    });
    if (!existing) return res.status(404).json({ message: 'Appointment not found.' });
    if (req.user.role !== 'ADMIN' && existing.patient.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const appointment = await prisma.appointment.update({
      where: { id: apptId },
      data: {
        payment_method: paymentMethod,
        payment_reference: paymentReference,
        payment_screenshot: screenshotPath,
        payment_status: 'VERIFICATION_PENDING'
      }
    });

    res.status(200).json({ message: 'Payment submitted for verification!', appointment });
  } catch (error) {
    console.error('Submit Manual Payment Error:', error);
    res.status(500).json({ message: 'Failed to submit payment.' });
  }
};

const verifyPaymentAdmin = async (req, res) => {
  try {
    const { appointmentId, status } = req.body; // status: 'PAID' or 'REJECTED'
    const apptId = parseInt(appointmentId);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    if (status !== 'PAID' && status !== 'REJECTED') {
      return res.status(400).json({ message: 'Status must be PAID or REJECTED.' });
    }

    const appointment = await prisma.appointment.update({
      where: { id: apptId },
      data: {
        payment_status: status,
        verified_by_admin: status === 'PAID'
      }
    });

    res.status(200).json({ message: `Payment ${status.toLowerCase()} successfully!`, appointment });
  } catch (error) {
    console.error('Verify Payment Admin Error:', error);
    res.status(500).json({ message: 'Failed to update payment status.' });
  }
};

module.exports = {
  getInvoice,
  createRazorpayOrder,
  verifyPayment,
  razorpayWebhook,
  submitManualPayment,
  verifyPaymentAdmin
};
