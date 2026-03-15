const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const prisma = require('../config/database');
const { sendWelcomeEmail } = require('../services/emailService');

// -----------------------------------------------
// REGISTER a new user
// -----------------------------------------------
const register = async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    // 1. Check if email already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered.' });
    }

    // 2. Hash the password
    const password_hash = await bcrypt.hash(password, 10);

    // 3. Save the new user and doctor profile (if applicable) within a transaction
    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          password_hash,
          role: role || 'PATIENT',
          phone,
        },
      });

      if (newUser.role === 'DOCTOR') {
        await tx.doctor.create({
          data: {
            user_id: newUser.id,
            department: 'General medicine',
            qualification: 'MBBS',
            experience: 0,
            hospital_name: 'DHMS Hospital',
            consultation_fee: 500,
            availability_schedule: 'Mon-Fri: 9AM-5PM'
          }
        });
      }

      return newUser;
    });

    // 4. Send Welcome Email (Async)
    sendWelcomeEmail(result).catch(err => console.error("Welcome Email failed:", err));

    res.status(201).json({
      message: 'User registered successfully!',
      user: {
        id: result.id,
        name: result.name,
        email: result.email,
        role: result.role,
      },
    });
  } catch (error) {
    console.error('Register Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

// -----------------------------------------------
// LOGIN an existing user
// -----------------------------------------------
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Find user by email
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // 2. Compare the password with the stored hash
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid password.' });
    }

    // 3. Create a JWT token (like a key card that lasts 7 days)
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: 'Something went wrong. Please try again.' });
  }
};

module.exports = { register, login };
