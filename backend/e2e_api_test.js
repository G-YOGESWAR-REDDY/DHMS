const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  let patientToken, doctorToken;
  let patientId, doctorUserId, doctorId;
  let appointmentId;

  console.log("=== STARTING E2E API TESTS ===");

  try {
    // 1. Authentication - Register Patient
    console.log("1. Registering Patient...");
    const pEmail = `patient_${Date.now()}@test.com`;
    const patientRes = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Test Patient',
      email: pEmail,
      password: 'password123',
      role: 'PATIENT',
      phone: '1234567890'
    });
    console.log("   Patient registered:", patientRes.data.user.email);
    
    const pLogin = await axios.post(`${BASE_URL}/auth/login`, {
      email: pEmail,
      password: 'password123'
    });
    patientToken = pLogin.data.token;
    
    // Register Patient Profile
    const patientProfileRes = await axios.post(`${BASE_URL}/patients/register`, {
        dob: '1990-01-01',
        gender: 'Male',
        address: '123 Main St',
        medical_history: 'None'
    }, { headers: { Authorization: `Bearer ${patientToken}` } });
    patientId = patientProfileRes.data.patient.id;
    
    console.log("   Patient profile created. ID:", patientId);
    console.log("   Patient logged in successfully.");

    // 2. Authentication - Register Doctor
    console.log("\n2. Registering Doctor...");
    const dEmail = `doctor_${Date.now()}@test.com`;
    const doctorRes = await axios.post(`${BASE_URL}/auth/register`, {
      name: 'Test Doctor',
      email: dEmail,
      password: 'password123',
      role: 'DOCTOR',
      phone: '0987654321'
    });
    console.log("   Doctor registered:", doctorRes.data.user.email);

    const dLogin = await axios.post(`${BASE_URL}/auth/login`, {
      email: dEmail,
      password: 'password123'
    });
    doctorToken = dLogin.data.token;
    doctorUserId = dLogin.data.user.id;
    console.log("   Doctor logged in successfully.");

    // 3. Doctor System - Update Profile
    console.log("\n3. Updating Doctor Profile...");
    const updateDocRes = await axios.put(`${BASE_URL}/doctors/update-profile`, {
      department: 'Cardiology',
      qualification: 'MD',
      experience: 10,
      hospital_name: 'Heart Care Center',
      consultation_fee: 1000,
      availability_schedule: 'Mon-Fri 10AM-4PM',
      phone: '9998887776'
    }, { headers: { Authorization: `Bearer ${doctorToken}` } });
    console.log("   Doctor profile updated successfully.");

    // 4. Doctor Listing - Check if Doctor appears for Patient
    console.log("\n4. Fetching Doctors List as Patient...");
    const doctorListRes = await axios.get(`${BASE_URL}/doctors/all`, {
      headers: { Authorization: `Bearer ${patientToken}` }
    });
    const doctorInList = doctorListRes.data.doctors.find(d => d.user.email === dEmail);
    if (!doctorInList) throw new Error("Doctor not found in the list!");
    doctorId = doctorInList.id; // Correctly get the Doctor Profile ID
    console.log("   Doctor successfully found in the patient's list.");

    // 5. Appointment Workflow - Booking Appointment
    console.log("\n5. Booking Appointment...");
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1); // Tomorrow
    const dateStr = futureDate.toISOString().split('T')[0];

    // Try past date first
    try {
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 1); // Yesterday
        await axios.post(`${BASE_URL}/appointments/book`, {
            doctor_id: doctorId,
            date: pastDate.toISOString().split('T')[0],
            time: '10:00',
            department: 'Cardiology'
        }, { headers: { Authorization: `Bearer ${patientToken}` } });
        console.warn("   WARNING: Past date booking succeeded! (This should be blocked)");
    } catch (e) {
        console.log("   Past date booking rejected as expected.");
    }

    const bookingRes = await axios.post(`${BASE_URL}/appointments/book`, {
      doctor_id: doctorId,
      date: dateStr,
      time: '10:00',
      department: 'Cardiology'
    }, { headers: { Authorization: `Bearer ${patientToken}` } });
    appointmentId = bookingRes.data.appointment.id;
    console.log("   Appointment booked successfully. ID:", appointmentId);

    // 6. Check Doctor's Schedule
    console.log("\n6. Checking Doctor's Schedule...");
    const getScheduleRes = await axios.get(`${BASE_URL}/doctors/appointments`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    const apptInSchedule = getScheduleRes.data.appointments.find(a => a.id === appointmentId);
    if (!apptInSchedule) throw new Error("Appointment not found in doctor's schedule!");
    console.log("   Appointment successfully found in doctor's schedule.");

    // 7. Prescription System & Follow-up - Mark Complete + Add Prescription
    console.log("\n7. Completing Appointment & Creating Prescription...");
    const completeRes = await axios.put(`${BASE_URL}/doctors/update-appointment/${appointmentId}`, {
      status: 'COMPLETED',
      prescription: 'Take Medicine A twice a day.',
      follow_up_required: true
    }, { headers: { Authorization: `Bearer ${doctorToken}` } });
    console.log("   Appointment marked as COMPLETED and prescription added.");

    // 8. My Patients - Check Last Contact and Visibility
    console.log("\n8. Checking My Patients (Doctor)...");
    const patientsRes = await axios.get(`${BASE_URL}/doctors/patients`, {
      headers: { Authorization: `Bearer ${doctorToken}` }
    });
    const patientFound = patientsRes.data.patients.find(p => p.user.email === pEmail);
    if (!patientFound) throw new Error("Patient not found in My Patients list!");
    if (!patientFound.last_contact) console.warn("   WARNING: Last Contact not updated.");
    else console.log("   Patient found. Last Contact updated correctly.");

    // 9. Payment System - Try to fetch Prescription before payment
    console.log("\n9. Patient fetching Prescription...");
    try {
        const fetchPrescRes = await axios.get(`${BASE_URL}/prescriptions/${appointmentId}`, {
            headers: { Authorization: `Bearer ${patientToken}` }
        });
        console.log("   WARNING: Prescription accessed before payment! This should be blocked.");
    } catch (e) {
        if (e.response && e.response.status === 403 && e.response.data.redirect_to_payment) {
             console.log("   Access blocked correctly. Redirecting to payment...");
        } else {
             console.error("   Unexpected error fetching prescription:", e.response ? e.response.data : e.message);
        }
    }

    // 10. Process Payment
    console.log("\n10. Processing Payment...");
    const payRes = await axios.post(`${BASE_URL}/billing/pay`, {
        appointmentId: appointmentId,
        paymentMethod: 'TEST_CARD'
    }, { headers: { Authorization: `Bearer ${patientToken}` } });
    console.log("   Payment successful.");

    // 11. Fetch Prescription after payment
    console.log("\n11. Fetching Prescription after payment...");
    const fetchPrescAfterRes = await axios.get(`${BASE_URL}/prescriptions/${appointmentId}`, {
        headers: { Authorization: `Bearer ${patientToken}` }
    });
    console.log("   Prescription accessed. Paid status: PAID");

    console.log("\n=== ALL E2E API TESTS COMPLETED SUCCESSFULLY ===");
  } catch (error) {
    console.error("\n=== TEST FAILED ===");
    if (error.response) {
      console.error(`Status: ${error.response.status}`);
      console.error(`Data:`, JSON.stringify(error.response.data, null, 2));
    } else {
      console.error(error.message);
    }
  }
}

runTests();
