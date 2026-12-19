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
  const [loginErrorPopup, setLoginErrorPopup] = useState('');
  const [formData, setFormData] = useState({
    password: '',
    mobileNumber: '',
  });

  // Note: Do NOT prefetch /dashboard before login — DashboardLayout redirects
  // unauthenticated requests to "/", which poisons Next.js Router Cache.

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
    setLoginErrorPopup('');

    if (formData.mobileNumber.length !== 10) {
      const msg = 'Please enter a valid 10-digit mobile number.';
      setLoginErrorPopup(msg);
      toast.error(msg, { duration: 4000, position: 'top-center' });
      return;
    }
    if (!formData.password) {
      const msg = 'Please enter your password.';
      setLoginErrorPopup(msg);
      toast.error(msg, { duration: 4000, position: 'top-center' });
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

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data?.user) {
        const msg = data?.error || 'Invalid login credentials. Please check your mobile number and password.';
        setLoginErrorPopup(msg);
        toast.error(msg, { duration: 5000, position: 'top-center' });
        setIsLoading(false);
        return;
      }

      // ✅ Save user in auth store
      setUser(data.user);

      // Resolve nav links (already embedded in login response to avoid a 2nd round-trip)
      const resolveFirstLink = (linksMap) => {
        let firstLink = '/dashboard';
        if (linksMap && typeof linksMap === 'object') {
          if (data.user.CM_Role_ID === "ROL000003") {
            let assignedLink = null;
            for (const section in linksMap) {
              const link = linksMap[section]?.find((l) => l.label === "Assigned Projects");
              if (link?.href) {
                assignedLink = link.href;
                break;
              }
            }
            firstLink = assignedLink || linksMap[Object.keys(linksMap)[0]]?.[0]?.href || '/dashboard';
          } else {
            const firstSection = Object.keys(linksMap)[0];
            firstLink = linksMap[firstSection]?.[0]?.href || '/dashboard';
          }
        }
        return firstLink && firstLink.startsWith('/') && firstLink !== '/' ? firstLink : '/dashboard';
      };

      let targetUrl = '/dashboard';
      try {
        let navLinksMap = data.navLinks;

        if (!navLinksMap) {
          const navRes = await fetch(`/api/nav-links?userId=${data.user.CM_User_ID}`, {
            method: 'GET',
            credentials: 'include',
          });
          const navData = await navRes.json().catch(() => ({}));
          if (navData?.success) {
            navLinksMap = navData.data;
          }
        }

        if (navLinksMap) {
          setNavLinks(navLinksMap);
          targetUrl = resolveFirstLink(navLinksMap);
        }
      } catch (err) {
        console.error('Failed to load nav links:', err);
      }

      toast.success('Login successful', {
        duration: 2000,
        position: 'top-center',
      });

      setFormData({ password: '', mobileNumber: '' });
      // Full navigation ensures the newly set HttpOnly ccms_token cookie is sent
      // and avoids stale Next.js Router Cache redirects back to "/".
      window.location.assign(targetUrl);
    } catch (error) {
      console.error('Login error:', error);
      const msg = error?.message || 'Login failed. Please try again.';
      setLoginErrorPopup(msg);
      toast.error(msg, { duration: 5000, position: 'top-center' });
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      {loginErrorPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-error-title"
        >
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-2xl border border-red-200 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 text-xl font-bold">
              !
            </div>
            <h3 id="login-error-title" className="text-lg font-semibold text-slate-900">
              Login Failed
            </h3>
            <p className="mt-2 text-sm text-slate-600">{loginErrorPopup}</p>
            <button
              type="button"
              onClick={() => setLoginErrorPopup('')}
              className="mt-5 w-full rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              OK
            </button>
          </div>
        </div>
      )}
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
