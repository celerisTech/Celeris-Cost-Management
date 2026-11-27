"use client";
import LoadingState from "@/app/components/LoadingState";

import {
  Eye,
  EyeOff,
  Lock,
  Loader2,
  Phone,
} from "lucide-react";
import { useEffect, useState } from "react";
import Signup from "./user/Signup";
import { useAuthScreenStore } from "../store/useAuthScreenStore";
import Login from "./user/Login";
import toast from "react-hot-toast";

function LoginScreen() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    mobileNumber: "",
    confirmPassword: "",
    otp: "",
    otpVerified: false,
    name: ""
  });
  const [otpSent, setOtpSent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const currentScreen = useAuthScreenStore((state) => state.currentScreen);
  const setCurrentScreen = useAuthScreenStore((state) => state.setCurrentScreen);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      setIsLoaded(true);
    }, 150);

    return () => {
      clearTimeout(initTimer);
    };
  }, []);

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    if (formData.password !== formData.confirmPassword) {
      toast.error("Passwords do not match");
      setIsLoading(false);
      return;
    }
    if (!formData.mobileNumber || formData.mobileNumber.length !== 10) {
      toast.error("Enter a valid 10-digit mobile number");
      setIsLoading(false);
      return;
    }
    try {
      const response = await fetch("/api/get-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mobile: formData.mobileNumber,
          password: formData.password,
          action: "set_password",
        }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || "Failed to set password");
      }

      await response.json();
      setFormData({
        password: "",
        confirmPassword: "",
        mobileNumber: "",
        otp: "",
        otpVerified: false
      });
      setCurrentScreen("login");
      toast.success("Password Reset Successfully");
      setIsLoading(false);
    } catch (error) {
      console.error("There was a problem with the fetch operation:", error);
      toast.error(error.message);
      setIsLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData({
      ...formData,
      [field]: value,
    });
  };

  const handleOtpChange = (index, value) => {
    if (value.length <= 1 && /^\d*$/.test(value)) {
      const newOtp = formData.otp.split('');
      newOtp[index] = value;
      const updatedOtp = newOtp.join('');

      setFormData({
        ...formData,
        otp: updatedOtp
      });

      if (value && index < 5) {
        const nextInput = document.getElementById(`otp-${index + 1}`);
        if (nextInput) nextInput.focus();
      }
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !formData.otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const sendOtp = async () => {
    if (formData.mobileNumber.length !== 10) {
      toast.error("Enter a valid 10-digit mobile number");
      return;
    }

    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  const verifyOtp = async () => {
    if (!formData.otp || formData.otp.length < 4) {
      toast.error('Please enter complete OTP');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: formData.mobileNumber, otp: formData.otp }),
      });
      const data = await res.json();
      if (data.success) {
        handleInputChange('otpVerified', true);
        toast.success('OTP verified successfully');
      } else {
        toast.error(data.error || 'Invalid OTP');
      }
    } catch {
      toast.error('Network error while verifying OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const renderForgotPasswordScreen = () => {
    const otpDigits = formData.otp ? formData.otp.split('') : ['', '', '', ''];

    return (
      <div className="w-full space-y-4">
        <div className="flex items-stretch shadow-sm">
          <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
            <span>Mobile No:</span>
            <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
          </div>
          <input
            type="text"
            placeholder="Mobile Number"
            value={formData.mobileNumber}
            maxLength={10}
            onChange={(e) => handleInputChange("mobileNumber", e.target.value)}
            className="w-full px-3.5 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
            required
            autoComplete="off"
          />
        </div>

        <button
          type="button"
          onClick={sendOtp}
          disabled={isLoading}
          className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer shadow-sm"
        >
          {isLoading ? (
            <>
              <Loader2 className="animate-spin h-4 w-4 mr-2" />
              Sending OTP...
            </>
          ) : (
            'Send Verification Code'
          )}
        </button>

        {otpSent && (
          <div className="space-y-3 pt-1">
            <p className="text-white/85 text-xs text-center">
              Enter 4-digit verification code
            </p>
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((index) => (
                <input
                  key={index}
                  id={`otp-${index}`}
                  type="text"
                  maxLength={1}
                  value={otpDigits[index] || ''}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  className="w-11 h-11 text-center text-lg font-bold bg-white border border-white/40 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#f2c94c]"
                  autoComplete="off"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={verifyOtp}
              disabled={isLoading}
              className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer shadow-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin h-4 w-4 mr-2" />
                  Verifying...
                </>
              ) : (
                'Verify OTP'
              )}
            </button>
          </div>
        )}

        {formData.otpVerified && (
          <div className="space-y-4 pt-1">
            <div className="flex items-stretch shadow-sm relative">
              <div className="relative bg-[#f2c94c] text-slate-900 text-xs font-semibold px-3 py-2.5 w-28 shrink-0 flex items-center">
                <span>Password:</span>
                <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="New Password"
                value={formData.password}
                onChange={(e) => handleInputChange("password", e.target.value)}
                className="w-full pl-3.5 pr-9 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
                autoComplete="new-password"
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
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm Password"
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                className="w-full pl-3.5 pr-9 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
                autoComplete="new-password"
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
              onClick={handleForgotPasswordSubmit}
              disabled={isLoading}
              className="w-full py-2.5 bg-[#006699] hover:bg-[#005580] text-white text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer shadow-sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin h-4 w-4 mr-2" />
                  Updating...
                </>
              ) : (
                "Reset Password"
              )}
            </button>
          </div>
        )}

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setCurrentScreen("login")}
            className="text-xs text-white/85 hover:text-white hover:underline transition-colors cursor-pointer"
          >
            ← Back to Login
          </button>
        </div>
      </div>
    );
  };

  if (!isLoaded) {
    return (
      <div
        className="flex justify-center items-center min-h-screen bg-cover bg-center bg-no-repeat relative"
        style={{ backgroundImage: "url('https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRNbzqAgLtnZpm4eOIEdEXBywel5cKBNIrleq8yxF5mig&s=10')" }}
      >
        <div className="absolute inset-0 bg-slate-950/55" />
        <div className="relative z-10 w-full">
          <LoadingState message="Loading..." />
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-no-repeat flex flex-col justify-between p-4 sm:p-8 relative overflow-hidden"
      style={{ backgroundImage: "url('https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRNbzqAgLtnZpm4eOIEdEXBywel5cKBNIrleq8yxF5mig&s=10')" }}
    >
      {/* Subtle dark overlay for readability */}
      <div className="absolute inset-0 bg-slate-950/35 pointer-events-none" />

      {/* Top Centered Title */}
      <div className="flex flex-col items-center justify-center gap-2 z-20 pt-4 sm:pt-6">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Celeris Solutions"
            className="h-9 sm:h-11 w-auto drop-shadow"
          />
          <h1 className="text-2xl sm:text-3xl font-normal tracking-[0.2em] text-white uppercase drop-shadow-md">
            Celeris Solutions
          </h1>
        </div>
      </div>

      {/* Centered Translucent Card (Simple Login Form style) */}
      <div className="flex-1 flex items-center justify-center py-6 z-20">
        <div className="w-full max-w-[460px] bg-slate-900/50 backdrop-blur-md border border-white/15 shadow-2xl px-6 sm:px-10 py-8 sm:py-10">
          <h2 className="text-xl sm:text-2xl font-medium text-white text-center mb-7 tracking-wide">
            {currentScreen === "login"
              ? "Login Now"
              : currentScreen === "signup"
                ? "Sign Up"
                : "Forgot Password"}
          </h2>

          {currentScreen === "login" && <Login />}
          {currentScreen === "signup" && <Signup />}
          {currentScreen === "forgot" && renderForgotPasswordScreen()}
        </div>
      </div>

      {/* Footer Copyright */}
      <div className="text-center text-xs text-white/85 pb-2 z-20">
        © {new Date().getFullYear()} Celeris Solutions. All Rights Reserved
      </div>
    </div>
  );
}

export default LoginScreen;
