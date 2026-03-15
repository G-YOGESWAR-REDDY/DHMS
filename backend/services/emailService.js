const nodemailer = require('nodemailer');

// For development, we use Ethereal Email (simulated)
// For production, switch these to real SMTP credentials (e.g., SendGrid)
const createTransporter = async () => {
  // Generate test account for Ethereal
  const testAccount = await nodemailer.createTestAccount();

  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: testAccount.user, 
      pass: testAccount.pass,
    },
  });
};

const sendEmail = async (options) => {
  try {
    const transporter = await createTransporter();

    const mailOptions = {
      from: '"DHMS Healthcare" <no-reply@dhms.com>',
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log('Message sent: %s', info.messageId);
    // Preview URL for Ethereal emails
    console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
    
    return info;
  } catch (error) {
    console.error('Email Send Error:', error);
    throw error;
  }
};

// Helper functions for common emails
const sendWelcomeEmail = async (user) => {
  return sendEmail({
    to: user.email,
    subject: 'Welcome to DHMS!',
    html: `
      <h1>Welcome ${user.name}!</h1>
      <p>Thank you for registering with Digital Healthcare Management System.</p>
      <p>Your account is now active. You can log in and start booking appointments.</p>
    `
  });
};

const sendAppointmentConfirmation = async (email, doctorName, date, time) => {
  return sendEmail({
    to: email,
    subject: 'Appointment Confirmation',
    html: `
      <h2>Appointment Confirmed!</h2>
      <p>Your appointment with <b>${doctorName}</b> has been scheduled successfully.</p>
      <p><b>Date:</b> ${date}</p>
      <p><b>Time:</b> ${time}</p>
      <p>Please log in to your dashboard for more details.</p>
    `
  });
};

const sendPrescriptionNotification = async (email, doctorName) => {
  return sendEmail({
    to: email,
    subject: 'Prescription Ready - DHMS',
    html: `
      <h2>Prescription Available</h2>
      <p>Dr. <b>${doctorName}</b> has uploaded your prescription.</p>
      <p>You can view and download it from your dashboard after completing the payment.</p>
    `
  });
};

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendAppointmentConfirmation,
  sendPrescriptionNotification
};
