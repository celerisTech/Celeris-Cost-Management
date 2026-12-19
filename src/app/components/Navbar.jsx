// src/app/components/Navbar.jsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import Sidebar from "./navbar/Sidebar";
import MobileToggle from "./navbar/MobileToggle";
const EmployeeChatWidget = dynamic(() => import("./EmployeeChatWidget"), { ssr: false });
import { useAuthStore, useNotificationStore } from "../store/useAuthScreenStore";

const Navbar = () => {
  const router = useRouter();
  const pathname = usePathname();

  const { user, setUser } = useAuthStore();
  const { notifications, setNotifications } = useNotificationStore();

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [userPrivileges, setUserPrivileges] = useState([]);
  const [loadingPrivileges, setLoadingPrivileges] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Derive company info
  const companyName =
    user?.CM_Company_Name || user?.company?.name || user?.company_name || "Celeris Solutions";
  const companyLogo =
    user?.CM_Company_Logo ||
    user?.company?.logoUrl ||
    user?.company?.logo ||
    user?.company_logo ||
    null;
  const companyInitials = (companyName || "Celeris Solutions")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  // Fetch user privileges (with sessionStorage cache for instant navigation)
  useEffect(() => {
    const fetchUserPrivileges = async () => {
      if (!user) return;

      const userId = user?.CM_User_ID ?? user?.id ?? user?.user_id;
      const roleId = user?.CM_Role_ID ?? user?.role_id ?? user?.roleId;

      if (!userId || !roleId) {
        setLoadingPrivileges(false);
        return;
      }

      const privCacheKey = `ccms_privs_${userId}_${roleId}`;
      let usedFreshCache = false;
      try {
        const cachedRaw = sessionStorage.getItem(privCacheKey);
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed?.data)) {
            setUserPrivileges(parsed.data);
            setLoadingPrivileges(false);
            if (Date.now() - (parsed.ts || 0) < 2 * 60 * 1000) {
              usedFreshCache = true;
            }
          }
        }
      } catch {
        // ignore storage errors
      }

      if (usedFreshCache) return;

      try {
        if (!usedFreshCache) {
          setLoadingPrivileges((prev) => (userPrivileges.length > 0 ? false : prev));
        }
        const response = await fetch(`/api/user-privileges?userId=${encodeURIComponent(userId)}&roleId=${encodeURIComponent(roleId)}`);
        if (!response.ok) return;
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) return;
        const data = await response.json();

        if (data.success) {
          const nextPrivs = data.data || [];
          setUserPrivileges(nextPrivs);
          try {
            sessionStorage.setItem(privCacheKey, JSON.stringify({ data: nextPrivs, ts: Date.now() }));
          } catch {
            // ignore quota errors
          }
        } else {
          console.error("Failed to fetch user privileges:", data.message);
          setUserPrivileges([]);
        }
      } catch (error) {
        console.warn("Error fetching user privileges (server may be restarting):", error.message);
      } finally {
        setLoadingPrivileges(false);
      }
    };

    fetchUserPrivileges();
  }, [user]);

  // ✅ Fetch notifications periodically (pauses when tab is hidden to save server load)
  useEffect(() => {
    const UserId = user?.CM_User_ID ?? user?.id ?? user?.user_id;
    if (!UserId) return;

    let intervalId;

    const fetchNotifications = async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      try {
        const response = await fetch(`/api/notifications/count?user_id=${encodeURIComponent(UserId)}`, {
          cache: "no-store",
        });
        if (!response.ok) return;
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) return;
        const data = await response.json();

        if (data.success) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unread_count || 0);
        }
      } catch (error) {
        console.warn("Error fetching notifications:", error.message);
      }
    };

    fetchNotifications();
    intervalId = setInterval(fetchNotifications, 45000); // refresh every 45 sec when visible

    return () => clearInterval(intervalId);
  }, [user?.CM_User_ID, user?.id, user?.user_id, setNotifications]);

  // Prevent body scroll on mobile drawer
  useEffect(() => {
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    if (isMobile && isSidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isSidebarOpen]);

  // Initialize sidebar state on resize
  useEffect(() => {
    const updateState = () => {
      const isDesktop = window.innerWidth >= 768;
      setIsSidebarOpen(isDesktop);
    };
    updateState();
    window.addEventListener("resize", updateState);
    return () => window.removeEventListener("resize", updateState);
  }, []);

  const handleLogout = () => {
    setUser(null);
    setUserPrivileges([]);
    document.cookie.split(";").forEach(function (cookie) {
      document.cookie = cookie
        .replace(/^ +/, "")
        .replace(/=.*/, `=;expires=${new Date().toUTCString()};path=/`);
    });
    router.push("/");
  };

  return (
    <div className="flex bg-gradient-to-br from-gray-50 via-white to-gray-50">
      {/* 🔔 Mobile Toggle with Badge */}
      <MobileToggle
        isSidebarOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        notificationsCount={unreadCount}
      />

      <Sidebar
        isSidebarOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        companyName={companyName}
        companyLogo={companyLogo}
        companyInitials={companyInitials}
        pathname={pathname}
        notificationsCount={unreadCount}
        isUserMenuOpen={isUserMenuOpen}
        setIsUserMenuOpen={setIsUserMenuOpen}
        onSignOut={handleLogout}
        userPrivileges={userPrivileges}
        loadingPrivileges={loadingPrivileges}
      />

      {isSidebarOpen && (
        <button
          type="button"
          aria-label="Close menu overlay"
          onClick={() => setIsSidebarOpen(false)}
          className="md:hidden fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300"
        />
      )}

      {/* Floating Employee Chat Widget */}
      <EmployeeChatWidget />
    </div>
  );
};

export default Navbar;