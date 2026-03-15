import React, { useState, useEffect } from 'react';
import api, { BASE_URL } from '../services/api';
import Navbar from '../components/Navbar';
import { Clipboard, Upload, CheckCircle, Clock, Users, FileText, Search } from 'lucide-react';
import '../styles/dashboard.css';

const LabStaffDashboard = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // all, pending, completed

  // Result Upload State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/lab-staff/orders');
      setOrders(res.data.orders || []);
    } catch (err) {
      console.error("Error fetching lab orders", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadResult = async (e) => {
    e.preventDefault();
    if (!uploadFile || !selectedOrder) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('orderId', selectedOrder.id);
      formData.append('report', uploadFile);

      await api.post('/lab-staff/complete', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      alert("Lab result uploaded and order marked as completed!");
      setShowUploadModal(false);
      setUploadFile(null);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      console.error("Error uploading lab result", err);
      alert("Failed to upload lab result.");
    } finally {
      setUploading(false);
    }
  };

  const filteredOrders = orders.filter(o => {
    const matchesSearch = 
      o.patient?.user?.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
      o.test_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.id.toString().includes(searchTerm);
    
    const matchesTab = 
      activeTab === 'all' || 
      (activeTab === 'pending' && o.status === 'PENDING') ||
      (activeTab === 'completed' && o.status === 'COMPLETED');

    return matchesSearch && matchesTab;
  });

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === 'PENDING').length,
    completed: orders.filter(o => o.status === 'COMPLETED').length
  };

  return (
    <div className="dashboard-container">
      <Navbar />
      
      <div className="dashboard-content">
        <header className="dashboard-header">
          <div>
            <h1>Lab Staff Dashboard</h1>
            <p>Diagnostic Center & Report Management</p>
          </div>
          <div className="current-user">
            <Users size={20} />
            <span>Lab Technician Panel</span>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon" style={{ backgroundColor: '#e0f2fe', color: '#0ea5e9' }}><Clipboard /></div>
            <div className="stat-info"><h3>{stats.total}</h3><p>Total Orders</p></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}><Clock /></div>
            <div className="stat-info"><h3>{stats.pending}</h3><p>Pending Results</p></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ backgroundColor: '#d1fae5', color: '#059669' }}><CheckCircle /></div>
            <div className="stat-info"><h3>{stats.completed}</h3><p>Reports Delivered</p></div>
          </div>
        </div>

        <div className="dashboard-main">
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`} onClick={() => setActiveTab('all')}>All Orders</button>
                <button className={`tab-btn ${activeTab === 'pending' ? 'active' : ''}`} onClick={() => setActiveTab('pending')}>Pending</button>
                <button className={`tab-btn ${activeTab === 'completed' ? 'active' : ''}`} onClick={() => setActiveTab('completed')}>Completed</button>
              </div>
              <div className="search-bar" style={{ display: 'flex', alignItems: 'center', border: '1px solid #e5e7eb', borderRadius: '6px', padding: '0.4rem 0.8rem', backgroundColor: '#f9fafb' }}>
                <Search size={18} color="#9ca3af" />
                <input 
                  type="text" 
                  placeholder="Search by Patient or Test..." 
                  style={{ border: 'none', background: 'transparent', outline: 'none', marginLeft: '0.5rem', width: '250px' }}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {loading ? <p>Loading lab orders...</p> : (
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Patient</th>
                      <th>Test Name</th>
                      <th>Scheduled Time</th>
                      <th>Instructions</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', padding: '2rem' }}>No matching orders found.</td></tr>
                    ) : (
                      filteredOrders.map(order => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td><strong>{order.patient?.user?.name}</strong></td>
                          <td>{order.test_name}</td>
                          <td style={{ color: '#6366f1', fontWeight: '500' }}>
                            {order.slot_time ? new Date(order.slot_time).toLocaleString() : new Date(order.created_at).toLocaleDateString()}
                          </td>
                          <td>{order.instructions || <em style={{color: '#9ca3af'}}>None</em>}</td>
                          <td>
                            <span className={`badge ${order.status.toLowerCase()}`}>
                              {order.status}
                            </span>
                          </td>
                          <td>
                            {order.status === 'PENDING' ? (
                              <button 
                                className="btn btn-primary" 
                                style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                onClick={() => { setSelectedOrder(order); setShowUploadModal(true); }}
                              >
                                <Upload size={14} /> Upload Result
                              </button>
                            ) : (
                              <span style={{ color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem' }}>
                                <CheckCircle size={14} /> Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {showUploadModal && selectedOrder && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div className="card" style={{ width: '90%', maxWidth: '400px', backgroundColor: '#fff', border: 'none' }}>
            <h2 style={{ marginTop: 0 }}>Upload Final Report</h2>
            <div style={{ marginBottom: '1rem', padding: '0.8rem', backgroundColor: '#f3f4f6', borderRadius: '6px' }}>
              <p style={{ margin: 0, fontSize: '0.9rem' }}><strong>Patient:</strong> {selectedOrder.patient?.user?.name}</p>
              <p style={{ margin: 0, fontSize: '0.9rem' }}><strong>Test:</strong> {selectedOrder.test_name}</p>
            </div>
            <form onSubmit={handleUploadResult}>
              <div className="form-group">
                <label>Select PDF/Image Result</label>
                <input 
                  type="file" 
                  className="form-control" 
                  onChange={(e) => setUploadFile(e.target.files[0])} 
                  required 
                />
              </div>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? 'Processing...' : 'Complete Order'}
                </button>
                <button type="button" className="btn" style={{ backgroundColor: '#e5e7eb' }} onClick={() => setShowUploadModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .tab-btn {
          padding: 0.4rem 1rem;
          border: 1px solid #e5e7eb;
          background: #fff;
          border-radius: 6px;
          cursor: pointer;
          font-weight: 500;
          transition: all 0.2s;
        }
        .tab-btn.active {
          background-color: #3b82f6;
          color: #fff;
          border-color: #3b82f6;
        }
        .badge.pending { background-color: #fef3c7; color: #d97706; }
        .badge.completed { background-color: #d1fae5; color: #059669; }
      `}} />
    </div>
  );
};

export default LabStaffDashboard;
