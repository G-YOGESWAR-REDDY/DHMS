const prisma = require('../config/database');

// -----------------------------------------------
// GET Dashboard Statistics
// -----------------------------------------------
const getDashboardStats = async (req, res) => {
  try {
    const totalPatients = await prisma.patient.count();
    const totalDoctors = await prisma.doctor.count();
    const totalAppointments = await prisma.appointment.count();
    const pendingAppointments = await prisma.appointment.count({
      where: { appointment_status: 'SCHEDULED' }
    });
    
    // Also fetch recent appointments
    const recentAppointments = await prisma.appointment.findMany({
      take: 5,
      orderBy: { created_at: 'desc' },
      include: {
        patient: { include: { user: { select: { name: true } } } },
        doctor: { include: { user: { select: { name: true } } } },
      }
    });

    // Aggregated Payment Stats
    const paidAppointments = await prisma.appointment.findMany({
      where: { payment_status: 'PAID' },
      include: { doctor: { select: { consultation_fee: true } } }
    });
    
    const totalPayments = paidAppointments.reduce((acc, app) => acc + (app.doctor?.consultation_fee || 0), 0);

    // System Activity Logs (using counts of major entities as a proxy for activity)
    const recentActivity = await prisma.appointment.count({
      where: {
        created_at: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } // Last 24 hours
      }
    });

    res.status(200).json({
      stats: {
        totalPatients,
        totalDoctors,
        totalAppointments,
        pendingAppointments,
        totalPayments,
        dailyActivity: recentActivity
      },
      recentAppointments
    });
  } catch (error) {
    console.error('Admin Dashboard Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET All Registered Users (Patients, Doctors, Admins)
// -----------------------------------------------
const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
    });
    
    res.status(200).json({ users });
  } catch (error) {
    console.error('Admin Get Users Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET All Appointments in the System
// -----------------------------------------------
const getAllAppointments = async (req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        patient: { include: { user: { select: { name: true, phone: true } } } },
        doctor: { include: { user: { select: { name: true } } } },
      },
      orderBy: { slot_time: 'desc' },
    });

    res.status(200).json({ appointments });
  } catch (error) {
    console.error('Admin Get Appointments Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// UPDATE User (e.g., Role Change)
// -----------------------------------------------
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const updatedUser = await prisma.user.update({
      where: { id: parseInt(id) },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    res.status(200).json({
      message: 'User updated successfully.',
      user: updatedUser
    });
  } catch (error) {
    console.error('Admin Update User Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

module.exports = {
  getDashboardStats,
  getAllUsers,
  getAllAppointments,
  updateUser,
};
