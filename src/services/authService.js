import api from './api';

const authService = {
  // Send OTP to mobile number
  sendOTP: async (phoneNumber, isSignup = false, email = '') => {
    try {
      const payload = {
        phone: phoneNumber,
        is_signup: isSignup
      };

      // Minimal signup: only email collected at OTP stage, legal name in Complete Profile
      if (isSignup && email) {
        payload.email = email;
      }

      const response = await api.post('/auth/send-otp/', payload);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to send OTP' };
    }
  },

  // Verify OTP
// Verify OTP
verifyOTP: async (phoneNumber, otp, inviteCode = null) => {
  try {
    const payload = {
      phone: phoneNumber,
      otp: otp,
    };
    
    // ✅ Add invite_code if provided
    if (inviteCode) {
      payload.invite_code = inviteCode;
    }
    
    const response = await api.post('/auth/verify-otp/', payload);
    
    // Store tokens if verification successful
    if (response.data.access) {
      localStorage.setItem('access_token', response.data.access);
      localStorage.setItem('refresh_token', response.data.refresh);
    }
    
    return response.data;
  } catch (error) {
    throw error.response?.data || { error: 'Invalid OTP' };
  }
},

  // Get current user info
  getCurrentUser: async () => {
    try {
      const response = await api.get('/auth/me/');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to fetch user' };
    }
  },

  // Logout - send refresh token for blacklisting
  logout: async () => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        await api.post('/auth/logout/', { refresh: refreshToken });
      }
    } catch (error) {
      // Continue to clear tokens even if API call fails
    } finally {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    }
  },

  // Check if user is authenticated
  isAuthenticated: () => {
    return !!localStorage.getItem('access_token');
  },
  // Complete user profile
  completeProfile: async (profileData) => {
    try {
      const response = await api.post('/auth/complete-profile/', profileData);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: 'Failed to complete profile' };
    }
  },
};

export default authService;