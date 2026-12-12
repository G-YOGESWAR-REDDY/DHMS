import React, { useState, useEffect, useCallback } from 'react';
import api, { BASE_URL, socket, getUploadUrl } from '../services/api';
import Navbar from '../components/Navbar';
import ChatWindow from '../components/ChatWindow';
import { Calendar, UserCircle, CheckCircle, Edit2, MessageSquare, Clock, Video, FileText, Upload, Star, Microscope, X } from 'lucide-react';

const escapeHtml = (str = '') =>
  String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));

import '../styles/dashboard.css';

const PatientDashboard = () => {
  const [activeTab, setActiveTab] = useState('appointments');
  const [doctors, setDoctors] = useState([]);
  const [myAppointments, setMyAppointments] = useState([]);
  const [profile, setProfile] = useState(null);
  
  // Profile Form State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileFormData, setProfileFormData] = useState({
    dob: '',
    gender: '',
    address: '',
    medical_history: ''
  });

  // Booking Form State
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedTime, setSelectedTime] = useState('');
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [activeCaseId, setActiveCaseId] = useState(null);
  const [withLabTest, setWithLabTest] = useState(false);
  const [labTestName, setLabTestName] = useState('');
  
  // Search Filters State
  const [filters, setFilters] = useState({
    specialization: '',
    hospital: '',
    minExperience: '',
    maxFee: ''
  });

  // Invoice Modal State
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payMethod, setPayMethod] = useState('RAZORPAY'); // 'RAZORPAY' or 'MANUAL'
  const [manualRef, setManualRef] = useState('');
  const [manualFile, setManualFile] = useState(null);

  // Chat State
  const [activeChat, setActiveChat] = useState(null); // { caseId, receiverId, receiverName }

  // Video Call State
  const [activeCalls, setActiveCalls] = useState({}); // { caseId: meetingLink }

  // Lab Reports State
  const [reports, setReports] = useState([]);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadData, setUploadData] = useState({ test_name: '', file: null });
  const [uploading, setUploading] = useState(false);

  // Review State
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewData, setReviewData] = useState({ appointment_id: null, rating: 5, comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchDoctors = useCallback(async (currentFilters = {}) => {
    try {
      const params = new URLSearchParams();
      if (currentFilters.specialization) params.append('specialization', currentFilters.specialization);
      if (currentFilters.hospital) params.append('hospital', currentFilters.hospital);
      if (currentFilters.minExperience) params.append('minExperience', currentFilters.minExperience);
      if (currentFilters.maxFee) params.append('maxFee', currentFilters.maxFee);

      const res = await api.get(`/doctors/all?${params.toString()}`);
      setDoctors(res.data.doctors || []);
    } catch (err) { console.error("Error fetching doctors", err); }
  }, []);

  useEffect(() => {
    fetchDoctors();
    fetchMyAppointments();
    fetchProfile();
    fetchMyReports();

    // Listen for incoming calls
    socket.on('incoming_call', (data) => {
      console.log('Incoming call notification:', data);
      setActiveCalls((prev) => ({ ...prev, [data.roomId]: data.meetingLink }));
      alert("Your doctor has started a video consultation. Look for the 'Join Video' button in your appointments.");
    });

    return () => {
      socket.off('incoming_call');
    };
  }, [fetchDoctors]);

  // Effect to join rooms for all appointments
  useEffect(() => {
    myAppointments.forEach(app => {
      socket.emit('join_room', app.id.toString());
      if (app.case_id) {
        socket.emit('join_room', app.case_id);
      }
    });
  }, [myAppointments]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    const newFilters = { ...filters, [name]: value };
    setFilters(newFilters);
    fetchDoctors(newFilters);
  };

  const fetchMyAppointments = async () => {
    try {
      const res = await api.get('/appointments/my-appointments');
      setMyAppointments(res.data.appointments || []);
    } catch (err) { console.error("Error fetching appointments", err); }
  };

  const fetchProfile = async () => {
    try {
      const res = await api.get('/patients/me');
      if (res.data.patient) {
        setProfile(res.data.patient);
        setProfileFormData({
          dob: res.data.patient.dob ? res.data.patient.dob.split('T')[0] : '',
          gender: res.data.patient.gender || '',
          address: res.data.patient.address || '',
          medical_history: res.data.patient.medical_history || ''
        });
      }
    } catch (err) { console.error("Error fetching profile", err); }
  };

  // Check slots when date & doctor change
  const handleCheckSlots = useCallback(async () => {
    try {
      const res = await api.get(`/appointments/slots/${selectedDoctor}?date=${selectedDate}`);
      setAvailableSlots(res.data.availableSlots || []);
      setSelectedTime('');
    } catch (err) {
      console.error("Error checking slots", err);
      setAvailableSlots([]);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    if (selectedDoctor && selectedDate) {
      handleCheckSlots();
    }
  }, [selectedDoctor, selectedDate, handleCheckSlots]);

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    setBookingMessage('');
    setBookingError('');
    try {
      if (!selectedDoctor || !selectedDate || !selectedTime) {
        setBookingError('Please fill out all fields.');
        return;
      }

      const doc = doctors.find(d => d.id === parseInt(selectedDoctor));
      await api.post('/appointments/book', {
        doctor_id: parseInt(selectedDoctor),
        department: doc.department || 'General',
        date: selectedDate,
        time: selectedTime,
        case_id: activeCaseId,
        with_lab_test: withLabTest,
        lab_test_name: labTestName
      });
      
      setBookingMessage('Appointment booked successfully!');
      fetchMyAppointments(); // Refresh list
      
      // Reset form
      setSelectedDoctor('');
      setSelectedDate('');
      setSelectedTime('');
      setAvailableSlots([]);
      setActiveCaseId(null); // Reset after booking
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Error booking appointment');
    }
  };

  const handleCreateProfile = async (e) => {
    e.preventDefault();
    try {
      await api.post('/patients/register', profileFormData);
      fetchProfile();
      setIsEditingProfile(false);
    } catch (err) { console.error(err); }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/patients/update', profileFormData);
      fetchProfile();
      setIsEditingProfile(false);
    } catch (err) { console.error(err); }
  };

  const fetchMyReports = async () => {
    try {
      const res = await api.get('/lab/my-reports');
      setReports(res.data.reports || []);
    } catch (err) { console.error("Error fetching reports", err); }
  };

  const handleCancelAppointment = async (appId) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?")) return;
    try {
      await api.put(`/appointments/cancel/${appId}`);
      alert("Appointment cancelled successfully.");
      fetchMyAppointments();
    } catch (err) {
      console.error("Error cancelling appointment", err);
      alert(err.response?.data?.message || "Failed to cancel appointment.");
    }
  };

  const handleUploadReport = async (e) => {
    e.preventDefault();
    if (!uploadData.file || !uploadData.test_name) return alert("Please provide both test name and file.");

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('test_name', uploadData.test_name);
      formData.append('report', uploadData.file);

      await api.post('/lab/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      alert("Report uploaded successfully!");
      setShowUploadModal(false);
      setUploadData({ test_name: '', file: null });
      fetchMyReports();
    } catch (err) {
      console.error("Upload error", err);
      alert("Failed to upload report.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await api.post('/reviews/submit', reviewData);
      alert("Feedback submitted successfully!");
      setShowReviewModal(false);
      setReviewData({ appointment_id: null, rating: 5, comment: '' });
      fetchMyAppointments();
    } catch (err) {
      console.error("Review submit error", err);
      alert(err.response?.data?.message || "Failed to submit review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleProfileChange = (e) => {
    setProfileFormData({ ...profileFormData, [e.target.name]: e.target.value });
  };

  const handlePrepareFollowUp = (doctorId, department, caseId) => {
    setSelectedDoctor(doctorId.toString());
    setActiveCaseId(caseId);
    setActiveTab('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewInvoice = async (appId) => {
    try {
      const res = await api.get(`/billing/invoice/${appId}`);
      setSelectedInvoice(res.data.invoice);
      setShowInvoiceModal(true);
    } catch (err) {
      console.error("Error fetching invoice", err);
      // Fallback for demo if API fails
      setSelectedInvoice({
        appointment_id: appId,
        doctor_name: "Selected Doctor",
        fees: { total: 500 },
        payment_status: 'PENDING'
      });
      setShowInvoiceModal(true);
    }
  };

  const [autoDownloadAfterPayment, setAutoDownloadAfterPayment] = useState(null);

  const handleDownloadPrescription = async (appId) => {
    try {
      const res = await api.get(`/prescriptions/${appId}`);
      const presc = res.data.prescription;

      if (!presc) {
        alert(res.data.message || "No prescription available yet.");
        return;
      }

      // 1. Check if professional PDF exists
      if (presc.prescription_pdf_url) {
        window.open(getUploadUrl(presc.prescription_pdf_url), '_blank');
        return;
      }
      
      // 2. Fallback to simple printable view
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        alert('Please allow popups to view the prescription.');
        return;
      }
      printWindow.document.write(`
        <html>
          <head>
            <title>Prescription - ${escapeHtml(presc.patient_name)}</title>
            <style>
              body { font-family: sans-serif; padding: 40px; line-height: 1.6; }
              .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 30px; }
              .details { display: flex; justify-content: space-between; margin-bottom: 30px; }
              .prescription { background: #f9f9f9; padding: 20px; border-radius: 8px; min-height: 200px; }
              .footer { margin-top: 50px; text-align: center; font-size: 0.8rem; color: #666; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>${escapeHtml(presc.hospital)}</h1>
              <p>${escapeHtml(presc.department)} Department</p>
            </div>
            <div class="details">
              <div>
                <p><strong>Patient:</strong> ${escapeHtml(presc.patient_name)} (${escapeHtml(presc.patient_id)})</p>
                <p><strong>Date:</strong> ${new Date(presc.date).toLocaleDateString()}</p>
              </div>
              <div>
                <p><strong>Doctor:</strong> ${escapeHtml(presc.doctor_name)}</p>
                <p><strong>Appointment ID:</strong> ${escapeHtml(appId)}</p>
              </div>
            </div>
            <h3>Rx / Prescription:</h3>
            <div class="prescription">
              <pre style="white-space: pre-wrap; font-family: inherit;">${escapeHtml(presc.prescription_text)}</pre>
            </div>
            <div class="footer">
              <p>This is an electronically generated prescription. Valid when accompanied by payment receipt: ${escapeHtml(presc.invoice_id)}</p>
            </div>
            <script>window.print();</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } catch (err) {
      if (err.response?.status === 402) {
        // Payment required
        setAutoDownloadAfterPayment(appId);
        handleViewInvoice(appId);
      } else {
        console.error("Download error", err);
        alert(err.response?.data?.message || "Failed to fetch prescription.");
      }
    }
  };

  const handleRazorpayPayment = async () => {
    if (!selectedInvoice) return;
    if (!window.Razorpay) {
      alert("Razorpay payment script could not be loaded. Please check your internet connection or use manual payment.");
      setPayMethod('MANUAL');
      return;
    }
    try {
      setPaying(true);

      // 1. Create Order on Backend
      const orderRes = await api.post('/billing/create-order', {
        appointmentId: selectedInvoice.appointment_id
      });

      const { order_id, amount, currency, key_id } = orderRes.data;

      // 2. Configure Razorpay Options
      const razorpayKey = key_id || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!razorpayKey || razorpayKey === 'rzp_test_placeholder') {
        alert("Online payment gateway is not configured. Please use manual payment.");
        setPayMethod('MANUAL');
        return;
      }
      const options = {
        key: razorpayKey,
        amount: amount,
        currency: currency,
        name: "DHMS Healthcare",
        description: `Consultation Fee - Appointment #${selectedInvoice.appointment_id}`,
        order_id: order_id,
        handler: async (response) => {
          // 3. Verify Payment on Backend
          try {
            await api.post('/billing/verify-payment', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              appointmentId: selectedInvoice.appointment_id
            });

            alert("Payment successful!");
            setShowInvoiceModal(false);
            fetchMyAppointments();

            if (autoDownloadAfterPayment === selectedInvoice.appointment_id) {
              handleDownloadPrescription(selectedInvoice.appointment_id);
              setAutoDownloadAfterPayment(null);
            }
          } catch (err) {
            console.error("Verification failed", err);
            alert("Payment verification failed. Please contact support.");
          }
        },
        prefill: {
          name: profile?.user?.name,
          email: profile?.user?.email,
          contact: profile?.user?.phone
        },
        theme: {
          color: "#2563eb" // Brand blue
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();

    } catch (err) {
      console.error("Razorpay initiation error", err);
      alert("Failed to initiate payment.");
    } finally {
      setPaying(false);
    }
  };

  const handleSubmitManualPayment = async (e) => {
    e.preventDefault();
    if (!manualRef || !manualFile) return alert("Please provide both reference ID and payment screenshot.");

    setPaying(true);
    try {
      const formData = new FormData();
      formData.append('appointmentId', selectedInvoice.appointment_id);
      formData.append('paymentMethod', 'UPI_QR');
      formData.append('paymentReference', manualRef);
      formData.append('screenshot', manualFile);

      await api.post('/billing/submit-manual-payment', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      alert("Payment details submitted! Admin will verify and unlock your prescription soon.");
      setShowInvoiceModal(false);
      fetchMyAppointments();
      setManualRef('');
      setManualFile(null);
    } catch (err) {
      console.error("Manual payment error", err);
      alert(err.response?.data?.message || "Failed to submit payment details.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Navbar />
      
      <div className="dashboard-container">
        <div className="sidebar">
          <button className={`nav-item ${activeTab === 'appointments' ? 'active' : ''}`} onClick={() => setActiveTab('appointments')}>
            <Calendar size={20} /> My Appointments
          </button>
          <button className={`nav-item ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
            <Clock size={20} /> Treatment History
          </button>
          <button className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`} onClick={() => setActiveTab('reports')}>
            <FileText size={20} /> Lab Reports
          </button>
          <button className={`nav-item ${activeTab === 'book' ? 'active' : ''}`} onClick={() => setActiveTab('book')}>
            <CheckCircle size={20} /> Book Appointment
          </button>
          <button className={`nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`} onClick={() => setActiveTab('prescriptions')}>
            <FileText size={20} /> Prescription History
          </button>
          <button className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
            <UserCircle size={20} /> My Profile
          </button>
        </div>

        <div className="main-content">
          {activeTab === 'profile' && (
            <div className="card">
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem'}}>
                <h2 style={{margin: 0}}>Patient Profile</h2>
                {profile && !isEditingProfile && (
                  <button className="btn" style={{padding: '0.4rem 0.8rem', display: 'flex', gap: '0.5rem', alignItems: 'center', border: '1px solid #e5e7eb', backgroundColor: '#fff'}} onClick={() => setIsEditingProfile(true)}>
                    <Edit2 size={16} /> Edit Profile
                  </button>
                )}
              </div>
              {profile && !isEditingProfile ? (
                <div className="profile-details">
                  <p><strong>Patient ID:</strong> {profile.patient_unique_id}</p>
                  <p><strong>DOB:</strong> {profile.dob ? new Date(profile.dob).toLocaleDateString() : 'Not provided'}</p>
                  <p><strong>Gender:</strong> {profile.gender || 'Not specified'}</p>
                  <p><strong>Address:</strong> {profile.address}</p>
                  <p><strong>Medical History:</strong> {profile.medical_history}</p>
                </div>
              ) : (
                <form onSubmit={profile ? handleUpdateProfile : handleCreateProfile} className="booking-form">
                  <div className="form-group"><label>Date of Birth</label><input type="date" name="dob" className="form-control" value={profileFormData.dob || ''} onChange={handleProfileChange} /></div>
                  <div className="form-group"><label>Gender</label><select name="gender" className="form-control" value={profileFormData.gender} onChange={handleProfileChange}><option value="">-- Select --</option><option value="Male">Male</option><option value="Female">Female</option></select></div>
                  <div className="form-group"><label>Address</label><textarea name="address" className="form-control" value={profileFormData.address} onChange={handleProfileChange} required rows="2" /></div>
                  <div className="form-group"><label>Medical History</label><textarea name="medical_history" className="form-control" value={profileFormData.medical_history} onChange={handleProfileChange} rows="3" /></div>
                  <div style={{display: 'flex', gap: '1rem'}}><button type="submit" className="btn btn-primary">{profile ? 'Save Changes' : 'Create Profile'}</button>{profile && <button type="button" className="btn" onClick={() => setIsEditingProfile(false)}>Cancel</button>}</div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'book' && (
            <div className="card">
              <h2>Book Appointment</h2>
              {bookingMessage && <div className="alert success">{bookingMessage}</div>}
              {bookingError && <div className="alert danger" style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1rem' }}>{bookingError}</div>}
              {!profile ? <p>Please create your profile first.</p> : (
                <>
                  <div className="filters-section" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '0.8rem' }}>Specialization</label>
                      <input type="text" name="specialization" className="form-control" style={{ padding: '0.4rem' }} placeholder="Search specialty..." value={filters.specialization} onChange={handleFilterChange} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '0.8rem' }}>Hospital</label>
                      <input type="text" name="hospital" className="form-control" style={{ padding: '0.4rem' }} placeholder="Search hospital..." value={filters.hospital} onChange={handleFilterChange} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '0.8rem' }}>Min Exp (Years)</label>
                      <input type="number" name="minExperience" className="form-control" style={{ padding: '0.4rem' }} placeholder="Min exp..." value={filters.minExperience} onChange={handleFilterChange} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label style={{ fontSize: '0.8rem' }}>Max Fee (₹)</label>
                      <input type="number" name="maxFee" className="form-control" style={{ padding: '0.4rem' }} placeholder="Max fee..." value={filters.maxFee} onChange={handleFilterChange} />
                    </div>
                  </div>

                  <form onSubmit={handleBookAppointment} className="booking-form">
                    <div className="form-group"><label>Doctor</label><select className="form-control" value={selectedDoctor} onChange={(e) => setSelectedDoctor(e.target.value)} required><option value="">-- Choose --</option>{doctors.map(d => (<option key={d.id} value={d.id}>Dr. {d.user?.name} ({d.department}) - ₹{d.consultation_fee}</option>))}</select></div>
                    <div className="form-group"><label>Date</label><input type="date" className="form-control" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} required min={new Date().toISOString().split('T')[0]} /></div>
                    {availableSlots.length > 0 && (<div className="form-group"><label>Time Slot</label><div className="slots-grid">{availableSlots.map(s => (<button key={s} type="button" className={`slot-btn ${selectedTime === s ? 'selected' : ''}`} onClick={() => setSelectedTime(s)}>{s}</button>))}</div></div>)}
                    <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                      <input type="checkbox" id="withLabTest" checked={withLabTest} onChange={(e) => setWithLabTest(e.target.checked)} />
                      <label htmlFor="withLabTest" style={{ margin: 0 }}>Add Lab Test Slot (+ ₹500)</label>
                    </div>
                    {withLabTest && (
                      <div className="form-group">
                        <label>Preferred Lab Test</label>
                        <input type="text" className="form-control" placeholder="e.g. CBC, Blood Sugar" value={labTestName} onChange={(e) => setLabTestName(e.target.value)} />
                      </div>
                    )}
                    <button type="submit" className="btn btn-primary" disabled={!selectedTime}>Confirm</button>
                  </form>
                </>
              )}
            </div>
          )}

          {activeTab === 'appointments' && (
            <div className="card">
              <h2>My Appointments</h2>
              <div className="table-responsive">
                <table className="data-table">
                  <thead><tr><th>Time</th><th>Doctor</th><th>Status</th><th>Payment</th><th>Action</th></tr></thead>
                  <tbody>
                    {myAppointments.map(app => (
                      <tr key={app.id}>
                        <td>
                          <div style={{ fontWeight: '500' }}>{new Date(app.slot_time).toLocaleString()}</div>
                          {app.lab_orders?.length > 0 && (
                            <div style={{ fontSize: '0.8rem', color: '#6366f1', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Microscope size={14} /> Lab: {new Date(app.lab_orders[0].slot_time).toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td>Dr. {app.doctor?.user?.name}</td>
                        <td>
                          <span className={`badge ${app.appointment_status.toLowerCase()}`}>{app.appointment_status}</span>
                          {app.follow_up_required && app.appointment_status === 'COMPLETED' && (
                            <div style={{ fontSize: '0.7rem', color: '#ef4444', marginTop: '0.2rem', fontWeight: 'bold' }}>Follow-up Recommended</div>
                          )}
                        </td>
                        <td><span className={`badge ${app.payment_status.toLowerCase()}`}>{app.payment_status}</span></td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button className="btn" style={{padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#fff', border: '1px solid #d1d5db'}} onClick={() => handleViewInvoice(app.id)}>
                              Invoice
                            </button>
                            {app.payment_status === 'PENDING' && (
                              <button className="btn btn-primary" style={{padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#2563eb', color: '#fff'}} onClick={() => handleViewInvoice(app.id)}>
                                Pay Now
                              </button>
                            )}
                            {(app.appointment_status === 'COMPLETED' || app.appointment_status === 'CURED') && (
                              <button className="btn btn-primary" style={{padding: '0.3rem 0.6rem', fontSize: '0.8rem'}} onClick={() => handleDownloadPrescription(app.id)}>
                                Prescription
                              </button>
                            )}
                            {app.follow_up_required && (app.appointment_status === 'COMPLETED' || app.appointment_status === 'CURED') && (
                              <button className="btn" style={{padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#10b981', color: '#fff'}} onClick={() => handlePrepareFollowUp(app.doctor_id, app.department, app.case_id)}>
                                Book Follow-Up
                              </button>
                            )}
                             <button className="btn-chat" onClick={() => setActiveChat({ caseId: app.case_id, appointmentId: app.id, receiverId: app.doctor?.user?.id, receiverName: app.doctor?.user?.name })}>
                               <MessageSquare size={14} /> Chat
                             </button>
                            {app.appointment_status === 'COMPLETED' && !app.review && (
                              <button 
                                className="btn" 
                                style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#fbbf24', color: '#000' }} 
                                onClick={() => {
                                  setReviewData({ ...reviewData, appointment_id: app.id });
                                  setShowReviewModal(true);
                                }}
                              >
                                <Star size={14} /> Rate
                              </button>
                            )}
                            {app.appointment_status === 'SCHEDULED' && (
                              <button className="btn" style={{padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#fee2e2', color: '#b91c1c'}} onClick={() => handleCancelAppointment(app.id)}>
                                Cancel
                              </button>
                            )}
                            {(activeCalls[app.id] || activeCalls[app.case_id]) && (
                               <button 
                                 className="btn" 
                                 style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#8b5cf6', color: '#fff' }} 
                                 onClick={() => window.open(activeCalls[app.id] || activeCalls[app.case_id], '_blank')}
                               >
                                 <Video size={14} /> Join Video
                               </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="card">
              <h2>Treatment History</h2>
              {myAppointments.length === 0 ? <p>No history found.</p> : (
                <div className="timeline">
                  {Object.entries(
                    myAppointments.reduce((acc, app) => {
                      const cid = app.case_id || 'unlinked';
                      if (!acc[cid]) acc[cid] = [];
                      acc[cid].push(app);
                      return acc;
                    }, {})
                  ).map(([caseId, apps]) => (
                    <div key={caseId} className="treatment-case" style={{ marginBottom: '2rem', padding: '1rem', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                      <h3 style={{ marginTop: 0, color: '#3b82f6', display: 'flex', justifyContent: 'space-between' }}>
                        Case: {caseId}
                        {apps.some(a => a.appointment_status === 'CURED') && <span className="badge cured" style={{ backgroundColor: '#10b981' }}>CURED</span>}
                      </h3>
                      <div className="case-timeline">
                        {apps.sort((a,b) => new Date(a.slot_time) - new Date(b.slot_time)).map((app) => (
                          <div key={app.id} style={{ padding: '0.5rem 0', borderLeft: '2px solid #3b82f6', paddingLeft: '1rem', marginLeft: '0.5rem', position: 'relative' }}>
                            <div style={{ position: 'absolute', left: '-6px', top: '15px', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#3b82f6' }}></div>
                            <strong>{new Date(app.slot_time).toLocaleDateString()}</strong> - Dr. {app.doctor?.user?.name} ({app.department})
                            <div style={{ fontSize: '0.9rem', color: '#6b7280', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                              Status: {app.appointment_status} | Rx: {app.prescription ? 'Issued' : 'Pending'}
                              <button className="btn-chat" style={{ padding: '0.1rem 0.4rem' }} onClick={() => setActiveChat({ caseId: app.case_id || caseId, appointmentId: app.id, receiverId: app.doctor?.user_id, receiverName: app.doctor?.user?.name })}>
                                <MessageSquare size={12} /> Chat
                              </button>
                              {activeCalls[app.case_id || caseId] && (
                                <button 
                                  className="btn" 
                                  style={{ padding: '0.1rem 0.4rem', fontSize: '0.7rem', backgroundColor: '#8b5cf6', color: '#fff' }} 
                                  onClick={() => window.open(activeCalls[app.id] || activeCalls[app.case_id || caseId], '_blank')}
                                >
                                  <Video size={12} /> Join Video
                                </button>
                              )}
                            </div>
                            {app.prescription && (
                              <button className="btn-text" style={{ fontSize: '0.8rem', color: '#3b82f6', padding: 0, background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }} onClick={() => handleDownloadPrescription(app.id)}>
                                View Prescription
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>My Lab Reports</h2>
                <button className="btn btn-primary" style={{ width: 'auto', display: 'flex', gap: '0.5rem' }} onClick={() => setShowUploadModal(true)}>
                  <Upload size={18} /> Upload Report
                </button>
              </div>
              
              {reports.length === 0 ? <p>No lab reports found.</p> : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead><tr><th>Date</th><th>Test Name</th><th>Action</th></tr></thead>
                    <tbody>
                      {reports.map(rep => (
                        <tr key={rep.id}>
                          <td>{new Date(rep.created_at).toLocaleDateString()}</td>
                          <td>{rep.test_name}</td>
                          <td>
                            <a href={getUploadUrl(rep.file_url)} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', textDecoration: 'none' }}>
                             View File
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'prescriptions' && (
            <div className="card">
              <h2>Prescription History</h2>
              {myAppointments.filter(app => app.prescription).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', color: '#6b7280' }}>
                   <FileText size={48} />
                   <p style={{ fontSize: '1.2rem', fontWeight: '500' }}>Prescription not yet issued</p>
                   <p style={{ fontSize: '0.9rem' }}>You'll see your prescriptions here once your doctor has completed the consultation.</p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Doctor</th>
                        <th>Department</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myAppointments
                        .filter(app => app.prescription)
                        .sort((a, b) => new Date(b.slot_time) - new Date(a.slot_time)) // Sort by most recent
                        .map(app => (
                          <tr key={app.id}>
                            <td>{new Date(app.slot_time).toLocaleDateString()}</td>
                            <td>Dr. {app.doctor?.user?.name}</td>
                            <td>{app.department}</td>
                            <td>
                              <button 
                                className="btn btn-primary" 
                                style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} 
                                onClick={() => handleDownloadPrescription(app.id)}
                              >
                                Download Prescription
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showInvoiceModal && selectedInvoice && (
        <div className="modal-overlay" style={{position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000}}>
          <div className="card" style={{width: '90%', maxWidth: '450px', backgroundColor: '#fff', border: 'none', maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
               <h2 style={{margin: 0}}>Payment Invoice</h2>
               <button onClick={() => setShowInvoiceModal(false)} style={{background: 'none', border: 'none', cursor: 'pointer'}}><X size={20} /></button>
            </div>
            
            <div style={{backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem'}}>
               <p style={{margin: '0.2rem 0'}}><strong>Doctor:</strong> Dr. {selectedInvoice?.doctor_name || 'N/A'}</p>
               <p style={{margin: '0.2rem 0'}}><strong>Total Amount:</strong> <span style={{fontSize: '1.2rem', color: '#2563eb', fontWeight: 'bold'}}>₹{(selectedInvoice?.fees?.total || 0).toFixed(2)}</span></p>
               <p style={{margin: '0.2rem 0', fontSize: '0.8rem', color: '#64748b'}}>Status: {selectedInvoice?.payment_status || 'N/A'}</p>
            </div>

            {selectedInvoice.payment_status === 'PAID' ? (
              <div style={{textAlign: 'center', padding: '1rem'}}>
                <CheckCircle size={48} style={{color: '#10b981', marginBottom: '1rem'}} />
                <p>This invoice is fully paid.</p>
              </div>
            ) : (
              <>
                <div style={{display: 'flex', gap: '1rem', marginBottom: '1.5rem'}}>
                   <button 
                     className={`btn ${payMethod === 'RAZORPAY' ? 'btn-primary' : ''}`} 
                     style={{flex: 1, padding: '0.5rem', borderRadius: '6px', border: payMethod === 'RAZORPAY' ? 'none' : '1px solid #e2e8f0'}}
                     onClick={() => setPayMethod('RAZORPAY')}
                   >
                     Online (Razorpay)
                   </button>
                   <button 
                     className={`btn ${payMethod === 'MANUAL' ? 'btn-primary' : ''}`} 
                     style={{flex: 1, padding: '0.5rem', borderRadius: '6px', border: payMethod === 'MANUAL' ? 'none' : '1px solid #e2e8f0'}}
                     onClick={() => setPayMethod('MANUAL')}
                   >
                     Manual (QR/UPI)
                   </button>
                </div>

                {payMethod === 'RAZORPAY' ? (
                  <div style={{textAlign: 'center'}}>
                    <p style={{fontSize: '0.9rem', color: '#64748b', marginBottom: '1rem'}}>Pay instantly using UPI, Cards, or Netbanking.</p>
                    <button className="btn btn-primary" style={{width: '100%'}} onClick={handleRazorpayPayment} disabled={paying}>
                      {paying ? 'Processing...' : 'Secure Checkout'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitManualPayment}>
                     <div style={{ padding: '0.8rem', backgroundColor: '#fef3c7', color: '#92400e', borderRadius: '4px', fontSize: '0.8rem', marginBottom: '1rem' }}>
                        <strong>Tip:</strong> Use manual payment if you're in a testing environment or if online payments are disabled.
                     </div>
                     <div style={{textAlign: 'center', marginBottom: '1.5rem', border: '1px dashed #cbd5e1', padding: '1rem', borderRadius: '8px'}}>
                       <p style={{fontWeight: 'bold', marginBottom: '0.5rem'}}>Scan & Pay</p>
                       <img 
                         src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=dhmsclinic@upi%26pn=DHMS%20Clinic%26am=${selectedInvoice?.fees?.total || 500}%26cu=INR`} 
                         alt="Payment QR" 
                         style={{width: '150px', height: '150px', margin: '0.5rem auto', display: 'block'}} 
                         onError={(e) => { e.target.src = `${BASE_URL}/uploads/admin/qr_code.png`; }}
                       />
                       <p style={{fontSize: '0.9rem', color: '#1e293b', margin: '0.5rem 0'}}>UPI ID: <strong>dhmsclinic@upi</strong></p>
                    </div>

                    <div className="form-group">
                       <label>Transaction Reference ID</label>
                       <input 
                         type="text" 
                         className="form-control" 
                         placeholder="Enter UPI Ref No." 
                         value={manualRef}
                         onChange={(e) => setManualRef(e.target.value)}
                         required
                       />
                    </div>
                    <div className="form-group">
                       <label>Upload Screenshot</label>
                       <input 
                         type="file" 
                         className="form-control" 
                         onChange={(e) => setManualFile(e.target.files[0])}
                         required
                       />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{width: '100%', marginTop: '1rem'}} disabled={paying}>
                       {paying ? 'Submitting...' : 'I Have Paid'}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {activeChat && (
         <ChatWindow 
           caseId={activeChat.caseId}
           appointmentId={activeChat.appointmentId}
           currentUser={profile?.user}
           receiverId={activeChat.receiverId}
           receiverName={activeChat.receiverName}
           onClose={() => setActiveChat(null)}
         />
      )}
      {showUploadModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '90%', maxWidth: '400px', backgroundColor: '#fff', border: 'none' }}>
            <h2 style={{ marginTop: 0 }}>Upload Lab Report</h2>
            <form onSubmit={handleUploadReport}>
              <div className="form-group">
                <label>Test Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={uploadData.test_name} 
                  onChange={(e) => setUploadData({ ...uploadData, test_name: e.target.value })} 
                  placeholder="e.g., Blood Test, X-Ray"
                  required 
                />
              </div>
              <div className="form-group">
                <label>Select File (PDF/Image)</label>
                <input 
                  type="file" 
                  className="form-control" 
                  onChange={(e) => setUploadData({ ...uploadData, file: e.target.files[0] })} 
                  required 
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? 'Uploading...' : 'Upload Report'}
                </button>
                <button type="button" className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={() => setShowUploadModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showReviewModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '90%', maxWidth: '400px', backgroundColor: '#fff', border: 'none' }}>
            <h2 style={{ marginTop: 0 }}>Rate Your Experience</h2>
            <form onSubmit={handleSubmitReview}>
              <div className="form-group">
                <label>Rating (1-5)</label>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <Star 
                      key={star} 
                      size={32} 
                      fill={star <= reviewData.rating ? "#fbbf24" : "none"} 
                      color={star <= reviewData.rating ? "#fbbf24" : "#d1d5db"}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setReviewData({ ...reviewData, rating: star })}
                    />
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label>Your Comments</label>
                <textarea 
                  className="form-control" 
                  rows="4" 
                  value={reviewData.comment} 
                  onChange={(e) => setReviewData({ ...reviewData, comment: e.target.value })} 
                  placeholder="Share your experience with the doctor..."
                  required
                ></textarea>
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={submittingReview} style={{ backgroundColor: '#fbbf24', border: 'none', color: '#000' }}>
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
                <button type="button" className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={() => setShowReviewModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDashboard;
