import React from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, User } from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        DHMS Portal
      </div>
      <div className="navbar-menu">
        <div className="user-info">
          <User size={18} />
          <span>{user?.name || 'User'} ({user?.role})</span>
        </div>
        <button className="btn-logout" onClick={logout}>
          <LogOut size={16} /> Logout
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
