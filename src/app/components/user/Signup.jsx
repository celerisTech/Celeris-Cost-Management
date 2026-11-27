'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Loader2, TabletSmartphone, Lock, Eye, EyeOff, CheckCircle } from 'lucide-react';
import { useAuthScreenStore } from '../../store/useAuthScreenStore';

const Signup = () => {
  const setCurrentScreen = useAuthScreenStore((state) => state.setCurrentScreen);
  const [formData, setFormData] = useState({
    mobileNumber: '',
    otp: '',
    otpVerified: false,
    password: '',
    confirmPassword: '',
  });

  const [loading, setLoading] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [mobileStatus, setMobileStatus] = useState(null); // null | "not_registered" | "has_password" | "no_password"
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ✅ Handle input
  const handleChange = (field, value) => setFormData((prev) => ({ ...prev, [field]: value }));

  // ✅ When user types 10 digits, check DB
  useEffect(() => {
    if (formData.mobileNumber.length === 10) {
      checkMobile();
    } else {
      setMobileStatus(null);
    }
  }, [formData.mobileNumber]);

  const checkMobile = async () => {
    try {
      const res = await fetch('/api/get-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobileNumber, action: 'check_mobile' }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMobileStatus('not_registered');
        toast.error(data.error || 'Your Number is Not Registered.');
        return;
      }

      if (data?.user?.CM_Password && data.user.CM_Password.length > 0) {
        setMobileStatus('has_password');
        toast('This number already has an account. Redirecting to Forgot Password...', {
          icon: '⚠️',
          duration: 4000,
        });
        setTimeout(() => setCurrentScreen('forgot'), 3000);
      } else {
        setMobileStatus('no_password');
        toast.success('Number found. Please verify OTP to set password.');
      }
    } catch {
      toast.error('Error checking number');
    }
  };

  // ✅ Send OTP
  const sendOtp = async () => {
    if (mobileStatus !== 'no_password') {
      toast.error('This number cannot receive OTP for signup.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobileNumber }),
      });
      const data = await res.json();
      if (data.success) {
        setOtpSent(true);
        toast.success('OTP sent successfully');
      } else {
        toast.error(data.error || 'Failed to send OTP');
      }
    } catch {
      toast.error('Network error while sending OTP');
    } finally {
      setLoading(false);
    }
  };

  // ✅ Verify OTP
  const verifyOtp = async () => {
    if (!formData.otp) {
      toast.error('Enter OTP');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobileNumber, otp: formData.otp }),
      });
      const data = await res.json();
      if (data.success) {
        handleChange('otpVerified', true);
        toast.success('OTP verified successfully');
      } else {
        toast.error(data.error || 'Invalid OTP');
      }
    } catch {
      toast.error('Network error while verifying OTP');
    } finally {
      setLoading(false);
    }
  };

  // ✅ Final submit (set password)
  const handleSignup = async () => {
    if (!formData.otpVerified) {
      toast.error('Please verify OTP first');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/get-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: formData.mobileNumber,
          password: formData.password,
          action: 'set_password',
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Password Set Successfully. Please login.');
        setCurrentScreen('login');
      } else {
        toast.error(data.error || 'Signup failed');
      }
    } catch {
      toast.error('Error setting password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* Mobile Input */}
      <div className="flex items-stretch shadow-sm">
        <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
          <span>Mobile No:</span>
          <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
        </div>
        <input
          type="text"
          placeholder="Mobile Number"
          maxLength={10}
          value={formData.mobileNumber}
          onChange={(e) => handleChange('mobileNumber', e.target.value)}
          className="w-full px-3.5 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
        />
      </div>

      {/* Send OTP */}
      {mobileStatus === 'no_password' && (
        <button
          type="button"
          onClick={sendOtp}
          disabled={loading || otpSent}
          className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-60 flex items-center justify-center cursor-pointer shadow-sm"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin h-4 w-4 mr-2" /> Sending...
            </>
          ) : otpSent ? (
            'OTP Sent'
          ) : (
            'Send OTP'
          )}
        </button>
      )}

      {/* OTP Field */}
      {otpSent && (
        <div className="space-y-3">
          <div className="flex items-stretch shadow-sm">
            <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
              <span>OTP:</span>
              <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
            </div>
            <input
              type="text"
              placeholder="Enter OTP"
              value={formData.otp}
              onChange={(e) => handleChange('otp', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
            />
          </div>
          {!formData.otpVerified ? (
            <button
              type="button"
              onClick={verifyOtp}
              className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer shadow-sm"
            >
              Verify OTP
            </button>
          ) : (
            <div className="flex items-center text-emerald-300 font-medium text-xs gap-2">
              <CheckCircle className="h-4 w-4" /> OTP Verified
            </div>
          )}
        </div>
      )}

      {/* Password */}
      {formData.otpVerified && (
        <div className="space-y-4">
          <div className="flex items-stretch shadow-sm relative">
            <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
              <span>Password:</span>
              <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="New Password"
              value={formData.password}
              onChange={(e) => handleChange('password', e.target.value)}
              className="w-full pl-3.5 pr-9 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-stretch shadow-sm relative">
            <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
              <span>Confirm:</span>
              <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
            </div>
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="Confirm Password"
              value={formData.confirmPassword}
              onChange={(e) => handleChange('confirmPassword', e.target.value)}
              className="w-full pl-3.5 pr-9 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 p-1"
            >
              {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSignup}
            disabled={loading}
            className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-60 flex items-center justify-center cursor-pointer shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="animate-spin h-4 w-4 mr-2" /> Creating...
              </>
            ) : (
              'Set Password'
            )}
          </button>
        </div>
      )}

      <div className="pt-2 text-center">
        <button
          onClick={() => setCurrentScreen('login')}
          className="text-xs text-white/85 hover:text-white hover:underline transition-all cursor-pointer"
          type="button"
        >
          Already have an account? Back to Login
        </button>
      </div>
    </div>
  );
};

export default Signup;
