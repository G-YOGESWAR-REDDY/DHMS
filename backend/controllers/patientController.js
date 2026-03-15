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

    // Generate a unique Patient ID and create profile within a transaction
    const patient = await prisma.$transaction(async (tx) => {
      const count = await tx.patient.count();
      const patient_unique_id = `DHMS-${String(count + 1).padStart(5, '0')}`;

      return await tx.patient.create({
        data: {
          user_id: userId,
          patient_unique_id,
          dob: dob ? new Date(dob) : null,
          gender: gender || null,
          address,
          medical_history,
        },
      });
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
      const p = await tx.patient.update({
        where: { user_id: userId },
        data: {
          dob: dob ? new Date(dob) : null,
          gender: gender || null,
          address,
          medical_history,
        },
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
    const { patientId } = req.params;

    const patient = await prisma.patient.findUnique({
      where: { id: parseInt(patientId) },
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
