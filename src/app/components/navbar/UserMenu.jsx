// src/app/components/navbar/UserMenu.jsx
"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  User,
  LogOut,
  UserCircle,
  Sparkles,
  Moon,
  Sun,
  Crown,
  Shield,
  Building,
  CheckCircle2,
  ChevronRight
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/app/store/useAuthScreenStore";

const UserMenu = ({ isSidebarOpen, isUserMenuOpen, setIsUserMenuOpen, onSignOut }) => {
  const { user, clearAuth } = useAuthStore();
  const router = useRouter();
  const menuRef = useRef(null);

  const [userInfo, setUserInfo] = useState(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.CM_Photo_URL, userInfo?.CM_Photo_URL]);

  // Sync dark mode state on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsDarkMode(document.documentElement.classList.contains("dark"));
    }
  }, []);

  // Fetch full user details
  useEffect(() => {
    const fetchUserInfo = async () => {
      if (!user?.CM_User_ID) return;
      try {
        const res = await fetch(`/api/users/${user.CM_User_ID}`);
        if (!res.ok) return;
        const text = await res.text();
        if (!text) return;
        const data = JSON.parse(text);
        if (data) setUserInfo(data);
      } catch (err) {
        console.error("Failed to load user info", err);
      }
    };
    fetchUserInfo();
  }, [user]);



  // Click outside listener for smooth dropdown behavior
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false);
      }
    };

    if (isUserMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isUserMenuOpen, setIsUserMenuOpen]);

  const handleSignOut = async () => {
    try {
      setIsUserMenuOpen(false);
      if (onSignOut) {
        await onSignOut();
      } else {
        await fetch("/api/logout", { method: "GET" });
        clearAuth();
        router.push("/");
      }
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  const toggleTheme = (e) => {
    e.stopPropagation();
    setIsDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      return next;
    });
  };

  // User details fallback
  const displayName = userInfo?.CM_Full_Name || user?.CM_Full_Name || user?.name || "User";
  const displayEmail = userInfo?.CM_Email || user?.CM_Email || user?.email || "user@celeris.com";
  const getValidPhotoUrl = (url) => {
    if (!url || typeof url !== "string") return null;
    const trimmed = url.trim();
    if (
      !trimmed ||
      trimmed === "photo1.jpg" ||
      trimmed === "photo.jpg" ||
      trimmed === "null" ||
      trimmed === "undefined" ||
      (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/") && !trimmed.startsWith("data:"))
    ) {
      return null;
    }
    return trimmed;
  };

  const rawPhotoUrl = userInfo?.CM_Photo_URL || user?.CM_Photo_URL || user?.photoUrl;
  const photoUrl = !imgError ? getValidPhotoUrl(rawPhotoUrl) : null;
  const companyName = user?.CM_Company_Name || user?.company_name || "Celeris Cost Management";

  // Derive user role badge details
  const getRoleInfo = () => {
    const roleStr = (userInfo?.CM_Role || user?.CM_Role || user?.role || "").toLowerCase();
    if (roleStr.includes("admin")) {
      return {
        label: "Administrator",
        badgeBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
        Icon: Crown
      };
    }
    if (roleStr.includes("manager") || roleStr.includes("lead")) {
      return {
        label: "Manager",
        badgeBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
        Icon: Shield
      };
    }
    return {
      label: roleStr ? roleStr.charAt(0).toUpperCase() + roleStr.slice(1) : "Member",
      badgeBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
      Icon: User
    };
  };

  const roleInfo = getRoleInfo();
  const RoleIcon = roleInfo.Icon;

  // Extract initials for fallback avatar
  const getInitials = (name) => {
    if (!name) return "U";
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  };

  // Animation variants
  const dropdownVariants = {
    hidden: isSidebarOpen
      ? { opacity: 0, y: 12, scale: 0.96 }
      : { opacity: 0, x: -12, scale: 0.96 },
    visible: {
      opacity: 1,
      y: 0,
      x: 0,
      scale: 1,
      transition: {
        duration: 0.25,
        ease: [0.16, 1, 0.3, 1],
      }
    },
    exit: isSidebarOpen
      ? { opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.15 } }
      : { opacity: 0, x: -8, scale: 0.96, transition: { duration: 0.15 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -8 },
    visible: (i) => ({
      opacity: 1,
      x: 0,
      transition: { delay: i * 0.04, duration: 0.2 }
    })
  };

  return (
    <div className="p-2.5 border-t border-slate-200/80">
      <div className="relative" ref={menuRef}>
        {/* User Menu Trigger Button */}
        <motion.button
          type="button"
          onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
          className={`group flex items-center w-full cursor-pointer outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A64D20]/30 transition-all duration-200 ${
            isSidebarOpen ? "justify-between px-2.5 py-2" : "justify-center p-1.5"
          } rounded-xl border ${
            isUserMenuOpen
              ? "bg-[#A64D20]/10 border-[#A64D20]/25"
              : "border-transparent hover:bg-[#A64D20]/5 hover:border-[#A64D20]/15"
          }`}
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          aria-expanded={isUserMenuOpen}
          aria-label="User Account Menu"
        >
          <div className="flex items-center min-w-0">
            {/* Avatar with Status Badge */}
            <div className="relative flex-shrink-0">
              <div className="h-9 w-9 rounded-full ring-2 ring-[#A64D20]/25 group-hover:ring-[#A64D20]/55 overflow-hidden bg-[#A64D20] flex items-center justify-center shadow-xs transition-all">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={displayName}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={() => setImgError(true)}
                  />
                ) : (
                  <span className="text-xs font-bold text-white tracking-wide">
                    {getInitials(displayName)}
                  </span>
                )}
              </div>

              {/* Active Online Indicator */}
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 bg-emerald-500 border-2 border-[#fffcf7] rounded-full">
                <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-75"></span>
              </span>
            </div>

            {/* User details (Visible when sidebar is open) */}
            {isSidebarOpen && (
              <div className="ml-2.5 text-left min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-[13px] font-bold text-[#0f2847] truncate group-hover:text-[#A64D20] transition-colors">
                    {displayName}
                  </p>
                  {roleInfo.label === "Administrator" && (
                    <Crown className="h-3.5 w-3.5 text-[#A64D20] flex-shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {displayEmail}
                </p>
              </div>
            )}
          </div>

          {/* Chevron Dropdown Arrow (Visible when sidebar is open) */}
          {isSidebarOpen && (
            <motion.div
              animate={{ rotate: isUserMenuOpen ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="p-1 rounded-lg bg-white/80 border border-slate-200/80 group-hover:border-[#A64D20]/30 transition-colors ml-2 flex-shrink-0"
            >
              <ChevronDown className="h-3.5 w-3.5 text-[#A64D20]" />
            </motion.div>
          )}
        </motion.button>

        {/* Dropdown Menu Popover */}
        <AnimatePresence>
          {isUserMenuOpen && (
            <motion.div
              className={`z-50 rounded-xl shadow-2xl border border-slate-300 overflow-hidden ${
                isSidebarOpen
                  ? "absolute bottom-full left-0 right-0 mb-2 w-full"
                  : "fixed left-[76px] bottom-3 w-64 max-w-[calc(100vw-5.5rem)]"
              }`}
              style={{
                background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
              }}
              variants={dropdownVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              {/* Terracotta Top Accent Line */}
              <div className="h-1 w-full bg-[#A64D20]"></div>

              {/* Profile Card Header in Popover */}
              <div className="p-3 bg-white/80 border-b border-slate-200">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-10 w-10 rounded-full ring-2 ring-[#A64D20]/25 overflow-hidden bg-[#A64D20] flex items-center justify-center shadow-sm flex-shrink-0">
                    {photoUrl ? (
                      <img src={photoUrl} alt={displayName} className="h-full w-full object-cover" onError={() => setImgError(true)} />
                    ) : (
                      <span className="text-xs font-bold text-white tracking-wide">
                        {getInitials(displayName)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[13px] font-bold text-[#0f2847] truncate">
                      {displayName}
                    </h4>
                    <p className="text-[11px] text-slate-500 truncate">
                      {displayEmail}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#A64D20]/10 text-[#A64D20] border border-[#A64D20]/20">
                        <RoleIcon className="h-2.5 w-2.5" />
                        {roleInfo.label}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Menu Navigation Links */}
              <div className="p-2 space-y-1">
                <motion.div custom={0} variants={itemVariants} initial="hidden" animate="visible">
                  <Link
                    href="/profile"
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center justify-between p-2 rounded-lg text-[#0f2847] hover:bg-[#A64D20]/10 hover:text-[#A64D20] transition-all duration-200 group"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="p-1.5 rounded-lg bg-[#A64D20]/10 text-[#A64D20] group-hover:bg-[#A64D20] group-hover:text-white transition-colors">
                        <UserCircle className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#0f2847] group-hover:text-[#A64D20]">My Profile</p>
                        <p className="text-[10.5px] text-slate-500">Account settings &amp; info</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-[#A64D20] group-hover:translate-x-0.5 transition-all" />
                  </Link>
                </motion.div>
              </div>

              {/* Sign Out Section */}
              <div className="p-2 border-t border-slate-200/80 bg-white/50">
                <motion.div custom={1} variants={itemVariants} initial="hidden" animate="visible">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center justify-between p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-all duration-200 group cursor-pointer"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="p-1.5 rounded-lg bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                        <LogOut className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold">Sign Out</span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-rose-400 group-hover:translate-x-0.5 transition-all" />
                  </button>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default UserMenu;