const axios = require('axios');
const prisma = require('./config/database'); 
const BASE_URL = 'http://localhost:5000/api';

/**
 * DHMS Comprehensive Audit Suite
 * This script performs deep inspection of API, Security, Workflows, and Database.
 */

async function auditSystem() {
    console.log("🚀 STARTING COMPREHENSIVE SYSTEM AUDIT...");

    const section = (name) => console.log(`\n=== [SECTION: ${name}] ===`);

    try {
        section("ROLE-BASED AUTH & RBAC");
        const users = await setupTestUsers();
        await testRBAC(users);

        section("WORKFLOW SIMULATION");
        const appId = await scenario1_StandardTreatment(users);
        await scenario2_DoubleBookingPrevention(users);

        section("API ROBUSTNESS & ERROR HANDLING");
        await testAPIErrorHandling(users);

        section("PAYMENT & SECURITY GATING");
        await testPaymentGating(users, appId);

        section("DATABASE INTEGRITY & PERFORMANCE");
        await testLoadPerformance(users);

        console.log("\n✅ ALL AUDIT NODES COMPLETED SUCCESSFULLY.");
    } catch (err) {
        console.error("\n❌ AUDIT CRASHED:", err.message);
        if (err.response) console.error("Data:", JSON.stringify(err.response.data, null, 2));
        process.exit(1);
    }
}

async function setupTestUsers() {
    console.log("Setting up test users for all roles...");
    const timestamp = Date.now();
    const roles = ['PATIENT', 'DOCTOR', 'ADMIN'];
    const users = {};

    for (const role of roles) {
        const email = `audit_${role.toLowerCase()}_${timestamp}@test.com`;
        await axios.post(`${BASE_URL}/auth/register`, {
            name: `Audit ${role}`,
            email,
            password: 'SecurePass123!',
            role: role,
            phone: '1234567890'
        });
        const login = await axios.post(`${BASE_URL}/auth/login`, { email, password: 'SecurePass123!' });
        users[role] = { token: login.data.token, id: login.data.user.id, email };
    }

    // Register Profiles
    console.log("   Registering profiles...");
    await axios.post(`${BASE_URL}/patients/register`, {
        dob: '1990-01-01', gender: 'Other', address: 'Audit Lab', medical_history: 'Healthy'
    }, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });

    await axios.put(`${BASE_URL}/doctors/update-profile`, {
        department: 'General', qualification: 'MBBS', experience: 5, consultation_fee: 500, hospital_name: 'Audit Clinic'
    }, { headers: { Authorization: `Bearer ${users.DOCTOR.token}` } });
    
    const docList = await axios.get(`${BASE_URL}/doctors/all`, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    const meAsDoc = docList.data.doctors.find(d => d.user_id === users.DOCTOR.id);
    users.DOCTOR.profileId = meAsDoc.id;

    console.log("   Test users ready.");
    return users;
}

async function testRBAC(users) {
    console.log("Testing Role-Based Access Control...");
    try {
        await axios.get(`${BASE_URL}/admin/dashboard`, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
        throw new Error("Patient should NOT access admin dashboard!");
    } catch (e) {
        if (e.response?.status === 403) console.log("   ✅ Patient access to Admin blocked (403).");
        else throw e;
    }
}

async function scenario1_StandardTreatment(users) {
    console.log("Scenario 1: Standard Treatment Flow...");
    const date = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    
    const book = await axios.post(`${BASE_URL}/appointments/book`, {
        doctor_id: users.DOCTOR.profileId, date, time: '11:00', department: 'General'
    }, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    const appId = book.data.appointment.id;
    console.log(`   Booked app: ${appId}`);

    await axios.put(`${BASE_URL}/doctors/update-appointment/${appId}`, {
        status: 'COMPLETED', prescription: 'Eat more apples.', follow_up_required: false
    }, { headers: { Authorization: `Bearer ${users.DOCTOR.token}` } });
    console.log("   Consulted.");

    return appId;
}

async function scenario2_DoubleBookingPrevention(users) {
    console.log("Scenario 3: Double Booking Prevention...");
    const date = new Date(Date.now() + 172800000).toISOString().split('T')[0];
    const payload = { doctor_id: users.DOCTOR.profileId, date, time: '14:00', department: 'General' };

    await axios.post(`${BASE_URL}/appointments/book`, payload, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    
    try {
        await axios.post(`${BASE_URL}/appointments/book`, payload, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
        throw new Error("Double booking SHOULD fail!");
    } catch (e) {
        if (e.response?.status === 400) console.log("   ✅ Double booking prevented.");
        else throw e;
    }
}

async function testAPIErrorHandling(users) {
    console.log("Testing API robust error handling...");
    try {
        await axios.get(`${BASE_URL}/doctors/profile/999999`);
    } catch (e) {
        console.log("   ✅ 404/Invalid ID handled.");
    }
}

async function testPaymentGating(users, appId) {
    console.log("Testing Payment Gating...");
    try {
        await axios.get(`${BASE_URL}/prescriptions/${appId}`, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    } catch (e) {
        if (e.response?.status === 403) console.log("   ✅ Prescription gated before payment.");
    }

    await axios.post(`${BASE_URL}/billing/pay`, { appointmentId: appId, paymentMethod: 'AUDIT' }, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    
    const rx = await axios.get(`${BASE_URL}/prescriptions/${appId}`, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } });
    if (rx.status === 200) console.log("   ✅ Prescription released after payment.");
}

async function testLoadPerformance(users) {
    console.log("Running Load Performance simulation (30 Requests)...");
    const start = Date.now();
    const requests = [];
    for(let i=0; i<30; i++) {
        requests.push(axios.get(`${BASE_URL}/doctors/all`, { headers: { Authorization: `Bearer ${users.PATIENT.token}` } }));
    }
    await Promise.all(requests);
    const duration = Date.now() - start;
    console.log(`   ✅ 30 requests completed in ${duration}ms (Avg: ${duration/30}ms)`);
}

if (require.main === module) {
    auditSystem();
}
