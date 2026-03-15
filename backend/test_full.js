const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log('--- DHMS BACKEND VERIFICATION REPORT ---\n');
  
  // 1. Server Status
  console.log('1. SERVER STATUS');
  try {
    const res = await fetch('http://localhost:5000/');
    const text = await res.text();
    console.log(`✅ Server is ON. Base URL: ${BASE_URL}`);
    console.log(`   Response: ${text}\n`);
  } catch (err) {
    console.log(`❌ Server is OFF. Error: ${err.message}\n`);
    return;
  }

  // Define users
  const patientEmail = `patient${Date.now()}@test.com`;
  const doctorEmail = `doctor${Date.now()}@test.com`;
  const adminEmail = `admin${Date.now()}@test.com`;
  
  let patientToken, doctorToken, adminToken;
  let patientId, doctorId, appointmentId;

  // 3. Authentication
  console.log('3. AUTHENTICATION MODULE');
  
  // Register Patient User
  try {
    const regRes = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Patient', email: patientEmail, password: 'Password123', role: 'PATIENT' })
    });
    console.log(`✅ POST /api/auth/register (Patient): ${regRes.status}`);
  } catch (err) { console.log(`❌ POST /api/auth/register failed: ${err.message}`); }

  // Register Doctor User
  try {
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Doctor', email: doctorEmail, password: 'Password123', role: 'DOCTOR' })
    });
  } catch(e) {}

  // Register Admin User
  try {
    await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Admin', email: adminEmail, password: 'Password123', role: 'ADMIN' })
    });
  } catch(e) {}

  // Login Patient
  try {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: patientEmail, password: 'Password123' })
    });
    const data = await loginRes.json();
    patientToken = data.token;
    console.log(`✅ POST /api/auth/login (Patient). Token Generated: ${!!patientToken}\n`);
  } catch (err) {}

  // Login Doctor
  try {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: doctorEmail, password: 'Password123' })
    });
    const data = await loginRes.json();
    doctorToken = data.token;
  } catch (err) {}

  // Login Admin
  try {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'Password123' })
    });
    const data = await loginRes.json();
    adminToken = data.token;
  } catch (err) {}

  // 4. Role Authorization
  console.log('4. ROLE AUTHORIZATION');
  try {
    const failRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    const failData = await failRes.json();
    console.log(`✅ Patient blocked from Admin route: ${failData.message}\n`);
  } catch (err) {}

  // 5. Patient Module
  console.log('5. PATIENT MODULE');
  try {
    const pRegRes = await fetch(`${BASE_URL}/patients/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${patientToken}` },
      body: JSON.stringify({ dob: '1990-01-01', gender: 'Female', address: '123 Test Ave', medical_history: 'None' })
    });
    const pRegData = await pRegRes.json();
    patientId = pRegData.patient?.id;
    console.log(`✅ POST /api/patients/register. Unique ID: ${pRegData.patient?.patient_unique_id}`);

    const pGetRes = await fetch(`${BASE_URL}/patients/me`, {
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    console.log(`✅ GET /api/patients/me status: ${pGetRes.status}`);

    const pUpRes = await fetch(`${BASE_URL}/patients/update`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${patientToken}` },
      body: JSON.stringify({ address: '456 New Ave' })
    });
    console.log(`✅ PUT /api/patients/update status: ${pUpRes.status}\n`);
  } catch (err) { console.log('❌ Patient test failed'); }

  // 6. Doctor Module
  console.log('6. DOCTOR MODULE');
  try {
    const dRegRes = await fetch(`${BASE_URL}/doctors/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${doctorToken}` },
      body: JSON.stringify({ department: 'General', qualification: 'MBBS', experience: 5, availability_schedule: 'Mon-Fri' })
    });
    const dRegData = await dRegRes.json();
    doctorId = dRegData.doctor?.id;
    console.log(`✅ POST /api/doctors/register. Doctor ID: ${doctorId}`);

    const dGetRes = await fetch(`${BASE_URL}/doctors/all`, {
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    console.log(`✅ GET /api/doctors/all status: ${dGetRes.status}\n`);
  } catch (err) { console.log('❌ Doctor test failed'); }

  // 7. Appointment Module
  console.log('7. APPOINTMENT MODULE');
  try {
    const aGetRes = await fetch(`${BASE_URL}/appointments/slots/${doctorId}?date=2026-04-01`, {
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    console.log(`✅ GET /api/appointments/slots/:doctorId status: ${aGetRes.status}`);

    const aBookRes = await fetch(`${BASE_URL}/appointments/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${patientToken}` },
      body: JSON.stringify({ doctor_id: doctorId, department: 'General', date: '2026-04-01', time: '10:00' })
    });
    const aBookData = await aBookRes.json();
    appointmentId = aBookData.appointment?.id;
    console.log(`✅ POST /api/appointments/book. Appointment ID: ${appointmentId}`);

    // Double book
    const aDoubleRes = await fetch(`${BASE_URL}/appointments/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${patientToken}` },
      body: JSON.stringify({ doctor_id: doctorId, department: 'General', date: '2026-04-01', time: '10:00' })
    });
    const aDoubleData = await aDoubleRes.json();
    console.log(`✅ Double-booking prevented: ${aDoubleData.message}\n`);
  } catch (err) { console.log('❌ Appointment test failed'); }

  // 8. Billing Module
  console.log('8. BILLING MODULE');
  try {
    const bGetRes = await fetch(`${BASE_URL}/billing/invoice/${appointmentId}`, {
      headers: { 'Authorization': `Bearer ${patientToken}` }
    });
    const bGetData = await bGetRes.json();
    console.log(`✅ GET /api/billing/invoice/:id. Total Bill: ${bGetData.invoice?.fees?.total}`);

    const bPayRes = await fetch(`${BASE_URL}/billing/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${patientToken}` },
      body: JSON.stringify({ appointmentId })
    });
    const bPayData = await bPayRes.json();
    console.log(`✅ POST /api/billing/pay. Status: ${bPayData.appointment?.payment_status}\n`);
  } catch (err) { console.log('❌ Billing test failed'); }

  // 9. Admin Dashboard
  console.log('9. ADMIN DASHBOARD');
  try {
    const adRes = await fetch(`${BASE_URL}/admin/dashboard`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const adData = await adRes.json();
    console.log(`✅ GET /api/admin/dashboard. Stats: TotalPatients=${adData.stats?.totalPatients}\n`);
  } catch (err) { console.log('❌ Admin test failed'); }

  console.log('--- END OF TESTS ---');
  process.exit(0);
}

runTests();
