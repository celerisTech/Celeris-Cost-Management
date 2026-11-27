"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Building2,
  X,
  Phone,
  User,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  RefreshCw,
  FolderGit2,
  Plus,
  Trash2,
  Pencil
} from "lucide-react";

export default function UserFranchiseModal({
  isOpen,
  onClose,
  tasks = [],
  onRefresh,
  loading = false
}) {
  const [filterStatus, setFilterStatus] = useState("Pending");
  const [updatingTask, setUpdatingTask] = useState(null);
  const [editingFollowUp, setEditingFollowUp] = useState(null); // { task, index, name, phone, date, notes }
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [deletingFollowUpKey, setDeletingFollowUpKey] = useState(null);
  const [updateStatus, setUpdateStatus] = useState("Pending");
  const [completedDate, setCompletedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [followUpNeeded, setFollowUpNeeded] = useState(false);
  const [followUps, setFollowUps] = useState([{ name: "", phone: "", date: "", notes: "" }]);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ show: false, message: "", type: "info" });

  const isMountedRef = useRef(true);
  const alertTimerRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setFilterStatus("Pending");
      setUpdatingTask(null);
      setEditingFollowUp(null);
    }
  }, [isOpen]);

  const showAlert = (message, type = "info") => {
    if (!isMountedRef.current) return;
    setAlertInfo({ show: true, message, type });
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setAlertInfo(prev => ({ ...prev, show: false }));
      }
    }, 4000);
  };

  const pendingCount = useMemo(() => {
    return tasks.filter(t => t.CM_Status !== "Completed" || t.CM_Follow_Up_Needed === "Yes").length;
  }, [tasks]);

  const completedCount = useMemo(() => {
    return tasks.filter(t => t.CM_Status === "Completed").length;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    if (filterStatus === "Completed") {
      return tasks.filter(t => t.CM_Status === "Completed");
    }
    // Default Pending: all assigned tasks that are pending or have follow-ups
    return tasks.filter(t => t.CM_Status !== "Completed" || t.CM_Follow_Up_Needed === "Yes");
  }, [tasks, filterStatus]);

  const handleSaveFollowUpEdit = async (e) => {
    e.preventDefault();
    if (!editingFollowUp) return;

    const todayStr = new Date().toISOString().split("T")[0];
    if (editingFollowUp.date && editingFollowUp.date < todayStr) {
      showAlert("Follow-up date cannot be in the past", "error");
      return;
    }

    setSavingFollowUp(true);

    try {
      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_followup",
          franchiseTaskId: editingFollowUp.task.CM_Franchise_Task_ID,
          taskCode: editingFollowUp.task.CM_Task_Code || editingFollowUp.task.CM_Task_ID,
          followUpIndex: editingFollowUp.index,
          name: editingFollowUp.name,
          phone: editingFollowUp.phone,
          date: editingFollowUp.date,
          notes: editingFollowUp.notes
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Follow-up contact details and date updated successfully!", "success");
        setEditingFollowUp(null);
        if (onRefresh) onRefresh();
      } else {
        showAlert(data.error || "Failed to update follow-up", "error");
      }
    } catch (err) {
      console.error(err);
      showAlert("An error occurred while updating follow-up", "error");
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleDeleteFollowUp = async (task, index, customerName) => {
    const nameDisplay = customerName ? `for "${customerName}"` : "";
    if (!window.confirm(`Are you sure you want to delete this follow-up contact ${nameDisplay}?`)) {
      return;
    }

    const key = `${task.CM_Franchise_Task_ID || task.CM_Task_Code || task.CM_Task_ID}-${index}`;
    setDeletingFollowUpKey(key);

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
        showAlert("Follow-up deleted successfully!", "success");
        if (editingFollowUp && editingFollowUp.index === index) {
          setEditingFollowUp(null);
        }
        if (onRefresh) onRefresh();
      } else {
        showAlert(data.error || "Failed to delete follow-up", "error");
      }
    } catch (err) {
      console.error(err);
      showAlert("An error occurred while deleting follow-up", "error");
    } finally {
      setDeletingFollowUpKey(null);
    }
  };

  const handleQuickComplete = async (task) => {
    if (!confirm(`Mark "${task.CM_Title || task.CM_Task_Name}" as Completed?`)) return;
    try {
      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          taskCode: task.CM_Task_Code || task.CM_Task_ID,
          franchiseTaskId: task.CM_Franchise_Task_ID,
          status: "Completed",
          followUpNeeded: "No",
          customerName: task.CM_Customer_Name,
          customerPhone: task.CM_Customer_Phone,
          followUpNotes: task.CM_Follow_Up_Notes,
          followUps: task.CM_Follow_Ups,
          remarks: task.CM_Remarks
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Task marked as Completed!", "success");
        if (onRefresh) onRefresh();
      } else {
        showAlert(data.error || "Failed to complete task", "error");
      }
    } catch (e) {
      console.error(e);
      showAlert("Error completing task", "error");
    }
  };

  const handleOpenUpdate = (task) => {
    setUpdatingTask(task);
    setUpdateStatus(task.CM_Status || "Pending");
    const cd = task.CM_Completed_Date
      ? new Date(task.CM_Completed_Date).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0];
    setCompletedDate(cd);
    setFollowUpNeeded(task.CM_Follow_Up_Needed === "Yes");
    setRemarks(task.CM_Remarks || "");

    let initialFollowUps = [];
    if (task.CM_Follow_Ups) {
      try {
        const parsed = typeof task.CM_Follow_Ups === 'string' ? JSON.parse(task.CM_Follow_Ups) : task.CM_Follow_Ups;
        if (Array.isArray(parsed) && parsed.length > 0) {
          initialFollowUps = parsed.map(f => ({
            name: f.name || f.customerName || '',
            phone: f.phone || f.customerPhone || '',
            date: f.date || f.followUpDate || '',
            notes: f.notes || f.followUpNotes || ''
          }));
        }
      } catch (e) {
        console.error("Error parsing follow_ups:", e);
      }
    }

    if (initialFollowUps.length === 0) {
      if (task.CM_Customer_Name || task.CM_Customer_Phone || task.CM_Follow_Up_Notes) {
        initialFollowUps = [{
          name: task.CM_Customer_Name || '',
          phone: task.CM_Customer_Phone || '',
          date: task.CM_Due_Date ? String(task.CM_Due_Date).split('T')[0] : '',
          notes: task.CM_Follow_Up_Notes || ''
        }];
      } else {
        initialFollowUps = [{ name: '', phone: '', date: '', notes: '' }];
      }
    }

    setFollowUps(initialFollowUps);
  };

  const handleSaveUpdate = async (e) => {
    e.preventDefault();
    if (!updatingTask) return;
    setSubmitting(true);

    try {
      const validFollowUps = followUps.filter(
        f => f && (f.name?.trim() || f.phone?.trim() || f.notes?.trim() || f.date?.trim())
      );

      const primaryName = validFollowUps?.[0]?.name?.trim() || null;
      const primaryPhone = validFollowUps?.[0]?.phone?.trim() || null;
      const primaryNotes = validFollowUps?.[0]?.notes?.trim() || null;

      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          taskCode: updatingTask.CM_Task_Code || updatingTask.CM_Task_ID,
          franchiseTaskId: updatingTask.CM_Franchise_Task_ID,
          status: updateStatus,
          completedDate: updateStatus === "Completed" ? completedDate : null,
          followUpNeeded: followUpNeeded ? "Yes" : "No",
          customerName: primaryName,
          customerPhone: primaryPhone,
          followUpNotes: primaryNotes,
          followUps: validFollowUps,
          remarks: remarks.trim() || null
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Franchise task updated successfully!", "success");
        setUpdatingTask(null);
        if (onRefresh) onRefresh();
      } else {
        showAlert(data.error || "Failed to update task", "error");
      }
    } catch (err) {
      console.error(err);
      showAlert("An error occurred while updating the task", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "-";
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

  const parseTaskFollowUps = (task) => {
    if (task.CM_Follow_Ups) {
      try {
        const parsed = typeof task.CM_Follow_Ups === 'string' ? JSON.parse(task.CM_Follow_Ups) : task.CM_Follow_Ups;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    if (task.CM_Customer_Name || task.CM_Customer_Phone || task.CM_Follow_Up_Notes) {
      return [{
        name: task.CM_Customer_Name,
        phone: task.CM_Customer_Phone,
        date: task.CM_Due_Date ? String(task.CM_Due_Date).split('T')[0] : null,
        notes: task.CM_Follow_Up_Notes
      }];
    }
    return [];
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-5xl xl:max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shadow-xs">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold tracking-tight">
                  My Assigned Franchise Tasks
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-xs font-bold text-white">
                  {pendingCount}
                </span>
              </div>
              <p className="text-xs text-amber-100">
                Franchise visits, partner centers, and customer follow-up actions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
                title="Refresh tasks"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Alert Notification */}
        {alertInfo.show && (
          <div className={`mx-4 mt-3 p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
            alertInfo.type === "success" 
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}>
            {alertInfo.type === "success" ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{alertInfo.message}</span>
          </div>
        )}

        {/* Filter Bar: Only Pending and Completed */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 mr-1">Filter:</span>
            {["Pending", "Completed"].map((status) => {
              const count = status === "Pending" ? pendingCount : completedCount;
              const isActive = filterStatus === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilterStatus(status)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? "bg-amber-500 text-white shadow-xs"
                      : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span>{status}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="text-xs text-slate-500 font-medium">
            Showing {filteredTasks.length} {filterStatus.toLowerCase()} task{filteredTasks.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {updatingTask ? (
            /* Update Task Form */
            <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 sm:p-6 space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between border-b border-amber-200 pb-3">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    {updatingTask.CM_Title || updatingTask.CM_Task_Name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setUpdatingTask(null)}
                  className="px-3 py-1 text-xs text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-md font-semibold cursor-pointer shadow-xs"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleSaveUpdate} className="space-y-4">
                {/* Status & Follow-up Needed */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-3.5 rounded-xl border border-amber-200 shadow-xs">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Task Status
                    </label>
                    <select
                      value={updateStatus}
                      onChange={(e) => setUpdateStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium text-slate-900 focus:ring-2 focus:ring-amber-500 outline-none"
                    >
                      <option value="Pending" className="text-slate-900 bg-white font-medium">Pending</option>
                      <option value="Completed" className="text-slate-900 bg-white font-medium">Completed</option>
                    </select>
                  </div>

                  {updateStatus === "Completed" ? (
                    <div>
                      <label className="block text-xs font-bold text-emerald-800 mb-1 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Completed Date *</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={completedDate}
                        onChange={(e) => setCompletedDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-emerald-300 rounded-lg bg-white font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Customer Follow-up Needed?
                      </label>
                      <div className="flex items-center gap-4 pt-1.5">
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                          <input
                            type="radio"
                            name="followUp"
                            checked={followUpNeeded === true}
                            onChange={() => setFollowUpNeeded(true)}
                            className="text-amber-600 focus:ring-amber-500"
                          />
                          <span>Yes</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer">
                          <input
                            type="radio"
                            name="followUp"
                            checked={followUpNeeded === false}
                            onChange={() => setFollowUpNeeded(false)}
                            className="text-amber-600 focus:ring-amber-500"
                          />
                          <span>No</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Follow-ups Table View (Easy to analyze multiple follow-ups) */}
                {followUpNeeded && (
                  <div className="space-y-2 pt-2 border-t border-amber-200">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <span>📋 Customer Follow-up Table</span>
                        <span className="text-[11px] text-amber-700 font-normal">({followUps.length} follow-up record{followUps.length !== 1 ? 's' : ''})</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setFollowUps([...followUps, { name: "", phone: "", date: "", notes: "" }])}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-xs font-bold transition shadow-xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Row</span>
                      </button>
                    </div>

                    <div className="border border-amber-200 rounded-xl overflow-hidden bg-white shadow-xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-amber-100/70 border-b border-amber-200 text-slate-800 font-bold uppercase text-[10px] tracking-wider">
                              <th className="py-2.5 px-3 w-8 text-center border-r border-amber-200/60">#</th>
                              <th className="py-2.5 px-3 min-w-[150px] border-r border-amber-200/60">Customer Name <span className="text-rose-500">*</span></th>
                              <th className="py-2.5 px-3 min-w-[140px] border-r border-amber-200/60">Phone / Mobile <span className="text-rose-500">*</span></th>
                              <th className="py-2.5 px-3 min-w-[130px] border-r border-amber-200/60">Follow-up Date</th>
                              <th className="py-2.5 px-3 min-w-[200px]">Follow-up Notes / Discussion</th>
                              <th className="py-2.5 px-2 w-12 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {followUps.map((fu, idx) => (
                              <tr key={idx} className="hover:bg-amber-50/40 transition-colors">
                                <td className="py-2 px-3 text-center text-slate-400 font-bold border-r border-slate-100">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 border-r border-slate-100">
                                  <input
                                    type="text"
                                    value={fu.name || ""}
                                    onChange={(e) => {
                                      const updated = [...followUps];
                                      updated[idx].name = e.target.value;
                                      setFollowUps(updated);
                                    }}
                                    placeholder="e.g. John Doe"
                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 outline-none"
                                  />
                                </td>
                                <td className="py-2 px-3 border-r border-slate-100">
                                  <input
                                    type="text"
                                    value={fu.phone || ""}
                                    onChange={(e) => {
                                      const updated = [...followUps];
                                      updated[idx].phone = e.target.value;
                                      setFollowUps(updated);
                                    }}
                                    placeholder="10-digit number"
                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 outline-none"
                                  />
                                </td>
                                <td className="py-2 px-3 border-r border-slate-100">
                                  <input
                                    type="date"
                                    min={new Date().toISOString().split("T")[0]}
                                    value={fu.date || ""}
                                    onChange={(e) => {
                                      const updated = [...followUps];
                                      updated[idx].date = e.target.value;
                                      setFollowUps(updated);
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 bg-white text-slate-900 font-medium outline-none"
                                  />
                                </td>
                                <td className="py-2 px-3">
                                  <input
                                    type="text"
                                    value={fu.notes || ""}
                                    onChange={(e) => {
                                      const updated = [...followUps];
                                      updated[idx].notes = e.target.value;
                                      setFollowUps(updated);
                                    }}
                                    placeholder="Follow-up discussion, quote details..."
                                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-amber-500 bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 outline-none"
                                  />
                                </td>
                                <td className="py-2 px-2 text-center">
                                  {followUps.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() => setFollowUps(followUps.filter((_, i) => i !== idx))}
                                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                                      title="Remove follow-up row"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Status Remarks */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Work Remarks / Status Notes
                  </label>
                  <textarea
                    rows={2}
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Enter any work notes, completed action items, or remarks..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-amber-200">
                  <button
                    type="button"
                    onClick={() => setUpdatingTask(null)}
                    className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{submitting ? "Saving..." : "Save Update"}</span>
                  </button>
                </div>
              </form>
            </div>
          ) : filteredTasks.length === 0 ? (
            /* Empty State */
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl">
              <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-slate-700">No Franchise Tasks Found</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {filterStatus === "All" 
                  ? "You do not have any franchise tasks assigned at this moment." 
                  : `No tasks found matching "${filterStatus}" status.`}
              </p>
            </div>
          ) : (
            /* Full Width List View */
            <div className="flex flex-col gap-3.5">
              {filteredTasks.map((t) => {
                const hasFollowUp = t.CM_Follow_Up_Needed === "Yes";
                const isCompleted = t.CM_Status === "Completed" && !hasFollowUp;
                const taskFollowUps = parseTaskFollowUps(t);

                return (
                  <div
                    key={t.CM_Franchise_Task_ID || t.CM_Task_Code || t.CM_Task_ID}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:shadow-md transition-all flex flex-col gap-3 border-l-4 border-l-amber-500"
                  >
                    {/* Header Row: Title & Project on Left, Status & Action Buttons on Right */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-slate-100">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                            {t.CM_Title || t.CM_Task_Name}
                          </h4>
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                            isCompleted
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}>
                            {isCompleted ? "Completed" : "Pending"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <FolderGit2 className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                          <span className="font-medium text-slate-700 truncate">
                            {t.CM_Project_Name || "General Franchise Work"}
                          </span>
                        </div>
                      </div>

                      {/* Header Actions */}
                      <div className="flex items-center gap-2 flex-wrap self-end sm:self-center flex-shrink-0">
                        {isCompleted && (
                          <span className="text-emerald-700 font-semibold flex items-center gap-1 text-xs sm:mr-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Completed: {formatDate(t.CM_Completed_Date || t.CM_Due_Date)}</span>
                          </span>
                        )}
                        {!isCompleted && (
                          <button
                            type="button"
                            onClick={() => handleQuickComplete(t)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 active:scale-95"
                            title="Mark task as finished"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark as Completed</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenUpdate(t)}
                          className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
                        >
                          Update Task
                        </button>
                      </div>
                    </div>

                    {/* Structured Follow-ups Table (Full Width) */}
                    {taskFollowUps.length > 0 && (
                      <div className="border border-amber-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                        <div className="bg-amber-100/70 px-3.5 py-1.5 flex items-center justify-between border-b border-amber-200">
                          <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                            📞 Follow-up Contacts ({taskFollowUps.length})
                          </span>
                          {t.CM_Follow_Up_Needed === "Yes" && !isCompleted && (
                            <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              Follow-up Required
                            </span>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-amber-100 text-slate-600 bg-amber-50/50 text-[11px]">
                                <th className="py-2 px-3.5 font-semibold w-44">Customer</th>
                                <th className="py-2 px-3.5 font-semibold w-40">Phone</th>
                                <th className="py-2 px-3.5 font-semibold whitespace-nowrap w-36">Follow-up Date</th>
                                <th className="py-2 px-3.5 font-semibold">Notes</th>
                                <th className="py-2 px-3.5 font-semibold text-center w-36">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-amber-100/60">
                              {taskFollowUps.map((fu, fIdx) => (
                                <tr key={fIdx} className="hover:bg-amber-50/40 transition-colors">
                                  <td className="py-2 px-3.5 font-semibold text-slate-800">
                                    {fu.name || t.CM_Customer_Name || "-"}
                                  </td>
                                  <td className="py-2 px-3.5 whitespace-nowrap">
                                    {(fu.phone || t.CM_Customer_Phone) ? (
                                      <a href={`tel:${fu.phone || t.CM_Customer_Phone}`} className="text-blue-600 hover:underline flex items-center gap-1.5 font-medium">
                                        <Phone className="w-3 h-3 text-slate-400" />
                                        {fu.phone || t.CM_Customer_Phone}
                                      </a>
                                    ) : "-"}
                                  </td>
                                  <td className="py-2 px-3.5 whitespace-nowrap text-slate-600">
                                    {fu.date ? (
                                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                        <Calendar className="w-3 h-3 text-amber-600" />
                                        {formatDate(fu.date)}
                                      </span>
                                    ) : "-"}
                                  </td>
                                  <td className="py-2 px-3.5 text-slate-700 whitespace-normal break-words">
                                    {fu.notes || <span className="text-slate-400 italic">No notes</span>}
                                  </td>
                                  <td className="py-2 px-3.5 text-center whitespace-nowrap">
                                    <div className="flex items-center justify-center gap-2">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingFollowUp({
                                            task: t,
                                            index: fIdx,
                                            name: fu.name || t.CM_Customer_Name || "",
                                            phone: fu.phone || t.CM_Customer_Phone || "",
                                            date: fu.date || (t.CM_Due_Date ? String(t.CM_Due_Date).split("T")[0] : ""),
                                            notes: fu.notes || ""
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded text-xs font-bold transition shadow-2xs cursor-pointer"
                                        title="Edit this person details (Name, Mobile, Notes, Date)"
                                      >
                                        <Pencil className="w-3 h-3 text-amber-700" />
                                        <span>Edit</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={deletingFollowUpKey === `${t.CM_Franchise_Task_ID || t.CM_Task_Code || t.CM_Task_ID}-${fIdx}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteFollowUp(t, fIdx, fu.name || t.CM_Customer_Name);
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded text-xs font-bold transition shadow-2xs cursor-pointer disabled:opacity-50"
                                        title="Delete this follow-up"
                                      >
                                        {deletingFollowUpKey === `${t.CM_Franchise_Task_ID || t.CM_Task_Code || t.CM_Task_ID}-${fIdx}` ? (
                                          <RefreshCw className="w-3 h-3 animate-spin text-rose-600" />
                                        ) : (
                                          <Trash2 className="w-3 h-3 text-rose-600" />
                                        )}
                                        <span>Delete</span>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Remarks if any */}
                    {t.CM_Remarks && (
                      <p className="text-xs text-slate-600 bg-slate-50/80 p-2.5 rounded-lg border border-slate-200">
                        <strong className="text-slate-700">Remarks:</strong> {t.CM_Remarks}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold rounded-lg shadow-xs cursor-pointer transition"
          >
            Close
          </button>
        </div>
      </div>

      {/* Focused Edit Follow-up Contact Dialog */}
      {editingFollowUp && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div 
            className="bg-white rounded-2xl shadow-2xl border border-amber-200 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                  <Pencil className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h4 className="font-bold text-sm leading-tight">Edit Follow-up Contact</h4>
                  <p className="text-[11px] text-amber-100 truncate max-w-[260px]">
                    {editingFollowUp.task.CM_Title || editingFollowUp.task.CM_Task_Name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingFollowUp(null)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveFollowUpEdit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Customer / Contact Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingFollowUp.name}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, name: e.target.value })}
                  placeholder="e.g. John Doe / Client Name"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mobile / Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={editingFollowUp.phone}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, phone: e.target.value })}
                  placeholder="10-digit mobile number"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-amber-600" />
                    <span>Follow-up Date</span>
                  </span>
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={editingFollowUp.date || ""}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, date: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Follow-up Notes / Discussion Details
                </label>
                <textarea
                  rows={3}
                  value={editingFollowUp.notes || ""}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, notes: e.target.value })}
                  placeholder="e.g. Quotation discussed, client requested callback on payment terms..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 font-medium placeholder:text-slate-400 placeholder:opacity-100 focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={deletingFollowUpKey !== null}
                  onClick={() => handleDeleteFollowUp(editingFollowUp.task, editingFollowUp.index, editingFollowUp.name)}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {deletingFollowUpKey !== null ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-rose-600" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  <span>Delete Follow-up</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingFollowUp(null)}
                    className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingFollowUp}
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    {savingFollowUp && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{savingFollowUp ? "Saving..." : "Save Contact Details"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
