"use client";
import LoadingState from "@/app/components/LoadingState";
import AlertModal from "@/app/components/AlertModal";

import React, { useState, useEffect, useRef, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuthStore } from "../../../store/useAuthScreenStore";
import toast from "react-hot-toast";
import VisitStatusMasterPage from "../master/visit-status/page";
import VisitProductsMasterPage from "../master/visit-products/page";
import VisitFormModal from "../components/VisitFormModal";
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Plus,
  Filter,
  Search,
  Eye,
  Edit2,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  X,
  Phone,
  MessageSquare,
  TrendingUp,
  Activity,
  ClipboardList,
  Check,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Settings,
  ShieldAlert,
  Loader2
} from "lucide-react";

function VisitsContent() {
  const { user } = useAuthStore();
  const [visits, setVisits] = useState([]);
  const [leads, setLeads] = useState([]);
  const [executives, setExecutives] = useState([]);
  const [industrials, setIndustrials] = useState([]);
  const [filterCategories, setFilterCategories] = useState([]);
  const [statusOptions, setStatusOptions] = useState([]);
  const [statusColorsMap, setStatusColorsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [leadFilter, setLeadFilter] = useState("");
  const [execFilter, setExecFilter] = useState("");
  const searchParams = useSearchParams();
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [productOptions, setProductOptions] = useState([]);
  const [productColorsMap, setProductColorsMap] = useState({});
  const [productFilter, setProductFilter] = useState(searchParams.get("product") || "");
  const [pendingOnly, setPendingOnly] = useState(searchParams.get("pending") === "true");

  useEffect(() => {
    const status = searchParams.get("status");
    if (status) setStatusFilter(status);
    const product = searchParams.get("product");
    if (product) setProductFilter(product);
    const pending = searchParams.get("pending");
    if (pending === "true") {
      setPendingOnly(true);
    } else {
      setPendingOnly(false);
    }
  }, [searchParams]);

  const [industrialFilter, setIndustrialFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dateQuickFilter, setDateQuickFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [isManageStatusModalOpen, setIsManageStatusModalOpen] = useState(false);
  const [isManageProductModalOpen, setIsManageProductModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState("table");
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);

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

  const [leadSearchText, setLeadSearchText] = useState("");
  const [showLeadSuggestions, setShowLeadSuggestions] = useState(false);
  const filteredLeads = useMemo(() => {
    const query = leadSearchText.trim().toLowerCase();
    if (!query) return [];
    return (leads || []).filter(
      (l) =>
        l.CM_Client_Name?.toLowerCase().includes(query) ||
        l.CM_Company_Name?.toLowerCase().includes(query) ||
        l.CM_Phone?.includes(query)
    );
  }, [leads, leadSearchText]);

  const [formData, setFormData] = useState({
    CM_Lead_ID: "",
    CM_Sales_Executive_ID: "",
    CM_Visit_Date: new Date().toISOString().split('T')[0],
    CM_Purpose: "",
    CM_Product_Discussed: "",
    CM_Scope_Given: "",
    CM_Demo_Given: "No",
    CM_Proposal_Value: "",
    CM_GST_Type: "Exclusive",
    CM_Scope_Alteration: "",
    CM_Value_Alteration: "",
    CM_Further_Enhancement: "",
    CM_Issues_Raised: "",
    CM_Project_Handed_Over: "No",
    CM_Trial_Version_Given: "No",
    CM_Next_Followup_Date: "",
    CM_Next_Followup_Time: "",
    CM_Visit_Status: "Follow-up Needed",
    CM_Visit_Products: "",
    CM_Remarks: "",
    CM_Images: []
  });

  useEffect(() => {
    fetchVisits();
  }, [page, leadFilter, execFilter, statusFilter, productFilter, fromDate, toDate, debouncedSearch, industrialFilter, categoryFilter, pendingOnly, limit]);

  useEffect(() => {
    fetchLeads();
    fetchExecutives();
    fetchStatuses();
    fetchProducts();
    fetchIndustrials();
  }, []);

  useEffect(() => {
    fetchFilterCategories(industrialFilter);
  }, [industrialFilter]);

  const fetchFilterCategories = async (industrialId) => {
    if (!industrialId) {
      setFilterCategories([]);
      return;
    }
    try {
      const res = await fetch(`/api/sales-industrial?type=categories&industrialId=${industrialId}`);
      if (!res.ok) return;
      const data = await res.json();
      setFilterCategories(Array.isArray(data) ? data : data.categories || []);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchStatuses = async () => {
    try {
      const res = await fetch("/api/master/visit-status?active=true");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setStatusOptions(data.data.map((s) => s.Status_Name));
        const colors = {};
        data.data.forEach((s) => {
          colors[s.Status_Name] = `bg-${s.Color_Code}-100 text-${s.Color_Code}-700 border-${s.Color_Code}-200`;
        });
        setStatusColorsMap(colors);
      }
    } catch (err) {
      console.error("Failed to fetch visit statuses", err);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/master/visit-products?active=true");
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setProductOptions(data.data.map((p) => p.Product_Name));
        const colors = {};
        data.data.forEach((p) => {
          colors[p.Product_Name] = `bg-${p.Color_Code}-100 text-${p.Color_Code}-700 border-${p.Color_Code}-200`;
        });
        setProductColorsMap(colors);
      }
    } catch (err) {
      console.error("Failed to fetch visit products", err);
    }
  };

  const fetchIndustrials = async () => {
    try {
      const res = await fetch("/api/sales-industrial?type=industrials");
      if (!res.ok) return;
      const data = await res.json();
      setIndustrials(Array.isArray(data) ? data : data.industrials || []);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchVisits = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        leadId: leadFilter,
        executiveId: execFilter,
        status: statusFilter,
        product: productFilter,
        fromDate: fromDate,
        toDate: toDate,
        search: debouncedSearch,
        industrialId: industrialFilter,
        categoryId: categoryFilter,
        pending: pendingOnly ? "true" : "false"
      });
      const res = await fetch(`/api/sales-visits?${params}`);
      const data = await res.json();
      if (res.ok) {
        setVisits(data.visits);
        setTotal(data.total);
      }
    } catch (error) {
      toast.error("Failed to fetch visits");
    } finally {
      setLoading(false);
    }
  };

  const fetchLeads = async () => {
    try {
      const res = await fetch("/api/sales-leads?limit=1000");
      const data = await res.json();
      if (res.ok) setLeads(data.leads);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchExecutives = async () => {
    try {
      const res = await fetch("/api/sales-leads?type=executives");
      const data = await res.json();
      if (res.ok) setExecutives(data);
    } catch (error) {
      console.error(error);
    }
  };

  const openAddModal = () => {
    setFormData({
      CM_Lead_ID: "",
      CM_Sales_Executive_ID: (user?.CM_User_ID || user?.id) && executives.some((e) => e.CM_User_ID == (user?.CM_User_ID || user?.id)) ? user?.CM_User_ID || user?.id : "",
      CM_Visit_Date: new Date().toISOString().split('T')[0],
      CM_Purpose: "",
      CM_Product_Discussed: "",
      CM_Scope_Given: "",
      CM_Demo_Given: "No",
      CM_Proposal_Value: "",
      CM_GST_Type: "Exclusive",
      CM_Scope_Alteration: "",
      CM_Value_Alteration: "",
      CM_Further_Enhancement: "",
      CM_Issues_Raised: "",
      CM_Project_Handed_Over: "No",
      CM_Trial_Version_Given: "No",
      CM_Next_Followup_Date: "",
      CM_Next_Followup_Time: "",
      CM_Visit_Status: "Follow-up Needed",
      CM_Visit_Products: "",
      CM_Remarks: "",
      CM_Images: []
    });
    setLeadSearchText("");
    setSelectedVisit(null);
    setIsModalOpen(true);
  };

  const openEditModal = (visit) => {
    setFormData({
      ...visit
    });
    const matchingLead = leads.find((l) => l.CM_Lead_ID == visit.CM_Lead_ID);
    setLeadSearchText(matchingLead ? `${matchingLead.CM_Client_Name} - ${matchingLead.CM_Company_Name || "Individual"}` : "");
    setSelectedVisit(visit);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const method = selectedVisit ? "PUT" : "POST";
      const url = selectedVisit ? `/api/sales-visits?_method=PUT` : "/api/sales-visits";
      const payload = {
        ...formData,
        CM_Created_By: user?.CM_User_ID || user?.name || user?.CM_User_ID || user?.id,
        CM_Updated_By: user?.CM_User_ID || user?.name || user?.CM_User_ID || user?.id
      };
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(selectedVisit ? "Visit updated" : "Visit logged");
        setIsModalOpen(false);
        fetchVisits();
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

  const handleDelete = (visitId) => {
    showConfirm({
      title: "Delete Visit Entry?",
      message: "Are you sure you want to delete this visit entry? This action cannot be undone.",
      confirmText: "Yes, Delete Visit",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/sales-visits?_method=DELETE`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              CM_Visit_ID: visitId,
              CM_Updated_By: user?.id
            })
          });
          if (res.ok) {
            toast.success("Visit deleted");
            fetchVisits();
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
              {pendingOnly ? (
                <Clock className="h-4 w-4 text-amber-600" />
              ) : (
                <MapPin className="h-4 w-4 text-blue-600" />
              )}
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">
                {pendingOnly ? "Pending Follow-ups" : "Visit Tracking"}
              </h1>
              <p className="text-[10px] text-slate-500 hidden sm:block">
                {pendingOnly ? "View and manage pending customer follow-ups" : "Record and track customer visits, demos, and pipeline"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* View Switcher: List vs Timeline */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xs border border-slate-300">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-xs transition-colors ${viewMode === "table" ? "bg-white text-[#A64D20] shadow-2xs" : "text-slate-600 hover:text-slate-900"}`}
              >
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-xs transition-colors ${viewMode === "timeline" ? "bg-white text-[#A64D20] shadow-2xs" : "text-slate-600 hover:text-slate-900"}`}
              >
                Timeline
              </button>
            </div>

            <button
              onClick={openAddModal}
              className="flex items-center gap-1.5 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors"
              title="Add New Visit"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Visit</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Search + Status + Product + Executive pill */}
          <div className="flex items-center bg-slate-50 px-2 py-1.5 rounded-xs border border-slate-300 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
            <input
              type="text"
              placeholder="Search purpose, client..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] text-slate-700 outline-none h-5 w-24 sm:w-36 placeholder-slate-400"
            />
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[95px] truncate"
            >
              <option value="">All Statuses</option>
              {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={productFilter}
              onChange={(e) => { setProductFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[95px] truncate"
            >
              <option value="">All Products</option>
              {productOptions.map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={execFilter}
              onChange={(e) => { setExecFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[105px] truncate"
            >
              <option value="">All Executives</option>
              {executives.map(e => <option key={e.CM_User_ID} value={e.CM_User_ID}>{e.CM_Full_Name}</option>)}
            </select>
          </div>

          {/* Date Range Picker */}
          <div className="flex items-center bg-slate-50 px-2 py-1 rounded-xs border border-slate-300 shrink-0 gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setDateQuickFilter(""); setPage(1); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            <span className="text-slate-400 text-[11px] font-medium">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setDateQuickFilter(""); setPage(1); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => { setFromDate(""); setToDate(""); setDateQuickFilter(""); setPage(1); }}
                className="text-[10px] text-rose-600 font-bold hover:bg-rose-100 px-1 py-0.5 rounded transition-colors ml-0.5"
                title="Clear date range"
              >
                CLEAR
              </button>
            )}
          </div>

          {/* Quick Date Presets */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                const todayStr = today.toISOString().split('T')[0];
                setFromDate(todayStr);
                setToDate(todayStr);
                setDateQuickFilter('today');
                setPage(1);
              }}
              className={`h-7 px-2.5 text-[11px] font-bold rounded-xs border transition-colors ${
                dateQuickFilter === 'today'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = yesterday.toISOString().split('T')[0];
                setFromDate(yesterdayStr);
                setToDate(yesterdayStr);
                setDateQuickFilter('yesterday');
                setPage(1);
              }}
              className={`h-7 px-2.5 text-[11px] font-bold rounded-xs border transition-colors ${
                dateQuickFilter === 'yesterday'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Y'day
            </button>
          </div>

          {/* Industry & Category Dropdowns */}
          <div className="flex items-center gap-1 shrink-0">
            <select
              value={industrialFilter}
              onChange={(e) => {
                setIndustrialFilter(e.target.value);
                setCategoryFilter("");
                setPage(1);
              }}
              className="h-7 px-2 bg-white border border-slate-300 text-[11px] font-bold text-slate-700 rounded-xs outline-none max-w-[110px] truncate"
            >
              <option value="">All Industries</option>
              {industrials.map(i => <option key={i.CM_Industrial_ID} value={i.CM_Industrial_ID}>{i.CM_Industrial_Name}</option>)}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="h-7 px-2 bg-white border border-slate-300 text-[11px] font-bold text-slate-700 rounded-xs outline-none max-w-[110px] truncate"
            >
              <option value="">All Categories</option>
              {filterCategories.map(c => (
                <option key={c.CM_Category_ID} value={c.CM_Category_ID}>{c.CM_Category_Name}</option>
              ))}
            </select>

            {(search || statusFilter || productFilter || execFilter || industrialFilter || categoryFilter || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setProductFilter("");
                  setExecFilter("");
                  setIndustrialFilter("");
                  setCategoryFilter("");
                  setDateQuickFilter("");
                  setFromDate("");
                  setToDate("");
                  setPage(1);
                }}
                className="h-7 px-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 text-[11px] font-bold rounded-xs transition-colors"
                title="Reset Filters"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs Row (All Visits vs Pending Follow-ups) */}
      <div className="flex items-end bg-white border-b border-slate-300 overflow-x-auto scrollbar-none shrink-0 px-2 pt-1 gap-1">
        <button
          type="button"
          onClick={() => { setPendingOnly(false); setPage(1); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            !pendingOnly
              ? "border-blue-600 text-[#A64D20] bg-blue-50/60"
              : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>All Visits</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            !pendingOnly ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
          }`}>
            {total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => { setPendingOnly(true); setPage(1); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            pendingOnly
              ? "border-amber-600 text-amber-700 bg-amber-50/60"
              : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Pending Follow-ups</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto bg-white border border-slate-300 shadow-2xs rounded-xs min-h-0">
        {viewMode === "table" ? (
          <table className="w-full min-w-[1100px] text-left border-collapse table-fixed">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-12 text-center border border-slate-200 text-[#A64D20]">#</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-32 border border-slate-200 text-[#A64D20]">Visit Date</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-48 border border-slate-200 text-[#A64D20]">Client / Company</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-64 border border-slate-200 text-[#A64D20]">Purpose & Description</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-32 border border-slate-200 text-[#A64D20]">Next Followup</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-20 border border-slate-200 text-[#A64D20]">Type</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-24 border border-slate-200 text-[#A64D20]">Status</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-28 border border-slate-200 text-[#A64D20]">Product</th>
                    <th className="px-2 py-2 text-[12px] font-bold uppercase w-24 text-center border border-slate-200 text-[#A64D20]">Actions</th>
                  </tr>
                </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="9" className="px-6 py-12 text-center border border-slate-200"><LoadingState fullscreen={false} message="Loading visits..." /></td></tr>
                ) : visits.length === 0 ? (
                  <tr><td colSpan="9" className="px-6 py-2 text-center text-gray-500 border border-slate-200">No visits found</td></tr>
                ) : (
                  Object.entries(
                    visits.reduce((acc, v) => {
                      const execName = v.Executive_Name || "Unassigned";
                      if (!acc[execName]) acc[execName] = [];
                      acc[execName].push(v);
                      return acc;
                    }, {})
                  ).map(([execName, execVisits]) => (
                    <React.Fragment key={execName}>
                      <tr className="bg-gray-100">
                        <td colSpan="9" className="px-2 py-1.5 font-bold text-gray-800 border border-slate-200">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5" />
                            <span className="text-sm text-blue-600">{execName}</span> <span className="text-[12px] font-normal text-gray-600 bg-gray-200 px-1.5 py-0.5 rounded-sm border border-gray-300">{execVisits.length} Visits</span>
                          </div>
                        </td>
                      </tr>
                      {execVisits.map((v, idx) => (
                        <tr
                          key={v.CM_Visit_ID}
                          className={`hover:bg-blue-50/20 transition-colors cursor-pointer border border-slate-200 ${idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                        >
                          <td className="px-2 py-1.5 text-[12px] text-gray-500 text-center border border-slate-200">{(page - 1) * limit + idx + 1}</td>
                          <td className="px-2 py-1.5 border border-slate-200">
                            <p className="text-sm font-semibold text-gray-700">
                              {new Date(v.CM_Visit_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                            </p>
                            {v.CM_Visit_Time && (
                              <p className="text-[10px] text-gray-500 mt-0.5">
                                {new Date(`2000-01-01T${v.CM_Visit_Time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                              </p>
                            )}
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200">
                            <p className="text-sm font-bold text-gray-900 truncate">{v.CM_Client_Name}</p>
                            <p className="text-[12px] text-gray-500 truncate">{v.CM_Company_Name || "Individual"}</p>
                            {(v.CM_Industrial_Name || v.CM_Category_Name) && (
                              <p className="text-[10px] text-indigo-600 font-semibold truncate mt-0.5">
                                {v.CM_Industrial_Name}{v.CM_Category_Name ? ` - ${v.CM_Category_Name}` : ""}
                              </p>
                            )}
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200">
                            <p className="text-sm font-bold text-[#A64D20] truncate flex items-center gap-1">
                              <Activity className="h-3 w-3" /> {v.CM_Purpose}
                            </p>
                            <p className="text-[12px] text-gray-600 line-clamp-2">{v.CM_Remarks || "No additional remarks"}</p>
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200">
                            {v.CM_Next_Followup_Date ? (
                              <>
                                <p className="text-xs font-bold text-amber-600 flex items-center gap-1">
                                  <Clock className="h-3 w-3" /> {new Date(v.CM_Next_Followup_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                                </p>
                                {v.CM_Next_Followup_Time && (
                                  <p className="text-[10px] text-gray-500 mt-0.5 pl-4">
                                    {v.CM_Next_Followup_Time}
                                  </p>
                                )}
                              </>
                            ) : <span className="text-gray-300">—</span>}
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200 text-center">
                            <span className={`px-1.5 py-0.5 rounded-sm text-[11px] font-bold border ${String(v.CM_Purpose || '').toLowerCase().includes('call') ? 'bg-pink-50 text-pink-700 border-pink-200' : 'bg-cyan-50 text-cyan-700 border-cyan-200'}`}>
                              {String(v.CM_Purpose || '').toLowerCase().includes('call') ? "Call" : "Visit"}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200 text-center">
                            <span className={`px-1.5 py-0.5 rounded-sm text-[11px] font-bold border ${statusColorsMap[v.CM_Visit_Status] || "bg-gray-100 text-gray-700 border-gray-300"}`}>
                              {v.CM_Visit_Status || "Unknown"}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200 text-center">
                            {v.CM_Visit_Products && (
                              <span className={`px-1.5 py-0.5 rounded-sm text-[11px] font-bold border ${productColorsMap[v.CM_Visit_Products] || "bg-gray-100 text-gray-700 border-gray-300"}`}>
                                {v.CM_Visit_Products}
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 border border-slate-200 text-center">
                            <div className="flex justify-center gap-1.5">
                              <button
                                onClick={() => openEditModal(v)}
                                className="w-7 h-7 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                title="Edit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(v.CM_Visit_ID)}
                                className="w-7 h-7 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))
                )}
              </tbody>
            </table>
        ) : (
          <div className="space-y-4 relative before:absolute before:left-[17px] before:top-2 before:bottom-2 before:w-0.5 before:bg-blue-100 pl-10 overflow-auto flex-1 min-h-0 pr-2 p-3">
            {visits.map((v) => (
              <div key={v.CM_Visit_ID} className="relative group">
                <div className="absolute -left-[35px] top-4 w-8 h-8 rounded-full bg-blue-600 border-4 border-white shadow-sm flex items-center justify-center z-10 transition-transform group-hover:scale-110">
                  <MapPin className="h-3 w-3 text-white" />
                </div>
                <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-all">
                  <div className="flex items-center bg-gray-50 border-b border-gray-200 px-4 py-2">
                    <div className="flex-1 flex items-center gap-4">
                      <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">#{v.CM_Visit_ID}</span>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900">
                        <Calendar className="h-4 w-4 text-gray-600" />
                        {new Date(v.CM_Visit_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </div>
                      <div className="flex items-center gap-1.5 text-sm font-medium text-gray-600 border-l border-gray-200 pl-4">
                        <User className="h-4 w-4 text-gray-600" />
                        {v.Executive_Name}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {v.CM_Visit_Products && (
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${productColorsMap[v.CM_Visit_Products] || "bg-gray-100 text-gray-700 border-gray-200"}`}>
                          {v.CM_Visit_Products}
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold border ${statusColorsMap[v.CM_Visit_Status] || "bg-gray-100 text-gray-700 border-gray-200"}`}>
                        {v.CM_Visit_Status}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 divide-x divide-gray-100">
                    <div className="p-4 col-span-1">
                      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1">Client / Company</p>
                      <p className="text-sm font-bold text-gray-900">{v.CM_Client_Name}</p>
                      <p className="text-xs text-gray-500">{v.CM_Company_Name || "Individual"}</p>
                      {(v.CM_Industrial_Name || v.CM_Category_Name) && (
                        <p className="text-[11px] text-indigo-600 font-semibold mt-1">
                          {v.CM_Industrial_Name}{v.CM_Category_Name ? ` - ${v.CM_Category_Name}` : ""}
                        </p>
                      )}
                      <div className="mt-3 flex items-center gap-2 text-xs font-bold text-blue-600">
                        <Phone className="h-3 w-3" /> {v.CM_Phone}
                      </div>
                    </div>
                    <div className="p-4 col-span-2 bg-gray-50/30">
                      <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1">Purpose & Discussion</p>
                      <p className="text-sm font-bold text-[#A64D20] flex items-center gap-1.5">
                        <Activity className="h-4 w-4" /> {v.CM_Purpose}
                      </p>
                      <p className="mt-2 text-xs text-gray-600 italic border-t border-gray-100 pt-2">{v.CM_Remarks || "No additional remarks recorded"}</p>
                    </div>
                    <div className="p-4 col-span-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[10px] font-bold text-gray-600 uppercase tracking-widest mb-1">Financial / Followup</p>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-500">Proposal:</span>
                            <span className="text-sm font-bold text-indigo-600">₹{Number(v.CM_Proposal_Value || 0).toLocaleString()}</span>
                          </div>
                          {v.CM_Next_Followup_Date && (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-gray-500">Next:</span>
                                <span className="text-xs font-bold text-amber-600 flex items-center gap-1">
                                  <Calendar className="h-3 w-3" /> {new Date(v.CM_Next_Followup_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                                </span>
                              </div>
                              {v.CM_Next_Followup_Time && (
                                <div className="flex items-center justify-between">
                                  <span className="text-xs text-gray-500">Time:</span>
                                  <span className="text-xs font-bold text-gray-600 flex items-center gap-1">
                                    <Clock className="h-3 w-3" /> {v.CM_Next_Followup_Time}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100">
                        <button onClick={() => openEditModal(v)} className="flex-1 p-2 bg-gray-50 hover:bg-blue-50 text-gray-600 hover:text-blue-600 rounded-lg transition-all border border-gray-100 flex items-center justify-center">
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDelete(v.CM_Visit_ID)} className="flex-1 p-2 bg-gray-50 hover:bg-red-50 text-gray-600 hover:text-red-600 rounded-lg transition-all border border-gray-100 flex items-center justify-center">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pagination Footer */}
      {total > 0 && (
        <div className="flex-shrink-0 bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-center sm:text-left flex-wrap">
            <div className="text-[11px] text-slate-600">
              Showing <span className="font-bold text-slate-800">{visits.length > 0 ? (page - 1) * limit + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(page * limit, total)}</span> of <span className="font-bold text-slate-800">{total}</span> records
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

      {isModalOpen && (
        <VisitFormModal
          isOpen={isModalOpen}
          onClose={() => { setIsModalOpen(false); setSelectedVisit(null); }}
          selectedVisit={selectedVisit}
          preselectedLeadId={selectedVisit?.CM_Lead_ID || null}
          preselectedLead={selectedVisit}
          user={user}
          onSuccess={() => fetchVisits()}
        />
      )}

      {/* Manage Statuses Modal */}
      {isManageStatusModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[70] overflow-y-auto p-4 md:p-8">
          <div className="bg-slate-50 min-h-[80vh] rounded-2xl shadow-2xl relative max-w-5xl mx-auto">
            <div className="pt-2 pb-6">
              <VisitStatusMasterPage onClose={() => { setIsManageStatusModalOpen(false); fetchStatuses(); }} />
            </div>
          </div>
        </div>
      )}

      {/* Manage Products Modal */}
      {isManageProductModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[70] overflow-y-auto p-4 md:p-8">
          <div className="bg-slate-50 min-h-[80vh] rounded-2xl shadow-2xl relative max-w-5xl mx-auto">
            <div className="pt-2 pb-6">
              <VisitProductsMasterPage onClose={() => { setIsManageProductModalOpen(false); fetchProducts(); }} />
            </div>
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









export default function VisitsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-center text-gray-500 font-medium">Loading visits...</div>}>
      <VisitsContent />
    </Suspense>
  );
}
