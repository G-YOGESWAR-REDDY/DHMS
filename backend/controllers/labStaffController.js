const prisma = require('../config/database');

const getAllLabOrders = async (req, res) => {
  try {
    if (req.user.role !== 'LAB_STAFF') {
      return res.status(403).json({ message: 'Access denied. Lab Staff only.' });
    }

    const orders = await prisma.labOrder.findMany({
      include: {
        patient: {
          include: { user: { select: { name: true } } }
        },
        appointment: {
          select: { case_id: true }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    res.status(200).json({ orders });
  } catch (error) {
    console.error('Get All Lab Orders Error:', error);
    res.status(500).json({ message: 'Error fetching lab orders.' });
  }
};

const completeLabOrder = async (req, res) => {
  try {
    if (req.user.role !== 'LAB_STAFF') {
      return res.status(403).json({ message: 'Access denied. Lab Staff only.' });
    }

    const { orderId } = req.body;
    if (!req.file) return res.status(400).json({ message: 'No report file uploaded.' });

    const order = await prisma.labOrder.findUnique({
      where: { id: parseInt(orderId) }
    });

    if (!order) return res.status(404).json({ message: 'Lab order not found.' });

    // Create the LabReport
    const report = await prisma.labReport.create({
      data: {
        patient_id: order.patient_id,
        test_name: order.test_name,
        doctor_id: order.doctor_id,
        case_id: (await prisma.appointment.findUnique({ where: { id: order.appointment_id } }))?.case_id,
        file_url: `/uploads/reports/${req.file.filename}`
      }
    });

    // Mark Order as COMPLETED
    await prisma.labOrder.update({
      where: { id: order.id },
      data: { status: 'COMPLETED' }
    });

    res.status(200).json({ message: 'Lab order completed and report uploaded!', report });
  } catch (error) {
    console.error('Complete Lab Order Error:', error);
    res.status(500).json({ message: 'Error completing lab order.' });
  }
};

module.exports = {
  getAllLabOrders,
  completeLabOrder
};
