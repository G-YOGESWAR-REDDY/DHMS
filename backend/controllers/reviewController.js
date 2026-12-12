const prisma = require('../config/database');

const submitReview = async (req, res) => {
  try {
    const { appointment_id, rating, comment } = req.body;
    const userId = req.user.id;
    const parsedRating = parseInt(rating);
    if (isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5.' });
    }

    const patient = await prisma.patient.findUnique({ where: { user_id: userId } });
    if (!patient) return res.status(404).json({ message: 'Patient profile not found.' });

    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(appointment_id) }
    });

    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    if (appointment.patient_id !== patient.id) {
      return res.status(403).json({ message: 'You are not authorized to review this appointment.' });
    }
    if (appointment.appointment_status !== 'COMPLETED' && appointment.appointment_status !== 'CURED') {
      return res.status(400).json({ message: 'Reviews can only be submitted for completed appointments.' });
    }

    const existingReview = await prisma.review.findUnique({
      where: { appointment_id: parseInt(appointment_id) }
    });
    if (existingReview) return res.status(400).json({ message: 'Review already submitted for this appointment.' });

    const review = await prisma.review.create({
      data: {
        doctor_id: appointment.doctor_id,
        patient_id: patient.id,
        appointment_id: appointment.id,
        rating: parsedRating,
        comment
      }
    });

    res.status(201).json({ message: 'Review submitted successfully!', review });
  } catch (error) {
    console.error('Submit Review Error:', error);
    res.status(500).json({ message: 'Error submitting review.' });
  }
};

const getDoctorReviews = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const reviews = await prisma.review.findMany({
      where: { doctor_id: parseInt(doctorId) },
      include: {
        patient: {
          include: { user: { select: { name: true } } }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    // Calculate average rating
    const aggregate = await prisma.review.aggregate({
      where: { doctor_id: parseInt(doctorId) },
      _avg: { rating: true },
      _count: { id: true }
    });

    res.status(200).json({ 
      reviews, 
      averageRating: aggregate._avg.rating || 0,
      totalReviews: aggregate._count.id
    });
  } catch (error) {
    console.error('Get Doctor Reviews Error:', error);
    res.status(500).json({ message: 'Error fetching reviews.' });
  }
};

const getMyReviewsAsDoctor = async (req, res) => {
  try {
    const userId = req.user.id;
    const doctor = await prisma.doctor.findUnique({ where: { user_id: userId } });
    if (!doctor) return res.status(404).json({ message: 'Doctor not found.' });

    const reviews = await prisma.review.findMany({
      where: { doctor_id: doctor.id },
      include: {
        patient: {
          include: { user: { select: { name: true } } }
        }
      },
      orderBy: { created_at: 'desc' }
    });

    const aggregate = await prisma.review.aggregate({
      where: { doctor_id: doctor.id },
      _avg: { rating: true },
      _count: { id: true }
    });

    res.status(200).json({ 
      reviews, 
      averageRating: aggregate._avg.rating || 0,
      totalReviews: aggregate._count.id
    });
  } catch (error) {
    console.error('Get My Reviews Error:', error);
    res.status(500).json({ message: 'Error fetching your reviews.' });
  }
};

module.exports = {
  submitReview,
  getDoctorReviews,
  getMyReviewsAsDoctor
};
