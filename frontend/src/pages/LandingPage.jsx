import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Activity, Microscope, MessageSquare, Video, Globe, ChevronRight, CheckCircle } from 'lucide-react';
import '../styles/landing.css';

const LandingPage = () => {
  return (
    <div className="landing-page">
      {/* Navigation */}
      <nav className="landing-nav">
        <div className="logo">
          <Activity className="logo-icon" />
          <span>DHMS</span>
        </div>
        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
          <Link to="/login" className="btn btn-secondary">Login</Link>
          <Link to="/register" className="btn btn-primary">Sign Up</Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-content">
          <div className="badge admin">Next-Gen Healthcare</div>
          <h1>Digital Infrastructure for <span>Modern Healthcare</span></h1>
          <p>The Most Advanced Healthcare Management System. Real-time chat, HD video consultations, and integrated lab management – all in one secure platform.</p>
          <div className="hero-ctas">
            <Link to="/register" className="btn btn-primary btn-lg">
              Get Started Now <ChevronRight size={20} />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">Patient Login</Link>
          </div>
          <div className="hero-stats">
            <div className="stat"><strong>10k+</strong><span>Patients</span></div>
            <div className="stat"><strong>500+</strong><span>Specialists</span></div>
            <div className="stat"><strong>24/7</strong><span>Support</span></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="glass-card">
            <div className="pulse"></div>
            <Activity size={48} color="#3b82f6" />
            <h3>Real-time Monitoring</h3>
            <p>Integrated vitals and history tracking</p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="features">
        <div className="section-header">
          <h2>Everything you need for <span>Comprehensive Care</span></h2>
          <p>Our platform bridges the gap between doctors, patients, and laboratories.</p>
        </div>
        <div className="feature-grid">
          <div className="feature-card">
            <MessageSquare className="feature-icon" color="#3b82f6" />
            <h3>WhatsApp-Style Chat</h3>
            <p>Persistent, real-time communication between you and your healthcare provider.</p>
          </div>
          <div className="feature-card">
            <Video className="feature-icon" color="#8b5cf6" />
            <h3>Secure Video Calls</h3>
            <p>HD quality WebRTC powered video consultations from the comfort of your home.</p>
          </div>
          <div className="feature-card">
            <Microscope className="feature-icon" color="#10b981" />
            <h3>Lab Integration</h3>
            <p>Book lab tests alongside doctor appointments. Get results directly in your dashboard.</p>
          </div>
          <div className="feature-card">
            <Shield className="feature-icon" color="#ef4444" />
            <h3>Verified Prescriptions</h3>
            <p>Downloadable PDF prescriptions unlocked only after secure payment verification.</p>
          </div>
          <div className="feature-card">
            <Globe className="feature-icon" color="#f59e0b" />
            <h3>Global Access</h3>
            <p>Your health records, available anywhere, anytime with enterprise-grade security.</p>
          </div>
          <div className="feature-card">
            <Activity className="feature-icon" color="#06b6d4" />
            <h3>AI-Ready Infrastructure</h3>
            <p>Modern data architecture ready for the next generation of medical diagnostics.</p>
          </div>
        </div>
      </section>

      {/* Benefits / CTA */}
      <section className="cta-banner">
        <div className="cta-content">
          <h2>Ready to transform your healthcare experience?</h2>
          <div className="benefits-list">
            <div className="benefit-item"><CheckCircle size={18} /> Instant Slot Booking</div>
            <div className="benefit-item"><CheckCircle size={18} /> Verified Practitioners</div>
            <div className="benefit-item"><CheckCircle size={18} /> Zero Paperwork</div>
          </div>
          <Link to="/register" className="btn btn-primary btn-lg">Join DHMS Today</Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-top">
          <div className="footer-brand">
            <div className="logo">
              <Activity className="logo-icon" />
              <span>DHMS</span>
            </div>
            <p>Digital Healthcare Management System</p>
          </div>
          <div className="footer-links">
            <h4>Platform</h4>
            <a href="#">Security</a>
            <a href="#">Infrastructure</a>
            <a href="#">API</a>
          </div>
          <div className="footer-links">
            <h4>Support</h4>
            <a href="#">Help Center</a>
            <a href="#">Contact Us</a>
            <a href="#">Status</a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 DHMS Platform. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
