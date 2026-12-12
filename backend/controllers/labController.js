const prisma = require('../config/database');

const uploadLabReport = async (req, res) => {
  try {
    const { test_name, case_id, doctor_id } = req.body;
    const userId = req.user.id;

    const patient = await prisma.patient.findUnique({
      where: { user_id: userId }
    });

    if (!patient) return res.status(404).json({ message: 'Patient profile not found.' });

    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });

    const report = await prisma.labReport.create({
      data: {
        patient_id: patient.id,
        test_name,
        case_id: case_id || null,
        doctor_id: doctor_id ? parseInt(doctor_id) : null,
        file_url: `/uploads/reports/${req.file.filename}`
      }
    });

    res.status(201).json({ message: 'Report uploaded successfully!', report });
  } catch (error) {
    console.error('Upload Lab Report Error:', error);
    res.status(500).json({ message: 'Error uploading lab report.' });
  }
};

const getMyReports = async (req, res) => {
  try {
    const userId = req.user.id;
    const patient = await prisma.patient.findUnique({ where: { user_id: userId } });

    if (!patient) return res.status(404).json({ message: 'Patient not found.' });

    const reports = await prisma.labReport.findMany({
      where: { patient_id: patient.id },
      orderBy: { created_at: 'desc' }
    });

    res.status(200).json({ reports });
  } catch (error) {
    console.error('Get My Reports Error:', error);
    res.status(500).json({ message: 'Error fetching reports.' });
  }
};

const getPatientReportsForDoctor = async (req, res) => {
  try {
    const { patientId } = req.params;
    const userId = req.user.id;

    // Check if the user is a doctor
    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });
    if (!doctor) return res.status(403).json({ message: 'Access denied. Doctors only.' });

    // Check if the doctor has (or had) an appointment with this patient
    const appointment = await prisma.appointment.findFirst({
      where: {
        doctor_id: doctor.id,
        patient_id: parseInt(patientId)
      }
    });

    if (!appointment) {
      return res.status(403).json({ message: 'Access denied. You can only view reports for your own patients.' });
    }

    const reports = await prisma.labReport.findMany({
      where: { patient_id: parseInt(patientId) },
      orderBy: { created_at: 'desc' }
    });
    res.status(200).json({ reports });
  } catch (error) {
    console.error('Doctor Get Patient Reports Error:', error);
    res.status(500).json({ message: 'Error fetching patient reports.' });
  }
};

const createLabOrder = async (req, res) => {
  try {
    const { appointment_id, test_name, instructions } = req.body;
    const userId = req.user.id;

    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });
    if (!doctor) return res.status(403).json({ message: 'Only doctors can create lab orders.' });

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(appointment_id) }
    });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    if (appointment.doctor_id !== doctor.id) {
      return res.status(403).json({ message: 'Access denied. You can only order labs for your own appointments.' });
    }

    const labOrder = await prisma.labOrder.create({
      data: {
        appointment_id: parseInt(appointment_id),
        doctor_id: doctor.id,
        patient_id: appointment.patient_id,
        test_name,
        instructions,
        status: 'PENDING'
      }
    });

    res.status(201).json({ message: 'Lab order created successfully!', labOrder });
  } catch (error) {
    console.error('Create Lab Order Error:', error);
    res.status(500).json({ message: 'Error creating lab order.' });
  }
};

const getLabOrders = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;
    const role = req.user.role;

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(appointmentId) },
      include: { patient: true, doctor: true }
    });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    // Auth check: Patient, Doctor, or Lab Staff
    const isPatient = appointment.patient.user_id === userId;
    const isDoctor = appointment.doctor.user_id === userId;
    const isLabStaff = role === 'LAB_STAFF';

    if (!isPatient && !isDoctor && !isLabStaff) {
      return res.status(403).json({ message: 'Access denied. You are not authorized to view these lab orders.' });
    }

    const orders = await prisma.labOrder.findMany({
      where: { appointment_id: parseInt(appointmentId) }
    });
    res.status(200).json({ orders });
  } catch (error) {
    console.error('Get Lab Orders Error:', error);
    res.status(500).json({ message: 'Error fetching lab orders.' });
  }
};

module.exports = {
  uploadLabReport,
  getMyReports,
  getPatientReportsForDoctor,
  createLabOrder,
  getLabOrders
};
