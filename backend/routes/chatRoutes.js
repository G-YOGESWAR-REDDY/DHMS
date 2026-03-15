const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const verifyJWT = require('../middleware/authMiddleware');

router.get('/history/:identifier', verifyJWT, chatController.getChatHistory);
router.get('/messages/:appointmentId', verifyJWT, chatController.getChatHistory); // Alias for consistency
router.post('/messages', verifyJWT, async (req, res) => {
    const message = await chatController.saveMessage(req.body);
    if (message) res.status(201).json({ message });
    else res.status(500).json({ message: 'Error saving message' });
});

module.exports = router;
