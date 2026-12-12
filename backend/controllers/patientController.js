const crypto = require('crypto');
const prisma = require('../config/database');

// -----------------------------------------------
// REGISTER a new Patient Profile
// (Called after user registers - links patient details to their user account)
// -----------------------------------------------
const registerPatient = async (req, res) => {
  try {
    const { dob, gender, address, medical_history } = req.body;
    const userId = req.user.id; // Comes from JWT token (verifyJWT middleware)

    // Check if patient profile already exists for this user
    const existingPatient = await prisma.patient.findUnique({
      where: { user_id: userId },
    });
    if (existingPatient) {
      return res.status(400).json({ message: 'Patient profile already exists.' });
    }

    // Generate a collision-resistant unique Patient ID
    const patient_unique_id = `DHMS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const patient = await prisma.patient.create({
      data: {
        user_id: userId,
        patient_unique_id,
        dob: dob ? new Date(dob) : null,
        gender: gender || null,
        address,
        medical_history,
      },
    });

    res.status(201).json({
      message: 'Patient profile created successfully!',
      patient,
    });
  } catch (error) {
    console.error('Register Patient Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// -----------------------------------------------
// GET Patient Profile (view my own profile)
// -----------------------------------------------
const getMyProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const patient = await prisma.patient.findUnique({
      where: { user_id: userId },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true }, 
        },
      },
    });

    if (!patient) {
      return res.status(404).json({ message: 'Patient profile not found.' });
    }

    res.status(200).json({ patient });
  } catch (error) {
    console.error('Get Profile Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// -----------------------------------------------
// UPDATE Patient Profile
// -----------------------------------------------
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { dob, gender, address, medical_history, phone } = req.body;

    // Update patient and user phone within a transaction
    const patient = await prisma.$transaction(async (tx) => {
      const updateData = {};
      if (dob !== undefined) updateData.dob = dob ? new Date(dob) : null;
      if (gender !== undefined) updateData.gender = gender || null;
      if (address !== undefined) updateData.address = address;
      if (medical_history !== undefined) updateData.medical_history = medical_history;

      const p = await tx.patient.update({
        where: { user_id: userId },
        data: updateData,
      });

      if (phone) {
        await tx.user.update({
          where: { id: userId },
          data: { phone },
        });
      }
      return p;
    });

    res.status(200).json({
      message: 'Profile updated successfully!',
      patient,
    });
  } catch (error) {
    console.error('Update Profile Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// -----------------------------------------------
// GET Patient by ID (for Doctors to view a patient)
// -----------------------------------------------
const getPatientById = async (req, res) => {
  try {
    const parsedPatientId = parseInt(req.params.patientId);
    if (isNaN(parsedPatientId)) {
      return res.status(400).json({ message: 'Invalid patient ID.' });
    }

    if (req.user.role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { user_id: req.user.id } });
      if (!doctor) return res.status(403).json({ message: 'Doctor profile not found.' });

      const hasRelationship = await prisma.appointment.findFirst({
        where: { doctor_id: doctor.id, patient_id: parsedPatientId },
      });
      if (!hasRelationship) {
        return res.status(403).json({ message: 'Access denied. You can only view your own patients.' });
      }
    }

    const patient = await prisma.patient.findUnique({
      where: { id: parsedPatientId },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true },
        },
        appointments: true,
      },
    });

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found.' });
    }

    res.status(200).json({ patient });
  } catch (error) {
    console.error('Get Patient Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

module.exports = { registerPatient, getMyProfile, updateProfile, getPatientById };
