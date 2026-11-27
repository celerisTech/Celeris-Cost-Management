"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Headphones,
  ArrowLeft,
  Search,
  CheckCircle2,
  Clock,
  Layers,
  User,
  Calendar,
  X,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  FolderGit2,
  Users,
  Briefcase,
  LayoutList,
  LayoutGrid,
  Eye,
  AlertTriangle
} from "lucide-react";

export default function CustomerIssuesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedMember, setSelectedMember] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchIssuesData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/team-work?team=customer-issues", {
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
      console.error("Error fetching customer issues tasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchIssuesData();
    const timer = setInterval(() => {
      fetchIssuesData();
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
      case "Not Started":
        return "bg-slate-100 text-slate-700 border-slate-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  // Extract unique member names for filtering (only active members)
  const memberOptions = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      // Only include active members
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

  useEffect(() => {
    if (
      selectedMember !== "All" &&
      !memberOptions.some((d) => d.name.trim().toLowerCase() === selectedMember.trim().toLowerCase())
    ) {
      setSelectedMember("All");
    }
  }, [memberOptions, selectedMember]);

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      (t.CM_Task_Name && t.CM_Task_Name.toLowerCase().includes(term)) ||
      (t.CM_Project_Name && t.CM_Project_Name.toLowerCase().includes(term)) ||
      (t.Engineer_Name && t.Engineer_Name.toLowerCase().includes(term)) ||
      (t.CM_Milestone_Name && t.CM_Milestone_Name.toLowerCase().includes(term)) ||
      (t.CM_Task_ID && t.CM_Task_ID.toLowerCase().includes(term));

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

    const matchesMember =
      selectedMember === "All"
        ? true
        : t.Engineer_Name && t.Engineer_Name.trim().toLowerCase() === selectedMember.trim().toLowerCase();

    return matchesSearch && matchesStatus && matchesMember;
  });

  // Separate pending and not started tasks for the 2-column view
  const pendingTasks = useMemo(() => {
    return filteredTasks.filter((t) => t.CM_Status === "Pending");
  }, [filteredTasks]);

  const notStartedTasks = useMemo(() => {
    return filteredTasks.filter((t) => t.CM_Status === "Not Started");
  }, [filteredTasks]);

  const renderTaskCard = (t) => (
    <div
      key={t.row_id || t.CM_Task_ID}
      onClick={() => setSelectedTask(t)}
      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-rose-300 transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div>
        {/* Top line: Task ID, Stage, Type & Status */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
              {t.CM_Task_ID}
            </span>
            {t.CM_Task_Type === 'Issues' ? (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-0.5">
                <AlertTriangle className="w-2.5 h-2.5" />
                Issue
              </span>
            ) : (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-0.5">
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
        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-rose-700 transition-colors mb-2 leading-snug">
          {t.CM_Task_Name}
        </h3>

        {/* Project */}
        <div className="text-xs text-slate-600 mb-3 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
          <div className="flex items-center gap-1.5 truncate">
            <Briefcase className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="font-semibold text-slate-800 truncate">
              {t.CM_Project_Name || "Project"}
            </span>
            {t.CM_Project_Code && (
              <span className="text-slate-400 text-[10px]">({t.CM_Project_Code})</span>
            )}
          </div>
        </div>
      </div>

      {/* Footer: Assigned Member & Dates */}
      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div
          onClick={(e) => {
            if (t.Engineer_Name) {
              e.stopPropagation();
              setSelectedMember(t.Engineer_Name);
            }
          }}
          title="Click to filter tasks by this member"
          className="flex items-center gap-1.5 font-medium text-slate-700 hover:text-rose-700 cursor-pointer"
        >
          <div className="w-6 h-6 rounded-full bg-rose-100 text-rose-700 font-bold text-[10px] flex items-center justify-center">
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
            className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-rose-600 transition-colors mb-2"
          >
            <ArrowLeft size={16} />
            <span>Back to Team Work Dashboard</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shadow-xs">
              <Headphones size={20} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                Customer Issues & Requirements
              </h1>
              <p className="text-xs sm:text-sm text-gray-500">
                Live task assignments, customer issue tickets, and requirement resolutions
              </p>
            </div>
          </div>
        </div>

        <button
          suppressHydrationWarning
          onClick={() => fetchIssuesData(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-medium shadow-sm transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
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
              Total Tasks
            </span>
            <span className="p-2 rounded-lg bg-rose-50 text-rose-600">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            {loading ? "..." : stats?.total_tasks || 0}
          </div>
          <p className="text-xs text-slate-500 mt-1">Across all project issues</p>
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
            {stats?.total_members || 0} active members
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
            placeholder="Search by task name, project, member, ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all shadow-xs"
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

        {/* Center: Filter by Name (Member) */}
        <div suppressHydrationWarning className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 shadow-xs flex-shrink-0">
          <User className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
          <span className="font-semibold text-slate-500 text-[11px] uppercase tracking-wider hidden sm:inline">Member:</span>
          <select
            suppressHydrationWarning
            value={selectedMember}
            onChange={(e) => setSelectedMember(e.target.value)}
            className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer pr-1 text-xs"
          >
            <option value="All">All Members ({tasks.length})</option>
            {memberOptions.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} ({statusFilter === "Pending" ? `${m.pending} pending` : `${m.total} tasks`})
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
                    ? "bg-rose-600 text-white shadow-xs"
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
                  ? "bg-white text-rose-600 shadow-xs"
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
                  ? "bg-white text-rose-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clickable Member Name Chips for One-Click Filtering */}
      {memberOptions.length > 0 && (
        <div className="bg-slate-50/60 p-2.5 sm:p-3 rounded-xl border border-slate-200/60 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px] text-slate-600">
              <User className="w-3.5 h-3.5 text-rose-600" />
              <span>Filter by Member:</span>
            </span>
            {selectedMember !== "All" && (
              <button
                onClick={() => setSelectedMember("All")}
                className="text-rose-600 hover:text-rose-800 text-xs font-bold hover:underline cursor-pointer"
              >
                Clear Name Filter
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setSelectedMember("All")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedMember === "All"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              All Members <span className="text-[10px] opacity-80">({tasks.length})</span>
            </button>
            {memberOptions.map((m) => {
              const isSelected = selectedMember.trim().toLowerCase() === m.name.toLowerCase();
              return (
                <button
                  key={m.name}
                  onClick={() => setSelectedMember(isSelected ? "All" : m.name)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-rose-100 text-rose-700 text-[9px] font-bold flex items-center justify-center">
                    {m.name.charAt(0)}
                  </span>
                  <span>{m.name}</span>
                  <span
                    className={`text-[10px] px-1 py-0.2 rounded font-bold ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : m.pending > 0
                        ? "bg-amber-100 text-amber-800"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {statusFilter === "Pending" ? m.pending : m.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <RefreshCw className="w-8 h-8 animate-spin mb-3 text-rose-500" />
          <p className="text-sm font-semibold text-slate-600">Loading Customer Issues...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl p-12 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 mx-auto flex items-center justify-center mb-3">
            <CheckCircle2 size={24} />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">No issues match your filter</h3>
          <p className="text-xs text-slate-500 mb-4">
            Try resetting your search query or status filter to see all issue tasks.
          </p>
          <button
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("All");
              setSelectedMember("All");
            }}
            className="px-4 py-2 bg-rose-600 text-white rounded-lg text-xs font-bold shadow-xs hover:bg-rose-700 transition"
          >
            Reset All Filters
          </button>
        </div>
      ) : statusFilter === "Pending" ? (
        /* When Pending filter is chosen: 2-column view */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          {/* Column 1: Pending Tasks */}
          <div className="bg-amber-50/40 border border-amber-200/70 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-amber-200/60">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                <h2 className="text-sm sm:text-base font-bold text-amber-950">Pending Tasks</h2>
              </div>
              <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2 py-0.5 rounded-full border border-amber-200">
                {pendingTasks.length}
              </span>
            </div>

            {pendingTasks.length === 0 ? (
              <div className="bg-white/80 border border-dashed border-amber-200 rounded-xl p-8 text-center text-xs text-slate-400">
                No tasks currently in Pending status
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTasks.map((t) => renderTaskCard(t))}
              </div>
            )}
          </div>

          {/* Column 2: Not Yet Started */}
          <div className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                <h2 className="text-sm sm:text-base font-bold text-slate-800">Not Yet Started</h2>
              </div>
              <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2 py-0.5 rounded-full border border-slate-300">
                {notStartedTasks.length}
              </span>
            </div>

            {notStartedTasks.length === 0 ? (
              <div className="bg-white/80 border border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
                No tasks in Not Started status
              </div>
            ) : (
              <div className="space-y-3">
                {notStartedTasks.map((t) => renderTaskCard(t))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Regular List / Grid View */
        <div
          className={
            viewMode === "grid"
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
              : "space-y-3"
          }
        >
          {filteredTasks.map((t) => renderTaskCard(t))}
        </div>
      )}

      {/* Task Inspection Detail Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-100">
                  {selectedTask.CM_Task_ID}
                </span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadge(
                    selectedTask.CM_Status
                  )}`}
                >
                  {selectedTask.CM_Status}
                </span>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1 leading-snug">
                {selectedTask.CM_Task_Name}
              </h3>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Briefcase size={13} className="text-slate-400" />
                <span>{selectedTask.CM_Project_Name}</span>
                {selectedTask.CM_Project_Code && (
                  <span className="text-slate-400">({selectedTask.CM_Project_Code})</span>
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Assigned Member</span>
                <span className="font-bold text-slate-800">
                  {selectedTask.Engineer_Name || "Unassigned"}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Stage / Type</span>
                <span className="font-bold text-slate-800">
                  {selectedTask.CM_Task_Type === 'Issues' ? 'Issue' : 'Development'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Assign Date</span>
                <span className="font-semibold text-slate-700">
                  {formatDate(selectedTask.CM_Assign_Date)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Due Date</span>
                <span className="font-semibold text-slate-700">
                  {formatDate(selectedTask.CM_Due_Date)}
                </span>
              </div>
            </div>

            {selectedTask.CM_Remarks && (
              <div className="bg-rose-50/50 p-3 rounded-xl border border-rose-100 text-xs">
                <span className="font-bold text-rose-800 block mb-1">Latest Remark / Update:</span>
                <p className="text-slate-700 whitespace-pre-wrap">{selectedTask.CM_Remarks}</p>
                {selectedTask.CM_Work_Hours && (
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Recorded Hours: <strong>{selectedTask.CM_Work_Hours} hrs</strong>
                  </span>
                )}
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedTask(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
