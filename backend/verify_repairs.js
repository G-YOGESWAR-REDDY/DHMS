const prisma = require('./config/database');
const { saveMessage, getChatHistory } = require('./controllers/chatController');

async function testChat() {
  console.log("--- Testing Chat Logic ---");
  try {
    // Create a dummy message
    const data = {
      senderId: 1, // Assumes user 1 exists
      receiverId: 2, // Assumes user 2 exists
      content: "Hello from automation test!",
      appointmentId: 1, // Assumes appointment 1 exists
      messageId: "test-msg-" + Date.now()
    };

    console.log("Saving message...");
    const saved = await saveMessage(data);
    if (saved && saved.message_text === data.content) {
      console.log("✅ Message saved successfully with correct text field.");
    } else {
      console.error("❌ Message save failed or field mismatch.");
      process.exit(1);
    }

    console.log("Fetching chat history...");
    // Mocking req/res for controller test
    const req = { params: { identifier: '1' }, query: { isAppointment: 'true' } };
    const res = {
      status: (code) => ({
        json: (body) => {
          if (code === 200 && body.messages.length > 0) {
            console.log(`✅ Fetched ${body.messages.length} messages. Latest:`, body.messages[body.messages.length - 1].message_text);
          } else {
            console.error("❌ Failed to fetch history or empty results.");
            process.exit(1);
          }
        }
      })
    };
    await getChatHistory(req, res);

  } catch (err) {
    console.error("Chat test crashed:", err);
    process.exit(1);
  }
}

async function testPayment() {
  console.log("\n--- Testing Manual Payment Logic ---");
  const { submitManualPayment, verifyPaymentAdmin } = require('./controllers/billingController');

  try {
    // 1. Submit Payment (Simulate Multipart)
    const reqSubmit = {
      body: { appointmentId: 1, paymentMethod: 'UPI_QR', paymentReference: 'AUTO_REF_999' },
      file: { filename: 'test_proof.png' }
    };
    const resSubmit = {
      status: (code) => ({
        json: (body) => {
          if (code === 200) console.log("✅ Payment submission successful.");
          else { console.error("❌ Payment submission failed:", body.message); process.exit(1); }
        }
      })
    };
    await submitManualPayment(reqSubmit, resSubmit);

    // 2. Verify by Admin
    const reqVerify = { body: { appointmentId: 1, status: 'PAID' } };
    const resVerify = {
      status: (code) => ({
        json: (body) => {
          if (code === 200 && body.appointment.payment_status === 'PAID') {
            console.log("✅ Admin verification successful. Status set to PAID.");
          } else {
            console.error("❌ Admin verification failed.");
            process.exit(1);
          }
        }
      })
    };
    await verifyPaymentAdmin(reqVerify, resVerify);

  } catch (err) {
    console.error("Payment test crashed:", err);
    process.exit(1);
  }
}

async function runAll() {
    await testChat();
    await testPayment();
    console.log("\nAll logic tests passed! 🚀");
    process.exit(0);
}

runAll();
