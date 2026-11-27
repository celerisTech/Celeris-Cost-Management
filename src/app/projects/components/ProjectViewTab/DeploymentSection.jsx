// src/app/projects/components/ProjectViewTab/DeploymentSection.jsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Rocket, 
  Search, 
  Filter, 
  UserCheck, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  User, 
  Layers, 
  Play, 
  Check, 
  Loader2, 
  X, 
  Edit3, 
  MessageSquare, 
  Server,
  ShieldCheck,
  ChevronDown
} from "lucide-react";
import { formatTitleCase } from "../../../utils/textUtils";

export default function DeploymentSection({
  selectedProject,
  engineers = [],
  formatDate,
  authUser
}) {
  const [deploymentTasks, setDeploymentTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDeployer, setFilterDeployer] = useState("All");

  // Alert State
  const [alertInfo, setAlertInfo] = useState({ show: false, message: "", type: "info" });

  // Modal State for Assigning Member (Direct Member dropdown, no teams)
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedTaskToAssign, setSelectedTaskToAssign] = useState(null);
  const [selectedMember, setSelectedMember] = useState("");
  const [assignDate, setAssignDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [assignRemarks, setAssignRemarks] = useState("");
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Modal State for Updating Deployment Progress / Completing
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [selectedTaskToUpdate, setSelectedTaskToUpdate] = useState(null);
  const [updateStatus, setUpdateStatus] = useState("Pending");
  const [workHours, setWorkHours] = useState("");
  const [updateRemarks, setUpdateRemarks] = useState("");
  const [updateAssignDate, setUpdateAssignDate] = useState("");
  const [updateDueDate, setUpdateDueDate] = useState("");
  const [selectedUpdateMember, setSelectedUpdateMember] = useState("");
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Searchable Member Autocomplete State
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [showMemberSuggestions, setShowMemberSuggestions] = useState(false);
  const [updateMemberSearchQuery, setUpdateMemberSearchQuery] = useState("");
  const [showUpdateMemberSuggestions, setShowUpdateMemberSuggestions] = useState(false);

  const filteredMemberSuggestions = useMemo(() => {
    if (!memberSearchQuery.trim()) return engineers;
    const q = memberSearchQuery.toLowerCase();
    return engineers.filter((eng) => {
      const name = (eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`).toLowerCase();
      const role = (eng.CM_Role_Description || eng.role || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [engineers, memberSearchQuery]);

  const filteredUpdateMemberSuggestions = useMemo(() => {
    if (!updateMemberSearchQuery.trim()) return engineers;
    const q = updateMemberSearchQuery.toLowerCase();
    return engineers.filter((eng) => {
      const name = (eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`).toLowerCase();
      const role = (eng.CM_Role_Description || eng.role || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [engineers, updateMemberSearchQuery]);

  const toInputDate = (d) => {
    if (!d) return "";
    if (typeof d === "string") {
      const match = d.match(/^(\d{4}-\d{2}-\d{2})/);
      if (match) return match[1];
    }
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split("T")[0];
    }
    return "";
  };

  const showAlert = (message, type = "info") => {
    setAlertInfo({ show: true, message, type });
    setTimeout(() => {
      setAlertInfo(prev => ({ ...prev, show: false }));
    }, 4000);
  };

  // Fetch Deployment Tasks for the Project
  const fetchDeploymentTasks = async () => {
    if (!selectedProject?.CM_Project_ID) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/deployment?projectId=${encodeURIComponent(selectedProject.CM_Project_ID)}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setDeploymentTasks(data.tasks || []);
      } else {
        setError(data.error || "Failed to load deployment tasks");
      }
    } catch (err) {
      console.error("Error loading deployment tasks:", err);
      setError(err?.message || "Network error loading deployment tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeploymentTasks();
  }, [selectedProject?.CM_Project_ID]);

  // Open Assign Modal (shows all members directly)
  const handleOpenAssignModal = (task) => {
    setSelectedTaskToAssign(task);
    setSelectedMember(task.CM_Deployer_ID || "");
    setAssignDate(task.Deployment_Assign_Date ? task.Deployment_Assign_Date.split("T")[0] : new Date().toISOString().split("T")[0]);
    setDueDate(task.Deployment_Due_Date ? task.Deployment_Due_Date.split("T")[0] : "");
    setAssignRemarks(task.Deployment_Remarks || "");
    setAssignModalOpen(true);
  };

  // Submit Assign Member -> moves to Pending immediately
  const handleAssignMemberSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMember) {
      showAlert("Please choose a member for deployment", "warning");
      return;
    }
    if (dueDate && assignDate && dueDate < assignDate) {
      showAlert("Due Date cannot be earlier than Assign Date", "warning");
      return;
    }

    setSubmittingAssign(true);
    try {
      const res = await fetch("/api/tasks/deployment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign",
          taskId: selectedTaskToAssign.CM_Task_ID,
          projectId: selectedProject.CM_Project_ID,
          deployerId: selectedMember,
          assignDate,
          dueDate: dueDate || null,
          remarks: assignRemarks
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Member assigned! Task moved to Pending.", "success");
        setAssignModalOpen(false);
        fetchDeploymentTasks();
      } else {
        showAlert(data.error || "Failed to assign member", "error");
      }
    } catch (err) {
      console.error("Assign deployer error:", err);
      showAlert(err?.message || "Failed to assign member", "error");
    } finally {
      setSubmittingAssign(false);
    }
  };

  // Open Update / Complete Modal
  const handleOpenUpdateModal = (task, defaultStatus = "Pending") => {
    setSelectedTaskToUpdate(task);
    setUpdateStatus(defaultStatus);
    setSelectedUpdateMember(task.CM_Deployer_ID || "");
    setUpdateAssignDate(toInputDate(task.Deployment_Assign_Date || new Date()));
    setUpdateDueDate(toInputDate(task.Deployment_Due_Date || ""));
    setWorkHours(task.Deployment_Work_Hours ? String(task.Deployment_Work_Hours) : "");
    setUpdateRemarks(task.Deployment_Remarks || "");
    setUpdateModalOpen(true);
  };

  // Submit Update / Complete
  const handleUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTaskToUpdate) return;
    if (updateDueDate && updateAssignDate && updateDueDate < updateAssignDate) {
      showAlert("Due Date cannot be earlier than Assign Date", "warning");
      return;
    }

    setSubmittingUpdate(true);
    try {
      const res = await fetch("/api/tasks/deployment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: updateStatus === "Completed" ? "complete" : "update",
          taskId: selectedTaskToUpdate.CM_Task_ID,
          status: updateStatus,
          deployerId: selectedUpdateMember || null,
          assignDate: updateAssignDate || null,
          dueDate: updateDueDate || null,
          remarks: updateRemarks,
          workHours: workHours ? parseFloat(workHours) : 0
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert(
          updateStatus === "Completed" ? "Deployment completed! Moved to Completed." : "Deployment updated successfully!",
          "success"
        );
        setUpdateModalOpen(false);
        fetchDeploymentTasks();
      } else {
        showAlert(data.error || "Failed to update deployment", "error");
      }
    } catch (err) {
      console.error("Update deployment error:", err);
      showAlert(err?.message || "Error updating deployment", "error");
    } finally {
      setSubmittingUpdate(false);
    }
  };

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return deploymentTasks.filter((t) => {
      const matchesSearch = (t.CM_Task_Name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.Deployer_Name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.Engineer_Name || "").toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesDeployer = filterDeployer === "All" || 
        (filterDeployer === "Unassigned" ? !t.CM_Deployer_ID : t.CM_Deployer_ID === filterDeployer);

      return matchesSearch && matchesDeployer;
    });
  }, [deploymentTasks, searchTerm, filterDeployer]);

  // Group into 3 columns:
  // 1. Assign Task
  // 2. Pending
  // 3. Completed
  const columns = useMemo(() => {
    const assignCol = [];
    const pendingCol = [];
    const completedCol = [];

    filteredTasks.forEach((t) => {
      const st = t.CM_Deployment_Status || "Assign Task";
      if (st === "Completed") {
        completedCol.push(t);
      } else if (st === "Pending") {
        pendingCol.push(t);
      } else {
        assignCol.push(t);
      }
    });

    return [
      {
        id: "Assign Task",
        title: "Assign Task",
        tasks: assignCol,
        headerBg: "bg-purple-50 text-purple-800 border-purple-500",
        badgeBg: "bg-purple-600",
        emptyText: "No QA-completed tasks waiting for deployment assignment"
      },
      {
        id: "Pending",
        title: "Pending",
        tasks: pendingCol,
        headerBg: "bg-blue-50 text-blue-800 border-blue-500",
        badgeBg: "bg-blue-600",
        emptyText: "No deployments currently in progress"
      },
      {
        id: "Completed",
        title: "Completed",
        tasks: completedCol,
        headerBg: "bg-emerald-50 text-emerald-800 border-emerald-500",
        badgeBg: "bg-emerald-600",
        emptyText: "No deployments completed yet"
      }
    ];
  }, [filteredTasks]);

  // Unique deployers for filter dropdown
  const uniqueDeployers = useMemo(() => {
    const list = deploymentTasks.map((t) => ({
      id: t.CM_Deployer_ID,
      name: t.Deployer_Name
    })).filter((item) => item.id && item.name);
    const map = new Map();
    list.forEach((item) => map.set(item.id, item.name));
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [deploymentTasks]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Toast Alert */}
      {alertInfo.show && (
        <div className={`p-3 text-xs sm:text-sm font-semibold flex items-center justify-between border-b ${
          alertInfo.type === "success" 
            ? "bg-emerald-50 text-emerald-800 border-emerald-200" 
            : alertInfo.type === "warning"
            ? "bg-amber-50 text-amber-800 border-amber-200"
            : "bg-rose-50 text-rose-800 border-rose-200"
        }`}>
          <div className="flex items-center gap-2">
            {alertInfo.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{alertInfo.message}</span>
          </div>
          <button onClick={() => setAlertInfo(prev => ({ ...prev, show: false }))}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="p-4 sm:p-5 border-b border-gray-200 bg-gradient-to-r from-slate-50 to-purple-50/30">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
              <Rocket className="text-purple-600" size={22} />
              Deployment Section
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Release & deployment workflow for tested tasks across Assign, Pending, and Completed stages.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
            <span className="text-slate-500">Total Deployment Tasks:</span>
            <span className="text-purple-600 font-bold">{deploymentTasks.length}</span>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:gap-3">
          <div className="flex-1 relative w-full">
            <input
              type="text"
              placeholder="Search deployment tasks by name, deployer, or engineer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 text-gray-800 text-xs sm:text-sm bg-white"
            />
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-gray-400">
              <Search size={16} />
            </div>
          </div>

          <div className="w-full sm:w-48">
            <select
              value={filterDeployer}
              onChange={(e) => setFilterDeployer(e.target.value)}
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500 text-gray-800 font-medium text-xs sm:text-sm bg-white cursor-pointer"
            >
              <option value="All">All Deployers</option>
              <option value="Unassigned">Unassigned</option>
              {uniqueDeployers.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Kanban Board with 3 Columns */}
      <div className="p-3 sm:p-5 bg-slate-50 min-h-[550px] overflow-x-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <Loader2 className="animate-spin text-purple-600" size={36} />
            <span className="text-sm font-medium">Loading deployment board...</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center bg-white rounded-xl border border-red-200">
            <AlertCircle className="mx-auto text-red-500 mb-2" size={32} />
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              onClick={fetchDeploymentTasks}
              className="mt-3 px-3 py-1.5 bg-purple-600 text-white rounded text-xs font-medium hover:bg-purple-700"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:min-w-[900px]">
            {columns.map((col) => (
              <div 
                key={col.id} 
                className="bg-slate-100/80 rounded-xl border border-slate-200 p-3 flex flex-col h-full min-h-[480px]"
              >
                {/* Column Header */}
                <div className={`p-2.5 rounded-lg border-l-4 shadow-sm flex items-center justify-between mb-3 ${col.headerBg}`}>
                  <h4 className="font-bold text-xs uppercase tracking-wider">{col.title}</h4>
                  <span className={`text-white text-[11px] font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}>
                    {col.tasks.length}
                  </span>
                </div>

                {/* Task Cards Container */}
                <div className="flex-1 space-y-3 overflow-y-auto max-h-[720px] pr-1">
                  {col.tasks.length > 0 ? (
                    col.tasks.map((task) => {
                      const isUnassigned = !task.CM_Deployer_ID;

                      return (
                        <div
                          key={task.CM_Task_ID}
                          className="bg-white rounded-xl border border-slate-200 hover:border-purple-300 hover:shadow-md transition-all duration-200 p-3.5 flex flex-col justify-between space-y-3"
                        >
                          <div>
                            {/* Task Name & QA Status Tag */}
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h5 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">
                                {task.CM_Task_Name ? formatTitleCase(task.CM_Task_Name) : "Unnamed Task"}
                              </h5>
                              {col.id === "Assign Task" && (
                                <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold rounded-full flex-shrink-0">
                                  Assign Member
                                </span>
                              )}
                              {col.id === "Pending" && (
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold rounded-full flex-shrink-0 flex items-center gap-1">
                                  <Clock size={10} className="text-amber-600" /> In Deployment
                                </span>
                              )}
                              {col.id === "Completed" && (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold rounded-full flex-shrink-0 flex items-center gap-1">
                                  <Check size={10} className="text-emerald-600" /> Live & Released
                                </span>
                              )}
                            </div>

                            {/* Personnel Information */}
                            <div className="space-y-1.5 text-[11px] bg-slate-50/80 p-2 rounded-lg border border-slate-100">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-400 font-semibold">Dev Engineer:</span>
                                <span className="font-medium text-slate-700 truncate max-w-[140px]">
                                  {task.Engineer_Name || "Unassigned"}
                                </span>
                              </div>

                              {task.Tester_Name && (
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 font-semibold">QA Tester:</span>
                                  <span className="font-medium text-slate-700 truncate max-w-[140px]">
                                    {task.Tester_Name}
                                  </span>
                                </div>
                              )}

                              <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                                <span className="text-slate-400 font-semibold">Assigned Deployer:</span>
                                {task.Deployer_Name ? (
                                  <span className="font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded text-[10px] border border-purple-200 truncate max-w-[140px]">
                                    {task.Deployer_Name}
                                  </span>
                                ) : (
                                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[10px] border border-amber-200 font-medium">
                                    Not Assigned
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 pt-2 border-t border-slate-100 mt-2">
                              <div>
                                <span className="text-slate-400 block font-semibold uppercase">Assign</span>
                                <span className="font-medium text-slate-800">
                                  {task.Deployment_Assign_Date ? formatDate(task.Deployment_Assign_Date) : (task.Dev_Assign_Date ? formatDate(task.Dev_Assign_Date) : "—")}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-semibold uppercase">Due</span>
                                <span className="font-medium text-slate-800">
                                  {task.Deployment_Due_Date ? formatDate(task.Deployment_Due_Date) : (task.Dev_Due_Date ? formatDate(task.Dev_Due_Date) : "—")}
                                </span>
                              </div>
                            </div>

                            {/* Completed Date if completed */}
                            {task.Deployment_Completed_Date && (
                              <div className="text-[10px] text-emerald-700 font-medium mt-1.5 flex items-center gap-1">
                                <CheckCircle2 size={12} className="text-emerald-600" />
                                <span>Live Deployed: {formatDate(task.Deployment_Completed_Date)}</span>
                              </div>
                            )}

                            {/* Deployment Remarks */}
                            {task.Deployment_Remarks && (
                              <div className="mt-2 text-[10px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-200 line-clamp-2">
                                <span className="font-bold text-slate-500">Note:</span> {task.Deployment_Remarks}
                              </div>
                            )}
                          </div>

                          {/* ACTION BUTTONS (Contextual by Column) */}
                          <div className="pt-2 border-t border-slate-100">
                            {/* Column 1: Assign Task */}
                            {col.id === "Assign Task" && (
                              <button
                                type="button"
                                onClick={() => handleOpenAssignModal(task)}
                                className="w-full py-1.5 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5"
                              >
                                <UserCheck size={14} />
                                <span>{isUnassigned ? "Assign Person" : "Re-assign"}</span>
                              </button>
                            )}

                            {/* Column 2: Pending */}
                            {col.id === "Pending" && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Pending")}
                                  className="flex-1 py-1.5 px-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1"
                                  title="Update deployment status, remarks, or dates"
                                >
                                  <Edit3 size={13} />
                                  <span>Update Status</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Completed")}
                                  className="flex-1 py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1"
                                  title="Mark deployment as live and move to Completed column"
                                >
                                  <CheckCircle2 size={13} />
                                  <span>Mark as Live</span>
                                </button>
                              </div>
                            )}

                            {/* Column 3: Completed */}
                            {col.id === "Completed" && (
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                  <CheckCircle2 size={14} className="text-emerald-600" />
                                  Live in Production
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Pending")}
                                  className="text-[11px] text-purple-600 hover:text-purple-800 font-semibold hover:underline"
                                >
                                  Re-deploy
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="h-44 flex flex-col items-center justify-center text-slate-400 text-xs text-center p-4 border border-dashed border-slate-200 rounded-xl bg-white/50">
                      <Layers size={24} className="mb-2 text-slate-300" />
                      <span>{col.emptyText}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* MODAL: ASSIGN MEMBER (Direct all-member list, no teams) */}
      {/* ======================================================== */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-purple-600 text-white">
              <div className="flex items-center gap-2">
                <Rocket size={20} />
                <h3 className="text-lg font-bold">Assign Member for Deployment</h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="text-white/80 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAssignMemberSubmit} className="p-6 space-y-4">
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl">
                <p className="text-[11px] font-bold text-purple-600 uppercase tracking-wide">Selected Task</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedTaskToAssign?.CM_Task_Name}
                </p>
                {selectedTaskToAssign?.CM_Milestone_Name && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    Milestone: {selectedTaskToAssign.CM_Milestone_Name}
                  </p>
                )}
              </div>

              {/* Searchable Member Input with Auto-Suggestions */}
              <div className="relative">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5 flex items-center justify-between">
                  <span>Assign Member <span className="text-red-500">*</span></span>
                  {selectedMember && (
                    <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Selected
                    </span>
                  )}
                </label>

                <div className="relative">
                  <input
                    type="text"
                    value={memberSearchQuery}
                    onChange={(e) => {
                      setMemberSearchQuery(e.target.value);
                      setShowMemberSuggestions(true);
                      const exactMatch = engineers.find(eng => 
                        (eng.CM_Full_Name || '').toLowerCase() === e.target.value.toLowerCase()
                      );
                      if (exactMatch) {
                        setSelectedMember(exactMatch.CM_User_ID || exactMatch.userId || exactMatch.id);
                      } else {
                        setSelectedMember("");
                      }
                    }}
                    onFocus={() => setShowMemberSuggestions(true)}
                    placeholder="Type name or letter to search member..."
                    className="w-full pl-3 pr-16 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all"
                    autoComplete="off"
                    required
                  />

                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {memberSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setMemberSearchQuery("");
                          setSelectedMember("");
                          setShowMemberSuggestions(true);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                        title="Clear"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMemberSuggestions(prev => !prev)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                      title="Show all"
                    >
                      <ChevronDown size={16} className={`transition-transform duration-200 ${showMemberSuggestions ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Suggestions List Popup */}
                {showMemberSuggestions && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 bg-transparent" 
                      onClick={() => setShowMemberSuggestions(false)} 
                    />

                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                      <div className="p-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold px-3">
                        <span>Members ({filteredMemberSuggestions.length})</span>
                        <span>Click to select</span>
                      </div>

                      {filteredMemberSuggestions.length > 0 ? (
                        filteredMemberSuggestions.map((eng) => {
                          const id = eng.CM_User_ID || eng.userId || eng.id;
                          const name = eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`.trim() || eng.name || id;
                          const role = eng.CM_Role_Description || eng.role || "Member";
                          const isSelected = selectedMember === id;

                          return (
                            <div
                              key={id}
                              onClick={() => {
                                setSelectedMember(id);
                                setMemberSearchQuery(`${name} (${role})`);
                                setShowMemberSuggestions(false);
                              }}
                              className={`p-2.5 px-3 flex items-center justify-between cursor-pointer border-b border-slate-100 last:border-b-0 transition-colors ${
                                isSelected ? "bg-purple-50 text-purple-900 font-semibold" : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                                  isSelected ? "bg-purple-600 text-white" : "bg-slate-200 text-slate-700"
                                }`}>
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-sm font-medium">{name}</div>
                                  <div className="text-[11px] text-slate-500">{role}</div>
                                </div>
                              </div>
                              {isSelected && (
                                <Check size={16} className="text-purple-600" />
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No members matching "{memberSearchQuery}"
                        </div>
                      )}
                    </div>
                  </>
                )}

                <p className="text-[11px] text-slate-500 mt-1">
                  Once assigned, this task will automatically move to the <strong>Pending</strong> column.
                </p>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Assign Date
                  </label>
                  <input
                    type="date"
                    value={assignDate}
                    onChange={(e) => {
                      setAssignDate(e.target.value);
                      if (dueDate && e.target.value && dueDate < e.target.value) {
                        setDueDate(e.target.value);
                      }
                    }}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    min={assignDate || undefined}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full p-2.5 border rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none ${
                      dueDate && assignDate && dueDate < assignDate ? 'border-red-500 bg-red-50' : 'border-slate-300'
                    }`}
                  />
                  {dueDate && assignDate && dueDate < assignDate && (
                    <p className="text-xs text-red-600 mt-1">⚠️ Due Date cannot be earlier than Assign Date</p>
                  )}
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Deployment Notes / Server Details
                </label>
                <textarea
                  value={assignRemarks}
                  onChange={(e) => setAssignRemarks(e.target.value)}
                  rows={2}
                  placeholder="Target server, environment details, or deployment checklist..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAssign}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center gap-2 disabled:opacity-60"
                >
                  {submittingAssign ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />}
                  <span>Assign & Move to Pending</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: UPDATE DEPLOYMENT / COMPLETE DEPLOYMENT */}
      {/* ======================================================== */}
      {updateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className={`flex items-center justify-between px-6 py-4 text-white ${
              updateStatus === "Completed" ? "bg-emerald-600" : "bg-purple-600"
            }`}>
              <div className="flex items-center gap-2">
                {updateStatus === "Completed" ? <CheckCircle2 size={20} /> : <Edit3 size={20} />}
                <h3 className="text-lg font-bold">
                  {updateStatus === "Completed" ? "Complete Deployment" : "Update Deployment"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUpdateModalOpen(false)}
                className="text-white/80 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleUpdateSubmit} className="p-6 space-y-4">
              <div>
                <p className="text-xs text-slate-500 font-bold uppercase">Task Name</p>
                <p className="text-sm font-bold text-slate-800 mt-0.5">
                  {selectedTaskToUpdate?.CM_Task_Name}
                </p>
              </div>

              {/* Status */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Deployment Stage
                </label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 focus:bg-white outline-none cursor-pointer"
                >
                  <option value="Pending">Pending (Deployment In Progress)</option>
                  <option value="Completed">Completed (Live / Released)</option>
                  <option value="Assign Task">Move back to Assign Task</option>
                </select>
              </div>

              {/* Deployment Assign Date & Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <Calendar size={13} className="text-purple-600" />
                    <span>Assign Date</span>
                  </label>
                  <input
                    type="date"
                    value={updateAssignDate}
                    onChange={(e) => {
                      setUpdateAssignDate(e.target.value);
                      if (updateDueDate && e.target.value && updateDueDate < e.target.value) {
                        setUpdateDueDate(e.target.value);
                      }
                    }}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <Calendar size={13} className="text-purple-600" />
                    <span>Due Date</span>
                  </label>
                  <input
                    type="date"
                    min={updateAssignDate || undefined}
                    value={updateDueDate}
                    onChange={(e) => setUpdateDueDate(e.target.value)}
                    className={`w-full p-2.5 border rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none ${
                      updateDueDate && updateAssignDate && updateDueDate < updateAssignDate ? 'border-red-500 bg-red-50' : 'border-slate-300'
                    }`}
                  />
                  {updateDueDate && updateAssignDate && updateDueDate < updateAssignDate && (
                    <p className="text-xs text-red-600 mt-1">⚠️ Due Date cannot be earlier than Assign Date</p>
                  )}
                </div>
              </div>

              {/* Deployer Member Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                  <User size={13} className="text-slate-600" />
                  <span>Assigned Member</span>
                </label>
                <select
                  value={selectedUpdateMember}
                  onChange={(e) => setSelectedUpdateMember(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none cursor-pointer"
                >
                  <option value="">Select Member</option>
                  {engineers.map((eng) => {
                    const id = eng.CM_User_ID || eng.userId || eng.id;
                    const name = eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`.trim() || eng.name || id;
                    return (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Release Notes / Deployment Remarks
                </label>
                <textarea
                  value={updateRemarks}
                  onChange={(e) => setUpdateRemarks(e.target.value)}
                  rows={3}
                  placeholder="Release version, deployment steps verified, domain url..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUpdate}
                  className={`px-5 py-2 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center gap-2 disabled:opacity-60 cursor-pointer ${
                    updateStatus === "Completed" 
                      ? "bg-emerald-600 hover:bg-emerald-700" 
                      : "bg-purple-600 hover:bg-purple-700"
                  }`}
                >
                  {submittingUpdate ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  <span>{updateStatus === "Completed" ? "Mark As Live & Completed" : "Save Updates"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

