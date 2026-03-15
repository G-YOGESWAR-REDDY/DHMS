import React, { useState, useEffect } from 'react';
import api, { BASE_URL } from '../services/api';
import Navbar from '../components/Navbar';
import { LayoutDashboard, Users, Calendar, Activity, ShieldCheck, Mail, Phone, Clock, Banknote, Zap } from 'lucide-react';
import '../styles/dashboard.css';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Initial Data Fetch
  useEffect(() => {
    fetchStats();
    fetchUsers();
    fetchAppointments();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/dashboard');
      setStats(res.data.stats || null);
    } catch (err) { console.error("Error fetching admin stats", err); }
  };

  const fetchUsers = async () => {
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch (err) { console.error("Error fetching users", err); }
  };

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/appointments');
      setAppointments(res.data.appointments || []);
    } catch (err) { 
        console.error("Error fetching all appointments", err); 
    } finally {
        setLoading(false);
    }
  };

  const handleUpdateRole = async (userId, newRole) => {
    try {
      await api.put(`/admin/update-user/${userId}`, { role: newRole });
      alert("User updated successfully!");
      fetchUsers();
    } catch (err) {
      console.error("Error updating user", err);
      alert("Failed to update user.");
    }
  };

  const handleCancelAppointment = async (appId) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?")) return;
    try {
      await api.put(`/appointments/update/${appId}`, { appointment_status: 'CANCELLED' });
      alert("Appointment cancelled.");
      fetchAppointments();
    } catch (err) {
      console.error("Error cancelling appointment", err);
      alert("Failed to cancel.");
    }
  };

  const handleVerifyManualPayment = async (appId, status) => {
    try {
      await api.post('/billing/verify-admin', { appointmentId: appId, status });
      alert(`Payment ${status.toLowerCase()} successfully!`);
      fetchAppointments();
    } catch (err) {
      console.error("Verification error", err);
      alert("Failed to verify payment.");
    }
  };

  return (
    <div className="dashboard-layout">
      <Navbar />
      
      <div className="dashboard-container">
        {/* Sidebar */}
        <div className="sidebar">
          <button className={`nav-item ${activeTab === 'stats' ? 'active' : ''}`} onClick={() => setActiveTab('stats')}>
            <LayoutDashboard size={20} /> Overview
          </button>
          <button className={`nav-item ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
            <Users size={20} /> User Management
          </button>
          <button className={`nav-item ${activeTab === 'appointments' ? 'active' : ''}`} onClick={() => setActiveTab('appointments')}>
            <Calendar size={20} /> All Appointments
          </button>
          <button className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => setActiveTab('payments')}>
            <Banknote size={20} /> Manual Payments
          </button>
        </div>

        {/* Main Content */}
        <div className="main-content">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h1>Admin Dashboard</h1>
            <div className="badge admin" style={{ fontSize: '1rem', padding: '0.4rem 0.8rem' }}>System Administrator</div>
          </div>

          {/* TAB: OVERVIEW */}
          {activeTab === 'stats' && (
            <div className="fade-in">
              <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
                <div className="card" style={{ textAlign: 'center' }}>
                  <Users size={32} style={{ color: 'var(--primary-color)', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Total Patients</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{stats?.totalPatients || 0}</div>
                </div>
                <div className="card" style={{ textAlign: 'center' }}>
                  <ShieldCheck size={32} style={{ color: 'var(--secondary-color)', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Doctors</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{stats?.totalDoctors || 0}</div>
                </div>
                <div className="card" style={{ textAlign: 'center' }}>
                  <Activity size={32} style={{ color: '#8b5cf6', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Total Bookings</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{stats?.totalAppointments || 0}</div>
                </div>
                <div className="card" style={{ textAlign: 'center' }}>
                  <Clock size={32} style={{ color: '#f59e0b', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Unresolved</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{stats?.pendingAppointments || 0}</div>
                </div>
                <div className="card" style={{ textAlign: 'center' }}>
                  <Banknote size={32} style={{ color: '#10b981', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Total Revenue</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>₹{stats?.totalPayments?.toLocaleString() || 0}</div>
                </div>
                <div className="card" style={{ textAlign: 'center' }}>
                  <Zap size={32} style={{ color: '#3b82f6', marginBottom: '0.5rem' }} />
                  <div className="text-muted" style={{ fontSize: '0.9rem' }}>Daily Activity</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{stats?.dailyActivity || 0}</div>
                </div>
              </div>

              <div className="card">
                <h2>Quick Performance Summary</h2>
                <div style={{ display: 'flex', gap: '2rem', marginTop: '1rem', padding: '1rem', backgroundColor: '#f9fafb', borderRadius: '8px' }}>
                    <div style={{ flex: 1 }}>
                        <p><strong>System Health:</strong> <span style={{ color: '#10b981' }}>Optimal</span></p>
                        <p><strong>Database Status:</strong> Connected (Neon/PostgreSQL)</p>
                    </div>
                    <div style={{ flex: 1 }}>
                        <p><strong>API Latency:</strong> ~120ms</p>
                        <p><strong>Last Data Sync:</strong> {new Date().toLocaleTimeString()}</p>
                    </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="card fade-in">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ margin: 0 }}>Registered Users</h2>
                <button className="btn btn-primary" style={{ width: 'auto' }} onClick={fetchUsers}>Refresh</button>
              </div>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email / Contact</th>
                      <th>Role</th>
                      <th>Joined Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td><strong>{u.name}</strong></td>
                        <td>
                          <div style={{ fontSize: '0.85rem' }}><Mail size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> {u.email}</div>
                          {u.phone && <div style={{ fontSize: '0.85rem', color: '#6b7280' }}><Phone size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> {u.phone}</div>}
                        </td>
                        <td><span className={`badge ${u.role.toLowerCase()}`}>{u.role}</span></td>
                        <td>{new Date(u.created_at).toLocaleDateString()}</td>
                        <td>
                          <select 
                            className="form-control" 
                            style={{ padding: '0.2rem', fontSize: '0.75rem' }}
                            value={u.role}
                            onChange={(e) => handleUpdateRole(u.id, e.target.value)}
                          >
                            <option value="PATIENT">PATIENT</option>
                            <option value="DOCTOR">DOCTOR</option>
                            <option value="ADMIN">ADMIN</option>
                            <option value="LAB_STAFF">LAB_STAFF</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: ALL APPOINTMENTS */}
          {activeTab === 'appointments' && (
            <div className="card fade-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h2 style={{ margin: 0 }}>Master Appointment List</h2>
                    <button className="btn btn-primary" style={{ width: 'auto' }} onClick={fetchAppointments}>Refresh</button>
                </div>
                {loading ? <p>Loading data...</p> : (
                    <div className="table-responsive">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Date & Time</th>
                                <th>Patient</th>
                                <th>Doctor</th>
                                <th>Specialty</th>
                                <th>Status</th>
                                <th>Payment</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {appointments.map(app => (
                                <tr key={app.id}>
                                    <td>{new Date(app.slot_time).toLocaleString()}</td>
                                    <td>{app.patient?.user?.name || 'N/A'}</td>
                                    <td>Dr. {app.doctor?.user?.name || 'N/A'}</td>
                                    <td style={{ color: '#6366f1' }}>{app.department || 'General'}</td>
                                    <td><span className={`badge ${app.appointment_status.toLowerCase()}`}>{app.appointment_status}</span></td>
                                    <td><span className={`badge ${app.payment_status.toLowerCase()}`}>{app.payment_status}</span></td>
                                    <td>
                                        {app.appointment_status !== 'CANCELLED' && app.appointment_status !== 'COMPLETED' && (
                                            <button 
                                                className="btn btn-primary" 
                                                style={{ padding: '0.2rem 0.6rem', fontSize: '0.7rem', backgroundColor: '#ef4444', border: 'none' }}
                                                onClick={() => handleCancelAppointment(app.id)}
                                            >
                                                Cancel
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    </div>
                )}
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="card fade-in">
                <h2>Manual Payment Verifications</h2>
                <div className="table-responsive">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th>Patient</th>
                                <th>Ref ID</th>
                                <th>Screenshot</th>
                                <th>Amount</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {appointments.filter(app => app.payment_status === 'VERIFICATION_PENDING').map(app => (
                                <tr key={app.id}>
                                    <td>{app.patient?.user?.name}</td>
                                    <td><code>{app.payment_reference}</code></td>
                                    <td>
                                        {app.payment_screenshot && (
                                            <a href={`${BASE_URL}${app.payment_screenshot}`} target="_blank" rel="noopener noreferrer">
                                                <img src={`${BASE_URL}${app.payment_screenshot}`} alt="Payment Proof" style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px' }} />
                                            </a>
                                        )}
                                    </td>
                                    <td>₹{(app.doctor?.consultation_fee || 500) * 1.18}</td>
                                    <td>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button className="btn btn-primary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#10b981' }} onClick={() => handleVerifyManualPayment(app.id, 'PAID')}>Approve</button>
                                            <button className="btn" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', backgroundColor: '#ef4444', color: '#fff' }} onClick={() => handleVerifyManualPayment(app.id, 'REJECTED')}>Reject</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {appointments.filter(app => app.payment_status === 'VERIFICATION_PENDING').length === 0 && <p style={{ textAlign: 'center', padding: '2rem' }}>No pending verifications.</p>}
                </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
