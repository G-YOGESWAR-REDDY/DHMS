const prisma = require('../config/database');
const { generatePrescriptionPDF } = require('../services/pdfService');
const { sendPrescriptionNotification } = require('../services/emailService');

// -----------------------------------------------
// REGISTER a new Doctor Profile
// -----------------------------------------------
const registerDoctor = async (req, res) => {
  try {
    const { department, qualification, experience, availability_schedule } = req.body;
    const userId = req.user.id;

    const existingDoctor = await prisma.doctor.findUnique({
      where: { user_id: userId },
    });
    if (existingDoctor) {
      return res.status(400).json({ message: 'Doctor profile already exists.' });
    }

    const doctor = await prisma.doctor.create({
      data: {
        user_id: userId,
        department,
        qualification,
        experience: parseInt(experience),
        availability_schedule,
      },
    });

    // Make sure user role is DOCTOR
    if (req.user.role !== 'DOCTOR') {
      await prisma.user.update({
        where: { id: userId },
        data: { role: 'DOCTOR' },
      });
    }

    res.status(201).json({ message: 'Doctor profile created successfully!', doctor });
  } catch (error) {
    console.error('Register Doctor Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET All Doctors (Public / Patient view)
// -----------------------------------------------
const getAllDoctors = async (req, res) => {
  try {
    const { specialization, hospital, minExperience, maxFee } = req.query;

    const where = {};
    if (specialization) where.department = { contains: specialization, mode: 'insensitive' };
    if (hospital) where.hospital_name = { contains: hospital, mode: 'insensitive' };
    if (minExperience) where.experience = { gte: parseInt(minExperience) };
    if (maxFee) where.consultation_fee = { lte: parseInt(maxFee) };

    const doctors = await prisma.doctor.findMany({
      where,
      include: {
        user: {
          select: { name: true, email: true, phone: true },
        },
      },
    });
    res.status(200).json({ doctors });
  } catch (error) {
    console.error('Get All Doctors Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET Doctor's Appointments
// -----------------------------------------------
const getDoctorAppointments = async (req, res) => {
  try {
    const userId = req.user.id;
    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });

    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    const appointments = await prisma.appointment.findMany({
      where: { doctor_id: doctor.id },
      include: {
        patient: {
          include: {
            user: { select: { id: true, name: true, phone: true } }
          }
        }
      },
      orderBy: { slot_time: 'asc' },
    });

    res.status(200).json({ appointments });
  } catch (error) {
    console.error('Get Appointments Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET My Patients (Doctor)
// -----------------------------------------------
const getDoctorPatients = async (req, res) => {
  try {
    const userId = req.user.id;
    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    // Find all unique patients who have booked with this doctor, ordered by latest first
    const appointments = await prisma.appointment.findMany({
      where: { doctor_id: doctor.id },
      orderBy: { slot_time: 'desc' },
      distinct: ['patient_id'],
      include: {
        patient: {
          include: {
            user: { select: { id: true, name: true, phone: true, email: true } }
          }
        }
      }
    });

    const patients = appointments.map(app => ({
      ...app.patient,
      lastInteraction: app.slot_time
    }));

    res.status(200).json({ patients });
  } catch (error) {
    console.error('Get Doctor Patients Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// UPDATE Appointment Status (Doctor)
// -----------------------------------------------
const updateAppointmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, prescription, follow_up_required } = req.body;
    const userId = req.user.id;

    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });
    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });

    const appointment = await prisma.appointment.findUnique({ where: { id: parseInt(id) } });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    if (appointment.doctor_id !== doctor.id) {
      return res.status(403).json({ message: 'You are not authorized to update this appointment.' });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedAppt = await tx.appointment.update({
        where: { id: parseInt(id) },
        data: { 
          appointment_status: status,
          prescription: prescription || undefined,
          follow_up_required: follow_up_required !== undefined ? follow_up_required : undefined
        },
      });

      // If status is COMPLETED or CURED and there is a prescription, generate formal record
      if ((status === 'COMPLETED' || status === 'CURED') && prescription) {
        // Fetch full details for the PDF (can be done outside if needed, but inside is safer for consistency)
        const fullAppointment = await tx.appointment.findUnique({
          where: { id: parseInt(id) },
          include: {
            patient: { include: { user: true } },
            doctor: { include: { user: true } }
          }
        });

        // PDF Generation is async and external, we do it and then update the record
        const pdfResult = await generatePrescriptionPDF({
          appointmentId: id,
          doctorName: fullAppointment.doctor.user.name,
          doctorSpecialization: fullAppointment.doctor.department,
          hospitalName: fullAppointment.doctor.hospital_name,
          patientName: fullAppointment.patient.user.name,
          patientUniqueId: fullAppointment.patient.patient_unique_id,
          prescriptionContent: prescription
        });

        await tx.prescription.upsert({
          where: { appointment_id: parseInt(id) },
          update: { prescription_text: prescription, pdf_url: pdfResult.relativeUrl },
          create: {
            appointment_id: parseInt(id),
            doctor_id: appointment.doctor_id,
            patient_id: appointment.patient_id,
            prescription_text: prescription,
            pdf_url: pdfResult.relativeUrl
          }
        });

        await tx.appointment.update({
          where: { id: parseInt(id) },
          data: { prescription_pdf_url: pdfResult.relativeUrl }
        });
      }

      if (status === 'COMPLETED' || status === 'CURED' || status === 'SCHEDULED') {
        await tx.patient.update({
          where: { id: appointment.patient_id },
          data: { last_contact: new Date() }
        });
      }

      return updatedAppt;
    });

    // 4. Trigger Email (External)
    if ((status === 'COMPLETED' || status === 'CURED') && prescription) {
      try {
        const patientData = await prisma.appointment.findUnique({
          where: { id: parseInt(id) },
          include: { patient: { include: { user: true } }, doctor: { include: { user: true } } }
        });
        sendPrescriptionNotification(patientData.patient.user.email, patientData.doctor.user.name)
          .catch(err => console.error("Prescription Email failed:", err));
      } catch (e) {}
    }

    res.status(200).json({ message: `Appointment marked as ${status}`, appointment: result });
  } catch (error) {
    console.error('Update Appointment Status Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// GET My Doctor Profile
// -----------------------------------------------
const getMyDoctorProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const doctor = await prisma.doctor.findUnique({
      where: { user_id: userId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } }
      }
    });

    if (!doctor) return res.status(404).json({ message: 'Doctor profile not found.' });
    res.status(200).json({ doctor });
  } catch (error) {
    console.error('Get Doctor Profile Error:', error);
    res.status(500).json({ message: 'Something went wrong.' });
  }
};

// -----------------------------------------------
// UPDATE Doctor Profile
// -----------------------------------------------
const updateDoctorProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      department, 
      qualification, 
      experience, 
      hospital_name, 
      consultation_fee, 
      availability_schedule,
      phone
    } = req.body;

    console.log("Updating profile for user ID:", userId, "Data:", req.body);

    const safeExperience = parseInt(experience) || 0;
    const safeFee = parseInt(consultation_fee) || 0;
    const safeUserId = parseInt(userId);

    const updatedDoctor = await prisma.doctor.upsert({
      where: { user_id: safeUserId },
      update: {
        department,
        qualification,
        experience: safeExperience,
        hospital_name,
        consultation_fee: safeFee,
        availability_schedule,
      },
      create: {
        user_id: safeUserId,
        department,
        qualification,
        experience: safeExperience,
        hospital_name,
        consultation_fee: safeFee,
        availability_schedule,
      }
    });

    if (phone) {
      await prisma.user.update({
        where: { id: userId },
        data: { phone },
      });
    }

    res.status(200).json({ message: 'Profile updated successfully!', doctor: updatedDoctor });
  } catch (error) {
    console.error('Update Doctor Profile Error:', error);
    // Return specific error for debugging
    res.status(500).json({ 
      message: 'Something went wrong.', 
      error: error.message,
      code: error.code 
    });
  }
};

module.exports = { registerDoctor, getAllDoctors, getDoctorAppointments, getDoctorPatients, updateAppointmentStatus, getMyDoctorProfile, updateDoctorProfile };
