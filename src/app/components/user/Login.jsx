'use client';

import { Eye, EyeOff, Lock, Loader2, TabletSmartphone } from 'lucide-react';
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuthStore, useAuthScreenStore } from '../../store/useAuthScreenStore';
import { useRouter } from 'next/navigation';
import { getValidToken } from '../../store/token';

const Login = () => {
  const setCurrentScreen = useAuthScreenStore((state) => state.setCurrentScreen);

  // Fix: Access store values individually to avoid infinite loops
  const setUser = useAuthStore((state) => state.setUser);
  const setNavLinks = useAuthStore((state) => state.setNavLinks);
  const user = useAuthStore((state) => state.user);

  const router = useRouter();

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    password: '',
    mobileNumber: '',
  });

  // Check if user is already logged in and redirect if needed
  useEffect(() => {
    const checkAuthentication = async () => {
      const token = getValidToken();

      if (token && user) {
        try {
          // Validate token on server
          const response = await fetch('/api/validate-token', {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });

          const data = await response.json();

          if (response.ok && data.valid) {
            // User is already authenticated, redirect to dashboard
            router.replace('/dashboard');
          }
        } catch (error) {
          console.error('Token validation error:', error);
          // If validation fails, we stay on login page
        }
      }
    };

    checkAuthentication();
  }, [router, user]);

  const handleInputChange = (field, value) => {
    const sanitizedValue =
      field === 'mobileNumber' ? value.replace(/\D/g, '').slice(0, 10) : value;
    setFormData((prev) => ({ ...prev, [field]: sanitizedValue }));
  };

  // Handle login form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.mobileNumber.length !== 10) {
      toast('Please enter a valid 10-digit mobile number.', {
        duration: 4000,
        position: 'top-center',
        icon: '❌',
        style: { background: '#333', color: '#fff' },
      });
      return;
    }
    setIsLoading(true);

    try {
      const response = await fetch('/api/get-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile: formData.mobileNumber,
          password: formData.password,
          action: 'login',
        }),
        credentials: 'include', // Ensure cookies (token) are handled
      });

      const data = await response.json();
      console.log('Login API Response:', data);

      if (!response.ok) {
        toast(data.error || 'Invalid login credentials.', {
          duration: 5000,
          position: 'top-center',
          icon: '❌',
          style: { background: '#333', color: '#fff' },
        });
        setIsLoading(false);
        return;
      }

      // ✅ Save user in auth store
      setUser(data.user);

      // 🔥 Fetch allowed nav-links for this user
      try {
        const navRes = await fetch(`/api/nav-links?userId=${data.user.CM_User_ID}`, {
          method: 'GET',
          credentials: 'include',
        });
        const navData = await navRes.json();

        if (navData.success) {
          setNavLinks(navData.data);

          // Redirect to first allowed page or dashboard
          let firstLink = '/dashboard';
          if (data.user.CM_Role_ID === "ROL000003") {
            // Find the 'Assigned Projects' link
            let assignedLink = null;
            for (const section in navData.data) {
              const link = navData.data[section].find(l => l.label === "Assigned Projects");
              if (link) {
                assignedLink = link.href;
                break;
              }
            }
            firstLink = assignedLink || navData.data[Object.keys(navData.data)[0]]?.[0]?.href || '/dashboard';
          } else {
            const firstSection = Object.keys(navData.data)[0];
            firstLink = navData.data[firstSection]?.[0]?.href || '/dashboard';
          }

          // Success notification
          toast('Login successful', {
            duration: 3000,
            position: 'top-center',
            icon: '✅',
            style: { background: '#333', color: '#fff' },
          });

          // Reset form
          setFormData({ password: '', mobileNumber: '' });

          // Redirect after notification shows
          setTimeout(() => {
            router.push(firstLink);
          }, 500);
        } else {
          // Fallback to dashboard if nav links couldn't be loaded
          toast('Login successful', {
            duration: 3000,
            position: 'top-center',
            icon: '✅',
            style: { background: '#333', color: '#fff' },
          });

          setTimeout(() => {
            router.push('/dashboard');
          }, 500);
        }
      } catch (err) {
        console.error('Failed to load nav links:', err);

        toast('Login successful', {
          duration: 3000,
          position: 'top-center',
          icon: '✅',
          style: { background: '#333', color: '#fff' },
        });

        setTimeout(() => {
          router.push('/dashboard');
        }, 500);
      }
    } catch (error) {
      console.error('Login error:', error);
      toast(error.message || 'Login failed', {
        duration: 5000,
        position: 'top-center',
        icon: '❌',
        style: { background: '#333', color: '#fff' },
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-4">
          {/* Mobile Number / Username */}
          <div className="flex items-stretch shadow-sm">
            <div className="relative bg-[#f2c94c] text-slate-900 text-xs sm:text-sm font-medium px-3 py-2.5 w-28 sm:w-32 shrink-0 flex items-center">
              <span>Mobile No:</span>
              <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
            </div>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              pattern="\d{10}"
              title="Please enter a 10-digit mobile number"
              placeholder="Enter 10-digit mobile number"
              value={formData.mobileNumber}
              onChange={(e) => handleInputChange('mobileNumber', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
              required
            />
          </div>

          {/* Password */}
          <div className="flex items-stretch shadow-sm relative">
            <div className="relative bg-[#f2c94c] text-slate-900 text-xs sm:text-sm font-medium px-3 py-2.5 w-28 sm:w-32 shrink-0 flex items-center">
              <span>Password:</span>
              <span className="absolute -right-[7px] top-1/2 -translate-y-1/2 w-0 h-0 border-y-[7px] border-y-transparent border-l-[7px] border-l-[#f2c94c] z-10" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className="w-full pl-3.5 pr-9 py-2.5 bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 transition-colors p-1 cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Remember me / Forgot Password + Login Button Row */}
        <div className="flex items-start justify-between pt-2 gap-4">
          <div className="flex flex-col gap-1.5 text-xs text-white/90">
            {/* <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="w-3.5 h-3.5 accent-[#006699] rounded-none cursor-pointer"
              />
              <span>Remember me</span>
            </label> */}
            <button
              type="button"
              onClick={() => setCurrentScreen('forgot')}
              className="text-left text-white/85 hover:text-white hover:underline transition-colors cursor-pointer"
            >
              Forgot Password
            </button>
            <button
              type="button"
              onClick={() => setCurrentScreen('signup')}
              className="text-left text-[#f2c94c] hover:underline transition-colors cursor-pointer font-medium"
            >
              Create Account (Sign Up)
            </button>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="px-7 py-2 bg-[#006699] hover:bg-[#005580] text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-md cursor-pointer shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="animate-spin h-4 w-4 mr-2" />
                Signing in...
              </>
            ) : (
              'Login'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Login;
