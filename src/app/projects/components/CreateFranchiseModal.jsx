"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Building2,
  X,
  User,
  Calendar,
  FileText,
  Phone,
  FolderGit2,
  Search,
  CheckCircle2,
  AlertCircle,
  Briefcase
} from "lucide-react";

export default function CreateFranchiseModal({
  isOpen,
  onClose,
  projects = [],
  onSuccess
}) {
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);
  const [title, setTitle] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [showMemberSuggestions, setShowMemberSuggestions] = useState(false);
  const [assignDate, setAssignDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState("Pending");
  const [completedDate, setCompletedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [remarks, setRemarks] = useState("");
  const [dateError, setDateError] = useState("");

  const [members, setMembers] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ show: false, message: "", type: "info" });

  // Fetch all members / employees
  useEffect(() => {
    if (!isOpen) return;
    const fetchMembers = async () => {
      setLoadingMembers(true);
      try {
        const res = await fetch("/api/projects?type=engineers");
        if (res.ok) {
          const data = await res.json();
          setMembers(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error("Failed to load members:", err);
      } finally {
        setLoadingMembers(false);
      }
    };
    fetchMembers();
  }, [isOpen]);

  // Filter members based on user typing
  const suggestedMembers = useMemo(() => {
    const q = memberSearchQuery.toLowerCase().trim();
    if (!q) return members;
    return members.filter((m) => {
      const name = (m.CM_Full_Name || m.name || "").toLowerCase();
      const role = (m.CM_Role_Description || m.role || "").toLowerCase();
      const email = (m.CM_Email || m.email || "").toLowerCase();
      return name.includes(q) || role.includes(q) || email.includes(q);
    });
  }, [members, memberSearchQuery]);

  const showAlert = (message, type = "info") => {
    setAlertInfo({ show: true, message, type });
    setTimeout(() => {
      setAlertInfo(prev => ({ ...prev, show: false }));
    }, 4000);
  };

  const handleSelectMember = (mem) => {
    const id = mem.CM_User_ID || mem.id;
    const name = mem.CM_Full_Name || mem.name;
    const role = mem.CM_Role_Description || mem.role;
    setSelectedMember(id);
    setMemberSearchQuery(`${name}${role ? ` (${role})` : ""}`);
    setShowMemberSuggestions(false);
  };

  const validateDates = (assign, due, comp, st) => {
    if (due && assign && due < assign) {
      const msg = `Due date cannot be earlier than assign date (${assign}).`;
      setDateError(msg);
      return false;
    }
    if (st === "Completed" && comp && assign && comp < assign) {
      const msg = `Completed date cannot be earlier than assign date (${assign}).`;
      setDateError(msg);
      return false;
    }
    setDateError("");
    return true;
  };

  const resetForm = () => {
    setTitle("");
    setSelectedProjectId("");
    setSelectedMember("");
    setMemberSearchQuery("");
    setShowMemberSuggestions(false);
    setAssignDate(new Date().toISOString().split("T")[0]);
    setDueDate("");
    setStatus("Pending");
    setCompletedDate(new Date().toISOString().split("T")[0]);
    setCustomerName("");
    setCustomerPhone("");
    setRemarks("");
    setDateError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      showAlert("Please enter a franchise task title", "warning");
      return;
    }
    if (!selectedMember) {
      showAlert("Please choose a team member to assign", "warning");
      return;
    }

    if (!validateDates(assignDate, dueDate, completedDate, status)) {
      showAlert(dateError || "Please check and correct the dates before saving.", "warning");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks/franchise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          title: title.trim(),
          projectId: selectedProjectId || null,
          memberId: selectedMember,
          assignDate,
          dueDate: dueDate || null,
          status,
          completedDate: status === "Completed" ? completedDate : null,
          remarks: remarks.trim() || null,
          customerName: customerName.trim() || null,
          customerPhone: customerPhone.trim() || null
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        showAlert("Franchise task created & assigned successfully!", "success");
        setTimeout(() => {
          resetForm();
          if (onSuccess) onSuccess(data);
          onClose();
        }, 800);
      } else {
        showAlert(data.error || "Failed to create franchise task", "error");
      }
    } catch (err) {
      console.error("Error creating franchise task:", err);
      showAlert(err?.message || "Network error creating franchise task", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-500 to-amber-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">Create Franchise Task</h3>
              <p className="text-xs text-amber-100">Assign task to a team member with follow-up tracking</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Alert notification */}
        {alertInfo.show && (
          <div className={`mx-6 mt-4 p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
            alertInfo.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : alertInfo.type === "warning"
              ? "bg-amber-50 text-amber-800 border border-amber-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}>
            {alertInfo.type === "success" ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{alertInfo.message}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Task Title */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              Franchise Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Customer site visit, Quotation follow-up, Partner meeting"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition text-slate-900 bg-white placeholder:text-slate-400 placeholder:opacity-100"
            />
          </div>

          {/* Project (Optional) */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              Project <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none bg-white transition text-slate-900"
            >
              <option value="">-- General Franchise Task (No Project) --</option>
              {projects.map((p) => (
                <option key={p.CM_Project_ID} value={p.CM_Project_ID}>
                  {p.CM_Project_Name} {p.CM_Project_Code ? `(${p.CM_Project_Code})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Choose Member - Searchable Combobox */}
          <div className="space-y-1 relative">
            <label className="block text-xs font-bold text-slate-700">
              Choose Member to Assign <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-slate-400" />
              </div>
              <input
                type="text"
                value={memberSearchQuery}
                onFocus={() => setShowMemberSuggestions(true)}
                onChange={(e) => {
                  setMemberSearchQuery(e.target.value);
                  setSelectedMember("");
                  setShowMemberSuggestions(true);
                }}
                placeholder="Type member name or role to choose..."
                className={`w-full pl-9 pr-9 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition ${
                  selectedMember ? "border-emerald-400 bg-emerald-50/30 text-emerald-900 font-medium" : "border-slate-200 text-slate-900 bg-white placeholder:text-slate-400 placeholder:opacity-100"
                }`}
              />
              {memberSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setMemberSearchQuery("");
                    setSelectedMember("");
                    setShowMemberSuggestions(false);
                  }}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Suggestions dropdown popup */}
            {showMemberSuggestions && (
              <div className="absolute z-20 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                {loadingMembers ? (
                  <div className="p-3 text-xs text-slate-500 text-center">Loading members...</div>
                ) : suggestedMembers.length === 0 ? (
                  <div className="p-3 text-xs text-slate-400 text-center italic">No matching members found</div>
                ) : (
                  suggestedMembers.map((m) => {
                    const id = m.CM_User_ID || m.id;
                    const name = m.CM_Full_Name || m.name;
                    const role = m.CM_Role_Description || m.role;
                    const isSelected = selectedMember === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectMember(m)}
                        className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-amber-50 transition-colors cursor-pointer ${
                          isSelected ? "bg-amber-50 text-amber-900 font-bold" : "text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[10px]">
                            {name ? name.charAt(0) : "U"}
                          </div>
                          <div>
                            <p className="font-semibold">{name}</p>
                            {role && <p className="text-[10px] text-slate-400">{role}</p>}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Dates: Assign & Due */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Assign Date</label>
              <input
                type="date"
                value={assignDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setAssignDate(val);
                  validateDates(val, dueDate, completedDate, status);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none text-slate-900 bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Due Date</label>
              <input
                type="date"
                min={assignDate || undefined}
                value={dueDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setDueDate(val);
                  validateDates(assignDate, val, completedDate, status);
                }}
                className={`w-full px-3 py-2 text-sm border rounded-lg outline-none transition text-slate-900 bg-white ${
                  dateError && (dueDate && assignDate && dueDate < assignDate)
                    ? "border-rose-400 bg-rose-50/20 text-rose-900 ring-1 ring-rose-400 focus:ring-rose-500"
                    : "border-slate-200 focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                }`}
              />
            </div>
          </div>

          {/* Date Error Warning */}
          {dateError && (
            <div className="flex items-center gap-2 p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs font-semibold animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{dateError}</span>
            </div>
          )}

          {/* Status & Completed Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">Task Status</label>
              <select
                value={status}
                onChange={(e) => {
                  const val = e.target.value;
                  setStatus(val);
                  validateDates(assignDate, dueDate, completedDate, val);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none bg-white text-slate-900 font-medium"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            {status === "Completed" && (
              <div className="space-y-1 animate-in fade-in duration-150">
                <label className="block text-xs font-bold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Completed Date *</span>
                </label>
                <input
                  type="date"
                  required
                  min={assignDate || undefined}
                  value={completedDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCompletedDate(val);
                    validateDates(assignDate, dueDate, val, status);
                  }}
                  className="w-full px-3 py-2 text-sm border border-emerald-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-emerald-950 bg-white font-medium shadow-2xs"
                />
              </div>
            )}
          </div>



          {/* Remarks / Scope */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              Remarks / Notes <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Scope details, meeting address, customer notes..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none resize-none text-slate-900 bg-white placeholder:text-slate-400 placeholder:opacity-100"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !!dateError || (dueDate && assignDate && dueDate < assignDate)}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Building2 className="w-4 h-4" />
              <span>{submitting ? "Assigning..." : "Assign Franchise Task"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

