async function testBilling() {
  try {
    // 1. Get token
    const loginRes = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@dhms.com', password: 'Test@1234' })
    });
    const { token } = await loginRes.json();
    
    if (!token) {
        console.error("Failed to login for testing");
        return;
    }
    
    console.log('[1] Token acquired');

    // 2. Fetch Invoice
    const invoiceRes = await fetch('http://localhost:5000/api/billing/invoice/1', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const invoiceData = await invoiceRes.json();
    console.log('[2] Invoice Data:', JSON.stringify(invoiceData, null, 2));

    // 3. Process Payment
    const payRes = await fetch('http://localhost:5000/api/billing/pay', {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json' 
      },
      body: JSON.stringify({ appointmentId: 1, paymentMethod: 'CREDIT_CARD' })
    });
    const payData = await payRes.json();
    console.log('[3] Payment Status:', JSON.stringify(payData, null, 2));

  } catch (err) {
    console.error('Test failed:', err);
  }
}

testBilling();
