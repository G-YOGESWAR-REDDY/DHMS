import React, { useState, useEffect } from 'react';
import api, { socket, getUploadUrl } from '../services/api';
import Navbar from '../components/Navbar';
import ChatWindow from '../components/ChatWindow';
import { Calendar, Users, Clock, CheckCircle, XCircle, UserCircle, Edit2, MessageSquare, Video, Star } from 'lucide-react';

const escapeHtml = (str = '') =>
  String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));

import '../styles/dashboard.css';

const DoctorDashboard = () => {
  const [activeTab, setActiveTab] = useState('appointments');
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    scheduled: 0,
    completed: 0,
    cancelled: 0
  });

  // Profile State
  const [profile, setProfile] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileFormData, setProfileFormData] = useState({
    department: '',
    qualification: '',
    experience: 0,
    hospital_name: '',
    consultation_fee: 0,
    availability_schedule: '',
    phone: ''
  });

  // Prescription Modal State
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [activeApptId, setActiveApptId] = useState(null);
  const [prescriptionText, setPrescriptionText] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(false);

  // Chat State
  const [activeChat, setActiveChat] = useState(null); // { caseId, receiverId, receiverName }

  // Lab & Diagnostics State
  const [labTestName, setLabTestName] = useState('');
  const [labInstructions, setLabInstructions] = useState('');
  const [showReportsModal, setShowReportsModal] = useState(false);
  const [patientReports, setPatientReports] = useState([]);
  const [activePatientName, setActivePatientName] = useState('');

  // Feedback State
  const [feedback, setFeedback] = useState({ reviews: [], averageRating: 0, totalReviews: 0 });

  useEffect(() => {
    fetchAppointments();
    fetchProfile();
    fetchPatients();
    fetchFeedback();
  }, []);

  const fetchFeedback = async () => {
    try {
      const res = await api.get('/reviews/my-feedback');
      setFeedback(res.data);
    } catch (err) {
      console.error("Error fetching feedback", err);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await api.get('/doctors/me');
      if (res.data.doctor) {
        setProfile(res.data.doctor);
        setProfileFormData({
          department: res.data.doctor.department || '',
          qualification: res.data.doctor.qualification || '',
          experience: res.data.doctor.experience || 0,
          hospital_name: res.data.doctor.hospital_name || '',
          consultation_fee: res.data.doctor.consultation_fee || 0,
          availability_schedule: res.data.doctor.availability_schedule || '',
          phone: res.data.doctor.user?.phone || ''
        });
      }
    } catch (err) {
      console.error("Error fetching doctor profile", err);
    }
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/doctors/appointments');
      const appts = res.data.appointments || [];
      setAppointments(appts);
      
      const newStats = {
        total: appts.length,
        scheduled: appts.filter(a => a.appointment_status === 'SCHEDULED' || a.appointment_status === 'PENDING').length,
        completed: appts.filter(a => a.appointment_status === 'COMPLETED').length,
        cancelled: appts.filter(a => a.appointment_status === 'CANCELLED').length
      };
      setStats(newStats);
    } catch (err) {
      console.error("Error fetching doctor appointments", err);
    } finally {
      setLoading(false);
    }
  };

  // Effect to join rooms for all appointments
  useEffect(() => {
    appointments.forEach(app => {
      // Join by appointment ID for reliability
      socket.emit('join_room', app.id.toString());
      if (app.case_id) {
        socket.emit('join_room', app.case_id);
      }
    });
  }, [appointments]);

  const fetchPatients = async () => {
    try {
      const res = await api.get('/doctors/patients');
      setPatients(res.data.patients || []);
    } catch (err) {
      console.error("Error fetching patients", err);
    }
  };

  const handleOpenPrescriptionModal = (id, existingPrescription = '') => {
    setActiveApptId(id);
    setPrescriptionText(existingPrescription || '');
    setFollowUpRequired(false); // Reset for new/update
    setShowPrescriptionModal(true);
  };

  const handleDownloadPrescription = async (appId) => {
    try {
      const res = await api.get(`/prescriptions/${appId}`);
      const presc = res.data.prescription;

      if (!presc) {
        alert(res.data.message || "No prescription available yet.");
        return;
      }

      // If formal PDF exists, use it
      const pdfUrl = presc.prescription_pdf_url || presc.pdf_url;
      if (pdfUrl) {
        window.open(getUploadUrl(pdfUrl), '_blank');
        return;
      }
      
      // Fallback for direct print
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
      console.error("Download error", err);
      alert(err.response?.data?.message || "Error fetching prescription from the database.");
    }
  };

  const handleUpdateStatus = async (id, newStatus, prescription = '', followUp = false, labTest = '', labInst = '') => {
    try {
      await api.put(`/doctors/update-appointment/${id}`, { 
        status: newStatus,
        prescription: prescription,
        follow_up_required: followUp
      });

      // If there's a lab order, create it
      if (labTest) {
        await api.post('/lab/order', {
          appointment_id: id,
          test_name: labTest,
          instructions: labInst
        });
      }

      alert(`Appointment marked as ${newStatus}`);
      fetchAppointments();
      fetchPatients();
      setShowPrescriptionModal(false);
      setPrescriptionText('');
      setLabTestName('');
      setLabInstructions('');
    } catch (err) {
      console.error("Error updating appointment status", err);
      alert("Failed to update status.");
    }
  };

  const fetchPatientReports = async (patientId, patientName) => {
    try {
      const res = await api.get(`/lab/patient-reports/${patientId}`);
      setPatientReports(res.data.reports || []);
      setActivePatientName(patientName);
      setShowReportsModal(true);
    } catch (err) {
      console.error("Error fetching patient reports", err);
      alert("Failed to fetch patient reports");
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/doctors/update-profile', profileFormData);
      fetchProfile();
      setIsEditingProfile(false);
      alert("Profile updated successfully!");
    } catch (err) {
      console.error("Error updating profile", err);
      const msg = err.response?.data?.error || err.response?.data?.message || err.message;
      alert("Failed to update profile: " + msg);
    }
  };

  const handleStartVideoCall = (appointmentId) => {
    // Room ID is just the appointment ID for consistency
    const roomId = appointmentId.toString();
    const meetingLink = `https://meet.jit.si/DHMS-Appt-${appointmentId}`;
    socket.emit('start_call', { roomId, meetingLink });
    window.open(meetingLink, '_blank');
  };

  const handleProfileChange = (e) => {
    setProfileFormData({ ...profileFormData, [e.target.name]: e.target.value });
  };

  return (
    <div className="dashboard-layout">
      <Navbar />
      
      <div className="dashboard-container">
        <div className="sidebar">
          <button className={`nav-item ${activeTab === 'appointments' ? 'active' : ''}`} onClick={() => setActiveTab('appointments')}>
            <Calendar size={20} /> Appointments
          </button>
          <button className={`nav-item ${activeTab === 'schedule' ? 'active' : ''}`} onClick={() => setActiveTab('schedule')}>
            <Clock size={20} /> My Schedule
          </button>
          <button className={`nav-item ${activeTab === 'patients' ? 'active' : ''}`} onClick={() => setActiveTab('patients')}>
            <Users size={20} /> My Patients
          </button>
          <button className={`nav-item ${activeTab === 'feedback' ? 'active' : ''}`} onClick={() => setActiveTab('feedback')}>
            <Star size={20} /> Feedback
          </button>
          <button className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
            <UserCircle size={20} /> My Profile
          </button>
        </div>

        <div className="main-content">
          <h1>Doctor Dashboard</h1>
          
          <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
            <div className="card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Total Appointments</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'var(--primary-color)' }}>{stats.total}</div>
            </div>
            <div className="card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Upcoming</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#f59e0b' }}>{stats.scheduled}</div>
            </div>
            <div className="card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Completed</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'var(--secondary-color)' }}>{stats.completed}</div>
            </div>
            <div className="card" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>Cancelled</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 'bold', color: 'var(--danger)' }}>{stats.cancelled}</div>
            </div>
          </div>

          {activeTab === 'appointments' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>Recent Appointments</h2>
                <button className="btn btn-primary" style={{ width: 'auto' }} onClick={fetchAppointments}>Refresh</button>
              </div>
              {loading ? <p>Loading appointments...</p> : appointments.length === 0 ? <p className="text-muted">No appointments found.</p> : (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr><th>Date & Time</th><th>Patient</th><th>Contact</th><th>Status</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                      {appointments.slice(0, 5).map(app => (
                        <tr key={app.id}>
                          <td>{new Date(app.slot_time).toLocaleString()}</td>
                          <td>{app.patient?.user?.name || 'Unknown'}</td>
                          <td>{app.patient?.user?.phone || 'N/A'}</td>
                          <td><span className={`badge ${app.appointment_status.toLowerCase()}`}>{app.appointment_status}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              {app.appointment_status === 'SCHEDULED' && (
                                <>
                                  <button className="btn" style={{ padding: '0.25rem 0.5rem', backgroundColor: '#d1fae5', color: '#047857' }} title="Complete with Prescription" onClick={() => handleOpenPrescriptionModal(app.id)}><CheckCircle size={16} /></button>
                                  <button className="btn" style={{ padding: '0.25rem 0.5rem', backgroundColor: '#fee2e2', color: '#b91c1c' }} title="Cancel Appointment" onClick={() => handleUpdateStatus(app.id, 'CANCELLED')}><XCircle size={16} /></button>
                                </>
                              )}
                              {app.appointment_status === 'COMPLETED' && (
                                <button className="btn" style={{ padding: '0.25rem 0.5rem', border: '1px solid #d1d5db' }} title="Update Prescription" onClick={() => handleOpenPrescriptionModal(app.id, app.prescription)}><Edit2 size={16} /></button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <button className="btn" style={{ marginTop: '1rem', width: '100%', backgroundColor: 'transparent', color: 'var(--primary-color)' }} onClick={() => setActiveTab('schedule')}>View Full Schedule</button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'schedule' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>Full Appointment History</h2>
                <button className="btn btn-primary" style={{ width: 'auto' }} onClick={fetchAppointments}>Refresh</button>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr><th>Date & Time</th><th>Patient</th><th>Department</th><th>Status</th><th>Payment</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {appointments.map(app => (
                      <tr key={app.id}>
                        <td>{new Date(app.slot_time).toLocaleString()}</td>
                           <td>
                            <strong>{app.patient?.user?.name || 'N/A'}</strong>
                            {app.lab_orders?.length > 0 && (
                              <div style={{ fontSize: '0.7rem', color: '#6366f1', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Clock size={12} /> Lab Slot: {new Date(app.lab_orders[0].slot_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            )}
                          </td>
                          <td>{app.department}</td>
                          <td><span className={`badge ${app.appointment_status?.toLowerCase() || 'scheduled'}`}>{app.appointment_status}</span></td>
                          <td><span className={`badge ${app.payment_status?.toLowerCase() || 'pending'}`}>{app.payment_status}</span></td>
                        <td>
                          {app.appointment_status === 'COMPLETED' ? (
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button className="btn" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleOpenPrescriptionModal(app.id, app.prescription)}>Edit Rx</button>
                              <button className="btn btn-primary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleDownloadPrescription(app.id)}>Download</button>
                              <button className="btn-chat" onClick={() => setActiveChat({ caseId: app.case_id, appointmentId: app.id, receiverId: app.patient?.user?.id, receiverName: app.patient?.user?.name })}>
                                <MessageSquare size={14} /> Chat
                              </button>
                            </div>
                          ) : app.appointment_status === 'SCHEDULED' ? (
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button className="btn btn-primary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => handleOpenPrescriptionModal(app.id)}>Complete</button>
                              <button className="btn-chat" onClick={() => setActiveChat({ caseId: app.case_id, appointmentId: app.id, receiverId: app.patient?.user?.id, receiverName: app.patient?.user?.name })}>
                                <MessageSquare size={14} /> Chat
                              </button>
                              <button 
                                className="btn" 
                                style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#8b5cf6', color: '#fff' }} 
                                onClick={() => handleStartVideoCall(app.id)}
                              >
                                <Video size={14} /> Video
                              </button>
                              <button 
                                className="btn" 
                                style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#fff', border: '1px solid #3b82f6', color: '#3b82f6' }} 
                                onClick={() => fetchPatientReports(app.patient_id, app.patient?.user?.name)}
                              >
                                Reports
                              </button>
                            </div>
                          ) : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'patients' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>My Patient Database</h2>
                <button className="btn btn-primary" style={{ width: 'auto' }} onClick={fetchPatients}>Refresh</button>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr><th>Patient Name</th><th>Unique ID</th><th>Gender</th><th>Age</th><th>Last Contact</th></tr>
                  </thead>
                  <tbody>
                    {patients.map(p => {
                      const age = p.dob ? Math.floor((new Date() - new Date(p.dob)) / 31557600000) : 'N/A';
                      return (
                        <tr key={p.id}>
                          <td><strong>{p.user?.name}</strong></td>
                          <td>{p.patient_unique_id}</td>
                          <td>{p.gender || 'N/A'}</td>
                          <td>{age} yrs</td>
                          <td>{p.lastInteraction ? new Date(p.lastInteraction).toLocaleDateString() : 'No contact'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'feedback' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>Patient Feedback</h2>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Star fill="#fbbf24" size={24} /> {feedback.averageRating?.toFixed(1) || '0.0'}
                  </div>
                  <div style={{ fontSize: '0.9rem', color: '#6b7280' }}>Based on {feedback.totalReviews} reviews</div>
                </div>
              </div>

              {feedback.reviews.length === 0 ? <p>No feedback received yet.</p> : (
                <div className="reviews-list">
                  {feedback.reviews.map(rev => (
                    <div key={rev.id} style={{ padding: '1rem', border: '1px solid #e5e7eb', borderRadius: '8px', marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <div style={{ fontWeight: 'bold' }}>Patient: {rev.patient?.user?.name || rev.patient_id}</div>
                        <div style={{ display: 'flex', gap: '2px' }}>
                          {[1, 2, 3, 4, 5].map(s => (
                            <Star key={s} size={14} fill={s <= rev.rating ? "#fbbf24" : "none"} color={s <= rev.rating ? "#fbbf24" : "#d1d5db"} />
                          ))}
                        </div>
                      </div>
                      <p style={{ margin: '0.5rem 0', color: '#374151' }}>"{rev.comment}"</p>
                      <div style={{ fontSize: '0.8rem', color: '#9ca3af' }}>{new Date(rev.created_at).toLocaleDateString()}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>My Profile</h2>
                {!isEditingProfile && (
                  <button className="btn" style={{ width: 'auto', display: 'flex', gap: '0.5rem', alignItems: 'center' }} onClick={() => setIsEditingProfile(true)}>
                    <Edit2 size={16} /> Edit Profile
                  </button>
                )}
              </div>

              {!isEditingProfile && profile ? (
                <div className="profile-details">
                  <p><strong>Name:</strong> Dr. {profile.user?.name}</p>
                  <p><strong>Specialization:</strong> {profile.department}</p>
                  <p><strong>Qualification:</strong> {profile.qualification}</p>
                  <p><strong>Experience:</strong> {profile.experience} years</p>
                  <p><strong>Hospital:</strong> {profile.hospital_name}</p>
                  <p><strong>Consultation Fee:</strong> ₹{profile.consultation_fee}</p>
                  <p><strong>Availability:</strong> {profile.availability_schedule}</p>
                  <p><strong>Phone:</strong> {profile.user?.phone || 'Not provided'}</p>
                </div>
              ) : (
                <form onSubmit={handleUpdateProfile} className="booking-form">
                  <div className="form-group"><label>Specialization (Department)</label><input type="text" name="department" className="form-control" value={profileFormData.department} onChange={handleProfileChange} required /></div>
                  <div className="form-group"><label>Qualification</label><input type="text" name="qualification" className="form-control" value={profileFormData.qualification} onChange={handleProfileChange} required /></div>
                  <div className="form-group"><label>Experience (Years)</label><input type="number" name="experience" className="form-control" value={profileFormData.experience} onChange={handleProfileChange} required /></div>
                  <div className="form-group"><label>Hospital Name</label><input type="text" name="hospital_name" className="form-control" value={profileFormData.hospital_name} onChange={handleProfileChange} required /></div>
                  <div className="form-group"><label>Consultation Fee (₹)</label><input type="number" name="consultation_fee" className="form-control" value={profileFormData.consultation_fee} onChange={handleProfileChange} required /></div>
                  <div className="form-group"><label>Availability Schedule</label><input type="text" name="availability_schedule" className="form-control" value={profileFormData.availability_schedule} onChange={handleProfileChange} required placeholder="e.g., Mon-Fri: 10AM - 4PM" /></div>
                  <div className="form-group"><label>Contact Phone</label><input type="text" name="phone" className="form-control" value={profileFormData.phone} onChange={handleProfileChange} /></div>
                  <div style={{ display: 'flex', gap: '1rem' }}><button type="submit" className="btn btn-primary">Save Changes</button><button type="button" className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={() => setIsEditingProfile(false)}>Cancel</button></div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Prescription Modal */}
      {showPrescriptionModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '90%', maxWidth: '500px', backgroundColor: '#fff', border: 'none' }}>
            <h2 style={{ marginTop: 0 }}>Patient Prescription</h2>
            <p>Please enter/update the prescription details for the patient.</p>
            <div className="form-group">
              <label>Prescription</label>
              <textarea 
                className="form-control" 
                rows="6" 
                value={prescriptionText} 
                onChange={(e) => setPrescriptionText(e.target.value)}
                placeholder="Medicine names, dosage, and instructions..."
                required
              ></textarea>
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
              <input 
                type="checkbox" 
                id="followUp" 
                checked={followUpRequired} 
                onChange={(e) => setFollowUpRequired(e.target.checked)} 
              />
              <label htmlFor="followUp" style={{ margin: 0 }}>Recommend Follow-Up Appointment</label>
            </div>

            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '1rem', marginTop: '1rem' }}>
              <h4 style={{ margin: '0 0 1rem 0' }}>Assign Lab Tests</h4>
              <div className="form-group">
                <label>Test Name</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={labTestName} 
                  onChange={(e) => setLabTestName(e.target.value)} 
                  placeholder="e.g., Blood Panel, MRI"
                />
              </div>
              <div className="form-group">
                <label>Instructions (Optional)</label>
                <input 
                  type="text" 
                  className="form-control" 
                  value={labInstructions} 
                  onChange={(e) => setLabInstructions(e.target.value)} 
                  placeholder="e.g., Fasting required"
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '1rem' }}>
              <button className="btn btn-primary" onClick={() => handleUpdateStatus(activeApptId, 'COMPLETED', prescriptionText, followUpRequired, labTestName, labInstructions)} disabled={!prescriptionText}>
                Complete & Save
              </button>
              <button className="btn" style={{ backgroundColor: '#10b981', color: '#fff' }} onClick={() => handleUpdateStatus(activeApptId, 'CURED', prescriptionText, false, labTestName, labInstructions)} disabled={!prescriptionText}>
                Mark as Cured (Closed)
              </button>
              <button className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={() => setShowPrescriptionModal(false)}>
                Cancel
              </button>
            </div>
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

      {showReportsModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '90%', maxWidth: '600px', backgroundColor: '#fff', border: 'none', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0 }}>Reports: {activePatientName}</h2>
              <button className="btn" onClick={() => setShowReportsModal(false)}>Close</button>
            </div>
            {patientReports.length === 0 ? <p>No reports found for this patient.</p> : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead><tr><th>Date</th><th>Test</th><th>Action</th></tr></thead>
                  <tbody>
                    {patientReports.map(r => (
                      <tr key={r.id}>
                        <td>{new Date(r.created_at).toLocaleDateString()}</td>
                        <td>{r.test_name}</td>
                        <td>
                          <a href={getUploadUrl(r.file_url)} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem', textDecoration: 'none' }}>
                            View
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorDashboard;
