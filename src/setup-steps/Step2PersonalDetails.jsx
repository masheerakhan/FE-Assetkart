import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import authService from '../services/authService';

const Step2PersonalDetails = ({ onNext, onPrevious }) => {
  const [loading, setLoading]     = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    username:         '',
    first_name:       '',
    middle_name:      '',
    last_name:        '',
    email:            '',
    date_of_birth:    '',
    is_indian_citizen: null,
  });

  useEffect(() => { fetchUserData(); }, []);

  const fetchUserData = async () => {
    try {
      const userData = await authService.getCurrentUser();
      setFormData({
        username:          userData.username         || '',
        first_name:        userData.first_name       || '',
        middle_name:       userData.middle_name      || '',
        last_name:         userData.last_name        || '',
        email:             userData.email            || '',
        date_of_birth:     userData.date_of_birth    || '',
        is_indian_citizen: userData.is_indian ?? null,
      });
      // Default to view mode if the profile already has a name
      const hasData = !!(userData.first_name && userData.last_name);
      setIsEditing(!hasData);
    } catch (error) {
      console.error('Error fetching user data:', error);
      setIsEditing(true);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.username ||
      !formData.first_name ||
      !formData.last_name ||
      !formData.email ||
      !formData.date_of_birth ||
      formData.is_indian_citizen === null
    ) {
      toast.error('Please fill all required fields');
      return;
    }

    const payload = {
      username:      formData.username,
      first_name:    formData.first_name,
      middle_name:   formData.middle_name,
      last_name:     formData.last_name,
      email:         formData.email,
      date_of_birth: formData.date_of_birth,
      is_indian:     formData.is_indian_citizen,
    };

    setLoading(true);
    try {
      const response = await authService.completeProfile(payload);
      if (response.success) {
        toast.success('Profile saved.');
        if (response.user) localStorage.setItem('user', JSON.stringify(response.user));
        onNext();
      }
    } catch (error) {
      toast.error(error.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  // ── Read-only summary display ────────────────────────────
  const legalName = [formData.first_name, formData.middle_name, formData.last_name]
    .filter(Boolean).join(' ');

  const formatDob = (dob) => {
    if (!dob) return '—';
    try {
      return new Date(dob + 'T00:00:00').toLocaleDateString('en-IN', {
        day: 'numeric', month: 'long', year: 'numeric',
      });
    } catch { return dob; }
  };

  if (!isEditing) {
    return (
      <div className="profile-summary-view">
        <div className="profile-summary-rows">
          <div className="ps-row">
            <span className="ps-label">Preferred Name</span>
            <span className="ps-value">{formData.username || '—'}</span>
          </div>
          <div className="ps-row">
            <span className="ps-label">Legal Full Name</span>
            <span className="ps-value">{legalName || '—'}</span>
          </div>
          <div className="ps-row">
            <span className="ps-label">Email</span>
            <span className="ps-value">{formData.email || '—'}</span>
          </div>
          <div className="ps-row">
            <span className="ps-label">Date of Birth</span>
            <span className="ps-value">{formatDob(formData.date_of_birth)}</span>
          </div>
          <div className="ps-row">
            <span className="ps-label">Citizenship</span>
            <span className="ps-value">
              {formData.is_indian_citizen === true  ? 'Indian Citizen' :
               formData.is_indian_citizen === false ? 'Non-Indian Citizen' : '—'}
            </span>
          </div>
        </div>

        <div className="ps-actions">
          <button type="button" className="btn-ps-cancel" onClick={onPrevious}>
            Close
          </button>
          <button type="button" className="btn-ps-edit" onClick={() => setIsEditing(true)}>
            Edit Profile Details
          </button>
        </div>
      </div>
    );
  }

  // ── Edit form ────────────────────────────────────────────
  return (
    <div className="step-form">
      <h3>Profile Details</h3>
      <p className="form-subtitle">Enter your details exactly as they appear on official documents.</p>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Preferred Name / Display Name *</label>
          <input
            type="text"
            name="username"
            placeholder="What should we call you?"
            value={formData.username}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>First Name (as per Aadhaar / PAN) *</label>
            <input
              type="text"
              name="first_name"
              placeholder="Legal first name"
              value={formData.first_name}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Middle Name</label>
            <input
              type="text"
              name="middle_name"
              placeholder="Optional"
              value={formData.middle_name}
              onChange={handleChange}
            />
          </div>
          <div className="form-group">
            <label>Last Name (as per Aadhaar / PAN) *</label>
            <input
              type="text"
              name="last_name"
              placeholder="Legal last name"
              value={formData.last_name}
              onChange={handleChange}
              required
            />
          </div>
        </div>
        <p className="form-helper-note">
          Enter your name exactly as it appears on Aadhaar and PAN to avoid verification mismatches.
        </p>

        <div className="form-row">
          <div className="form-group">
            <label>Email Address *</label>
            <input
              type="email"
              name="email"
              placeholder="email@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <label>Date of Birth (as per Aadhaar / PAN) *</label>
            <input
              type="date"
              name="date_of_birth"
              value={formData.date_of_birth}
              onChange={handleChange}
              max={new Date().toISOString().split('T')[0]}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Citizenship *</label>
          <div className="radio-group">
            <button
              type="button"
              className={`radio-btn ${formData.is_indian_citizen === true ? 'active' : ''}`}
              onClick={() => setFormData({ ...formData, is_indian_citizen: true })}
            >
              Indian Citizen
            </button>
            <button
              type="button"
              className={`radio-btn ${formData.is_indian_citizen === false ? 'active' : ''}`}
              onClick={() => setFormData({ ...formData, is_indian_citizen: false })}
            >
              Non-Indian
            </button>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => legalName ? setIsEditing(false) : onPrevious()}
            disabled={loading}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Saving…' : 'Save Profile Details'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Step2PersonalDetails;
