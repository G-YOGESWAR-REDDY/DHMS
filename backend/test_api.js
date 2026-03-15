async function run() {
  try {
    const res = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'doctor@dhms.com', password: 'Doc@1234' })
    });
    
    if (!res.ok) {
      // Create user if login fails
      const reg = await fetch('http://localhost:5000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Dr. Jane', email: 'doctor@dhms.com', password: 'Doc@1234', role: 'DOCTOR' })
      });
      console.log('User Reg:', await reg.json());
    }

    const login = await fetch('http://localhost:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'doctor@dhms.com', password: 'Doc@1234' })
    });
    const { token } = await login.json();
    console.log('Token:', !!token);

    const docReg = await fetch('http://localhost:5000/api/doctors/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ department: 'Neurology', qualification: 'MD', experience: 10, availability_schedule: 'Mon-Fri' })
    });
    console.log('Doc Reg Status:', docReg.status);
    console.log('Doc Reg:', await docReg.json());
  } catch (err) {
    console.error(err);
  }
}
run();
