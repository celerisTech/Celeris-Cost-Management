"use client";

import React, { useState, useEffect } from "react";
import {
  Headphones,
  User,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Edit2,
  RefreshCw,
  Send,
  X
} from "lucide-react";

export default function LiveHostSupportSection({ selectedProject }) {
  const [customerName, setCustomerName] = useState("");
  const [customerFeedback, setCustomerFeedback] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [feedbacks, setFeedbacks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alertInfo, setAlertInfo] = useState({ show: false, message: "", type: "info" });

  const showAlert = (message, type = "info") => {
    setAlertInfo({ show: true, message, type });
    setTimeout(() => {
      setAlertInfo((prev) => ({ ...prev, show: false }));
    }, 4000);
  };

  const fetchFeedbacks = async () => {
    if (!selectedProject?.CM_Project_ID) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/projects/live-host-support?projectId=${encodeURIComponent(
          selectedProject.CM_Project_ID
        )}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setFeedbacks(data.feedbacks || []);
        }
      }
    } catch (err) {
      console.error("Error fetching live host support feedbacks:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedbacks();
    setCustomerName("");
    setCustomerFeedback("");
    setEditingId(null);
  }, [selectedProject?.CM_Project_ID]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim()) {
      showAlert("Please enter the customer name", "warning");
      return;
    }
    if (!customerFeedback.trim()) {
      showAlert("Please enter the customer feedback", "warning");
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        // Edit existing feedback
        const res = await fetch("/api/projects/live-host-support", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supportId: editingId,
            customerName: customerName.trim(),
            customerFeedback: customerFeedback.trim()
          })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showAlert("Customer feedback updated successfully!", "success");
          setEditingId(null);
          setCustomerName("");
          setCustomerFeedback("");
          fetchFeedbacks();
        } else {
          showAlert(data.error || "Failed to update feedback", "error");
        }
      } else {
        // Create new feedback
        const res = await fetch("/api/projects/live-host-support", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: selectedProject.CM_Project_ID,
            customerName: customerName.trim(),
            customerFeedback: customerFeedback.trim()
          })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showAlert(data.message || "Customer feedback recorded successfully!", "success");
          if (selectedProject) {
            selectedProject.CM_Status = data.projectStatus || "Pending";
            selectedProject.feedbackCount = (parseInt(selectedProject.feedbackCount) || 0) + 1;
          }
          // Clear both fields after saving
          setCustomerName("");
          setCustomerFeedback("");
          setEditingId(null);
          fetchFeedbacks();
        } else {
          showAlert(data.error || "Failed to save feedback", "error");
        }
      }
    } catch (err) {
      console.error("Error saving customer feedback:", err);
      showAlert("Network error saving feedback", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditClick = (item) => {
    setEditingId(item.CM_Support_ID);
    setCustomerName(item.CM_Customer_Name);
    setCustomerFeedback(item.CM_Customer_Feedback);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setCustomerName("");
    setCustomerFeedback("");
  };

  const handleDeleteClick = async (supportId) => {
    if (!confirm("Are you sure you want to delete this customer feedback?")) return;
    try {
      const res = await fetch(
        `/api/projects/live-host-support?supportId=${encodeURIComponent(supportId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (res.ok && data.success) {
        showAlert(data.message || "Feedback deleted successfully. Project status moved to Pending.", "success");
        if (editingId === supportId) {
          handleCancelEdit();
        }
        if (selectedProject) {
          selectedProject.CM_Status = data.projectStatus || "Pending";
          selectedProject.feedbackCount = Math.max(0, (parseInt(selectedProject.feedbackCount) || 1) - 1);
        }
        fetchFeedbacks();
      } else {
        showAlert(data.error || "Failed to delete feedback", "error");
      }
    } catch (err) {
      console.error("Error deleting feedback:", err);
      showAlert("Network error deleting feedback", "error");
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    try {
      return new Date(dateStr).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Alert banner */}
      {alertInfo.show && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            alertInfo.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : alertInfo.type === "warning"
              ? "bg-amber-50 text-amber-800 border border-amber-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {alertInfo.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{alertInfo.message}</span>
        </div>
      )}

      {/* Main Form: Directly visible */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-sky-500 to-blue-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
              <Headphones className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                {editingId ? "Edit Customer Feedback" : "Live Host Support"}
              </h3>
              <p className="text-xs text-sky-100">
                {editingId
                  ? "Update the customer feedback details below"
                  : "Record and manage customer feedback after deployment"}
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3 py-1 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Customer Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Name of the Customer <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter customer name..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-slate-900 bg-white placeholder:text-slate-400 placeholder:opacity-100"
              />
            </div>
          </div>

          {/* Customer Feedback */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Feedback of the Customer <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <textarea
                rows={4}
                required
                value={customerFeedback}
                onChange={(e) => setCustomerFeedback(e.target.value)}
                placeholder="What is the customer's feedback on the live hosted solution, experience, or issues..."
                className="w-full p-3 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition resize-none text-slate-900 bg-white placeholder:text-slate-400 placeholder:opacity-100"
              />
            </div>
          </div>

          {/* Action button */}
          <div className="flex justify-end gap-2 pt-2">
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting
                  ? "Saving..."
                  : editingId
                  ? "Update Feedback"
                  : "Save Customer Feedback"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Customer Feedback History List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-slate-500" />
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700">
              Customer Feedbacks ({feedbacks.length})
            </h4>
          </div>

          <button
            type="button"
            onClick={fetchFeedbacks}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
            Loading customer feedbacks...
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="p-10 text-center text-slate-400 space-y-1">
            <MessageSquare className="w-8 h-8 mx-auto text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No customer feedback recorded yet</p>
            <p className="text-[11px] text-slate-400">
              Submit the form above to record customer feedback for this project.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {feedbacks.map((item) => (
              <div
                key={item.CM_Support_ID}
                className="p-5 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      👤 {item.CM_Customer_Name}
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatDate(item.CM_Created_At)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap bg-slate-50 p-3 rounded-xl border border-slate-100">
                    "{item.CM_Customer_Feedback}"
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-start flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditClick(item)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 text-xs transition cursor-pointer"
                    title="Edit feedback"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteClick(item.CM_Support_ID)}
                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs transition cursor-pointer"
                    title="Delete feedback"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
