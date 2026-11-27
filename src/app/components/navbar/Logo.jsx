"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useAuthStore } from "../../store/useAuthScreenStore";

const Logo = ({ companyName, companyLogo, companyInitials, isSidebarOpen }) => {
  const { user } = useAuthStore();
  const [imgError, setImgError] = useState(false);

  const allowedRoles = ["ROL000001", "ROL000002"];
  const canGoDashboard = allowedRoles.includes(user?.CM_Role_ID);

  const rawName = companyName || user?.CM_Company_Name || "Celeris Solutions";
  const logoSrc = companyLogo || "/logo.png";

  const LogoContent = (
    <div className={`flex items-center gap-2.5 ${isSidebarOpen ? "min-w-0" : "justify-center w-full"}`}>
      {/* Real Company Logo Image */}
      <div className="w-10 h-10 flex items-center justify-center shrink-0">
        {!imgError ? (
          <img
            src={logoSrc}
            alt={rawName}
            onError={() => setImgError(true)}
            className="w-9 h-9 object-contain drop-shadow-2xs"
          />
        ) : (
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-r from-blue-800 to-indigo-900 text-white flex items-center justify-center text-xs font-bold shadow-xs">
            {companyInitials || "CS"}
          </div>
        )}
      </div>

      {isSidebarOpen && (
        <div className="flex flex-col min-w-0 pr-1">
          {rawName.split(" ").map((word, index) => (
            <span
              key={index}
              className="text-[15px] font-bold tracking-[0.06em] text-[#0a2540] uppercase leading-tight"
            >
              {word}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  if (canGoDashboard) {
    return (
      <Link
        href="/dashboard"
        className={isSidebarOpen ? "flex items-center min-w-0" : "flex justify-center w-full"}
        aria-label={`Go to dashboard for ${rawName}`}
      >
        {LogoContent}
      </Link>
    );
  }

  return (
    <div
      className={isSidebarOpen ? "flex items-center min-w-0 cursor-default" : "flex justify-center w-full cursor-default"}
      aria-label={`Logo for ${rawName}`}
    >
      {LogoContent}
    </div>
  );
};

export default Logo;
