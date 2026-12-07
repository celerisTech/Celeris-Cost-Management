"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Wrench,
  ArrowLeft,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  User,
  Calendar,
  Building,
  Phone,
  Layers,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  X,
  RefreshCw,
  FolderGit2,
  Users,
  Briefcase,
  LayoutList,
  LayoutGrid,
  Eye
} from "lucide-react";

export default function ImplementationTeamPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Pending");
  const [selectedEngineer, setSelectedEngineer] = useState("All");
  const [viewMode, setViewMode] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchImplementationData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/dashboard/team-work?team=implementation", {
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
      console.error("Error fetching implementation team tasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchImplementationData();
    const timer = setInterval(() => {
      fetchImplementationData();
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

  // Extract unique engineer names for the Name Filter dropdown & chips (only ACTIVE Implementation Team members)
  const engineerOptions = useMemo(() => {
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
      selectedEngineer !== "All" &&
      !engineerOptions.some((d) => d.name.trim().toLowerCase() === selectedEngineer.trim().toLowerCase())
    ) {
      setSelectedEngineer("All");
    }
  }, [engineerOptions, selectedEngineer]);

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

    const matchesEngineer =
      selectedEngineer === "All"
        ? true
        : t.Engineer_Name && t.Engineer_Name.trim().toLowerCase() === selectedEngineer.trim().toLowerCase();

    return matchesSearch && matchesStatus && matchesEngineer;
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
      className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div>
        {/* Top line: Task ID, Stage, Type & Status */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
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
        <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors mb-2 leading-snug">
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
              setSelectedEngineer(t.Engineer_Name);
            }
          }}
          title="Click to filter tasks by this member"
          className="flex items-center gap-1.5 font-medium text-slate-700 hover:text-emerald-700 cursor-pointer"
        >
          <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px] flex items-center justify-center">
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
    <div className="flex-1 min-h-screen flex flex-col bg-slate-100/50">
      {/* Top Header & Filter Bar (Sales Lead Design) */}
      <div className="bg-white border-b border-slate-300 p-2 sm:p-2.5 shadow-2xs shrink-0 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 pl-1">
            <Link
              href="/dashboard?tab=team-work"
              className="flex items-center justify-center h-7 w-7 bg-slate-50 border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xs transition-colors shrink-0"
              title="Back to Team Work Dashboard"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-sm border border-indigo-100 shrink-0">
              <Wrench className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">Implementation Team Work</h1>
              <p className="text-[10px] text-slate-500 hidden sm:block">Live task assignments, milestone completions, and deployment status</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchImplementationData(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Sync Tasks"}</span>
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center bg-slate-50 px-2 py-1.5 rounded-xs border border-slate-300 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
            <input
              type="text"
              placeholder="Search task, project, member..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent text-[11px] text-slate-700 outline-none h-5 w-28 sm:w-44 placeholder-slate-400"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="text-slate-400 hover:text-slate-600 ml-1 shrink-0 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={selectedEngineer}
              onChange={(e) => setSelectedEngineer(e.target.value)}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[130px] truncate"
            >
              <option value="All">All Members ({tasks.length})</option>
              {engineerOptions.map((e) => (
                <option key={e.name} value={e.name}>
                  {e.name} ({statusFilter === "Pending" ? `${e.pending} pending` : `${e.total}`})
                </option>
              ))}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[105px] truncate"
            >
              {["All", "Pending", "In Progress", "Completed"].map((s) => (
                <option key={s} value={s}>{s === "All" ? "All Statuses" : s}</option>
              ))}
            </select>
          </div>

          {(searchTerm || selectedEngineer !== "All" || statusFilter !== "Pending") && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setSelectedEngineer("All");
                setStatusFilter("Pending");
              }}
              className="h-7 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[11px] font-bold rounded-xs transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Status Tabs (Like Sales Lead design) */}
      <div className="flex items-center justify-between bg-white border-b border-slate-300 overflow-x-auto scrollbar-none shrink-0 px-2 pt-1 gap-2 mb-1">
        <div className="flex items-end gap-1">
          {[
            { label: "Total Tasks", count: stats?.total_tasks ?? tasks.length, filterVal: "All" },
            { label: "Pending", count: stats?.pending_tasks ?? tasks.filter(t => t.CM_Status === "Pending" || t.CM_Status === "Not Started").length, filterVal: "Pending" },
            { label: "In Progress", count: stats?.in_progress_tasks ?? tasks.filter(t => t.CM_Status === "In Progress").length, filterVal: "In Progress" },
            { label: "Completed", count: stats?.completed_tasks ?? tasks.filter(t => t.CM_Status === "Completed").length, filterVal: "Completed" },
          ].map((tab) => (
            <button
              key={tab.filterVal}
              type="button"
              onClick={() => setStatusFilter(tab.filterVal)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.filterVal
                  ? "border-blue-600 text-[#A64D20] bg-blue-50/60"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              <span>{tab.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                statusFilter === tab.filterVal ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 pb-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`h-6 px-2 text-[11px] font-bold rounded-xs border flex items-center gap-1 cursor-pointer transition-colors ${
              viewMode === "list"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <LayoutList className="w-3 h-3" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`h-6 px-2 text-[11px] font-bold rounded-xs border flex items-center gap-1 cursor-pointer transition-colors ${
              viewMode === "grid"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid className="w-3 h-3" />
            <span>Grid</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-1 overflow-auto bg-white shadow-2xs rounded-xs min-h-0">
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-7 h-7 text-blue-600 animate-spin mx-auto mb-2" />
            <p className="text-xs font-semibold">Loading implementation tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Wrench className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No implementation tasks found</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {searchTerm || statusFilter !== "All"
                ? "Try adjusting your search query or status filter."
                : "Tasks assigned to the Implementation Team will appear here."}
            </p>
          </div>
        ) : viewMode === "list" ? (
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-10 text-center border border-slate-200">#</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[28%] border border-slate-200">Task ID & Name</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[24%] border border-slate-200">Project & Milestone</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[14%] text-center border border-slate-200">Due Date</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[14%] text-center border border-slate-200">Status</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[10%] text-center border border-slate-200">Action</th>
              </tr>
            </thead>
            <tbody className="text-[11px]">
              {Object.entries(
                filteredTasks.reduce((acc, task) => {
                  const engName = task.Engineer_Name || "Unassigned";
                  if (!acc[engName]) acc[engName] = [];
                  acc[engName].push(task);
                  return acc;
                }, {})
              ).map(([engName, engTasks]) => (
                <React.Fragment key={engName}>
                  <tr className="bg-gray-100">
                    <td colSpan="6" className="px-2 py-1.5 font-bold text-gray-800 border border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        <span className="text-sm text-blue-600">{engName}</span>
                        <span className="text-[12px] font-normal text-gray-600 bg-gray-200 px-1.5 py-0.5 rounded-sm border border-gray-300">
                          {engTasks.length} Tasks
                        </span>
                      </div>
                    </td>
                  </tr>
                  {engTasks.map((t, idx) => (
                    <tr
                      key={t.CM_Task_ID}
                      onClick={() => setSelectedTask(t)}
                      className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      <td className="px-2 py-1.5 text-center text-slate-400 font-mono border border-slate-200">{idx + 1}</td>
                      <td className="px-2 py-1.5 border border-slate-200">
                        <span className="font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors">
                          {t.CM_Task_Name}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 border border-slate-200">
                        <p className="font-semibold text-slate-800 truncate">{t.CM_Project_Name}</p>
                        <p className="text-[10px] text-slate-500 truncate">{t.CM_Milestone_Name || "—"}</p>
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-700 border border-slate-200 whitespace-nowrap">
                        {formatDate(t.CM_Due_Date)}
                      </td>
                      <td className="px-2 py-1.5 text-center border border-slate-200 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-block ${getStatusBadge(t.CM_Status)}`}>
                          {t.CM_Status}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-center border border-slate-200 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTask(t);
                          }}
                          className="px-2 py-0.5 text-[10px] font-bold text-[#A64D20] hover:bg-[#fff7fa] border border-slate-300 rounded-xs transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        ) : statusFilter === "Pending" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-2 items-start">
            <div className="bg-slate-50/70 border border-slate-200 rounded-xs p-3 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-[#A64D20] uppercase">Pending Tasks ({pendingTasks.length})</span>
              </div>
              {pendingTasks.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No pending tasks</p>
              ) : (
                pendingTasks.map((t) => renderTaskCard(t))
              )}
            </div>
            <div className="bg-slate-50/70 border border-slate-200 rounded-xs p-3 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-[#A64D20] uppercase">Not Yet Started ({notStartedTasks.length})</span>
              </div>
              {notStartedTasks.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No tasks waiting to start</p>
              ) : (
                notStartedTasks.map((t) => renderTaskCard(t))
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-2">
            {filteredTasks.map((t) => renderTaskCard(t))}
          </div>
        )}
      </div>

      {/* Task Details Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between px-5 py-4 bg-emerald-600 text-white">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5" />
                <span className="font-bold text-sm tracking-wide">
                  Task Details • {selectedTask.CM_Task_ID}
                </span>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="text-white hover:text-emerald-200 transition-colors text-lg"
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
                  <span className="text-slate-500 font-medium">Assigned Member:</span>
                  <span className="font-bold text-emerald-700">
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
                <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block mb-1">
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
