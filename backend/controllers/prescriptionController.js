const prisma = require('../config/database');

const getPrescription = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user.id;

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(appointmentId) },
      include: {
        doctor: { include: { user: true } },
        patient: { include: { user: true } },
        enhanced_prescription: true
      }
    });

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    const isPatient = appointment.patient.user_id === userId;
    const isDoctor = appointment.doctor.user_id === userId;

    if (!isPatient && !isDoctor) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    if (isPatient && appointment.payment_status !== 'PAID') {
      return res.status(402).json({ 
        message: 'Payment required to download prescription.',
        redirect_to_payment: true,
        appointment_id: appointment.id
      });
    }

    const presc = appointment.enhanced_prescription || { 
      prescription_text: appointment.prescription, 
      pdf_url: appointment.prescription_pdf_url 
    };

    if (!presc.prescription_text) {
      return res.status(200).json({ message: 'No prescription available yet.', prescription: null });
    }

    const prescriptionData = {
      hospital: appointment.doctor.hospital_name || "DHMS Medical Center",
      doctor_name: `Dr. ${appointment.doctor.user.name}`,
      patient_name: appointment.patient.user.name,
      patient_id: appointment.patient.patient_unique_id,
      date: appointment.slot_time,
      department: appointment.department,
      prescription_text: presc.prescription_text,
      prescription_pdf_url: presc.pdf_url,
      invoice_id: `INV-${appointment.id}`
    };

    res.status(200).json({ prescription: prescriptionData });
  } catch (error) {
    console.error('Get Prescription Error:', error);
    res.status(500).json({ message: 'Error fetching prescription.' });
  }
};

const getMyPrescriptionHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const patient = await prisma.patient.findUnique({ where: { user_id: userId } });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found.' });

    const prescriptions = await prisma.prescription.findMany({
      where: { patient_id: patient.id },
      include: {
        appointment: {
          select: {
            slot_time: true,
            department: true,
            payment_status: true,
            doctor: { include: { user: { select: { name: true } } } }
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    // Enforce payment gate on prescription content & PDF URLs
    const sanitized = prescriptions.map((p) => {
      if (p.appointment?.payment_status !== 'PAID') {
        return {
          ...p,
          prescription_text: null,
          pdf_url: null,
          payment_required: true,
        };
      }
      return p;
    });

    res.status(200).json({ prescriptions: sanitized });
  } catch (error) {
    console.error('Get Prescription History Error:', error);
    res.status(500).json({ message: 'Error fetching prescription history.' });
  }
};

module.exports = { getPrescription, getMyPrescriptionHistory };
