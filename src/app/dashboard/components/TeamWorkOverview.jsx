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
      description: "Frontend, backend, API integrations & bug fixes"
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
      description: "On-site setup, configuration, deployment & testing"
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
      description: "Client ticket resolutions, bug reports & feature requests"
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
      description: "Partner centers, client follow-ups & assigned staff tasks"
    },
  ];

  return (
    <div className="w-full space-y-4">

      {/* 4 Team Work Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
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
              className={`group relative bg-white rounded-2xl border ${card.borderColor} p-5 shadow-xs hover:shadow-lg transition-all duration-300 cursor-pointer overflow-hidden flex flex-col justify-between`}
            >
              {/* Top Accent Strip */}
              <div className={`absolute top-0 left-0 right-0 h-1.5 ${card.accentBar}`} />

              <div>
                {/* Header: Icon, Arrow & Name */}
                <div className="flex items-center justify-between mb-3">
                  <div className={`w-11 h-11 rounded-xl border ${card.iconBg} flex items-center justify-center shadow-xs transition-transform duration-300 group-hover:scale-105`}>
                    {card.icon}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider group-hover:text-slate-600 transition-colors">
                      View
                    </span>
                    <div className="w-7 h-7 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-slate-800 group-hover:bg-slate-100 transition-colors">
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </div>

                {/* Team Name */}
                <h3 className={`text-base font-bold text-gray-900 ${card.textColor} transition-colors tracking-tight leading-snug mb-3`}>
                  {card.name}
                </h3>

                {/* Main Task Counter */}
                <div className="bg-slate-50/70 border border-slate-100 rounded-xl p-3 mb-3">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                      Total Tasks
                    </span>
                    <span className="text-2xl font-black text-slate-900 tracking-tight">
                      {loading ? "..." : stats.total_tasks}
                    </span>
                  </div>

                  {/* Task Status Breakdown Badges */}
                  <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/60 text-center">
                    <div className="bg-blue-50/80 border border-blue-100 rounded-md py-1.5 px-2">
                      <div className="text-[10px] font-semibold text-blue-700">Active</div>
                      <div className="text-xs font-bold text-blue-900">{stats.in_progress_tasks}</div>
                    </div>
                    <div className="bg-amber-50/80 border border-amber-100 rounded-md py-1.5 px-2">
                      <div className="text-[10px] font-semibold text-amber-700">Pending</div>
                      <div className="text-xs font-bold text-amber-900">{stats.pending_tasks}</div>
                    </div>
                  </div>
                </div>

                {/* Projects and Members Count */}
                <div className={`grid ${card.id === "franchise" ? "grid-cols-1" : "grid-cols-2"} gap-2 text-xs text-slate-600 mb-3`}>
                  {card.id !== "franchise" && (
                    <div className="flex items-center gap-1.5 bg-white border border-slate-100 rounded-lg p-2">
                      <FolderGit2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span className="truncate">
                        <strong>{stats.total_projects}</strong> Projects
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 bg-white border border-slate-100 rounded-lg p-2">
                    <Users className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate">
                      <strong>{stats.total_members}</strong> Members
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="text-slate-500 font-medium">Completion Rate</span>
                    <span className="font-bold text-slate-800">{stats.completion_rate}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${card.progressBg} transition-all duration-700 ease-out rounded-full`}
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
