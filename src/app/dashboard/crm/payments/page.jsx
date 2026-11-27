"use client";

import { useState, useEffect } from "react";
import LoadingState from "@/app/components/LoadingState";
import AlertModal from "@/app/components/AlertModal";
import {
  CreditCard, Plus, Search, Filter, Calendar, IndianRupee,
  ChevronLeft, ChevronRight, X, Check, Eye, Trash2, Edit2,
  Download, Loader2, AlertCircle, CheckCircle2, Building2,
  TrendingUp, Clock, FileText, Receipt, ArrowUpRight, ArrowDownLeft, RotateCcw
} from "lucide-react";
import { useAuthStore } from "../../../store/useAuthScreenStore";
import toast from "react-hot-toast";

const PAYMENT_TYPE_OPTIONS = ["Advance", "Partial Payment", "Final Payment", "Domain Payment", "AMC"];
const PAYMENT_STATUS_OPTIONS = ["Pending", "Paid", "Failed"];

const STATUS_COLORS = {
  "Pending": "bg-amber-100 text-amber-700 border-amber-200",
  "Paid": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Failed": "bg-red-100 text-red-700 border-red-200",
};

const TYPE_COLORS = {
  "Advance": "bg-blue-100 text-[#A64D20]",
  "Partial Payment": "bg-purple-100 text-purple-700",
  "Final Payment": "bg-indigo-100 text-indigo-700",
  "Domain Payment": "bg-teal-100 text-teal-700",
  "AMC": "bg-amber-100 text-amber-700",
};

export default function PaymentsPage() {
  const { user } = useAuthStore();
  const [payments, setPayments] = useState([]);
  const [leads, setLeads] = useState([]);
  const [pendingAmcs, setPendingAmcs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [leadFilter, setLeadFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [viewMode, setViewMode] = useState("table"); // "table" or "grid"
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [selectedLeadSummary, setSelectedLeadSummary] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leadSearchText, setLeadSearchText] = useState("");
  const [showLeadSuggestions, setShowLeadSuggestions] = useState(false);

  // Custom Confirmation Modal State
  const [confirmConfig, setConfirmConfig] = useState({
    show: false,
    title: '',
    message: '',
    confirmText: 'Confirm',
    cancelText: 'Cancel',
    type: 'danger',
    onConfirm: null
  });

  const showConfirm = ({ title, message, confirmText = 'Yes, Delete', cancelText = 'Cancel', type = 'danger', onConfirm }) => {
    setConfirmConfig({
      show: true,
      title,
      message,
      confirmText,
      cancelText,
      type,
      onConfirm
    });
  };

  const closeConfirm = () => {
    setConfirmConfig(prev => ({ ...prev, show: false }));
  };

  const filteredLeads = leads.filter(l =>
    l.CM_Client_Name?.toLowerCase().includes(leadSearchText.toLowerCase()) ||
    l.CM_Company_Name?.toLowerCase().includes(leadSearchText.toLowerCase())
  );

  const [formData, setFormData] = useState({
    CM_Lead_ID: "",
    CM_Payment_Date: new Date().toISOString().split('T')[0],
    CM_Payment_Type: "Advance",
    CM_Amount: "",
    CM_Payment_Mode: "Cash",
    CM_Reference_Number: "",
    CM_Payment_Status: "Paid",
    CM_Receipt_URL: "",
    CM_Remarks: "",
    CM_AMC_ID: ""
  });

  useEffect(() => {
    fetchPayments();
    fetchStats();
  }, [page, leadFilter, statusFilter, fromDate, toDate, search, limit]);

  useEffect(() => {
    fetchLeads();
  }, []);

  useEffect(() => {
    if (!isModalOpen || !leadSearchText.trim() || formData.CM_Lead_ID) return;
    const timer = setTimeout(() => {
      fetchLeads(leadSearchText.trim());
    }, 400);
    return () => clearTimeout(timer);
  }, [leadSearchText, isModalOpen, formData.CM_Lead_ID]);

  useEffect(() => {
    if (formData.CM_Lead_ID) {
      fetchLeadSummary(formData.CM_Lead_ID);
      fetchPendingAmcs(formData.CM_Lead_ID);
    } else {
      setSelectedLeadSummary(null);
      setPendingAmcs([]);
    }
  }, [formData.CM_Lead_ID]);

  const fetchPendingAmcs = async (leadId) => {
    try {
      const res = await fetch(`/api/sales-amc?leadId=${leadId}&status=Pending`);
      const data = await res.json();
      if (res.ok) {
        setPendingAmcs(data.amcs || []);
      }
    } catch (error) {
      console.error("Error fetching pending AMCs:", error);
    }
  };

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        leadId: leadFilter,
        status: statusFilter,
        fromDate,
        toDate,
        search
      });
      const res = await fetch(`/api/sales-payments?${params}`);
      const data = await res.json();
      if (res.ok) {
        setPayments(data.payments);
        setTotal(data.total);
      }
    } catch (error) {
      toast.error("Failed to fetch payments");
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const params = new URLSearchParams({
        type: "dashboard",
        fromDate,
        toDate
      });
      const res = await fetch(`/api/sales-payments?${params}`);
      const data = await res.json();
      if (res.ok) setStats(data.stats);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchLeads = async (searchQuery = "") => {
    try {
      const url = searchQuery ? `/api/sales-leads?limit=100&search=${encodeURIComponent(searchQuery)}` : "/api/sales-leads?limit=10000";
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        if (searchQuery) {
          setLeads((prev) => {
            const existingIds = new Set(prev.map((l) => l.CM_Lead_ID));
            const newLeads = (data.leads || []).filter((l) => !existingIds.has(l.CM_Lead_ID));
            return [
              ...prev,
              ...newLeads
            ];
          });
        } else {
          setLeads(data.leads || []);
        }
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchLeadSummary = async (leadId) => {
    try {
      const res = await fetch(`/api/sales-payments?type=lead-summary&leadId=${leadId}`);
      const data = await res.json();
      if (res.ok) setSelectedLeadSummary(data);
    } catch (error) {
      console.error(error);
    }
  };

  const openAddModal = () => {
    setFormData({
      CM_Lead_ID: "",
      CM_Payment_Date: new Date().toISOString().split('T')[0],
      CM_Payment_Type: "Advance",
      CM_Amount: "",
      CM_Payment_Mode: "Online",
      CM_Reference_Number: "",
      CM_Payment_Status: "Paid",
      CM_Receipt_URL: "",
      CM_Remarks: "",
      CM_AMC_ID: ""
    });
    setLeadSearchText("");
    setSelectedPayment(null);
    setIsModalOpen(true);
  };

  const openEditModal = (payment) => {
    setFormData({
      ...payment
    });
    const matchingLead = leads.find((l) => l.CM_Lead_ID == payment.CM_Lead_ID);
    setLeadSearchText(matchingLead ? `${matchingLead.CM_Client_Name} - ${matchingLead.CM_Company_Name || "Individual"}` : "");
    setSelectedPayment(payment);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const method = selectedPayment ? "PUT" : "POST";
      const url = selectedPayment ? `/api/sales-payments?_method=PUT` : "/api/sales-payments";
      const payload = {
        ...formData,
        CM_Created_By: user?.id,
        CM_Updated_By: user?.id
      };
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(selectedPayment ? "Payment updated" : "Payment recorded");
        setIsModalOpen(false);
        fetchPayments();
        fetchStats();
      } else {
        const error = await res.json();
        toast.error(error.error || "Operation failed");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (paymentId) => {
    showConfirm({
      title: "Delete Payment Record?",
      message: "Are you sure you want to delete this payment record? This action cannot be undone.",
      confirmText: "Yes, Delete Payment",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/sales-payments?_method=DELETE`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              CM_Payment_ID: paymentId,
              CM_Updated_By: user?.id
            })
          });
          if (res.ok) {
            toast.success("Payment deleted");
            fetchPayments();
            fetchStats();
          } else {
            toast.error("Delete failed");
          }
        } catch (error) {
          toast.error("Delete failed");
        }
      }
    });
  };

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="flex flex-col h-[100dvh] bg-white overflow-hidden text-slate-800">
      {/* Ribbon / Top Toolbar */}
      <div className="bg-white border-b border-slate-300 p-2 sm:p-2.5 shadow-2xs shrink-0 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-2.5">
        {/* Title & Actions Row */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 pl-1">
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-sm border border-blue-100 shrink-0">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">Sales Payments</h1>
              <p className="text-[10px] text-slate-500 hidden sm:block">Track collections, advances, and pending balances</p>
            </div>
          </div>

          <button
            onClick={openAddModal}
            className="flex items-center gap-1.5 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors shrink-0"
            title="Record New Payment"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Record Payment</span>
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Search + Lead + Status pill */}
          <div className="flex items-center bg-slate-50 px-2 py-1 rounded-xs border border-slate-300 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
            <input
              type="text"
              placeholder="Search Ref #, client..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] text-slate-700 outline-none h-5 w-24 sm:w-36 placeholder-slate-400"
            />
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={leadFilter}
              onChange={(e) => { setLeadFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[120px] truncate"
            >
              <option value="">All Leads</option>
              {leads.map(l => <option key={l.CM_Lead_ID} value={l.CM_Lead_ID}>{l.CM_Client_Name} ({l.CM_Company_Name || "Ind"})</option>)}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[95px] truncate"
            >
              <option value="">All Statuses</option>
              {PAYMENT_STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Date Range Picker */}
          <div className="flex items-center bg-slate-50 px-2 py-1 rounded-xs border border-slate-300 shrink-0 gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            <span className="text-slate-400 text-[11px] font-medium">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => { setFromDate(""); setToDate(""); setPage(1); }}
                className="text-[10px] text-rose-600 font-bold hover:bg-rose-100 px-1 py-0.5 rounded transition-colors ml-0.5"
                title="Clear date range"
              >
                CLEAR
              </button>
            )}
          </div>

          {(search || leadFilter || statusFilter || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setLeadFilter("");
                setStatusFilter("");
                setSearch("");
                setFromDate("");
                setToDate("");
                setPage(1);
              }}
              className="h-7 px-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[11px] font-bold rounded-xs transition-colors"
              title="Reset Filters"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* KPI / Summary Ribbon Strip */}
      <div className="flex items-center bg-white border-b border-slate-300 overflow-x-auto scrollbar-none shrink-0 px-2 py-1.5 gap-2">
        {[
          { label: "Total Collected", value: stats?.total_collection || 0, icon: IndianRupee, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
          { label: "Pending Amount", value: stats?.pending_amount || 0, icon: Clock, color: "text-amber-700 bg-amber-50 border-amber-200" },
          { label: "Advance", value: stats?.advance_payments || 0, icon: ArrowUpRight, color: "text-[#A64D20] bg-blue-50 border-blue-200" },
          { label: "Domain", value: stats?.domain_payments || 0, icon: Receipt, color: "text-teal-700 bg-teal-50 border-teal-200" },
          { label: "Final", value: stats?.final_payments || 0, icon: CheckCircle2, color: "text-indigo-700 bg-indigo-50 border-indigo-200" },
        ].map((s, i) => (
          <div key={i} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xs border text-xs font-bold shrink-0 whitespace-nowrap ${s.color}`}>
            <s.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="font-semibold text-slate-600">{s.label}:</span>
            <span>₹{Number(s.value).toLocaleString("en-IN")}</span>
          </div>
        ))}
      </div>

      {/* Main Table Content */}
      <div className="flex-1 overflow-auto bg-white border border-slate-300 shadow-2xs rounded-xs min-h-0">
        {loading ? (
          <LoadingState fullscreen={false} message="Loading payments..." />
        ) : payments.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center gap-2.5 p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <CreditCard className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-gray-800">No Payment Records Found</h3>
            <p className="text-xs text-gray-500 max-w-sm">No payment records match your filters.</p>
          </div>
        ) : (
          <table className="w-full min-w-[1000px] text-left border-collapse table-fixed">
            <thead className="sticky top-0 z-10 shadow-sm">
              <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-12 text-center border border-slate-200 text-[#A64D20]">#</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-28 border border-slate-200 text-[#A64D20]">Date</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-48 border border-slate-200 text-[#A64D20]">Lead / Company</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-36 border border-slate-200 text-[#A64D20]">Payment Type</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-44 border border-slate-200 text-[#A64D20]">Mode & Ref</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-32 border border-slate-200 text-[#A64D20] text-right">Amount</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-24 border border-slate-200 text-[#A64D20] text-center">Status</th>
                <th className="px-2 py-2 text-[12px] font-bold uppercase w-24 border border-slate-200 text-[#A64D20] text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p, idx) => (
                <tr
                  key={p.CM_Payment_ID}
                  className={`hover:bg-blue-50/20 transition-colors ${idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                >
                  <td className="px-2 py-2 text-[12px] text-gray-500 text-center border border-slate-200">
                    {(page - 1) * limit + idx + 1}
                  </td>
                  <td className="px-2 py-2 border border-slate-200 text-[13px] text-slate-700 font-medium">
                    {p.CM_Payment_Date ? new Date(p.CM_Payment_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                  </td>
                  <td className="px-2 py-2 border border-slate-200">
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-800 leading-snug truncate">{p.CM_Client_Name}</span>
                      <span className="text-[12px] text-gray-500 flex items-center gap-1 mt-0.5 truncate">
                        <Building2 size={10} /> {p.CM_Company_Name || "Individual"}
                      </span>
                    </div>
                  </td>
                  <td className="px-2 py-2 border border-slate-200">
                    <span className={`px-2 py-0.5 rounded-sm text-[11px] font-bold ${TYPE_COLORS[p.CM_Payment_Type] || "bg-slate-100 text-slate-700"}`}>
                      {p.CM_Payment_Type}
                    </span>
                  </td>
                  <td className="px-2 py-2 border border-slate-200">
                    <p className="text-xs font-bold text-gray-700 flex items-center gap-1">
                      <CreditCard className="h-3 w-3 text-gray-400" /> {p.CM_Payment_Mode}
                    </p>
                    <p className="text-[11px] text-gray-500 truncate">{p.CM_Reference_Number || "No reference"}</p>
                  </td>
                  <td className="px-2 py-2 border border-slate-200 text-right font-bold text-emerald-600 text-[13px]">
                    ₹{Number(p.CM_Amount).toLocaleString("en-IN")}
                  </td>
                  <td className="px-2 py-2 border border-slate-200 text-center">
                    <span className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border ${STATUS_COLORS[p.CM_Payment_Status] || "bg-gray-100 text-gray-700"}`}>
                      {p.CM_Payment_Status}
                    </span>
                  </td>
                  <td className="px-2 py-2 border border-slate-200 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      {p.CM_Receipt_URL && (
                        <a
                          href={p.CM_Receipt_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-7 h-7 flex items-center justify-center rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-600 hover:text-indigo-700 transition-all hover:scale-105 shadow-sm border border-indigo-100 cursor-pointer"
                          title="View Receipt"
                        >
                          <Receipt size={13} />
                        </a>
                      )}
                      <button
                        onClick={() => openEditModal(p)}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-800 transition-all hover:scale-105 shadow-sm border border-slate-200 cursor-pointer"
                        title="Edit Payment"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(p.CM_Payment_ID)}
                        className="w-7 h-7 flex items-center justify-center rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition-all hover:scale-105 shadow-sm border border-rose-100 cursor-pointer"
                        title="Delete Payment"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      {total > 0 && (
        <div className="flex-shrink-0 bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-center sm:text-left flex-wrap">
            <div className="text-[11px] text-slate-600">
              Showing <span className="font-bold text-slate-800">{payments.length > 0 ? (page - 1) * limit + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(page * limit, total)}</span> of <span className="font-bold text-slate-800">{total}</span> records
            </div>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="text-[11px] border border-slate-300 rounded px-2 py-0.5 bg-white outline-none focus:border-blue-500 font-medium text-slate-700 cursor-pointer"
            >
              <option value={10}>10 per page</option>
              <option value={15}>15 per page</option>
              <option value={20}>20 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Prev
            </button>
            <span className="text-slate-700 text-[11px] font-bold px-2">
              Page {page} of {Math.ceil(total / limit) || 1}
            </span>
            <button
              disabled={page * limit >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-sm shadow-2xl w-full max-w-2xl max-h-[95vh] overflow-hidden flex flex-col text-gray-700">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-800 text-white">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Receipt className="h-4 w-4 text-indigo-400" />
                {selectedPayment ? "Update Payment Record" : "Record New Payment"}
              </h2>
              <button onClick={() => { setIsModalOpen(false); setSelectedPayment(null); }} className="hover:bg-white/10 p-1.5 rounded-sm transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Client Selector & Outstanding Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 relative">
                  <label className="text-xs font-bold text-gray-700 uppercase">Select Lead *</label>
                  <div className="relative">
                    <input
                      required
                      type="text"
                      placeholder="Search or enter company/client name..."
                      value={leadSearchText}
                      onFocus={() => setShowLeadSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowLeadSuggestions(false), 250)}
                      onChange={(e) => {
                        setLeadSearchText(e.target.value);
                        setShowLeadSuggestions(true);
                        if (formData.CM_Lead_ID) {
                          setFormData(prev => ({ ...prev, CM_Lead_ID: "" }));
                        }
                      }}
                      className="w-full px-4 py-2 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 focus:border-transparent transition-all outline-none text-sm pr-10 h-9"
                    />
                    {formData.CM_Lead_ID && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600 font-extrabold text-sm">✓</span>
                    )}
                  </div>

                  {showLeadSuggestions && leadSearchText.trim() !== "" && (
                    <div className="absolute z-[70] left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto bg-white border border-gray-300 rounded-sm shadow-xl divide-y divide-gray-100">
                      {filteredLeads.length === 0 ? (
                        <div className="p-3 text-xs text-gray-500 italic">No matching leads found</div>
                      ) : (
                        filteredLeads.map((l) => (
                          <button
                            key={l.CM_Lead_ID}
                            type="button"
                            onMouseDown={() => {
                              setFormData(prev => ({ ...prev, CM_Lead_ID: l.CM_Lead_ID }));
                              setLeadSearchText(`${l.CM_Client_Name} - ${l.CM_Company_Name || "Individual"}`);
                              setShowLeadSuggestions(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-blue-50 hover:text-[#A64D20] transition-colors text-xs font-medium flex flex-col gap-0.5"
                          >
                            <span className="font-bold text-gray-900">{l.CM_Client_Name}</span>
                            <span className="text-[10px] text-gray-500">{l.CM_Company_Name || "Individual"}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  <input
                    type="hidden"
                    name="CM_Lead_ID"
                    value={formData.CM_Lead_ID || ""}
                    required
                  />
                </div>

                {selectedLeadSummary && (
                  <div className="p-3 bg-emerald-50 rounded-sm border border-emerald-200 flex flex-col justify-center">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest mb-0.5">Outstanding Balance</p>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-black text-emerald-700">₹{Number(selectedLeadSummary.outstanding).toLocaleString()}</span>
                      <span className="text-xs text-gray-600">Expected: ₹{Number(selectedLeadSummary.expected_budget).toLocaleString()}</span>
                    </div>
                    {selectedLeadSummary.domain_paid > 0 && (
                      <div className="mt-1 pt-1 border-t border-emerald-100 flex items-center justify-between">
                        <span className="text-[10px] font-bold text-teal-600 uppercase tracking-widest">Domain Payments</span>
                        <span className="text-xs font-bold text-teal-700">₹{Number(selectedLeadSummary.domain_paid).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Payment Amount (₹) *</label>
                  <input
                    required
                    type="number"
                    value={formData.CM_Amount || ""}
                    onChange={(e) => setFormData({ ...formData, CM_Amount: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 focus:border-transparent transition-all outline-none font-bold text-sm h-9"
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Payment Date *</label>
                  <input
                    required
                    type="date"
                    value={formData.CM_Payment_Date || ""}
                    onChange={(e) => setFormData({ ...formData, CM_Payment_Date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 focus:border-transparent transition-all outline-none text-sm h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Payment Type</label>
                  <select
                    value={formData.CM_Payment_Type || ""}
                    onChange={(e) => setFormData({ ...formData, CM_Payment_Type: e.target.value })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 outline-none text-sm h-9"
                  >
                    {PAYMENT_TYPE_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Payment Mode</label>
                  <select
                    value={formData.CM_Payment_Mode || ""}
                    onChange={(e) => setFormData({ ...formData, CM_Payment_Mode: e.target.value })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 outline-none text-sm h-9"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Online">Online / GPay / PhonePe</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Bank Transfer">Bank Transfer (NEFT/RTGS)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Status</label>
                  <select
                    value={formData.CM_Payment_Status || ""}
                    onChange={(e) => setFormData({ ...formData, CM_Payment_Status: e.target.value })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 outline-none text-sm h-9"
                  >
                    {PAYMENT_STATUS_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                  </select>
                </div>
              </div>

              {formData.CM_Payment_Type === "AMC" && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-700 uppercase">Link to Pending AMC Schedule *</label>
                  <select
                    required
                    value={formData.CM_AMC_ID || ""}
                    onChange={(e) => {
                      const selectedAmcId = e.target.value;
                      const selectedAmc = pendingAmcs.find(a => String(a.CM_AMC_ID) === String(selectedAmcId));
                      setFormData(prev => ({ 
                        ...prev, 
                        CM_AMC_ID: selectedAmcId,
                        CM_Amount: selectedAmc ? selectedAmc.CM_Amount : prev.CM_Amount
                      }));
                    }}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 outline-none text-sm h-9"
                  >
                    <option value="">-- Select Pending AMC --</option>
                    {pendingAmcs.map(amc => (
                      <option key={amc.CM_AMC_ID} value={amc.CM_AMC_ID}>
                        {amc.CM_Domain_Link || "No Domain Link"} - ₹{Number(amc.CM_Amount).toLocaleString("en-IN")} (Expires: {new Date(amc.CM_Expiry_Date).toLocaleDateString("en-IN")})
                      </option>
                    ))}
                  </select>
                  {pendingAmcs.length === 0 && formData.CM_Lead_ID && (
                    <p className="text-[11px] text-amber-600 font-bold mt-1">
                      ⚠️ No pending AMC schedules found for this client. You can create one manually in the AMC page.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Reference Number / Transaction ID</label>
                <input
                  type="text"
                  value={formData.CM_Reference_Number || ""}
                  onChange={(e) => setFormData({ ...formData, CM_Reference_Number: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 focus:border-transparent transition-all outline-none text-sm h-9"
                  placeholder="e.g. TXN123456789"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Remarks</label>
                <textarea
                  rows="2"
                  value={formData.CM_Remarks || ""}
                  onChange={(e) => setFormData({ ...formData, CM_Remarks: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-sm focus:ring focus:ring-blue-500 focus:border-transparent outline-none text-sm resize-none"
                />
              </div>

              <div className="pt-4 flex gap-3 sticky bottom-0 bg-white border-t border-gray-200 mt-4">
                <button
                  type="button"
                  onClick={() => { setIsModalOpen(false); setSelectedPayment(null); }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-bold rounded-sm hover:bg-gray-50 transition-colors text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-[2] flex justify-center items-center gap-1.5 px-4 py-2 bg-blue-600 text-white font-bold rounded-sm hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 text-xs"
                >
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {selectedPayment ? "Update Payment" : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirmation Alert Modal */}
      <AlertModal
        show={confirmConfig.show}
        type={confirmConfig.type}
        title={confirmConfig.title}
        message={confirmConfig.message}
        confirmText={confirmConfig.confirmText || "Confirm"}
        cancelText={confirmConfig.cancelText || "Cancel"}
        onClose={closeConfirm}
        onConfirm={() => {
          const action = confirmConfig.onConfirm;
          closeConfirm();
          if (action) action();
        }}
      />
    </div>
  );
}
