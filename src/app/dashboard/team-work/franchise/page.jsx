"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import CreateFranchiseModal from "@/app/projects/components/CreateFranchiseModal";
import {
  Building2,
  ArrowLeft,
  Search,
  CheckCircle2,
  Clock,
  User,
  Phone,
  PhoneCall,
  Briefcase,
  X,
  RefreshCw,
  FolderGit2,
  Users,
  AlertCircle,
  Calendar,
  MessageSquare,
  ChevronRight,
  Trash2
} from "lucide-react";

export default function FranchisePage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All"); // 'All', 'Pending Follow-up', 'In Progress', 'Completed'
  const [selectedMember, setSelectedMember] = useState("All");
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskStatusEdit, setTaskStatusEdit] = useState("Pending");
  const [taskCompletedDateEdit, setTaskCompletedDateEdit] = useState("");
  const [isSavingStatus, setIsSavingStatus] = useState(false);
  const [isDeletingFollowUp, setIsDeletingFollowUp] = useState(false);
  const [updateFeedbackMsg, setUpdateFeedbackMsg] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [projectsList, setProjectsList] = useState([]);

  useEffect(() => {
    if (selectedTask) {
      setTaskStatusEdit(selectedTask.CM_Status || "Pending");
      const d = selectedTask.CM_Completed_Date
        ? new Date(selectedTask.CM_Completed_Date).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0];
      setTaskCompletedDateEdit(d);
      setUpdateFeedbackMsg(null);
    }
  }, [selectedTask]);

  const handleSaveTaskStatusUpdate = async () => {
    if (!selectedTask) return;
    const assignDateStr = selectedTask.CM_Assign_Date
      ? new Date(selectedTask.CM_Assign_Date).toISOString().split("T")[0]
      : null;
    if (taskStatusEdit === "Completed" && assignDateStr && taskCompletedDateEdit && taskCompletedDateEdit < assignDateStr) {
      setUpdateFeedbackMsg({
        type: "error",
        text: `Completed date cannot be earlier than assign date (${assignDateStr})`
      });
      return;
    }

    setIsSavingStatus(true);
    setUpdateFeedbackMsg(null);
    try {
      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          franchiseTaskId: selectedTask.CM_Franchise_Task_ID,
          taskCode: selectedTask.CM_Task_Code,
          status: taskStatusEdit,
          completedDate: taskStatusEdit === "Completed" ? taskCompletedDateEdit : null,
          dueDate: selectedTask.CM_Due_Date,
          remarks: selectedTask.CM_Remarks,
          followUpNeeded: selectedTask.CM_Follow_Up_Needed,
          customerName: selectedTask.CM_Customer_Name,
          customerPhone: selectedTask.CM_Customer_Phone,
          followUpNotes: selectedTask.CM_Follow_Up_Notes,
          followUps: selectedTask.CM_Follow_Ups
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUpdateFeedbackMsg({ type: "success", text: "Task status and completed date saved successfully!" });
        setSelectedTask((prev) => prev ? ({
          ...prev,
          CM_Status: taskStatusEdit,
          CM_Completed_Date: taskStatusEdit === "Completed" ? taskCompletedDateEdit : null
        }) : null);
        fetchFranchiseTasks();
      } else {
        setUpdateFeedbackMsg({ type: "error", text: data.error || "Failed to update task status" });
      }
    } catch (err) {
      setUpdateFeedbackMsg({ type: "error", text: err.message || "Failed to update task" });
    } finally {
      setIsSavingStatus(false);
    }
  };

  const handleDeleteFollowUp = async (task, index, customerName) => {
    const nameDisplay = customerName ? `for "${customerName}"` : "";
    if (!window.confirm(`Are you sure you want to delete this follow-up contact ${nameDisplay}?`)) {
      return;
    }

    setIsDeletingFollowUp(true);
    try {
      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_followup",
          franchiseTaskId: task.CM_Franchise_Task_ID,
          taskCode: task.CM_Task_Code || task.CM_Task_ID,
          followUpIndex: index
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUpdateFeedbackMsg({ type: "success", text: "Follow-up contact deleted successfully!" });
        if (selectedTask) {
          setSelectedTask({
            ...selectedTask,
            CM_Follow_Ups: data.followUps,
            CM_Follow_Up_Needed: data.followUpNeeded,
            CM_Customer_Name: data.followUps?.[0]?.name || null,
            CM_Customer_Phone: data.followUps?.[0]?.phone || null,
            CM_Follow_Up_Notes: data.followUps?.[0]?.notes || null
          });
        }
        fetchFranchiseTasks();
      } else {
        setUpdateFeedbackMsg({ type: "error", text: data.error || "Failed to delete follow-up" });
      }
    } catch (e) {
      console.error(e);
      setUpdateFeedbackMsg({ type: "error", text: "Error deleting follow-up" });
    } finally {
      setIsDeletingFollowUp(false);
    }
  };

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((d) => setProjectsList(Array.isArray(d) ? d : []))
      .catch(console.error);
  }, []);

  const fetchFranchiseTasks = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch("/api/tasks/franchise", {
        cache: "no-store",
        headers: { "Cache-Control": "no-cache" }
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setTasks(json.tasks || []);
        }
      }
    } catch (err) {
      console.error("Error fetching franchise tasks:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFranchiseTasks();
    const interval = setInterval(() => fetchFranchiseTasks(), 30000);
    return () => clearInterval(interval);
  }, []);

  // Summary stats
  const stats = useMemo(() => {
    const total = tasks.length;
    const pendingFollowUps = tasks.filter(
      (t) => t.CM_Follow_Up_Needed === "Yes" && t.CM_Status !== "Completed"
    ).length;
    const completed = tasks.filter((t) => t.CM_Status === "Completed").length;
    const inProgress = tasks.filter((t) => t.CM_Status === "In Progress").length;
    const pending = tasks.filter((t) => t.CM_Status === "Pending" && t.CM_Follow_Up_Needed !== "Yes").length;

    return { total, pendingFollowUps, completed, inProgress, pending };
  }, [tasks]);

  // Unique member options for filter chips (only active members)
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
        if (t.CM_Status !== "Completed" || t.CM_Follow_Up_Needed === "Yes") {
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

  // Filter tasks based on search, status, and member
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const term = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !term ||
        (t.CM_Title && t.CM_Title.toLowerCase().includes(term)) ||
        (t.CM_Customer_Name && t.CM_Customer_Name.toLowerCase().includes(term)) ||
        (t.CM_Customer_Phone && t.CM_Customer_Phone.includes(term)) ||
        (t.Engineer_Name && t.Engineer_Name.toLowerCase().includes(term)) ||
        (t.CM_Project_Name && t.CM_Project_Name.toLowerCase().includes(term));

      let matchesStatus = true;
      if (statusFilter === "Pending Follow-up") {
        matchesStatus = t.CM_Follow_Up_Needed === "Yes" && t.CM_Status !== "Completed";
      } else if (statusFilter === "In Progress") {
        matchesStatus = t.CM_Status === "In Progress";
      } else if (statusFilter === "Completed") {
        matchesStatus = t.CM_Status === "Completed";
      } else if (statusFilter === "Pending") {
        matchesStatus = t.CM_Status === "Pending";
      }

      const matchesMember =
        selectedMember === "All" ||
        (t.Engineer_Name && t.Engineer_Name.trim().toLowerCase() === selectedMember.trim().toLowerCase());

      return matchesSearch && matchesStatus && matchesMember;
    });
  }, [tasks, searchTerm, statusFilter, selectedMember]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "Not Set";
    try {
      return new Date(dateStr).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    } catch {
      return dateStr;
    }
  };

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
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">Franchise Hubs &amp; Customer Follow-ups</h1>
              <p className="text-[10px] text-slate-500 hidden sm:block">Track franchise tasks, assigned staff across all teams, and customer follow-up notes</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fetchFranchiseTasks(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 h-7 px-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-[11px] font-bold rounded-xs shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync"}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-1.5 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors cursor-pointer"
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>+ Create Task</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center bg-slate-50 px-2 py-1.5 rounded-xs border border-slate-300 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, customer, mobile..."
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
              value={selectedMember}
              onChange={(e) => setSelectedMember(e.target.value)}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[130px] truncate"
            >
              <option value="All">All Staff ({tasks.length})</option>
              {memberOptions.map((mem) => (
                <option key={mem.name} value={mem.name}>
                  {mem.name} ({mem.pending} pending)
                </option>
              ))}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[125px] truncate"
            >
              {["All", "Pending Follow-up", "In Progress", "Completed"].map((st) => (
                <option key={st} value={st}>{st === "All" ? "All Statuses" : st}</option>
              ))}
            </select>
          </div>

          {(searchTerm || selectedMember !== "All" || statusFilter !== "All") && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setSelectedMember("All");
                setStatusFilter("All");
              }}
              className="h-7 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[11px] font-bold rounded-xs transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Status Tabs (Like Sales Lead design) */}
      <div className="flex items-end bg-white border-b border-slate-300 overflow-x-auto scrollbar-none shrink-0 px-2 pt-1 gap-1 mb-1">
        {[
          { label: "Total Tasks", count: stats.total, filterVal: "All" },
          { label: "Pending Follow-up", count: stats.pendingFollowUps, filterVal: "Pending Follow-up" },
          { label: "In Progress", count: stats.inProgress, filterVal: "In Progress" },
          { label: "Completed", count: stats.completed, filterVal: "Completed" },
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

      {/* Main Table Content */}
      <div className="flex-1 p-1 overflow-auto bg-white shadow-2xs rounded-xs min-h-0">
        {loading ? (
          <div className="py-16 text-center text-slate-500">
            <RefreshCw className="w-7 h-7 text-blue-600 animate-spin mx-auto mb-2" />
            <p className="text-xs font-semibold">Loading franchise tasks...</p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <Building2 className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No franchise tasks found</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {searchTerm || statusFilter !== "All"
                ? "Try adjusting your search query or status filter."
                : "Franchise tasks assigned from the Projects page will appear here."}
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[980px] text-left border-collapse">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-10 text-center border border-slate-200">#</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[24%] border border-slate-200">Code &amp; Task Title</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[20%] border border-slate-200">Project</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[22%] border border-slate-200">Customer Follow-up</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[12%] text-center border border-slate-200">Due / Completed</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[10%] text-center border border-slate-200">Status</th>
                <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[8%] text-center border border-slate-200">Action</th>
              </tr>
            </thead>
            <tbody className="text-[11px]">
              {Object.entries(
                filteredTasks.reduce((acc, task) => {
                  const memberName = task.Engineer_Name || "Unassigned";
                  if (!acc[memberName]) acc[memberName] = [];
                  acc[memberName].push(task);
                  return acc;
                }, {})
              ).map(([memberName, memberTasks]) => (
                <React.Fragment key={memberName}>
                  <tr className="bg-gray-100">
                    <td colSpan="7" className="px-2 py-1.5 font-bold text-gray-800 border border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        <span className="text-sm text-blue-600">{memberName}</span>
                        <span className="text-[12px] font-normal text-gray-600 bg-gray-200 px-1.5 py-0.5 rounded-sm border border-gray-300">
                          {memberTasks.length} Tasks
                        </span>
                      </div>
                    </td>
                  </tr>
                  {memberTasks.map((t, idx) => {
                    const hasFollowUp = t.CM_Follow_Up_Needed === "Yes";
                    const isCompleted = t.CM_Status === "Completed";
                    return (
                      <tr
                        key={t.CM_Franchise_Task_ID || t.CM_Task_Code}
                        onClick={() => setSelectedTask(t)}
                        className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                      >
                        <td className="px-2 py-1.5 text-center text-slate-400 font-mono border border-slate-200">{idx + 1}</td>
                        <td className="px-2 py-1.5 border border-slate-200">
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mr-1.5">
                            {t.CM_Task_Code}
                          </span>
                          <span className="font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors">
                            {t.CM_Title}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200">
                          <p className="font-semibold text-slate-800 truncate">{t.CM_Project_Name}</p>
                          {t.CM_Project_Code && <p className="text-[10px] text-slate-400">{t.CM_Project_Code}</p>}
                        </td>
                        <td className="px-2 py-1.5 border border-slate-200">
                          {hasFollowUp ? (
                            <div>
                              <p className="font-bold text-slate-800">{t.CM_Customer_Name || "Customer"}</p>
                              {t.CM_Customer_Phone && (
                                <a
                                  href={`tel:${t.CM_Customer_Phone}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[10px] text-blue-600 hover:underline font-mono"
                                >
                                  {t.CM_Customer_Phone}
                                </a>
                              )}
                              {t.CM_Follow_Up_Notes && (
                                <p className="text-[10px] text-slate-500 italic truncate max-w-[220px]">{t.CM_Follow_Up_Notes}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-center border border-slate-200 whitespace-nowrap">
                          {isCompleted ? (
                            <span className="text-emerald-700 font-semibold">{formatDate(t.CM_Completed_Date || t.CM_Due_Date)}</span>
                          ) : (
                            <span className="text-slate-700">{formatDate(t.CM_Due_Date)}</span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 text-center border border-slate-200 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-block ${
                              isCompleted
                                ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                : t.CM_Status === "In Progress"
                                ? "bg-blue-100 text-blue-800 border-blue-200"
                                : "bg-amber-100 text-amber-800 border-amber-200"
                            }`}
                          >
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
                            className="px-2 py-0.5 text-[10px] font-bold text-[#A64D20] hover:bg-[#fff7fa] border border-slate-300 rounded-xs transition-colors cursor-pointer"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Task Details Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-amber-100">Franchise Task Details</span>
                <h3 className="font-bold text-base">{selectedTask.CM_Task_Code}</h3>
              </div>
              <button
                onClick={() => setSelectedTask(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-xs">
              <div>
                <h4 className="text-base font-bold text-slate-900 mb-1">{selectedTask.CM_Title}</h4>
                <p className="text-slate-500">
                  Project: <strong>{selectedTask.CM_Project_Name}</strong> ({selectedTask.CM_Project_Code || "—"})
                </p>
              </div>

              {/* Status and Person */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Status</span>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    selectedTask.CM_Status === "Completed"
                      ? "bg-emerald-100 text-emerald-800"
                      : selectedTask.CM_Status === "In Progress"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-amber-100 text-amber-800"
                  }`}>
                    {selectedTask.CM_Status}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Assigned To</span>
                  <span className="font-bold text-slate-900">{selectedTask.Engineer_Name || "—"}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Assign Date</span>
                  <span>{formatDate(selectedTask.CM_Assign_Date)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Due Date</span>
                  <span>{formatDate(selectedTask.CM_Due_Date)}</span>
                </div>
                {selectedTask.CM_Completed_Date && (
                  <div className="col-span-2 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Completed Date</span>
                    </span>
                    <span className="font-bold text-emerald-900 text-xs">
                      {formatDate(selectedTask.CM_Completed_Date)}
                    </span>
                  </div>
                )}
              </div>

              {/* Assign / Update Task Status & Completed Date */}
              <div className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-xl space-y-3">
                <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wide block">
                  Assign / Update Task Status
                </span>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Status</label>
                    <select
                      value={taskStatusEdit}
                      onChange={(e) => setTaskStatusEdit(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>

                  {taskStatusEdit === "Completed" && (
                    <div className="animate-in fade-in duration-150">
                      <label className="block text-[11px] font-bold text-emerald-800 mb-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-emerald-600" />
                        <span>Completed Date *</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={taskCompletedDateEdit}
                        onChange={(e) => setTaskCompletedDateEdit(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-emerald-300 rounded-lg bg-white text-emerald-950 font-bold focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                      />
                    </div>
                  )}
                </div>

                {updateFeedbackMsg && (
                  <div className={`p-2 rounded-lg text-xs font-semibold ${
                    updateFeedbackMsg.type === 'success' 
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}>
                    {updateFeedbackMsg.text}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSaveTaskStatusUpdate}
                    disabled={isSavingStatus}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {isSavingStatus ? (
                      <>
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Save Status & Completed Date</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Customer Follow-up Info */}
              {selectedTask.CM_Follow_Up_Needed === "Yes" && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between pb-1 border-b border-amber-200">
                    <span className="font-bold text-amber-900 uppercase text-[11px] flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-amber-700" />
                      Customer Contact & Follow-up
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                      Follow-up Pending
                    </span>
                  </div>

                  {(() => {
                    let list = [];
                    if (selectedTask.CM_Follow_Ups) {
                      try {
                        list = typeof selectedTask.CM_Follow_Ups === 'string'
                          ? JSON.parse(selectedTask.CM_Follow_Ups)
                          : selectedTask.CM_Follow_Ups;
                      } catch (e) {}
                    }
                    if (!Array.isArray(list) || list.length === 0) {
                      list = [{
                        name: selectedTask.CM_Customer_Name,
                        phone: selectedTask.CM_Customer_Phone,
                        notes: selectedTask.CM_Follow_Up_Notes
                      }];
                    }

                    return (
                      <div className="border border-amber-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="bg-amber-100/70 border-b border-amber-200 text-slate-800 font-bold uppercase text-[10px] tracking-wider">
                                <th className="py-2 px-3 border-r border-amber-200/60 text-center w-8">#</th>
                                <th className="py-2 px-3 border-r border-amber-200/60 min-w-[130px]">Customer Name</th>
                                <th className="py-2 px-3 border-r border-amber-200/60 min-w-[120px]">Phone</th>
                                <th className="py-2 px-3 border-r border-amber-200/60 whitespace-nowrap min-w-[120px]">Follow-up Date</th>
                                <th className="py-2 px-3 border-r border-amber-200/60 min-w-[180px]">Discussion / Notes</th>
                                <th className="py-2 px-3 text-center min-w-[80px]">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100">
                              {list.map((item, idx) => (
                                <tr key={idx} className="hover:bg-amber-50/40">
                                  <td className="py-2 px-3 font-bold text-slate-400 border-r border-slate-100 text-center">{idx + 1}</td>
                                  <td className="py-2 px-3 font-semibold text-slate-800 border-r border-slate-100 whitespace-nowrap">{item.name || "Customer Name Not Set"}</td>
                                  <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap">
                                    {item.phone ? (
                                      <a href={`tel:${item.phone}`} className="text-blue-600 font-semibold hover:underline flex items-center gap-1">
                                        <Phone className="w-3 h-3 text-slate-400" />
                                        {item.phone}
                                      </a>
                                    ) : "-"}
                                  </td>
                                  <td className="py-2 px-3 border-r border-slate-100 whitespace-nowrap text-slate-600">
                                    {item.date ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                        <Calendar className="w-3 h-3 text-amber-600" />
                                        {formatDate(item.date)}
                                      </span>
                                    ) : "-"}
                                  </td>
                                  <td className="py-2 px-3 border-r border-slate-100 text-slate-600">{item.notes || "-"}</td>
                                  <td className="py-2 px-3 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      disabled={isDeletingFollowUp}
                                      onClick={() => handleDeleteFollowUp(selectedTask, idx, item.name)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-[10px] font-bold transition shadow-2xs cursor-pointer disabled:opacity-50"
                                      title="Delete this follow-up contact"
                                    >
                                      {isDeletingFollowUp ? (
                                        <RefreshCw className="w-2.5 h-2.5 animate-spin text-rose-600" />
                                      ) : (
                                        <Trash2 className="w-2.5 h-2.5 text-rose-600" />
                                      )}
                                      <span>Delete</span>
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Remarks */}
              {selectedTask.CM_Remarks && (
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">
                    Task Remarks / Scope:
                  </span>
                  <p className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-slate-700">
                    {selectedTask.CM_Remarks}
                  </p>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold hover:bg-slate-900 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Create Franchise Task Modal */}
      <CreateFranchiseModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        projects={projectsList}
        onSuccess={() => fetchFranchiseTasks(true)}
      />
    </div>
  );
}
