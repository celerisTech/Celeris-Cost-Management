"use client";

import { useEffect, useState, useMemo } from "react";
import toast from "react-hot-toast";
import LoadingState from "@/app/components/LoadingState";
import {
  Users,
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock,
  PauseCircle,
  AlertTriangle,
  Search,
  ArrowLeft,
  ChevronRight,
  Calendar,
  RefreshCw,
  History,
  X,
  FileText,
  UserCheck,
  Loader2,
} from "lucide-react";

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");

const formatDate = (dateVal) => {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const STATUS_BADGE = {
  completed: {
    label: "Completed",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  in_progress: {
    label: "In Progress",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  delayed: {
    label: "Delayed",
    cls: "bg-rose-50 text-rose-700 border-rose-200",
  },
  pending: {
    label: "Pending (Not Started)",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

const getHistoryStatusClass = (status) => {
  const s = (status || "").trim();
  if (s === "Completed") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (s === "In Progress") return "bg-blue-50 text-blue-700 border-blue-200";
  if (s === "Delayed") return "bg-rose-50 text-rose-700 border-rose-200";
  if (s === "On Hold") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default function EngineerReportPage() {
  const [loading, setLoading] = useState(true);
  const [engineers, setEngineers] = useState([]);

  // Filters on main view
  const [engineerSearch, setEngineerSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active"); // active | inactive
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Selected Engineer Drilldown
  const [selectedEngineer, setSelectedEngineer] = useState(null);
  const [activeTab, setActiveTab] = useState("all"); // all | completed | in_progress | pending | delayed
  const [taskSearch, setTaskSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Task History Modal
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskHistory, setTaskHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchEngineers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const queryStr = params.toString();
      const res = await fetch(
        `/api/dashboard/engineer-report${queryStr ? `?${queryStr}` : ""}`,
        { headers: { "Cache-Control": "no-cache" } }
      );
      const data = await res.json();
      if (data.success) {
        const list = data.data || [];
        setEngineers(list);
        if (selectedEngineer) {
          const updated = list.find(
            (e) => e.engineerId === selectedEngineer.engineerId
          );
          setSelectedEngineer(updated || null);
        }
      } else {
        toast.error(data.error || "Failed to load engineer report");
      }
    } catch (err) {
      console.error("Error loading engineer report:", err);
      toast.error("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEngineers();
  }, [fromDate, toDate]);

  const handleSelectEngineer = (eng) => {
    setSelectedEngineer(eng);
    setActiveTab("all");
    setTaskSearch("");
    setProjectFilter("All");
  };

  const handleOpenTaskHistory = async (task) => {
    setSelectedTask(task);
    setTaskHistory([]);
    setHistoryLoading(true);
    try {
      const res = await fetch(
        `/api/task-updates?taskId=${encodeURIComponent(task.taskId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      setTaskHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load task history:", err);
      toast.error("Unable to fetch task history");
    } finally {
      setHistoryLoading(false);
    }
  };

  const activeCount = useMemo(
    () => engineers.filter((e) => e.isActive !== false).length,
    [engineers]
  );
  const inactiveCount = useMemo(
    () => engineers.filter((e) => e.isActive === false).length,
    [engineers]
  );

  const statusScopedEngineers = useMemo(() => {
    return engineers.filter((e) =>
      statusFilter === "active" ? e.isActive !== false : e.isActive === false
    );
  }, [engineers, statusFilter]);

  const summary = useMemo(() => {
    const projectSet = new Set();
    let totalTasks = 0;
    let totalCompleted = 0;
    let totalInProgress = 0;
    let totalPending = 0;
    let totalDelayed = 0;

    statusScopedEngineers.forEach((e) => {
      totalTasks += e.totalTasks || 0;
      totalCompleted += e.completedTasks || 0;
      totalInProgress += e.inProgressTasks || 0;
      totalPending += e.pendingTasks || 0;
      totalDelayed += e.delayedTasks || 0;
      (e.tasks || []).forEach((t) => {
        if (t.projectId) projectSet.add(String(t.projectId));
      });
    });

    return {
      totalEngineers: statusScopedEngineers.length,
      totalProjects: projectSet.size,
      totalTasks,
      totalCompleted,
      totalInProgress,
      totalPending,
      totalDelayed,
    };
  }, [statusScopedEngineers]);

  const filteredEngineers = useMemo(() => {
    const q = engineerSearch.trim().toLowerCase();
    if (!q) return statusScopedEngineers;
    return statusScopedEngineers.filter(
      (e) =>
        e.engineerName.toLowerCase().includes(q) ||
        (e.roleName || "").toLowerCase().includes(q)
    );
  }, [statusScopedEngineers, engineerSearch]);

  const availableProjects = useMemo(() => {
    if (!selectedEngineer) return [];
    return [
      ...new Set(
        (selectedEngineer.tasks || []).map((t) => t.projectName).filter(Boolean)
      ),
    ];
  }, [selectedEngineer]);

  const filteredTasks = useMemo(() => {
    if (!selectedEngineer) return [];
    const q = taskSearch.trim().toLowerCase();
    return (selectedEngineer.tasks || []).filter((t) => {
      const matchTab = activeTab === "all" || t.category === activeTab;
      const matchProject =
        projectFilter === "All" || t.projectName === projectFilter;
      const matchSearch =
        !q ||
        t.taskName.toLowerCase().includes(q) ||
        t.projectName.toLowerCase().includes(q);
      return matchTab && matchProject && matchSearch;
    });
  }, [selectedEngineer, activeTab, projectFilter, taskSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, taskSearch, projectFilter, selectedEngineer]);

  const totalPages = Math.ceil(filteredTasks.length / pageSize) || 1;
  const paginatedTasks = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTasks.slice(start, start + pageSize);
  }, [filteredTasks, currentPage, pageSize]);

  return (
    <div
      className={`flex flex-col text-[#0f2847] ${selectedEngineer ? "h-[100dvh] overflow-hidden" : "min-h-screen"}`}
      style={{
        background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
      }}
    >
      {/* Sticky Top Header (matching Product Reports) */}
      <header
        className="border-b border-slate-200/70 sticky top-0 z-30 shadow-xs"
        style={{
          background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
        }}
      >
        <div className="px-3 sm:px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedEngineer ? (
              <button
                type="button"
                onClick={() => setSelectedEngineer(null)}
                className="p-2 rounded-full bg-white hover:text-[#A64D20] text-slate-700 border border-slate-200 transition-colors shrink-0 cursor-pointer"
                title="Back to all engineers"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="p-2 rounded-full bg-[#A64D20] text-white shadow-sm shrink-0">
                <UserCheck className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
            )}

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {selectedEngineer
                  ? selectedEngineer.engineerName
                  : "Engineer Task Reports"}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {selectedEngineer
                  ? `${selectedEngineer.roleName} • ${selectedEngineer.projectCount} Projects • Click any task to view history`
                  : "Engineer-wise projects, task progress, pending & delay analytics"}
              </p>
            </div>
          </div>

          {/* Search + Date Range + Refresh */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full lg:w-auto">
            {!selectedEngineer && (
              <div className="relative flex-1 sm:w-56">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search engineers..."
                  value={engineerSearch}
                  onChange={(e) => setEngineerSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 border border-slate-200 rounded-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all w-full"
                />
              </div>
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <div className="flex items-center justify-between sm:justify-start bg-slate-100 px-2 py-1.5 rounded-xs border border-slate-200 gap-1 sm:gap-1.5 flex-1 sm:flex-initial min-w-0">
                <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0 hidden xl:block" />
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer min-w-0 flex-1 sm:flex-initial"
                  title="Start Date"
                />
                <span className="text-slate-400 text-[11px] font-medium shrink-0">
                  to
                </span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer min-w-0 flex-1 sm:flex-initial"
                  title="End Date"
                />
                {(fromDate || toDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFromDate("");
                      setToDate("");
                    }}
                    className="text-[10px] text-rose-600 font-bold hover:bg-rose-100 px-1 py-0.5 rounded transition-colors shrink-0 cursor-pointer"
                  >
                    CLEAR
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={fetchEngineers}
                className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-full border border-slate-200 transition-colors shadow-2xs shrink-0 cursor-pointer"
                title="Refresh Data"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 max-w-full mx-auto w-full ${selectedEngineer ? "min-h-0 flex flex-col overflow-hidden p-2 sm:p-3 pb-2" : "p-3 lg:p-4"}`}>
        {!selectedEngineer ? (
          /* ============================================================== */
          /* VIEW 1: KPI SUMMARY + ENGINEERS GRID                           */
          /* ============================================================== */
          <div className="space-y-4">
            {/* 6 KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 lg:gap-3">
              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    Engineers
                  </p>
                  <div className="p-1 bg-blue-50 text-blue-600 rounded-md shrink-0">
                    <Users className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-slate-900">
                  {fmt(summary.totalEngineers)}
                </p>
              </div>

              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    Projects
                  </p>
                  <div className="p-1 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                    <FolderKanban className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-indigo-700">
                  {fmt(summary.totalProjects)}
                </p>
              </div>

              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    Total Tasks
                  </p>
                  <div className="p-1 bg-slate-100 text-slate-700 rounded-md shrink-0">
                    <ListChecks className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-slate-900">
                  {fmt(summary.totalTasks)}
                </p>
              </div>

              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    Completed
                  </p>
                  <div className="p-1 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-emerald-600">
                  {fmt(summary.totalCompleted)}
                </p>
              </div>

              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    In Progress
                  </p>
                  <div className="p-1 bg-blue-50 text-blue-600 rounded-md shrink-0">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-blue-700">
                  {fmt(summary.totalInProgress)}
                </p>
              </div>

              <div className="bg-white p-2.5 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[9.5px] font-bold text-slate-500 uppercase tracking-tight">
                    Delayed
                  </p>
                  <div className="p-1 bg-rose-50 text-rose-600 rounded-md shrink-0">
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-base sm:text-lg lg:text-xl font-black text-rose-600">
                  {fmt(summary.totalDelayed)}
                </p>
              </div>
            </div>

            {/* Engineers Grid */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider">
                  {statusFilter === "active" ? "Active Engineers" : "Inactive Engineers"} ({filteredEngineers.length})
                </h2>

                {/* Active / Inactive Tabs */}
                <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xs border border-slate-200 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("active")}
                    className={`px-3 py-1.5 rounded-xs text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      statusFilter === "active"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>Active</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        statusFilter === "active"
                          ? "bg-white/20 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {activeCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatusFilter("inactive")}
                    className={`px-3 py-1.5 rounded-xs text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      statusFilter === "inactive"
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <span>Inactive</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        statusFilter === "inactive"
                          ? "bg-white/20 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {inactiveCount}
                    </span>
                  </button>
                </div>
              </div>

              {loading ? (
                <LoadingState
                  fullscreen={false}
                  message="Loading Engineer Analytics..."
                  subtext="Fetching counts from live database"
                />
              ) : filteredEngineers.length === 0 ? (
                <div className="bg-white rounded-xs border border-dashed border-slate-300 p-10 text-center">
                  <Users className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">
                    No engineers found
                  </p>
                  <p className="text-xs text-slate-400">
                    Try adjusting your search or date filter
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4">
                  {filteredEngineers.map((eng) => (
                    <div
                      key={eng.engineerId}
                      onClick={() => handleSelectEngineer(eng)}
                      className="group bg-white rounded-xs border border-slate-200 p-3.5 sm:p-4 shadow-2xs hover:shadow-md hover:border-[#A64D20]/60 transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 pb-2.5">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm sm:text-base font-bold text-[#0f2847] group-hover:text-[#A64D20] transition-colors truncate">
                              {eng.engineerName}
                            </h3>
                            <p className="text-[11px] text-slate-500 truncate">
                              {eng.roleName}
                            </p>
                          </div>
                          <div className="w-7 h-7 rounded-full bg-slate-50 group-hover:bg-[#A64D20]/10 flex items-center justify-center text-slate-400 group-hover:text-[#A64D20] transition-all shrink-0">
                            <ChevronRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </div>

                        {/* 6 Counters Grid */}
                        <div className="grid grid-cols-3 gap-1.5 pt-3 border-t border-slate-100">
                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-indigo-50/50 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Projects
                            </p>
                            <p className="text-xs sm:text-sm font-black text-indigo-700 mt-0.5">
                              {fmt(eng.projectCount)}
                            </p>
                          </div>

                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-slate-100 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Tasks
                            </p>
                            <p className="text-xs sm:text-sm font-black text-slate-800 mt-0.5">
                              {fmt(eng.totalTasks)}
                            </p>
                          </div>

                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-emerald-50/50 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Completed
                            </p>
                            <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">
                              {fmt(eng.completedTasks)}
                            </p>
                          </div>

                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-blue-50/50 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Progress
                            </p>
                            <p className="text-xs sm:text-sm font-black text-blue-700 mt-0.5">
                              {fmt(eng.inProgressTasks)}
                            </p>
                          </div>

                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-slate-100 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Pending
                            </p>
                            <p className="text-xs sm:text-sm font-black text-slate-700 mt-0.5">
                              {fmt(eng.pendingTasks)}
                            </p>
                          </div>

                          <div className="text-center p-1.5 rounded-lg bg-slate-50 group-hover:bg-rose-50/50 transition-colors">
                            <p className="text-[9px] font-bold text-slate-500 uppercase truncate">
                              Delayed
                            </p>
                            <p className="text-xs sm:text-sm font-black text-rose-600 mt-0.5">
                              {fmt(eng.delayedTasks)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* VIEW 2: SELECTED ENGINEER DRILL-DOWN (5 TABS + TASK TABLE)     */
          /* ============================================================== */
          <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
            {/* Tabs + Filter Header */}
            <div className="bg-white rounded-xs border border-slate-200 p-2.5 sm:p-3 shadow-2xs shrink-0">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                {/* 5 Status Tabs */}
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 w-full xl:w-auto">
                  {[
                    {
                      key: "all",
                      label: "Total Task",
                      count: selectedEngineer.totalTasks,
                      icon: ListChecks,
                      active: "bg-indigo-600 text-white shadow-xs",
                    },
                    {
                      key: "completed",
                      label: "Completed Task",
                      count: selectedEngineer.completedTasks,
                      icon: CheckCircle2,
                      active: "bg-emerald-600 text-white shadow-xs",
                    },
                    {
                      key: "in_progress",
                      label: "Progress Task",
                      count: selectedEngineer.inProgressTasks,
                      icon: Clock,
                      active: "bg-blue-600 text-white shadow-xs",
                    },
                    {
                      key: "pending",
                      label: "Pending (Not Started)",
                      count: selectedEngineer.pendingTasks,
                      icon: PauseCircle,
                      active: "bg-slate-700 text-white shadow-xs",
                    },
                    {
                      key: "delayed",
                      label: "Delay Task",
                      count: selectedEngineer.delayedTasks,
                      icon: AlertTriangle,
                      active: "bg-rose-600 text-white shadow-xs",
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap cursor-pointer ${
                          isActive
                            ? tab.active
                            : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Sub-filters */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full xl:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search project or task..."
                      value={taskSearch}
                      onChange={(e) => setTaskSearch(e.target.value)}
                      className="pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-full"
                    />
                  </div>

                  {availableProjects.length > 0 && (
                    <select
                      value={projectFilter}
                      onChange={(e) => setProjectFilter(e.target.value)}
                      className="px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xs outline-none cursor-pointer w-full sm:w-auto sm:max-w-[190px] truncate shrink-0"
                    >
                      <option value="All">All Projects</option>
                      {availableProjects.map((proj) => (
                        <option key={proj} value={proj}>
                          {proj}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* Tasks List Container */}
            <div className="flex-1 min-h-0 bg-white rounded-xs border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
              {filteredTasks.length === 0 ? (
                <div className="p-8 sm:p-12 text-center">
                  <ListChecks className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">
                    No tasks found
                  </p>
                  <p className="text-xs text-slate-400">
                    No tasks match this status or filter for{" "}
                    {selectedEngineer.engineerName}.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards View (< md) */}
                  <div className="md:hidden flex-1 overflow-auto divide-y divide-slate-100">
                    {paginatedTasks.map((task, idx) => {
                      const badge =
                        STATUS_BADGE[task.category] || STATUS_BADGE.pending;
                      const itemIndex = (currentPage - 1) * pageSize + idx + 1;
                      return (
                        <div
                          key={task.taskId}
                          onClick={() => handleOpenTaskHistory(task)}
                          className="p-3.5 hover:bg-[#fff7fa]/80 transition-colors cursor-pointer space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded px-1.5 py-0.5">
                                  #{itemIndex}
                                </span>
                                <p className="font-bold text-slate-900 text-sm truncate">
                                  {task.taskName}
                                </p>
                              </div>
                              <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
                                {task.projectName}
                              </p>
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 whitespace-nowrap ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2 rounded-lg">
                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">
                                Start Date
                              </p>
                              <p className="font-semibold text-slate-700 mt-0.5">
                                {formatDate(task.startDate)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">
                                End Date
                              </p>
                              <p className="font-semibold text-slate-700 mt-0.5">
                                {formatDate(task.endDate)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table View (>= md) */}
                  <div className="hidden md:block flex-1 overflow-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
                        <tr>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center w-10">S.No</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Project Name</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Task Name</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Start Date</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">End Date</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Status</th>
                          <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">
                            History
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white">
                        {paginatedTasks.map((task, idx) => {
                          const badge =
                            STATUS_BADGE[task.category] || STATUS_BADGE.pending;
                          const itemIndex = (currentPage - 1) * pageSize + idx + 1;
                          return (
                            <tr
                              key={task.taskId}
                              onClick={() => handleOpenTaskHistory(task)}
                              className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                            >
                              <td className="px-2 py-1.5 text-[11px] font-mono text-slate-400 border border-slate-300 text-center">
                                {itemIndex}
                              </td>
                              <td className="px-2 py-1.5 text-[11px] font-bold text-slate-800 border border-slate-300 uppercase">
                                {task.projectName}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-300">
                                <p className="text-[11px] font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors">
                                  {task.taskName}
                                </p>
                                {task.milestoneName && (
                                  <p className="text-[10px] text-slate-500">
                                    {task.milestoneName}
                                  </p>
                                )}
                              </td>
                              <td className="px-2 py-1.5 text-[11px] text-slate-700 border border-slate-300 whitespace-nowrap">
                                {formatDate(task.startDate)}
                              </td>
                              <td className="px-2 py-1.5 text-[11px] text-slate-700 border border-slate-300 whitespace-nowrap">
                                {formatDate(task.endDate)}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-300 text-center whitespace-nowrap">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                              <td className="px-2 py-1.5 border border-slate-300 text-center">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#A64D20]">
                                  <History className="h-3 w-3" />
                                  View
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Footer */}
                  {filteredTasks.length > 0 && (
                    <div className="flex-shrink-0 bg-slate-50 border-t border-slate-200 px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-center sm:text-left flex-wrap">
                        <div className="text-[11px] text-slate-600">
                          Showing{" "}
                          <span className="font-bold text-slate-800">
                            {paginatedTasks.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}
                          </span>{" "}
                          to{" "}
                          <span className="font-bold text-slate-800">
                            {Math.min(currentPage * pageSize, filteredTasks.length)}
                          </span>{" "}
                          of{" "}
                          <span className="font-bold text-slate-800">
                            {filteredTasks.length}
                          </span>{" "}
                          records
                        </div>
                        <select
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                          className="text-[11px] border border-slate-300 rounded px-2 py-0.5 bg-white outline-none focus:border-[#A64D20] font-medium text-slate-700 cursor-pointer"
                        >
                          <option value={10}>10 per page</option>
                          <option value={20}>20 per page</option>
                          <option value={50}>50 per page</option>
                          <option value={100}>100 per page</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Prev
                        </button>
                        <span className="text-slate-700 text-[11px] font-bold px-2">
                          Page {currentPage} of {totalPages || 1}
                        </span>
                        <button
                          type="button"
                          disabled={currentPage * pageSize >= filteredTasks.length}
                          onClick={() => setCurrentPage((p) => p + 1)}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Task History Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
          <div className="bg-white rounded-xs shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <History className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="truncate">Task History</span>
                </h3>
                <p className="text-xs font-semibold text-slate-700 mt-0.5 truncate">
                  {selectedTask.taskName} • {selectedTask.projectName}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                  <span>Start: {formatDate(selectedTask.startDate)}</span>
                  <span>End: {formatDate(selectedTask.endDate)}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      (STATUS_BADGE[selectedTask.category] || STATUS_BADGE.pending)
                        .cls
                    }`}
                  >
                    {
                      (STATUS_BADGE[selectedTask.category] || STATUS_BADGE.pending)
                        .label
                    }
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="p-1.5 rounded-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              {historyLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600 mr-2" />
                  <span className="text-xs font-bold text-slate-600">
                    Loading Task History...
                  </span>
                </div>
              ) : taskHistory.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs">
                  <FileText className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                  No task update history recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {taskHistory.map((item, idx) => (
                    <div
                      key={item.CM_Update_ID || idx}
                      className="p-3.5 rounded-xs border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-400">
                            #{taskHistory.length - idx}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {formatDate(item.CM_Update_Date)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getHistoryStatusClass(
                              item.CM_Status
                            )}`}
                          >
                            {item.CM_Status || "Pending"}
                          </span>
                        </div>
                        {item.CM_Work_Hours != null && (
                          <span className="text-[11px] font-bold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                            {item.CM_Work_Hours} hrs
                          </span>
                        )}
                      </div>

                      {item.CM_Remarks && (
                        <p className="text-xs text-slate-700 whitespace-pre-wrap">
                          {item.CM_Remarks}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                        <span>
                          Updated by:{" "}
                          <strong className="text-slate-700">
                            {item.Uploaded_By_Name ||
                              item.Engineer_Name ||
                              selectedEngineer?.engineerName}
                          </strong>
                        </span>
                        {item.CM_Image_URL && (
                          <a
                            href={item.CM_Image_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline font-bold"
                          >
                            View Attachment
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
