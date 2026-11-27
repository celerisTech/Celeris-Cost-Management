"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, HelpCircle } from "lucide-react";
import Logo from "./Logo";
import UserMenu from "./UserMenu";
import Link from "next/link";
import { useAuthStore } from "../../store/useAuthScreenStore";
import iconMap from "./iconMap";

const Sidebar = ({
  isSidebarOpen,
  onToggle,
  companyName,
  companyLogo,
  companyInitials,
  pathname,
  notificationsCount,
  isUserMenuOpen,
  pendingCount = 0,
  setIsUserMenuOpen,
  onSignOut,
  notifications = [],
}) => {
  const { navLinks, refreshNavLinks } = useAuthStore();
  const { user } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({});

  const toggleSection = (section) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const getMatchScore = (linkHref, currentPath) => {
    if (!currentPath || !linkHref || linkHref === "#") return 0;

    const normalizePath = (p) => {
      if (p.startsWith("/addlabors") || p.startsWith("/salary-report")) return "/labors";
      if (p.startsWith("/projectlinking")) return "/expenses";
      if (p.startsWith("/newrole")) return "/teams";
      if (p.startsWith("/newuser")) return "/teams";
      return p;
    };


    const effectiveCurrentPath = normalizePath(currentPath);
    const effectiveLinkHref = linkHref;

    if (effectiveCurrentPath === effectiveLinkHref) return 100;
    if (effectiveCurrentPath.startsWith(effectiveLinkHref + "/")) return 80;

    const pathSegments = effectiveCurrentPath.split("/").filter(Boolean);
    const hrefSegments = effectiveLinkHref.split("/").filter(Boolean);

    if (pathSegments.length > 0 && pathSegments[0] === hrefSegments[0]) {
      let score = 20;
      for (let i = 0; i < Math.min(pathSegments.length, hrefSegments.length); i++) {
        if (pathSegments[i] === hrefSegments[i]) score += 10;
        else break;
      }
      return score;
    }
    return 0;
  };

  const orderedNavLinks = React.useMemo(() => {
    if (!navLinks) return null;

    const reordered = JSON.parse(JSON.stringify(navLinks));

    const engineerReportLink = { label: "Engineer Report", href: "/dashboard/engineer-report" };
    let hasEngineerReport = false;
    for (const sec in reordered) {
      if (reordered[sec].some((l) => l.href === engineerReportLink.href || l.label === "Engineer Report")) {
        hasEngineerReport = true;
        break;
      }
    }
    if (!hasEngineerReport) {
      const targetSection = reordered["Operations"] ? "Operations" : Object.keys(reordered)[0] || "Operations";
      if (!reordered[targetSection]) reordered[targetSection] = [];
      reordered[targetSection].push(engineerReportLink);
    }

    const salesOrder = {
      "Sales Dashboard": 1,
      "Sales Leads": 2,
      "Visit Tracking": 3,
      "Sales Payments": 4,
      "Sales AMC": 5,
      "Sales Reports": 6,
      "Product Report": 7,
    };

    for (const section in reordered) {
      if (section.toUpperCase() === "SALES") {
        const productReportLink = { label: "Product Report", href: "/dashboard/crm/product-reports" };
        if (!reordered[section].some((l) => l.href === productReportLink.href || l.label === "Product Report")) {
          reordered[section].push(productReportLink);
        }

        reordered[section].sort((a, b) => {
          const orderA = salesOrder[a.label] || 99;
          const orderB = salesOrder[b.label] || 99;
          if (orderA !== orderB) return orderA - orderB;
          return a.label.localeCompare(b.label);
        });
      }
    }

    const invoiceLink = { label: "Project Invoices", href: "/projects/invoice" };
    let hasInvoiceLink = false;
    for (const sec in reordered) {
      if (reordered[sec].some((l) => l.href === invoiceLink.href || l.label === "Project Invoices" || l.label === "Create Invoice")) {
        hasInvoiceLink = true;
        break;
      }
    }

    if (!hasInvoiceLink) {
      const targetSection = reordered["Operations"] ? "Operations" : Object.keys(reordered)[0] || "Operations";
      if (!reordered[targetSection]) reordered[targetSection] = [];
      reordered[targetSection].push(invoiceLink);
    }

    let assignedSectionName = null;
    for (const section in reordered) {
      const idx = reordered[section].findIndex((l) => l.label === "Assigned Projects");
      if (idx !== -1) {
        assignedSectionName = section;
        const link = reordered[section].splice(idx, 1)[0];
        reordered[section].unshift(link);
      }
    }

    if (assignedSectionName) {
      const topSection = { [assignedSectionName]: reordered[assignedSectionName] };
      delete reordered[assignedSectionName];
      return { ...topSection, ...reordered };
    }

    return reordered;
  }, [navLinks, user]);

  const bestMatch = React.useMemo(() => {
    const allLinks = orderedNavLinks ? Object.values(orderedNavLinks).flat() : [];
    return allLinks.reduce(
      (best, link) => {
        const score = getMatchScore(link.href, pathname);
        if (score > best.score) return { href: link.href, score };
        return best;
      },
      { href: null, score: 0 }
    );
  }, [orderedNavLinks, pathname]);

  useEffect(() => {
    setMounted(true);
    if (refreshNavLinks) {
      refreshNavLinks(true);
    }

    const handleFocus = () => {
      if (refreshNavLinks) {
        refreshNavLinks(true);
      }
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  const handleLinkClick = () => {
    // On mobile screens, automatically close drawer after navigating
    if (typeof window !== "undefined" && window.innerWidth < 768 && isSidebarOpen) {
      onToggle();
    }
  };

  if (!mounted) {
    return (
      <aside className="fixed md:static inset-y-0 left-0 z-50 md:z-40 w-72 md:w-64 bg-[#eef4fb]">
        <div className="flex flex-col h-full border-r border-slate-200/60 animate-pulse">
          <div className="p-4 border-b border-slate-200/60">
            <div className="h-8 bg-slate-200/60 rounded"></div>
          </div>
          <div className="flex-1 p-4 space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-6 bg-slate-200/40 rounded"></div>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`${
        isSidebarOpen
          ? "w-72 max-w-[85vw] md:w-64 translate-x-0"
          : "-translate-x-full md:translate-x-0 md:w-20"
      } fixed md:static inset-y-0 left-0 z-50 md:z-40 shadow-2xl md:shadow-xl transition-all duration-300 ease-in-out shrink-0 select-none`}
      style={{
        background: "linear-gradient(180deg, #fffdf6ff 0%, #fff7faff 48%, #fffdfaff 100%)",
      }}
    >
      <div className="flex flex-col h-full border-r border-slate-200/60 relative overflow-hidden">
        {/* Top Header Row (Real Logo + Circular Toggle Button) */}
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-slate-200/60 relative z-10 shrink-0">
          <Logo
            companyName={companyName}
            companyLogo={companyLogo}
            companyInitials={companyInitials}
            isSidebarOpen={isSidebarOpen}
          />

          <button
            onClick={onToggle}
            className="flex w-7 h-7 bg-white rounded-full border border-slate-200/90 shadow-2xs items-center justify-center text-slate-600 hover:text-slate-900 transition-all shrink-0 cursor-pointer hover:bg-slate-50"
            title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isSidebarOpen ? (
              <ChevronLeft className="h-3.5 w-3.5 text-slate-600" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-slate-600" />
            )}
          </button>
        </div>

        {/* Dynamic Nav Sections */}
        <nav className="flex-1 overflow-y-auto py-2 space-y-4 relative z-10 scrollbar-none">
          {orderedNavLinks && Object.keys(orderedNavLinks).length > 0 ? (
            Object.entries(orderedNavLinks).map(([section, links]) => (
              <div key={section} className="relative">
                {/* Category Header with Trailing Line matching reference */}
                {isSidebarOpen ? (
                  <div className="flex items-center gap-2 px-4 pt-3 pb-1.5">
                    <span className="text-[10px] font-semibold text-slate-500 tracking-[0.16em] uppercase shrink-0">
                      {section}
                    </span>
                    <div className="h-[1px] bg-slate-300/60 flex-1" />
                    <button
                      type="button"
                      onClick={() => toggleSection(section)}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none p-0.5"
                      title={collapsedSections[section] ? "Expand" : "Collapse"}
                    >
                      <ChevronDown
                        className={`h-3 w-3 text-slate-400 transition-transform duration-200 ${
                          collapsedSections[section] ? "-rotate-90" : "rotate-0"
                        }`}
                      />
                    </button>
                  </div>
                ) : (
                  <div className="px-2 pt-3 pb-1">
                    <div className="h-[1px] bg-slate-300/60 w-full" />
                  </div>
                )}

                {/* Nav Links */}
                <ul
                  className={`space-y-0.5 transition-all duration-300 overflow-hidden ${
                    collapsedSections[section] && isSidebarOpen
                      ? "max-h-0 opacity-0"
                      : "max-h-[1000px] opacity-100"
                  }`}
                >
                  {links.map((link) => {
                    const isActive =
                      pathname === link.href ||
                      (bestMatch?.href === link.href && bestMatch?.score > 0);
                    const Icon = iconMap[link.label] || HelpCircle;

                    return (
                      <li key={link.href} className="relative">
                        <Link
                          href={link.href}
                          onClick={handleLinkClick}
                          className={`flex items-center w-full text-[13px] transition-colors relative group ${
                            isSidebarOpen ? "px-4 py-2.5" : "justify-center px-2 py-2.5"
                          } ${
                            isActive
                              ? "bg-[#FCE8D8] text-[#A64D20] font-bold shadow-xs"
                              : "text-[#0f2847] font-medium hover:bg-white/40 hover:text-[#002244]"
                          }`}
                          title={!isSidebarOpen ? link.label : undefined}
                        >
                          <div
                            className={`shrink-0 ${isSidebarOpen ? "mr-3" : ""} text-[#A64D20]`}
                          >
                            <Icon
                              className={`h-4.5 w-4.5 text-[#A64D20] ${
                                isActive ? "stroke-[2.2]" : "stroke-[1.8]"
                              }`}
                            />
                          </div>

                          {isSidebarOpen && (
                            <span className="truncate flex-1 leading-tight">
                              {link.label}
                            </span>
                          )}

                          {/* Notification badge */}
                          {link.label === "Notifications" && notificationsCount > 0 && (
                            <span
                              className={`${
                                isSidebarOpen ? "ml-auto" : "absolute top-1 right-1"
                              } text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-rose-500 text-white shrink-0 shadow-xs`}
                            >
                              {notificationsCount}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          ) : (
            <div className="text-center py-8">
              <div className="w-12 h-12 bg-white/60 rounded-xl mx-auto mb-2 flex items-center justify-center border border-slate-200/50">
                <HelpCircle className="h-6 w-6 text-slate-400" />
              </div>
              <p className="text-xs text-slate-400">No menu available</p>
            </div>
          )}
        </nav>

        {/* User Menu at Bottom */}
        <div className="relative z-10 shrink-0">
          <UserMenu
            isSidebarOpen={isSidebarOpen}
            isUserMenuOpen={isUserMenuOpen}
            setIsUserMenuOpen={setIsUserMenuOpen}
            onSignOut={onSignOut}
          />
        </div>

        <style jsx global>{`
          ::-webkit-scrollbar {
            display: none;
          }
          * {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
        `}</style>
      </div>
    </aside>
  );
};

export default Sidebar;
