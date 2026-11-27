// src/app/projects/components/ProjectViewTab/TestingSection.jsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  FlaskConical, 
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
  Hourglass,
  ChevronDown
} from "lucide-react";
import { formatTitleCase } from "../../../utils/textUtils";

export default function TestingSection({
  selectedProject,
  engineers = [],
  formatDate,
  authUser
}) {
  const [testingTasks, setTestingTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [roles, setRoles] = useState([]);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [filterTester, setFilterTester] = useState("All");
  const [filterTeam, setFilterTeam] = useState("All");

  // Alert State
  const [alertInfo, setAlertInfo] = useState({ show: false, message: "", type: "info" });

  // Modal State for Assigning Tester
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedTaskToAssign, setSelectedTaskToAssign] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [assignDate, setAssignDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [assignRemarks, setAssignRemarks] = useState("");
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Modal State for Updating Testing Progress / Completing
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [selectedTaskToUpdate, setSelectedTaskToUpdate] = useState(null);
  const [updateStatus, setUpdateStatus] = useState("Pending");
  const [workHours, setWorkHours] = useState("");
  const [updateRemarks, setUpdateRemarks] = useState("");
  const [updateAssignDate, setUpdateAssignDate] = useState("");
  const [updateDueDate, setUpdateDueDate] = useState("");
  const [selectedUpdateTeam, setSelectedUpdateTeam] = useState("");
  const [selectedUpdateMember, setSelectedUpdateMember] = useState("");
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Searchable Tester Autocomplete State
  const [testerSearchQuery, setTesterSearchQuery] = useState("");
  const [showTesterSuggestions, setShowTesterSuggestions] = useState(false);
  const [updateTesterSearchQuery, setUpdateTesterSearchQuery] = useState("");
  const [showUpdateTesterSuggestions, setShowUpdateTesterSuggestions] = useState(false);

  const filteredTesterSuggestions = useMemo(() => {
    if (!testerSearchQuery.trim()) return engineers;
    const q = testerSearchQuery.toLowerCase();
    return engineers.filter((eng) => {
      const name = (eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`).toLowerCase();
      const role = (eng.CM_Role_Description || eng.role || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [engineers, testerSearchQuery]);

  const filteredUpdateTesterSuggestions = useMemo(() => {
    if (!updateTesterSearchQuery.trim()) return engineers;
    const q = updateTesterSearchQuery.toLowerCase();
    return engineers.filter((eng) => {
      const name = (eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`).toLowerCase();
      const role = (eng.CM_Role_Description || eng.role || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [engineers, updateTesterSearchQuery]);

  const filteredUpdateMembers = useMemo(() => {
    if (!selectedUpdateTeam) return engineers;
    return engineers.filter((eng) => {
      const roleId = eng.CM_Role_ID || eng.roleId;
      const roleDesc = (eng.CM_Role_Description || eng.role || "").toLowerCase();
      return roleId === selectedUpdateTeam || roleDesc === selectedUpdateTeam.toLowerCase();
    });
  }, [engineers, selectedUpdateTeam]);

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

  // Action loading for quick buttons
  const [actionLoadingTaskId, setActionLoadingTaskId] = useState(null);

  const showAlert = (message, type = "info") => {
    setAlertInfo({ show: true, message, type });
    setTimeout(() => {
      setAlertInfo(prev => ({ ...prev, show: false }));
    }, 4000);
  };

  // Fetch Roles for Teams dropdown
  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const res = await fetch("/api/roles");
        if (res.ok) {
          const data = await res.json();
          setRoles(Array.isArray(data) ? data : (data.roles || []));
        }
      } catch (err) {
        console.error("Failed to load roles", err);
      }
    };
    fetchRoles();
  }, []);

  // Fetch Testing Tasks for the Project
  const fetchTestingTasks = async () => {
    if (!selectedProject?.CM_Project_ID) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/testing?projectId=${encodeURIComponent(selectedProject.CM_Project_ID)}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setTestingTasks(data.tasks || []);
      } else {
        setError(data.error || "Failed to load testing tasks");
      }
    } catch (err) {
      console.error("Error loading testing tasks:", err);
      setError(err?.message || "Network error loading testing tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTestingTasks();
  }, [selectedProject?.CM_Project_ID]);

  // Filter members based on selected team in modal
  const filteredMembers = useMemo(() => {
    if (!selectedTeam) return engineers;
    return engineers.filter((eng) => {
      const roleId = eng.CM_Role_ID || eng.roleId;
      const roleDesc = (eng.CM_Role_Description || eng.role || "").toLowerCase();
      return roleId === selectedTeam || roleDesc === selectedTeam.toLowerCase();
    });
  }, [engineers, selectedTeam]);

  // Open Assign Modal
  const handleOpenAssignModal = (task) => {
    setSelectedTaskToAssign(task);
    setSelectedTeam(task.CM_Tester_Team || "");
    const mId = task.CM_Tester_ID || "";
    setSelectedMember(mId);
    const matched = engineers.find(e => (e.CM_User_ID || e.userId || e.id) === mId);
    setTesterSearchQuery(matched ? `${matched.CM_Full_Name} ${matched.CM_Role_Description ? `(${matched.CM_Role_Description})` : ''}` : "");
    setShowTesterSuggestions(false);
    setAssignDate(task.Testing_Assign_Date ? task.Testing_Assign_Date.split("T")[0] : new Date().toISOString().split("T")[0]);
    setDueDate(task.Testing_Due_Date ? task.Testing_Due_Date.split("T")[0] : "");
    setAssignRemarks(task.Testing_Remarks || "");
    setAssignModalOpen(true);
  };

  // Submit Assign Tester
  const handleAssignTesterSubmit = async (e) => {
    e.preventDefault();
    if (!selectedMember) {
      showAlert("Please choose a team member to assign", "warning");
      return;
    }

    if (dueDate && assignDate && dueDate < assignDate) {
      showAlert(`Due Date cannot be earlier than Assign Date (${assignDate})`, "warning");
      return;
    }

    setSubmittingAssign(true);
    try {
      const chosenMember = engineers.find((eng) => (eng.CM_User_ID || eng.userId || eng.id) === selectedMember);
      const matchedRole = roles.find((r) => r.CM_Role_ID === selectedTeam);
      const teamName = chosenMember?.CM_Role_Description || chosenMember?.role || matchedRole?.CM_Role_Description || selectedTeam || "Testing Team";

      const res = await fetch("/api/tasks/testing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign",
          taskId: selectedTaskToAssign.CM_Task_ID,
          projectId: selectedProject.CM_Project_ID,
          testerId: selectedMember,
          testerTeam: teamName,
          assignDate,
          dueDate: dueDate || null,
          remarks: assignRemarks
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Tester assigned successfully!", "success");
        setAssignModalOpen(false);
        fetchTestingTasks();
      } else {
        showAlert(data.error || "Failed to assign tester", "error");
      }
    } catch (err) {
      console.error("Assign tester error:", err);
      showAlert(err?.message || "Failed to assign tester", "error");
    } finally {
      setSubmittingAssign(false);
    }
  };

  // Quick Action: Start Testing (Move from 'Assign Task' to 'Pending')
  const handleStartTesting = async (task) => {
    setActionLoadingTaskId(task.CM_Task_ID);
    try {
      const res = await fetch("/api/tasks/testing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          taskId: task.CM_Task_ID,
          projectId: selectedProject.CM_Project_ID
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Testing started! Moved to Pending.", "success");
        fetchTestingTasks();
      } else {
        showAlert(data.error || "Failed to start testing", "error");
      }
    } catch (err) {
      showAlert(err?.message || "Error starting testing", "error");
    } finally {
      setActionLoadingTaskId(null);
    }
  };

  // Open Update Modal
  const handleOpenUpdateModal = (task, defaultStatus = "Pending") => {
    setSelectedTaskToUpdate(task);
    setUpdateStatus(defaultStatus);
    setWorkHours(task.Testing_Work_Hours ? String(task.Testing_Work_Hours) : "");
    setUpdateRemarks(task.Testing_Remarks || "");
    setUpdateAssignDate(toInputDate(task.Testing_Assign_Date) || new Date().toISOString().split("T")[0]);
    setUpdateDueDate(toInputDate(task.Testing_Due_Date));
    setSelectedUpdateTeam(task.CM_Tester_Team || "");
    const mId = task.CM_Tester_ID || "";
    setSelectedUpdateMember(mId);
    const matched = engineers.find(e => (e.CM_User_ID || e.userId || e.id) === mId);
    setUpdateTesterSearchQuery(matched ? `${matched.CM_Full_Name} ${matched.CM_Role_Description ? `(${matched.CM_Role_Description})` : ''}` : "");
    setShowUpdateTesterSuggestions(false);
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
      const chosenMember = engineers.find((eng) => (eng.CM_User_ID || eng.userId || eng.id) === selectedUpdateMember);
      const matchedRole = roles.find((r) => r.CM_Role_ID === selectedUpdateTeam);
      const teamName = chosenMember?.CM_Role_Description || chosenMember?.role || matchedRole?.CM_Role_Description || selectedUpdateTeam || selectedTaskToUpdate?.CM_Tester_Team || "Testing Team";

      const res = await fetch("/api/tasks/testing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: updateStatus === "Completed" ? "complete" : "update",
          taskId: selectedTaskToUpdate.CM_Task_ID,
          status: updateStatus,
          remarks: updateRemarks,
          workHours: workHours ? parseFloat(workHours) : 0,
          assignDate: updateAssignDate || null,
          dueDate: updateDueDate || null,
          testerId: selectedUpdateMember || null,
          testerTeam: teamName || null
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert(
          updateStatus === "Completed" ? "Testing completed! Moved to Completed." : "Testing updated successfully!",
          "success"
        );
        setUpdateModalOpen(false);
        fetchTestingTasks();
      } else {
        showAlert(data.error || "Failed to update testing", "error");
      }
    } catch (err) {
      console.error("Update testing error:", err);
      showAlert(err?.message || "Error updating testing", "error");
    } finally {
      setSubmittingUpdate(false);
    }
  };

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return testingTasks.filter((t) => {
      const matchesSearch = (t.CM_Task_Name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.Tester_Name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.Engineer_Name || "").toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesTester = filterTester === "All" || 
        (filterTester === "Unassigned" ? !t.CM_Tester_ID : t.CM_Tester_ID === filterTester);

      const matchesTeam = filterTeam === "All" || t.CM_Tester_Team === filterTeam;

      return matchesSearch && matchesTester && matchesTeam;
    });
  }, [testingTasks, searchTerm, filterTester, filterTeam]);

  // Group into the 3 requested columns:
  // 1. Assign task
  // 2. Pending
  // 3. Completed
  const columns = useMemo(() => {
    const assignCol = [];
    const pendingCol = [];
    const completedCol = [];

    filteredTasks.forEach((t) => {
      const st = t.CM_Testing_Status || "Assign Task";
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
        headerBg: "bg-blue-50 text-blue-800 border-blue-500",
        badgeBg: "bg-blue-600",
        emptyText: "No tasks waiting for tester assignment"
      },
      {
        id: "Pending",
        title: "Pending",
        tasks: pendingCol,
        headerBg: "bg-amber-50 text-amber-800 border-amber-500",
        badgeBg: "bg-amber-600",
        emptyText: "No testing tasks in pending state"
      },
      {
        id: "Completed",
        title: "Completed",
        tasks: completedCol,
        headerBg: "bg-emerald-50 text-emerald-800 border-emerald-500",
        badgeBg: "bg-emerald-600",
        emptyText: "No testing completed tasks yet"
      }
    ];
  }, [filteredTasks]);

  // Unique testers & teams for filters
  const uniqueTesters = useMemo(() => {
    const list = testingTasks.map((t) => ({
      id: t.CM_Tester_ID,
      name: t.Tester_Name
    })).filter((item) => item.id && item.name);
    const map = new Map();
    list.forEach((item) => map.set(item.id, item.name));
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [testingTasks]);

  const uniqueTeams = useMemo(() => {
    const teams = new Set(testingTasks.map((t) => t.CM_Tester_Team).filter(Boolean));
    return Array.from(teams);
  }, [testingTasks]);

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
      <div className="p-4 sm:p-5 border-b border-gray-200 bg-gradient-to-r from-slate-50 to-blue-50/30">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
              <FlaskConical className="text-blue-600" size={22} />
              Testing Section
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Manage QA & Testing workflow for completed development tasks across Assign, Pending, and Completed stages.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
            <span className="text-slate-500">Total QA Tasks:</span>
            <span className="text-blue-600 font-bold">{testingTasks.length}</span>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:gap-3">
          <div className="flex-1 relative w-full">
            <input
              type="text"
              placeholder="Search testing tasks by name, tester, or engineer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-gray-800 text-xs sm:text-sm bg-white"
            />
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-gray-400">
              <Search size={16} />
            </div>
          </div>

          <div className="w-full sm:w-48">
            <select
              value={filterTester}
              onChange={(e) => setFilterTester(e.target.value)}
              className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-gray-800 font-medium text-xs sm:text-sm bg-white cursor-pointer"
            >
              <option value="All">All Testers</option>
              <option value="Unassigned">Unassigned</option>
              {uniqueTesters.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          {uniqueTeams.length > 0 && (
            <div className="w-full sm:w-44">
              <select
                value={filterTeam}
                onChange={(e) => setFilterTeam(e.target.value)}
                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-gray-800 font-medium text-xs sm:text-sm bg-white cursor-pointer"
              >
                <option value="All">All Teams</option>
                {uniqueTeams.map((team) => (
                  <option key={team} value={team}>{team}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Kanban Board with 3 Columns */}
      <div className="p-3 sm:p-5 bg-slate-50 min-h-[550px] overflow-x-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <Loader2 className="animate-spin text-blue-600" size={36} />
            <span className="text-sm font-medium">Loading testing board...</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center bg-white rounded-xl border border-red-200">
            <AlertCircle className="mx-auto text-red-500 mb-2" size={32} />
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              onClick={fetchTestingTasks}
              className="mt-3 px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700"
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
                      const isUnassigned = !task.CM_Tester_ID;
                      const isActionBusy = actionLoadingTaskId === task.CM_Task_ID;

                      return (
                        <div
                          key={task.CM_Task_ID}
                          className="bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all duration-200 p-3.5 flex flex-col justify-between space-y-3"
                        >
                          <div>
                            {/* Task Name & Dev Status Tag */}
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h5 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">
                                {task.CM_Task_Name ? formatTitleCase(task.CM_Task_Name) : "Unnamed Task"}
                              </h5>
                              {col.id === "Assign Task" && (
                                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold rounded-full flex-shrink-0">
                                  Assign Tester
                                </span>
                              )}
                              {col.id === "Pending" && (
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold rounded-full flex-shrink-0 flex items-center gap-1">
                                  <Clock size={10} className="text-amber-600" /> In Testing
                                </span>
                              )}
                              {col.id === "Completed" && (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold rounded-full flex-shrink-0 flex items-center gap-1">
                                  <Check size={10} className="text-emerald-600" /> QA Completed
                                </span>
                              )}
                            </div>

                            {/* Task Type & Milestone Badges */}
                            <div className="flex items-center gap-1.5 flex-wrap mb-2">
                              {(task.CM_Task_Type === 'Issues' || task.CM_Task_Type === 'Issue') ? (
                                <span className="inline-flex items-center gap-1 bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                                  ⚠️ Issue
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                                  💻 Development
                                </span>
                              )}
                            </div>

                            {/* Dev Engineer & Tester Information */}
                            <div className="space-y-1.5 text-[11px] bg-slate-50/80 p-2 rounded-lg border border-slate-100">
                              <div className="flex items-center justify-between">
                                <span className="text-slate-400 font-semibold">Dev Engineer:</span>
                                <span className="font-medium text-slate-700 truncate max-w-[140px]">
                                  {task.Engineer_Name || "Unassigned"}
                                </span>
                              </div>

                              <div className="flex items-center justify-between">
                                <span className="text-slate-400 font-semibold">Assigned Tester:</span>
                                {task.Tester_Name ? (
                                  <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded text-[10px] border border-blue-200 truncate max-w-[140px]">
                                    {task.Tester_Name}
                                  </span>
                                ) : (
                                  <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded text-[10px] border border-amber-200 font-medium">
                                    Not Assigned
                                  </span>
                                )}
                              </div>

                              {task.CM_Tester_Team && (
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 font-semibold">Team:</span>
                                  <span className="text-slate-600 font-medium text-[10px]">
                                    {task.CM_Tester_Team}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Dates */}
                            <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 pt-2 border-t border-slate-100 mt-2">
                              <div>
                                <span className="text-slate-400 block font-semibold uppercase">Assign</span>
                                <span className="font-medium text-slate-800">
                                  {task.Testing_Assign_Date ? formatDate(task.Testing_Assign_Date) : (task.Dev_Assign_Date ? formatDate(task.Dev_Assign_Date) : "—")}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400 block font-semibold uppercase">Due</span>
                                <span className="font-medium text-slate-800">
                                  {task.Testing_Due_Date ? formatDate(task.Testing_Due_Date) : (task.Dev_Due_Date ? formatDate(task.Dev_Due_Date) : "—")}
                                </span>
                              </div>
                            </div>

                            {/* Completed Date if completed */}
                            {task.Testing_Completed_Date && (
                              <div className="text-[10px] text-emerald-700 font-medium mt-1.5 flex items-center gap-1">
                                <CheckCircle2 size={12} className="text-emerald-600" />
                                <span>QA Completed: {formatDate(task.Testing_Completed_Date)}</span>
                              </div>
                            )}

                            {/* Testing Remarks */}
                            {task.Testing_Remarks && (
                              <div className="mt-2 text-[10px] text-slate-600 bg-slate-50 p-1.5 rounded border border-slate-200 line-clamp-2">
                                <span className="font-bold text-slate-500">Note:</span> {task.Testing_Remarks}
                              </div>
                            )}
                          </div>

                          {/* ACTION BUTTONS (Contextual by Column) */}
                          <div className="pt-2 border-t border-slate-100">
                            {/* Column 1: Assign Task */}
                            {col.id === "Assign Task" && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssignModal(task)}
                                  className="flex-1 py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5"
                                >
                                  <UserCheck size={14} />
                                  <span>{isUnassigned ? "Assign Tester" : "Re-assign"}</span>
                                </button>

                                {!isUnassigned && (
                                  <button
                                    type="button"
                                    disabled={isActionBusy}
                                    onClick={() => handleStartTesting(task)}
                                    className="py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                    title="Mark testing started and move to Pending"
                                  >
                                    {isActionBusy ? (
                                      <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                      <Play size={14} />
                                    )}
                                    <span>Start</span>
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Column 2: Pending */}
                            {col.id === "Pending" && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Pending")}
                                  className="flex-1 py-1.5 px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1"
                                  title="Update testing remarks, tester, or dates"
                                >
                                  <Edit3 size={13} />
                                  <span>Update Status</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Completed")}
                                  className="flex-1 py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1"
                                  title="Mark QA testing as completed and move to Completed column"
                                >
                                  <CheckCircle2 size={13} />
                                  <span>Mark as Done</span>
                                </button>
                              </div>
                            )}

                            {/* Column 3: Completed */}
                            {col.id === "Completed" && (
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                  <CheckCircle2 size={14} className="text-emerald-600" />
                                  Verified & Done
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleOpenUpdateModal(task, "Pending")}
                                  className="text-[11px] text-blue-600 hover:text-blue-800 font-semibold hover:underline"
                                >
                                  Re-open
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
      {/* MODAL: ASSIGN TESTER (Choose Team -> Choose Member) */}
      {/* ======================================================== */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-blue-600 text-white">
              <div className="flex items-center gap-2">
                <UserCheck size={20} />
                <h3 className="text-lg font-bold">Assign Testing Task</h3>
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
            <form onSubmit={handleAssignTesterSubmit} className="p-6 space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <p className="text-[11px] font-bold text-blue-600 uppercase tracking-wide">Selected Task</p>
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
                  <span>Choose Member (Tester) <span className="text-red-500">*</span></span>
                  {selectedMember && (
                    <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Selected
                    </span>
                  )}
                </label>

                <div className="relative">
                  <input
                    type="text"
                    value={testerSearchQuery}
                    onChange={(e) => {
                      setTesterSearchQuery(e.target.value);
                      setShowTesterSuggestions(true);
                      const exactMatch = engineers.find(eng => 
                        (eng.CM_Full_Name || '').toLowerCase() === e.target.value.toLowerCase()
                      );
                      if (exactMatch) {
                        const id = exactMatch.CM_User_ID || exactMatch.userId || exactMatch.id;
                        setSelectedMember(id);
                        setSelectedTeam(exactMatch.CM_Role_Description || exactMatch.role || exactMatch.CM_Role_ID || "");
                      } else {
                        setSelectedMember("");
                      }
                    }}
                    onFocus={() => setShowTesterSuggestions(true)}
                    placeholder="Type name or letter to search member..."
                    className="w-full pl-3 pr-16 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    autoComplete="off"
                    required
                  />

                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {testerSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setTesterSearchQuery("");
                          setSelectedMember("");
                          setShowTesterSuggestions(true);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                        title="Clear"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowTesterSuggestions(prev => !prev)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                      title="Show all"
                    >
                      <ChevronDown size={16} className={`transition-transform duration-200 ${showTesterSuggestions ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Suggestions List Popup */}
                {showTesterSuggestions && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 bg-transparent" 
                      onClick={() => setShowTesterSuggestions(false)} 
                    />

                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                      <div className="p-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold px-3">
                        <span>Members ({filteredTesterSuggestions.length})</span>
                        <span>Click to select</span>
                      </div>

                      {filteredTesterSuggestions.length > 0 ? (
                        filteredTesterSuggestions.map((eng) => {
                          const id = eng.CM_User_ID || eng.userId || eng.id;
                          const name = eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`.trim() || eng.name || id;
                          const role = eng.CM_Role_Description || eng.role || "Member";
                          const isSelected = selectedMember === id;

                          return (
                            <div
                              key={id}
                              onClick={() => {
                                setSelectedMember(id);
                                setSelectedTeam(role || eng.CM_Role_ID || "");
                                setTesterSearchQuery(`${name} (${role})`);
                                setShowTesterSuggestions(false);
                              }}
                              className={`p-2.5 px-3 flex items-center justify-between cursor-pointer border-b border-slate-100 last:border-b-0 transition-colors ${
                                isSelected ? "bg-blue-50 text-blue-900 font-semibold" : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                                  isSelected ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
                                }`}>
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-sm font-medium">{name}</div>
                                  <div className="text-[11px] text-slate-500">{role}</div>
                                </div>
                              </div>
                              {isSelected && (
                                <Check size={16} className="text-blue-600" />
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No members matching "{testerSearchQuery}"
                        </div>
                      )}
                    </div>
                  </>
                )}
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
                    onChange={(e) => setAssignDate(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                    <span>Due Date</span>
                    {dueDate && assignDate && dueDate < assignDate && (
                      <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                        Invalid Date
                      </span>
                    )}
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full p-2.5 border rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none transition-all ${
                      dueDate && assignDate && dueDate < assignDate
                        ? "border-rose-500 bg-rose-50/30 text-rose-900 focus:ring-2 focus:ring-rose-400"
                        : "border-slate-300 focus:ring-2 focus:ring-blue-500"
                    }`}
                  />
                  {dueDate && assignDate && dueDate < assignDate && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1 flex items-center gap-1">
                      <span>⚠️</span>
                      <span>Due date cannot be earlier than assign date ({assignDate}).</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Testing Remarks / Scope
                </label>
                <textarea
                  value={assignRemarks}
                  onChange={(e) => setAssignRemarks(e.target.value)}
                  rows={2}
                  placeholder="Specific test cases, staging URLs, or QA notes..."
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
                  disabled={submittingAssign || (dueDate && assignDate && dueDate < assignDate)}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submittingAssign ? <Loader2 size={16} className="animate-spin" /> : <UserCheck size={16} />}
                  <span>Assign Tester</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: UPDATE TESTING / COMPLETE TESTING */}
      {/* ======================================================== */}
      {updateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className={`flex items-center justify-between px-6 py-4 text-white ${
              updateStatus === "Completed" ? "bg-emerald-600" : "bg-blue-600"
            }`}>
              <div className="flex items-center gap-2">
                {updateStatus === "Completed" ? <CheckCircle2 size={20} /> : <Edit3 size={20} />}
                <h3 className="text-lg font-bold">
                  {updateStatus === "Completed" ? "Complete Testing Task" : "Update Testing Status"}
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
                  Testing Stage
                </label>
                <select
                  value={updateStatus}
                  onChange={(e) => setUpdateStatus(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-bold text-slate-800 bg-slate-50 focus:bg-white outline-none cursor-pointer"
                >
                  <option value="Pending">Pending (In Testing)</option>
                  <option value="Completed">Completed (Passed / Verified)</option>
                  <option value="Assign Task">Move back to Assign Task</option>
                </select>
              </div>

              {/* Testing Assign Date & Due Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                    <Calendar size={13} className="text-blue-600" />
                    <span>Assign Date</span>
                  </label>
                  <input
                    type="date"
                    value={updateAssignDate}
                    onChange={(e) => setUpdateAssignDate(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Calendar size={13} className="text-blue-600" />
                      <span>Due Date</span>
                    </span>
                    {updateDueDate && updateAssignDate && updateDueDate < updateAssignDate && (
                      <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                        Invalid Date
                      </span>
                    )}
                  </label>
                  <input
                    type="date"
                    value={updateDueDate}
                    onChange={(e) => setUpdateDueDate(e.target.value)}
                    className={`w-full p-2.5 border rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none transition-all ${
                      updateDueDate && updateAssignDate && updateDueDate < updateAssignDate
                        ? "border-rose-500 bg-rose-50/30 text-rose-900 focus:ring-2 focus:ring-rose-400"
                        : "border-slate-300 focus:ring-2 focus:ring-blue-500"
                    }`}
                  />
                  {updateDueDate && updateAssignDate && updateDueDate < updateAssignDate && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1 flex items-center gap-1">
                      <span>⚠️</span>
                      <span>Due date cannot be earlier than assign date ({updateAssignDate}).</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Assigned Tester (Searchable Selection) */}
              <div className="relative">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                  <span>Assigned Tester</span>
                  {selectedUpdateMember && (
                    <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ✓ Selected
                    </span>
                  )}
                </label>

                <div className="relative">
                  <input
                    type="text"
                    value={updateTesterSearchQuery}
                    onChange={(e) => {
                      setUpdateTesterSearchQuery(e.target.value);
                      setShowUpdateTesterSuggestions(true);
                      const exactMatch = engineers.find(eng => 
                        (eng.CM_Full_Name || '').toLowerCase() === e.target.value.toLowerCase()
                      );
                      if (exactMatch) {
                        const id = exactMatch.CM_User_ID || exactMatch.userId || exactMatch.id;
                        setSelectedUpdateMember(id);
                        setSelectedUpdateTeam(exactMatch.CM_Role_Description || exactMatch.role || exactMatch.CM_Role_ID || "");
                      } else {
                        setSelectedUpdateMember("");
                      }
                    }}
                    onFocus={() => setShowUpdateTesterSuggestions(true)}
                    placeholder="Type name or letter to search member..."
                    className="w-full pl-3 pr-16 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-800 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    autoComplete="off"
                  />

                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {updateTesterSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTesterSearchQuery("");
                          setSelectedUpdateMember("");
                          setShowUpdateTesterSuggestions(true);
                        }}
                        className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                        title="Clear"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowUpdateTesterSuggestions(prev => !prev)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-200/60 transition-colors"
                      title="Show all"
                    >
                      <ChevronDown size={16} className={`transition-transform duration-200 ${showUpdateTesterSuggestions ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>

                {showUpdateTesterSuggestions && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 bg-transparent" 
                      onClick={() => setShowUpdateTesterSuggestions(false)} 
                    />

                    <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                      <div className="p-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-semibold px-3">
                        <span>Members ({filteredUpdateTesterSuggestions.length})</span>
                        <span>Click to select</span>
                      </div>

                      {filteredUpdateTesterSuggestions.length > 0 ? (
                        filteredUpdateTesterSuggestions.map((eng) => {
                          const id = eng.CM_User_ID || eng.userId || eng.id;
                          const name = eng.CM_Full_Name || `${eng.CM_First_Name || ''} ${eng.CM_Last_Name || ''}`.trim() || eng.name || id;
                          const role = eng.CM_Role_Description || eng.role || "Member";
                          const isSelected = selectedUpdateMember === id;

                          return (
                            <div
                              key={id}
                              onClick={() => {
                                setSelectedUpdateMember(id);
                                setSelectedUpdateTeam(role || eng.CM_Role_ID || "");
                                setUpdateTesterSearchQuery(`${name} (${role})`);
                                setShowUpdateTesterSuggestions(false);
                              }}
                              className={`p-2.5 px-3 flex items-center justify-between cursor-pointer border-b border-slate-100 last:border-b-0 transition-colors ${
                                isSelected ? "bg-blue-50 text-blue-900 font-semibold" : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                                  isSelected ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
                                }`}>
                                  {name.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="text-sm font-medium">{name}</div>
                                  <div className="text-[11px] text-slate-500">{role}</div>
                                </div>
                              </div>
                              {isSelected && (
                                <Check size={16} className="text-blue-600" />
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No members matching "{updateTesterSearchQuery}"
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Remarks */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1">
                  Testing Remarks / Notes
                </label>
                <textarea
                  value={updateRemarks}
                  onChange={(e) => setUpdateRemarks(e.target.value)}
                  rows={3}
                  placeholder="Result notes, tested features, edge cases checked..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 bg-slate-50 focus:bg-white outline-none resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setUpdateModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUpdate || (updateDueDate && updateAssignDate && updateDueDate < updateAssignDate)}
                  className={`px-5 py-2 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                    updateStatus === "Completed" 
                      ? "bg-emerald-600 hover:bg-emerald-700" 
                      : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {submittingUpdate ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  <span>{updateStatus === "Completed" ? "Mark As Completed" : "Save Updates"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
