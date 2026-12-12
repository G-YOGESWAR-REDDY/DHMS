const prisma = require('../config/database');
const { sendAppointmentConfirmation } = require('../services/emailService');

// -----------------------------------------------
// GET Available Slots for a specific doctor on a specific date
// -----------------------------------------------
const getAvailableSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query; // Expecting YYYY-MM-DD

    if (!date) {
      return res.status(400).json({ message: 'Date is required (YYYY-MM-DD).' });
    }

    const doctor = await prisma.doctor.findUnique({
      where: { id: parseInt(doctorId) },
    });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found.' });

    // Define standard slots based on typical availability
    // Note: A real app would generate this based on doctor.availability_schedule
    const allSlots = [
      '10:00', '10:30', '11:00', '11:30', 
      '12:00', '12:30', '14:00', '14:30', 
      '15:00', '15:30', '16:00', '16:30'
    ];

    // Find slots that are already booked on this date
    // Set start and end of the day for the query
    const startDate = new Date(`${date}T00:00:00.000Z`);
    const endDate = new Date(`${date}T23:59:59.999Z`);

    const bookedAppointments = await prisma.appointment.findMany({
      where: {
        doctor_id: parseInt(doctorId),
        appointment_status: { not: 'CANCELLED' },
        slot_time: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: { slot_time: true },
    });

    // Extract just the "HH:mm" from booked appointments
    const bookedSlotStrings = bookedAppointments.map((appt) => {
      const hours = appt.slot_time.getUTCHours().toString().padStart(2, '0');
      const minutes = appt.slot_time.getUTCMinutes().toString().padStart(2, '0');
      return `${hours}:${minutes}`;
    });

    // Filter available slots
    const availableSlots = allSlots.filter((slot) => !bookedSlotStrings.includes(slot));

    res.status(200).json({
      date,
      doctorId: doctor.id,
      availableSlots,
    });
  } catch (error) {
    console.error('Get Slots Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// BOOK an Appointment (Patient)
// -----------------------------------------------
const bookAppointment = async (req, res) => {
  try {
    const { doctor_id, department, date, time } = req.body;
    const userId = req.user.id;

    if (!doctor_id || !date || !time || !department) {
      return res.status(400).json({ message: 'doctor_id, department, date, and time are required.' });
    }

    const parsedDoctorId = parseInt(doctor_id);
    if (isNaN(parsedDoctorId)) {
      return res.status(400).json({ message: 'Invalid doctor_id.' });
    }

    const doctor = await prisma.doctor.findUnique({
      where: { id: parsedDoctorId },
      include: { user: { select: { name: true } } }
    });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found.' });

    // 1. Get the patient ID associated with the logged-in user
    const patient = await prisma.patient.findUnique({
      where: { user_id: userId },
    });
    if (!patient) return res.status(400).json({ message: 'Patient profile not found. Please register as a patient first.' });

    // 2. Format the exact Date object for the slot
    const slotTimeDate = new Date(`${date}T${time}:00.000Z`); // e.g., 2026-03-20T10:30:00.000Z
    if (isNaN(slotTimeDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date or time format.' });
    }

    // 3. Double-Booking Prevention Logic
    const existingAppointment = await prisma.appointment.findFirst({
      where: {
        doctor_id: parseInt(doctor_id),
        slot_time: slotTimeDate,
        appointment_status: { not: 'CANCELLED' },
      },
    });

    if (existingAppointment) {
      return res.status(400).json({ message: 'This slot is already booked. Please choose another time.' });
    }

    // 4. Handle Case ID (Grouping for Treatment History)
    // If case_id is passed, it's a follow-up. Otherwise, it's a new case.
    const finalCaseId = req.body.case_id || `CASE-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // 5. Create the Appointment and update patient within a transaction
    const { with_lab_test, lab_test_name } = req.body;
    
    // Calculate lab slot time (1 hour before doctor appointment)
    const labSlotTime = new Date(slotTimeDate.getTime() - (60 * 60 * 1000));

    const { appointment } = await prisma.$transaction(async (tx) => {
      // Re-verify availability within transaction to prevent race conditions
      const overlap = await tx.appointment.findFirst({
        where: {
          doctor_id: parseInt(doctor_id),
          slot_time: slotTimeDate,
          appointment_status: { not: 'CANCELLED' },
        },
      });

      if (overlap) {
        throw new Error('This slot was just booked by someone else. Please choose another time.');
      }

      const appt = await tx.appointment.create({
        data: {
          patient_id: patient.id,
          doctor_id: parseInt(doctor_id),
          department,
          slot_time: slotTimeDate,
          appointment_status: 'SCHEDULED',
          payment_status: 'PENDING',
          case_id: finalCaseId,
          lab_orders: with_lab_test ? {
            create: {
              patient_id: patient.id,
              doctor_id: parseInt(doctor_id),
              test_name: lab_test_name || 'General Health Panel',
              instructions: 'Automatically scheduled before doctor consultation',
              slot_time: labSlotTime,
              status: 'PENDING'
            }
          } : undefined
        },
      });

      // Update Patient last_contact
      await tx.patient.update({
        where: { id: patient.id },
        data: { last_contact: slotTimeDate }
      });

      return { appointment: appt };
    });
    
    // 6. Trigger Email Notification
    let patientEmail = req.user.email;
    if (!patientEmail) {
      const fullUser = await prisma.user.findUnique({ where: { id: userId } });
      patientEmail = fullUser?.email;
    }

    if (patientEmail) {
      sendAppointmentConfirmation(
        patientEmail,
        doctor.user.name,
        date,
        time
      ).catch(err => console.error("Appointment Email failed:", err));
    }

    res.status(201).json({
      message: 'Appointment booked successfully!',
      appointment,
    });
  } catch (error) {
    console.error('Book Appointment Error:', error);
    res.status(500).json({ message: 'Something went wrong.', error: error.message });
  }
};

// -----------------------------------------------
// GET My Appointments (Patient)
// -----------------------------------------------
const getMyAppointments = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Find patient ID
    const patient = await prisma.patient.findUnique({ where: { user_id: userId } });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found.' });

    // Fetch appointments with Doctor and Lab details included
    const appointments = await prisma.appointment.findMany({
      where: { patient_id: patient.id },
      include: {
        doctor: {
          include: { user: { select: { id: true, name: true } } }
        },
        lab_orders: true
      },
      orderBy: { slot_time: 'desc' },
    });

    res.status(200).json({ appointments });
  } catch (error) {
    console.error('Get Patient Appointments Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// CANCEL an Appointment (Patient or Doctor)
// -----------------------------------------------
const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const apptId = parseInt(id);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const appointment = await prisma.appointment.findUnique({
      where: { id: apptId },
      include: { patient: true, doctor: true },
    });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    const isOwner =
      req.user.role === 'ADMIN' ||
      appointment.patient.user_id === req.user.id ||
      appointment.doctor.user_id === req.user.id;
    if (!isOwner) {
      return res.status(403).json({ message: 'Access denied. You cannot cancel this appointment.' });
    }

    // Mark as CANCELLED instead of deleting from db
    const updatedAppointment = await prisma.appointment.update({
      where: { id: apptId },
      data: { appointment_status: 'CANCELLED' },
    });

    res.status(200).json({
      message: 'Appointment cancelled successfully.',
      appointment: updatedAppointment,
    });
  } catch (error) {
    console.error('Cancel Appointment Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// UPDATE Appointment Status (General - Doctor or Admin)
// -----------------------------------------------
const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { appointment_status } = req.body;
    const apptId = parseInt(id);
    if (isNaN(apptId)) return res.status(400).json({ message: 'Invalid appointment ID.' });

    const allowedStatuses = ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'CURED'];
    if (!allowedStatuses.includes(appointment_status)) {
      return res.status(400).json({ message: 'Invalid appointment status.' });
    }

    const appointment = await prisma.appointment.findUnique({
      where: { id: apptId },
      include: { doctor: true },
    });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    if (req.user.role !== 'ADMIN' && appointment.doctor.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied. You are not authorized to update this appointment.' });
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: apptId },
      data: { appointment_status },
    });

    res.status(200).json({
      message: `Appointment status updated to ${appointment_status}.`,
      appointment: updatedAppointment,
    });
  } catch (error) {
    console.error('Update Appointment Status Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

module.exports = {
  getAvailableSlots,
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
