"use client";

import React from "react";
import { Menu } from "lucide-react";

const MobileToggle = ({ isSidebarOpen, onToggle, notificationsCount = 0, pendingCount = 0 }) => {
  // When sidebar drawer is open on mobile, it has its own circular close button inside its header
  if (isSidebarOpen) return null;

  return (
    <button
      type="button"
      aria-label="Open navigation menu"
      onClick={onToggle}
      className="md:hidden fixed top-2.5 right-3 z-30 flex items-center justify-center w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm text-slate-700 shadow-md border border-slate-200 hover:bg-slate-50 active:scale-95 transition-all"
    >
      <Menu className="h-4.5 w-4.5 text-slate-700" />
      {(notificationsCount > 0 || pendingCount > 0) && (
        <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
        </span>
      )}
    </button>
  );
};

export default MobileToggle;
