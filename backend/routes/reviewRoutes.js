const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const verifyJWT = require('../middleware/authMiddleware');

router.post('/submit', verifyJWT, reviewController.submitReview);
router.get('/doctor/:doctorId', verifyJWT, reviewController.getDoctorReviews);
router.get('/my-feedback', verifyJWT, reviewController.getMyReviewsAsDoctor);

module.exports = router;
