"use client";

import React, { useEffect, useState } from "react";
import {
  Wrench,
  Code2,
  Building2,
  Headphones,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  FolderGit2,
  Users,
  RefreshCw,
  Sparkles,
  Layers,
  UserCheck
} from "lucide-react";
import { useRouter } from "next/navigation";

export default function TeamWorkOverview() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchTeamWork = async (showRefreshSpinner = false) => {
    if (showRefreshSpinner) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/team-work", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setData(json);
        }
      }
    } catch (err) {
      console.error("Error fetching team work overview:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTeamWork();
    // Auto-sync every 30 seconds
    const interval = setInterval(() => {
      fetchTeamWork();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const cards = [
    {
      id: "development",
      name: "Development Team",
      path: "/dashboard/team-work/development",
      icon: <Code2 className="w-5 h-5 text-blue-600" />,
      borderColor: "border-blue-200 hover:border-blue-400 hover:shadow-blue-100/50",
      iconBg: "bg-blue-50 text-blue-600 border-blue-100",
      accentBar: "bg-blue-500",
      textColor: "group-hover:text-blue-700",
      progressBg: "bg-blue-600",
    },
    {
      id: "implementation",
      name: "Implementation Team",
      path: "/dashboard/team-work/implementation",
      icon: <Wrench className="w-5 h-5 text-emerald-600" />,
      borderColor: "border-emerald-200 hover:border-emerald-400 hover:shadow-emerald-100/50",
      iconBg: "bg-emerald-50 text-emerald-600 border-emerald-100",
      accentBar: "bg-emerald-500",
      textColor: "group-hover:text-emerald-700",
      progressBg: "bg-emerald-500",
    },
    {
      id: "customer-issues",
      name: "Customer Issues & Requirements",
      path: "/dashboard/team-work/customer-issues",
      icon: <Headphones className="w-5 h-5 text-rose-600" />,
      borderColor: "border-rose-200 hover:border-rose-400 hover:shadow-rose-100/50",
      iconBg: "bg-rose-50 text-rose-600 border-rose-100",
      accentBar: "bg-rose-500",
      textColor: "group-hover:text-rose-700",
      progressBg: "bg-rose-500",
     },
    {
      id: "franchise",
      name: "Franchise Hubs",
      path: "/dashboard/team-work/franchise",
      icon: <Building2 className="w-5 h-5 text-amber-600" />,
      borderColor: "border-amber-200 hover:border-amber-400 hover:shadow-amber-100/50",
      iconBg: "bg-amber-50 text-amber-600 border-amber-100",
      accentBar: "bg-amber-500",
      textColor: "group-hover:text-amber-700",
      progressBg: "bg-amber-500",
     },
  ];

  return (
    <div className="w-full bg-white border border-slate-300 rounded-xs shadow-2xs overflow-hidden">
      {/* Compact Header Bar (Sales Lead / Project Style) */}
      <div className="px-3 py-2 bg-slate-50 border-b border-slate-300 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#A64D20]" />
          <h2 className="text-xs font-bold text-[#A64D20] uppercase tracking-wider">
            Team Work Overview
          </h2>
        </div>
      </div>

      {/* 4 Compact Team Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3 bg-slate-100/40">
        {cards.map((card) => {
          const stats = data?.summary?.[card.id] || {
            total_tasks: 0,
            total_projects: 0,
            total_members: 0,
            completed_tasks: 0,
            in_progress_tasks: 0,
            pending_tasks: 0,
            completion_rate: 0,
            members: []
          };

          return (
            <div
              key={card.id}
              onClick={() => router.push(card.path)}
              className="group bg-white border border-slate-300 hover:border-blue-500 hover:bg-[#fff7fa]/30 rounded-xs transition-colors cursor-pointer flex flex-col justify-between overflow-hidden"
            >
              {/* Card Header */}
              <div className="p-3 pb-2.5 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`w-8 h-8 rounded-xs border ${card.iconBg} flex items-center justify-center shrink-0`}>
                    {card.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors truncate">
                      {card.name}
                    </h3>
                    <p className="text-[10px] text-slate-500 truncate">{card.description}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-600 shrink-0 mt-0.5">
                  <span>View</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-3 border-y border-slate-200 bg-slate-50/70 text-center divide-x divide-slate-200">
                <div className="py-2 px-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Total</div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {loading ? "..." : stats.total_tasks}
                  </div>
                </div>
                <div className="py-2 px-1">
                  <div className="text-[10px] font-bold text-blue-700 uppercase">Active</div>
                  <div className="text-sm font-extrabold text-blue-700">
                    {loading ? "..." : stats.in_progress_tasks}
                  </div>
                </div>
                <div className="py-2 px-1">
                  <div className="text-[10px] font-bold text-amber-700 uppercase">Pending</div>
                  <div className="text-sm font-extrabold text-amber-700">
                    {loading ? "..." : stats.pending_tasks}
                  </div>
                </div>
              </div>

              {/* Footer: Projects, Members & Completion */}
              <div className="p-2.5 space-y-2 bg-white">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  {card.id !== "franchise" ? (
                    <span className="inline-flex items-center gap-1">
                      <FolderGit2 className="w-3 h-3 text-slate-400" />
                      <strong>{stats.total_projects}</strong> Projects
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-slate-400" />
                      Franchise Hubs
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-slate-400" />
                    <strong>{stats.total_members}</strong> Members
                  </span>
                </div>

                <div>
                  <div className="flex justify-between items-center text-[10px] mb-1">
                    <span className="text-slate-500 font-semibold uppercase">Completion</span>
                    <span className="font-bold text-slate-800">{stats.completion_rate}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-xs overflow-hidden">
                    <div
                      className={`h-full ${card.progressBg} transition-all duration-500`}
                      style={{ width: `${Math.min(stats.completion_rate, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
