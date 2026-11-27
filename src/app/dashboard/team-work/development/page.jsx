"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Code2,
  ArrowLeft,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  GitBranch,
  Cpu,
  Layers,
  Zap,
  TrendingUp,
  User,
  Calendar,
  X,
  ChevronRight,
  RefreshCw,
  FolderGit2,
  Users,
  Briefcase,
  LayoutList,
  LayoutGrid,
  Eye
} from "lucide-react";

export default function DevelopmentTeamPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Pending");
  const [selectedDeveloper, setSelectedDeveloper] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDevelopmentData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/team-work?team=development", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setTasks(json.tasks || []);
          setStats(json.stats || null);
        }
      }
    } catch (err) {
      console.error("Error fetching development team tasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDevelopmentData();
    const timer = setInterval(() => {
      fetchDevelopmentData();
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return "Not Set";
    try {
      return new Date(dateString).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    } catch {
      return dateString;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "Completed":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "In Progress":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "Pending":
        return "bg-amber-100 text-amber-800 border-amber-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  // Extract unique developer names for the Name Filter dropdown & chips (only ACTIVE Development Team members)
  const developerOptions = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      // Only include active developers in the developer filter
      if ((t.Engineer_Is_Active || "").toLowerCase() !== "active") return;
      const name = t.Engineer_Name ? t.Engineer_Name.trim() : null;
      if (name) {
        if (!map.has(name)) {
          map.set(name, { name, total: 0, pending: 0 });
        }
        const item = map.get(name);
        item.total += 1;
        if (t.CM_Status === "Pending" || t.CM_Status === "Not Started") {
          item.pending += 1;
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tasks]);

  // If a selected developer is no longer in the active developer list, reset to All
  useEffect(() => {
    if (
      selectedDeveloper !== "All" &&
      !developerOptions.some((d) => d.name.trim().toLowerCase() === selectedDeveloper.trim().toLowerCase())
    ) {
      setSelectedDeveloper("All");
    }
  }, [developerOptions, selectedDeveloper]);

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      (t.CM_Task_Name && t.CM_Task_Name.toLowerCase().includes(term)) ||
      (t.CM_Project_Name && t.CM_Project_Name.toLowerCase().includes(term)) ||
      (t.Engineer_Name && t.Engineer_Name.toLowerCase().includes(term)) ||
      (t.CM_Milestone_Name && t.CM_Milestone_Name.toLowerCase().includes(term));

    const matchesStatus =
      statusFilter === "All"
        ? true
        : statusFilter === "Completed"
        ? t.CM_Status === "Completed"
        : statusFilter === "In Progress"
        ? t.CM_Status === "In Progress"
        : statusFilter === "Pending"
        ? t.CM_Status === "Pending" || t.CM_Status === "Not Started"
        : true;

    const matchesDeveloper =
      selectedDeveloper === "All"
        ? true
        : t.Engineer_Name && t.Engineer_Name.trim().toLowerCase() === selectedDeveloper.trim().toLowerCase();

    return matchesSearch && matchesStatus && matchesDeveloper;
  });

  // Separate pending and not started tasks for the 2-column view
  const pendingTasks = useMemo(() => {
    return filteredTasks.filter((t) => t.CM_Status === "Pending");
  }, [filteredTasks]);

  const notStartedTasks = useMemo(() => {
    return filteredTasks.filter((t) => t.CM_Status === "Not Started");
  }, [filteredTasks]);

  const renderDevTaskCard = (t) => (
    <div
      key={t.row_id || t.CM_Task_ID}
      onClick={() => setSelectedTask(t)}
      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-blue-300 transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div>
        {/* Top line: Task ID, Stage, Type & Status */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
              {t.CM_Task_ID}
            </span>
            {t.CM_Task_Type === 'Issues' ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                ⚠️ Issue
              </span>
            ) : (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                💻 Development
              </span>
            )}
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadge(
              t.CM_Status
            )}`}
          >
            {t.CM_Status}
          </span>
        </div>

        {/* Task Name */}
        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors mb-2 leading-snug">
          {t.CM_Task_Name}
        </h3>

        {/* Project & Milestone */}
        <div className="space-y-1 text-xs text-slate-600 mb-3 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1.5 truncate">
            <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="font-semibold text-slate-800 truncate">
              {t.CM_Project_Name}
            </span>
            {t.CM_Project_Code && (
              <span className="text-slate-400 text-[10px]">({t.CM_Project_Code})</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 truncate text-[11px] text-slate-500">
            <Layers className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="truncate">Milestone: {t.CM_Milestone_Name}</span>
          </div>
        </div>
      </div>

      {/* Footer: Assigned Member & Dates */}
      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div 
          onClick={(e) => {
            if (t.Engineer_Name) {
              e.stopPropagation();
              setSelectedDeveloper(t.Engineer_Name);
            }
          }}
          title="Click to filter tasks by this developer"
          className="flex items-center gap-1.5 font-medium text-slate-700 hover:text-blue-700 cursor-pointer"
        >
          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center">
            {t.Engineer_Name ? t.Engineer_Name.charAt(0) : "U"}
          </div>
          <span>{t.Engineer_Name || "Unassigned"}</span>
        </div>

        <div className="text-[11px] text-slate-400 flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          <span>Due: {formatDate(t.CM_Due_Date)}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div suppressHydrationWarning className="flex-1 p-4 sm:p-6 space-y-6 max-w-7xl mx-auto bg-white min-h-screen">
      {/* Top Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
        <div>
          <Link
            href="/dashboard?tab=team-work"
            className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors mb-2"
          >
            <ArrowLeft size={16} />
            <span>Back to Team Work Dashboard</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center shadow-xs">
              <Code2 size={20} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                Development Team Work
              </h1>
              <p className="text-xs sm:text-sm text-gray-500">
                Live task assignments, software features, API integrations & bug tracking
              </p>
            </div>
          </div>
        </div>

        <button
          suppressHydrationWarning
          onClick={() => fetchDevelopmentData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-sm transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Syncing..." : "Sync Live Tasks"}</span>
        </button>
      </div>

      {/* Top Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Development Tasks
            </span>
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            {loading ? "..." : stats?.total_tasks || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">Software & application modules</p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Completed Tasks
            </span>
            <span className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">
            {loading ? "..." : stats?.completed_tasks || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {stats?.completion_rate || 0}% overall completion
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              In Progress
            </span>
            <span className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-600">
            {loading ? "..." : stats?.in_progress_tasks || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {stats?.pending_tasks || 0} pending / not started
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Active Projects
            </span>
            <span className="p-2 rounded-lg bg-purple-50 text-purple-600">
              <FolderGit2 className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            {loading ? "..." : stats?.total_projects || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {stats?.total_members || 0} active developers
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div suppressHydrationWarning className="bg-slate-50/70 p-3 sm:p-4 rounded-xl border border-slate-200/70 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        {/* Left: Search input */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            suppressHydrationWarning
            type="text"
            placeholder="Search by task name, project, developer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-xs"
          />
          {searchTerm && (
            <button
              suppressHydrationWarning
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Center: Filter by Name (Developer) */}
        <div suppressHydrationWarning className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 shadow-xs flex-shrink-0">
          <User className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
          <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wider hidden sm:inline">Developer:</span>
          <select
            suppressHydrationWarning
            value={selectedDeveloper}
            onChange={(e) => setSelectedDeveloper(e.target.value)}
            className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer pr-1 text-xs"
          >
            <option value="All">
              All Developers ({statusFilter === "Pending" ? `${stats?.pending_tasks || 0} pending` : statusFilter === "In Progress" ? `${stats?.in_progress_tasks || 0} active` : statusFilter === "Completed" ? `${stats?.completed_tasks || 0} completed` : `${tasks.length} tasks`})
            </option>
            {developerOptions.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({statusFilter === "Pending" ? `${d.pending} pending` : `${d.total} tasks`})
              </option>
            ))}
          </select>
        </div>

        {/* Right: Status Filters & View Toggle */}
        <div suppressHydrationWarning className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 flex-shrink-0">
          <div suppressHydrationWarning className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-xs">
            {["All", "In Progress", "Completed", "Pending"].map((status) => (
              <button
                suppressHydrationWarning
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 rounded-md text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  statusFilter === status
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* List vs Grid View Toggle */}
          <div suppressHydrationWarning className="flex items-center gap-1 bg-slate-200/80 p-1 rounded-lg border border-slate-200">
            <button
              suppressHydrationWarning
              onClick={() => setViewMode("list")}
              title="List View"
              className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "list"
                  ? "bg-white text-blue-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>List</span>
            </button>
            <button
              suppressHydrationWarning
              onClick={() => setViewMode("grid")}
              title="Grid View"
              className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white text-blue-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clickable Developer Name Chips for One-Click Filtering */}
      {developerOptions.length > 0 && (
        <div className="bg-slate-50/60 p-2.5 sm:p-3 rounded-xl border border-slate-200/60 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px] text-slate-600">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Filter by Developer:</span>
            </span>
            {selectedDeveloper !== "All" && (
              <button
                onClick={() => setSelectedDeveloper("All")}
                className="text-blue-600 hover:text-blue-800 text-xs font-bold hover:underline cursor-pointer"
              >
                Clear Name Filter
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setSelectedDeveloper("All")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                selectedDeveloper === "All"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              <span>All Developers</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                selectedDeveloper === "All" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
              }`}>
                {statusFilter === "Pending" ? stats?.pending_tasks || 0 : statusFilter === "In Progress" ? stats?.in_progress_tasks || 0 : statusFilter === "Completed" ? stats?.completed_tasks || 0 : tasks.length}
              </span>
            </button>
            {developerOptions.map((d) => {
              const isSelected = selectedDeveloper.trim().toLowerCase() === d.name.trim().toLowerCase();
              return (
                <button
                  key={d.name}
                  onClick={() => setSelectedDeveloper(isSelected ? "All" : d.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-xs ring-2 ring-blue-300"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-blue-50 hover:border-blue-300"
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center ${
                    isSelected ? "bg-white text-blue-700" : "bg-blue-100 text-blue-700"
                  }`}>
                    {d.name.charAt(0)}
                  </div>
                  <span>{d.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                    {statusFilter === "Pending" ? d.pending : d.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tasks List */}
      <div className="space-y-3">
        {loading ? (
          <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl">
            <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">Loading development tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16 bg-white border border-dashed border-slate-300 rounded-2xl">
            <Code2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">No development tasks found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchTerm || statusFilter !== "All"
                ? "Try adjusting your search query or status filter."
                : "Tasks assigned to the Development Team in any project will automatically sync here."}
            </p>
          </div>
        ) : viewMode === "list" ? (
          /* Table / List View */
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white border-b border-slate-200 text-[#A64D20] text-xs font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-4">Task</th>
                    <th className="py-3.5 px-4">Project & Milestone</th>
                    <th className="py-3.5 px-4">Developer</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Due Date</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTasks.map((t) => (
                    <tr
                      key={t.CM_Task_ID}
                      onClick={() => setSelectedTask(t)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      {/* Task ID & Name */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1 max-w-xs sm:max-w-sm md:max-w-md">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 inline-block flex-shrink-0">
                              {t.CM_Task_ID}
                            </span>
                            {t.CM_Task_Type === 'Issues' ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                ⚠️ Issue
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                💻 Development
                              </span>
                            )}
                          </div>
                          <span className="font-bold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug">
                            {t.CM_Task_Name}
                          </span>
                        </div>
                      </td>

                      {/* Project & Milestone */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-0.5 max-w-[200px]">
                          <span className="font-bold text-slate-800 truncate flex items-center gap-1">
                            <Briefcase className="w-3 h-3 text-slate-400 flex-shrink-0" />
                            <span>{t.CM_Project_Name}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 truncate">
                            {t.CM_Milestone_Name || "—"}
                          </span>
                        </div>
                      </td>

                      {/* Developer */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div 
    onClick={(e) => {
      if (t.Engineer_Name) {
        e.stopPropagation();
        setSelectedDeveloper(t.Engineer_Name);
      }
    }}
    title="Click to filter by this developer"
    className="flex items-center gap-2 hover:text-blue-700 cursor-pointer"
  >
    <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-[10px] flex items-center justify-center flex-shrink-0">
      {t.Engineer_Name ? t.Engineer_Name.charAt(0) : "U"}
    </div>
    <span className="font-semibold text-slate-800 hover:underline">
      {t.Engineer_Name || "Unassigned"}
    </span>
  </div>
                      </td>

                      {/* Due Date */}
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                        <span className="flex items-center gap-1.5 font-medium">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{formatDate(t.CM_Due_Date)}</span>
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-block ${getStatusBadge(
                            t.CM_Status
                          )}`}
                        >
                          {t.CM_Status}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTask(t);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : statusFilter === "Pending" ? (
          /* 2 Separate Columns: Pending & Not Yet Started */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Column 1: Pending */}
            <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-4 ring-amber-100"></span>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                    Pending Tasks
                  </h2>
                  <span className="bg-amber-100 text-amber-800 text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-amber-200">
                    {pendingTasks.length}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">In-flight / pending</span>
              </div>

              {pendingTasks.length === 0 ? (
                <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-xl">
                  <Clock className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-500">No pending tasks</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Tasks with pending updates appear here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingTasks.map((t) => renderDevTaskCard(t))}
                </div>
              )}
            </div>

            {/* Column 2: Not Yet Started */}
            <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 ring-4 ring-slate-100"></span>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                    Not Yet Started
                  </h2>
                  <span className="bg-slate-200 text-slate-800 text-[11px] font-extrabold px-2 py-0.5 rounded-full border border-slate-300">
                    {notStartedTasks.length}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">Assigned but not started</span>
              </div>

              {notStartedTasks.length === 0 ? (
                <div className="text-center py-10 bg-white border border-dashed border-slate-200 rounded-xl">
                  <AlertCircle className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                  <p className="text-xs font-semibold text-slate-500">No tasks waiting to start</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">New task assignments appear here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {notStartedTasks.map((t) => renderDevTaskCard(t))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Grid View for other filters */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTasks.map((t) => renderDevTaskCard(t))}
          </div>
        )}
      </div>

      {/* Task Details Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-5 py-4 bg-blue-600 text-white">
              <div className="flex items-center gap-2">
                <Code2 className="w-5 h-5" />
                <span className="font-bold text-sm tracking-wide">
                  Task Details • {selectedTask.CM_Task_ID}
                </span>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="text-white hover:text-blue-200 transition-colors text-lg"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
              <div>
                <h4 className="text-base font-bold text-slate-900 leading-snug">
                  {selectedTask.CM_Task_Name}
                </h4>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getStatusBadge(
                      selectedTask.CM_Status
                    )}`}
                  >
                    Status: {selectedTask.CM_Status}
                  </span>
                </div>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/70 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Project:</span>
                  <span className="font-bold text-slate-900">{selectedTask.CM_Project_Name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Milestone:</span>
                  <span className="font-semibold text-slate-800">{selectedTask.CM_Milestone_Name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Developer:</span>
                  <span className="font-bold text-blue-700">
                    {selectedTask.Engineer_Name} ({selectedTask.CM_Role_Description})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Assign Date:</span>
                  <span>{formatDate(selectedTask.CM_Assign_Date)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Due Date:</span>
                  <span className="font-semibold text-slate-900">{formatDate(selectedTask.CM_Due_Date)}</span>
                </div>
                {selectedTask.CM_Work_Hours && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Logged Work Hours:</span>
                    <span className="font-bold text-slate-800">{selectedTask.CM_Work_Hours} hrs</span>
                  </div>
                )}
              </div>

              {selectedTask.CM_Remarks && (
                <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                  <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block mb-1">
                    Latest Remarks / Update
                  </span>
                  <p className="text-xs text-slate-800 italic">"{selectedTask.CM_Remarks}"</p>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setSelectedTask(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
