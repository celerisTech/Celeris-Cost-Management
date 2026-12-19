"use client";
import LoadingState from "@/app/components/LoadingState";
import AlertModal from "@/app/components/AlertModal";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  Target, Plus, Search, Filter, Download, MoreVertical, FileText,
  Edit2, Trash2, Eye, Phone, Mail, MapPin, Building2,
  Calendar, User, ChevronLeft, ChevronRight, X, Check,
  ExternalLink, ArrowRight, Loader2, AlertCircle, Star,
  CheckCircle2, Clock, MessageSquare, ClipboardList, Receipt, Settings
} from "lucide-react";
import { FiRotateCcw } from "react-icons/fi";
import { useAuthStore } from "../../../store/useAuthScreenStore";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import dynamic from "next/dynamic";
const VisitStatusMasterPage = dynamic(() => import("../master/visit-status/page"), { ssr: false });
const VisitProductsMasterPage = dynamic(() => import("../master/visit-products/page"), { ssr: false });
const VisitFormModal = dynamic(() => import("../components/VisitFormModal"), { ssr: false });
const LeadFormModal = dynamic(() => import("../components/LeadFormModal"), { ssr: false });
const LeadProjectFormModal = dynamic(() => import("../components/LeadProjectFormModal"), { ssr: false });

const STATUS_OPTIONS = [
  "New Lead", "Follow-up Call", "Visited", "Demo Given", "Proposal Sent",
  "Negotiation", "Converted", "Rejected", "On Hold", "Follow Up"
];

const SOURCE_OPTIONS = [
  "Direct", "Referral", "Website", "Social Media", "Exhibition", "Cold Call", "Other"
];

const STATUS_COLORS = {
  "New Lead": "bg-blue-100 text-[#A64D20] border-blue-200",
  "Follow-up Call": "bg-teal-100 text-teal-700 border-teal-200",
  "Follow Up": "bg-teal-100 text-teal-700 border-teal-200",
  "Visited": "bg-indigo-100 text-indigo-700 border-indigo-200",
  "Demo Given": "bg-purple-100 text-purple-700 border-purple-200",
  "Proposal Sent": "bg-amber-100 text-amber-700 border-amber-200",
  "Negotiation": "bg-orange-100 text-orange-700 border-orange-200",
  "Converted": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Rejected": "bg-red-100 text-red-700 border-red-200",
  "On Hold": "bg-gray-100 text-gray-600 border-gray-200",
};

const formatFollowUpDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const formatFollowUpTime = (value) => {
  if (!value) return "—";
  if (typeof value !== "string") return value;
  const parts = value.split(":");
  const hours = Number(parts[0]);
  if (Number.isNaN(hours)) return value;
  const mins = parts[1] || "00";
  const suffix = hours >= 12 ? "PM" : "AM";
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelveHour}:${mins} ${suffix}`;
};

export default function LeadsPage() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status") || "";

  const { user } = useAuthStore();
  const [leads, setLeads] = useState([]);
  const [executives, setExecutives] = useState([]);
  const [industrials, setIndustrials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const abortControllerRef = useRef(null);
  const isFirstSearchRender = useRef(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    if (isFirstSearchRender.current) {
      isFirstSearchRender.current = false;
      return;
    }
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const [statusFilter, setStatusFilter] = useState(initialStatus);
    const [summaryStats, setSummaryStats] = useState({
        total: 0,
        newLead: 0,
        converted: 0,
        proposalSent: 0,
        notInterested: 0
    });
    const [execFilter, setExecFilter] = useState("");
    const [industrialFilter, setIndustrialFilter] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [filterCategories, setFilterCategories] = useState([]);
    const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
    const [dateQuickFilter, setDateQuickFilter] = useState(""); // 'today' | 'yesterday' | ''
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDetailOpen, setIsDetailOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("history");
    const [mainView, setMainView] = useState("leads");
    const [followupModalLead, setFollowupModalLead] = useState(null);
    const [selectedLead, setSelectedLead] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
    const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isManageStatusModalOpen, setIsManageStatusModalOpen] = useState(false);
    const [isManageProductModalOpen, setIsManageProductModalOpen] = useState(false);
    const [conversionRemarks, setConversionRemarks] = useState("");
    const [selectedVisit, setSelectedVisit] = useState(null);
    const [selectedPayment, setSelectedPayment] = useState(null);
    const [visitFormData, setVisitFormData] = useState({});
    const [paymentFormData, setPaymentFormData] = useState({});
    const [leadVisits, setLeadVisits] = useState([]);
    const [loadingVisits, setLoadingVisits] = useState(false);
    const [leadPayments, setLeadPayments] = useState([]);
    const [loadingPayments, setLoadingPayments] = useState(false);
    const [leadProjects, setLeadProjects] = useState([]);
    const [loadingProjects, setLoadingProjects] = useState(false);
    const [isLeadProjectModalOpen, setIsLeadProjectModalOpen] = useState(false);
    const [selectedLeadProject, setSelectedLeadProject] = useState(null);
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
    const showConfirm = ({ title, message, confirmText = 'Yes, Delete', cancelText = 'Cancel', type = 'danger', onConfirm })=>{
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
    const closeConfirm = ()=>{
        setConfirmConfig((prev)=>({
                ...prev,
                show: false
            }));
    };
    const [visitStatusOptions, setVisitStatusOptions] = useState([]);
    const [visitStatusColorsMap, setVisitStatusColorsMap] = useState({});
    const [visitProductOptions, setVisitProductOptions] = useState([]);
    const [visitProductColorsMap, setVisitProductColorsMap] = useState({});
    const [industrialInput, setIndustrialInput] = useState("");
    const [categoryInput, setCategoryInput] = useState("");
    const [subcategoryInput, setSubcategoryInput] = useState("");
    const [isAddingIndustrial, setIsAddingIndustrial] = useState(false);
    const [isAddingCategory, setIsAddingCategory] = useState(false);
    const [isAddingSubcategory, setIsAddingSubcategory] = useState(false);
    const [isEditingIndustrial, setIsEditingIndustrial] = useState(false);
    const [isEditingCategory, setIsEditingCategory] = useState(false);
    const [isEditingSubcategory, setIsEditingSubcategory] = useState(false);
    const [formData, setFormData] = useState({
        CM_Client_Name: "",
        CM_Company_Name: "",
        CM_Phone: "",
        CM_Alt_Phone: "",
        CM_Email: "",
        CM_Address: "",
        CM_City: "",
        CM_Lead_Source: "",
        CM_Product_Required: "",
        CM_Project_Type: "",
        CM_Expected_Budget: "",
        CM_Sales_Executive_ID: "",
        CM_Lead_Status: "New Lead",
        CM_Followup_Status: "Follow Up",
        CM_Remarks: "",
        CM_Next_Follow_Up_Date: "",
        CM_Next_Follow_Up_Time: "",
        CM_Industrial_ID: "",
        CM_Category_ID: "",
        CM_Subcategory_ID: ""
    });
    const fetchFilterCategories = async (industrialId)=>{
        try {
            const url = industrialId ? `/api/sales-industrial?type=categories&industrialId=${industrialId}` : "/api/sales-industrial?type=categories";
            const res = await fetch(url);
            const data = await res.json();
            if (res.ok) setFilterCategories(data);
        } catch (error) {
            console.error(error);
        }
    };
    useEffect(() => {

            fetchExecutives();
            fetchIndustrials();
            fetchFilterCategories("");
            fetchVisitStatuses();
            fetchVisitProducts();
        }, []);
    useEffect(() => {
        fetchLeads();
    }, [page, statusFilter, execFilter, industrialFilter, categoryFilter, fromDate, toDate, debouncedSearch, limit]);
    useEffect(() => {

            fetchFilterCategories(industrialFilter);
        }, [
        industrialFilter
    ]);
    const fetchLeads = async (searchOverride)=>{
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
            setLoading(true);
            const currentSearch = searchOverride !== undefined ? searchOverride : debouncedSearch;
            const params = new URLSearchParams({
                page: page.toString(),
                limit: limit.toString(),
                search: currentSearch,
                status: statusFilter,
                executiveId: execFilter,
                industrialId: industrialFilter,
                categoryId: categoryFilter,
                fromDate,
                toDate
            });
            const res = await fetch(`/api/sales-leads?${params}`, {
                signal: controller.signal
            });
            const data = await res.json();
            if (res.ok) {
                setLeads(data.leads || []);
                setTotal(data.total || 0);
                if (data.stats) {
                    setSummaryStats(data.stats);
                }
                if (selectedLead) {
                    const updated = (data.leads || []).find((l)=>l.CM_Lead_ID == selectedLead.CM_Lead_ID);
                    if (updated) {
                        setSelectedLead(updated);
                    }
                }
            }
        } catch (error) {
            if (error?.name !== 'AbortError') {
                toast.error("Failed to fetch leads");
            }
        } finally{
            if (abortControllerRef.current === controller) {
                setLoading(false);
            }
        }
    };
    const fetchExecutives = async ()=>{
        try {
            const res = await fetch("/api/sales-leads?type=executives");
            const data = await res.json();
            if (res.ok) setExecutives(data);
        } catch (error) {
            console.error(error);
        }
    };
    const fetchIndustrials = async ()=>{
        try {
            const res = await fetch("/api/sales-industrial?type=industrials");
            const data = await res.json();
            if (res.ok) setIndustrials(data);
        } catch (error) {
            console.error(error);
        }
    };
    const fetchCategories = async (industrialId)=>{
        if (!industrialId) {
            setCategories([]);
            setSubcategories([]);
            return;
        }
        try {
            const res = await fetch(`/api/sales-industrial?type=categories&industrialId=${industrialId}`);
            const data = await res.json();
            if (res.ok) setCategories(data);
        } catch (error) {
            console.error(error);
        }
    };
    const fetchSubcategories = async (categoryId)=>{
        if (!categoryId) {
            setSubcategories([]);
            return;
        }
        try {
            const res = await fetch(`/api/sales-industrial?type=subcategories&categoryId=${categoryId}`);
            const data = await res.json();
            if (res.ok) setSubcategories(data);
        } catch (error) {
            console.error(error);
        }
    };
    const fetchVisitStatuses = async ()=>{
        try {
            const res = await fetch("/api/master/visit-status?active=true");
            const data = await res.json();
            if (data.success) {
                setVisitStatusOptions(data.data.map((s)=>s.Status_Name));
                const colors = {};
                data.data.forEach((s)=>{
                    colors[s.Status_Name] = `bg-${s.Color_Code}-100 text-${s.Color_Code}-700 border-${s.Color_Code}-200`;
                });
                setVisitStatusColorsMap(colors);
            }
        } catch (err) {
            console.error("Failed to fetch visit statuses", err);
        }
    };
    const fetchVisitProducts = async ()=>{
        try {
            const res = await fetch("/api/master/visit-products?active=true");
            const data = await res.json();
            if (data.success) {
                setVisitProductOptions(data.data.map((p)=>p.Product_Name));
                const colors = {};
                data.data.forEach((p)=>{
                    colors[p.Product_Name] = `bg-${p.Color_Code}-100 text-${p.Color_Code}-700 border-${p.Color_Code}-200`;
                });
                setVisitProductColorsMap(colors);
            }
        } catch (err) {
            console.error("Failed to fetch visit products", err);
        }
    };
    const handleSearch = (e)=>{
        if (e) e.preventDefault();
        if (debouncedSearch !== search) {
            setDebouncedSearch(search);
            setPage(1);
        } else if (page !== 1) {
            setPage(1);
        } else {
            fetchLeads(search);
        }
    };
    const openAddModal = ()=>{
        setFormData({
            CM_Client_Name: "",
            CM_Company_Name: "",
            CM_Phone: "",
            CM_Alt_Phone: "",
            CM_Email: "",
            CM_Address: "",
            CM_City: "",
            CM_Lead_Source: "Direct",
            CM_Product_Required: "",
            CM_Project_Type: "",
            CM_Expected_Budget: "",
            CM_Sales_Executive_ID: (user?.CM_User_ID || user?.id) && executives.some((e)=>e.CM_User_ID == (user?.CM_User_ID || user?.id)) ? user?.CM_User_ID || user?.id : "",
            CM_Lead_Status: "New Lead",
            CM_Followup_Status: "Follow Up",
            CM_Remarks: "",
            CM_Next_Follow_Up_Date: "",
            CM_Next_Follow_Up_Time: "",
            CM_Industrial_ID: "",
            CM_Category_ID: "",
            CM_Subcategory_ID: ""
        });
        setCategories([]);
        setSubcategories([]);
        setSelectedLead(null);
        setIsModalOpen(true);
    };
    const openEditModal = async (lead)=>{
        setFormData({
            ...lead,
            CM_Next_Follow_Up_Date: lead.CM_Next_Follow_Up_Date || "",
            CM_Next_Follow_Up_Time: lead.CM_Next_Follow_Up_Time || ""
        });
        setSelectedLead(lead);
        setIsModalOpen(true);
        // Pre-load cascading dropdowns for existing values
        if (lead.CM_Industrial_ID) {
            await fetchCategories(lead.CM_Industrial_ID);
        }
        if (lead.CM_Category_ID) {
            await fetchSubcategories(lead.CM_Category_ID);
        }
    };
    const fetchLeadVisits = async (leadId)=>{
        setLoadingVisits(true);
        try {
            const res = await fetch(`/api/sales-visits?leadId=${leadId}&limit=50`);
            const data = await res.json();
            if (res.ok) {
                setLeadVisits(data.visits || []);
            } else {
                setLeadVisits([]);
            }
        } catch (error) {
            console.error("Failed to fetch visits", error);
            setLeadVisits([]);
        } finally{
            setLoadingVisits(false);
        }
    };
    const fetchLeadPayments = async (leadId)=>{
        setLoadingPayments(true);
        try {
            const res = await fetch(`/api/sales-payments?leadId=${leadId}&limit=50`);
            const data = await res.json();
            if (res.ok) {
                setLeadPayments(data.payments || []);
            } else {
                setLeadPayments([]);
            }
        } catch (error) {
            console.error("Failed to fetch payments", error);
            setLeadPayments([]);
        } finally{
            setLoadingPayments(false);
        }
    };
    const openFollowupModal = (lead) => {
        setFollowupModalLead(lead);
        setSelectedLead(lead);
        setLeadVisits([]);
        setLeadPayments([]);
        fetchLeadVisits(lead.CM_Lead_ID);
        fetchLeadPayments(lead.CM_Lead_ID);
    };
    const openDetail = (lead)=>{
        if (selectedLead && selectedLead.CM_Lead_ID === lead.CM_Lead_ID && isDetailOpen) {
            setIsDetailOpen(false);
            setSelectedLead(null);
        } else {
            setSelectedLead(lead);
            setLeadVisits([]);
            setLeadPayments([]);
            setLeadProjects([]);
            setIsDetailOpen(true);
            setActiveTab("history");
            fetchLeadVisits(lead.CM_Lead_ID);
            fetchLeadPayments(lead.CM_Lead_ID);
            fetchLeadProjects(lead.CM_Lead_ID);
        }
    };
    const fetchLeadProjects = async (leadId)=>{
        setLoadingProjects(true);
        try {
            const res = await fetch(`/api/sales-leads/projects?leadId=${leadId}`);
            const data = await res.json();
            if (res.ok) {
                setLeadProjects(data || []);
            } else {
                setLeadProjects([]);
            }
        } catch (error) {
            console.error("Failed to fetch lead projects", error);
            setLeadProjects([]);
        } finally{
            setLoadingProjects(false);
        }
    };
    const handleDelete = (leadId) => {
        showConfirm({
            title: "Delete Lead?",
            message: "Are you sure you want to delete this lead? This action cannot be undone.",
            confirmText: "Yes, Delete",
            type: "danger",
            onConfirm: async () => {
                try {
                    const res = await fetch("/api/sales-leads?_method=DELETE", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            CM_Lead_ID: leadId,
                            CM_Updated_By: user?.CM_User_ID || user?.id
                        })
                    });
                    if (res.ok) {
                        toast.success("Lead deleted successfully");
                        if (selectedLead?.CM_Lead_ID === leadId) {
                            setIsDetailOpen(false);
                            setSelectedLead(null);
                        }
                        fetchLeads();
                    } else {
                        const err = await res.json().catch(() => ({}));
                        toast.error(err.error || "Failed to delete lead");
                    }
                } catch (error) {
                    toast.error("An error occurred");
                }
            }
        });
    };

    const handleDeleteLeadProject = (project)=>{
        showConfirm({
            title: "Delete Project/Product?",
            message: `Are you sure you want to delete "${project.CM_Product_Name}"?`,
            confirmText: "Yes, Delete",
            type: "danger",
            onConfirm: async ()=>{
                try {
                    const res = await fetch("/api/sales-leads/projects?_method=DELETE", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            CM_Lead_Project_ID: project.CM_Lead_Project_ID,
                            CM_Lead_ID: selectedLead.CM_Lead_ID,
                            CM_Updated_By: user?.CM_User_ID || user?.id
                        })
                    });
                    if (res.ok) {
                        toast.success("Project/Product deleted successfully");
                        fetchLeadProjects(selectedLead.CM_Lead_ID);
                        fetchLeads();
                    } else {
                        toast.error("Failed to delete project/product");
                    }
                } catch (error) {
                    toast.error("An error occurred");
                }
            }
        });
    };

  const openAddVisitModal = (lead) => {
    setSelectedLead(lead);
    setSelectedVisit(null);
    setIsVisitModalOpen(true);
  };

  const openEditVisitModal = (v, lead) => {
    setSelectedLead(lead);
    setSelectedVisit(v);
    setIsVisitModalOpen(true);
  };

  const handleDeleteVisit = (visitId) => {
    showConfirm({
      title: "Delete Visit?",
      message: "Are you sure you want to delete this visit record? This action cannot be undone.",
      confirmText: "Yes, Delete",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/sales-visits?_method=DELETE", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ CM_Visit_ID: visitId })
          });
          if (res.ok) {
            toast.success("Visit deleted successfully");
            if (selectedLead) {
              fetchLeadVisits(selectedLead.CM_Lead_ID);
            }
            fetchLeads();
          } else {
            toast.error("Failed to delete visit");
          }
        } catch (error) {
          toast.error("An error occurred");
        }
      }
    });
  };

  const openAddPaymentModal = (lead) => {
    setSelectedLead(lead);
    setSelectedPayment(null);
    setPaymentFormData({
      CM_Payment_Date: new Date().toISOString().split('T')[0],
      CM_Amount: "",
      CM_Payment_Type: "Advance",
      CM_Payment_Mode: "Bank Transfer",
      CM_Payment_Status: "Paid",
      CM_Remarks: ""
    });
    setIsPaymentModalOpen(true);
  };

  const openEditPaymentModal = (p, lead) => {
    setSelectedLead(lead);
    setSelectedPayment(p);
    setPaymentFormData({
      CM_Payment_Date: p.CM_Payment_Date ? new Date(p.CM_Payment_Date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      CM_Amount: p.CM_Amount || "",
      CM_Payment_Type: p.CM_Payment_Type || "Advance",
      CM_Payment_Mode: p.CM_Payment_Mode || "Bank Transfer",
      CM_Payment_Status: p.CM_Payment_Status || "Paid",
      CM_Remarks: p.CM_Remarks || ""
    });
    setIsPaymentModalOpen(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedLead) return;
    setIsSubmitting(true);
    try {
      const payload = {
        ...paymentFormData,
        CM_Lead_ID: selectedLead.CM_Lead_ID,
        CM_Created_By: user?.CM_User_ID || user?.id,
        CM_Updated_By: user?.CM_User_ID || user?.id
      };
      if (selectedPayment) {
        payload.CM_Payment_ID = selectedPayment.CM_Payment_ID;
      }
      const url = selectedPayment ? "/api/sales-payments?_method=PUT" : "/api/sales-payments";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        toast.success(selectedPayment ? "Payment updated successfully" : "Payment recorded successfully");
        setIsPaymentModalOpen(false);
        setSelectedPayment(null);
        fetchLeadPayments(selectedLead.CM_Lead_ID);
        fetchLeads();
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to save payment");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePayment = (paymentId) => {
    showConfirm({
      title: "Delete Payment?",
      message: "Are you sure you want to delete this payment record? This action cannot be undone.",
      confirmText: "Yes, Delete",
      type: "danger",
      onConfirm: async () => {
        try {
          const res = await fetch("/api/sales-payments?_method=DELETE", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ CM_Payment_ID: paymentId })
          });
          if (res.ok) {
            toast.success("Payment deleted successfully");
            if (selectedLead) {
              fetchLeadPayments(selectedLead.CM_Lead_ID);
            }
            fetchLeads();
          } else {
            toast.error("Failed to delete payment");
          }
        } catch (error) {
          toast.error("An error occurred");
        }
      }
    });
  };

  const renderDetailTabs = (lead) => {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-sm text-left" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 mb-3 bg-white p-2 rounded-t-lg">
          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <button
              onClick={() => setActiveTab('history')}
              className={`text-sm font-bold pb-2 border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'history' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Visit History
              <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[12px]">{leadVisits.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('projects')}
              className={`text-sm font-bold pb-2 border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'projects' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Products
              <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[12px]">{leadProjects.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={`text-sm font-bold pb-2 border-b-2 transition-colors flex items-center gap-2 ${activeTab === 'payments' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Payments
              <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded-full text-[12px]">{leadPayments.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('details')}
              className={`text-sm font-bold pb-2 border-b-2 transition-colors ${activeTab === 'details' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >
              Details
            </button>
          </div>

          <div>
            {activeTab === 'history' && (
              <button
                onClick={() => openAddVisitModal(lead)}
                className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-sm hover:bg-blue-700 transition-all shadow-md font-medium text-sm"
              >
                <Plus className="h-3 w-3" /> Add Visit
              </button>
            )}
            {activeTab === 'projects' && (
              <button
                onClick={() => {
                  setSelectedLead(lead);
                  setSelectedLeadProject(null);
                  setIsLeadProjectModalOpen(true);
                }}
                className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-sm hover:bg-blue-700 transition-all shadow-md font-medium text-sm animate-[pulse_3s_infinite]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Product
              </button>
            )}
            {activeTab === 'payments' && (
              <button
                onClick={() => openAddPaymentModal(lead)}
                className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-sm hover:bg-blue-700 transition-all shadow-md font-medium text-sm"
              >
                <Plus className="h-3 w-3" /> Add Payment
              </button>
            )}
          </div>
        </div>

        <div className="p-1 !-mt-3">
          {activeTab === 'projects' && (
            <div className="space-y-4">

              {loadingProjects ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                  <p className="text-sm text-gray-500 font-medium">Loading products/projects...</p>
                </div>
              ) : leadProjects.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-sm border border-dashed border-gray-200">
                  <ClipboardList className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 font-bold">No products or projects logged yet</p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 shadow-sm rounded-sm overflow-hidden">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full min-w-[650px] text-left border-collapse table-fixed">
                      <thead>
                        <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                          <th className="px-2 py-2 text-xs font-bold uppercase w-10 text-center border border-slate-200">#</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-48 border border-slate-200">Product / Project Name</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-28 border border-slate-200">Amount</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-28 text-center border border-slate-200">Status</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-36 border border-slate-200">Proposal Doc</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-20 text-center border border-slate-200">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadProjects.map((p, idx) => (
                          <tr
                            key={p.CM_Lead_Project_ID}
                            className={`hover:bg-blue-50/30 transition-colors ${idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                          >
                            <td className="px-3 py-2 text-sm text-gray-500 text-center border border-slate-200 font-medium">{idx + 1}</td>
                            <td className="px-3 py-2 border border-slate-200 text-sm font-semibold text-gray-900">
                              {p.CM_Product_Name}
                            </td>
                            <td className="px-3 py-2 border border-slate-200">
                              <p className="text-sm font-extrabold text-indigo-600">
                                {p.CM_Amount ? `₹${Number(p.CM_Amount).toLocaleString()}` : "—"}
                              </p>
                            </td>
                            <td className="px-3 py-2 border border-slate-200">
                              <span className={`px-2 py-0.5 rounded text-[12px] font-bold border whitespace-nowrap ${STATUS_COLORS[p.CM_Status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
                                {p.CM_Status}
                              </span>
                            </td>
                            <td className="px-3 py-2 border border-slate-200">
                              {p.CM_Proposal_Doc ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const link = document.createElement("a");
                                    link.href = p.CM_Proposal_Doc;
                                    link.download = `${p.CM_Product_Name}_Proposal.pdf`;
                                    link.click();
                                  }}
                                  className="flex items-center gap-1 text-[12px] text-blue-600 hover:underline font-semibold"
                                >
                                  <Download className="h-3 w-3" /> Download PDF
                                </button>
                              ) : (
                                <span className="text-sm text-gray-300">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2 border border-slate-200" onClick={(e) => e.stopPropagation()}>
                              <div className="flex justify-center items-center gap-1">
                                <button
                                  onClick={() => {
                                    setSelectedLeadProject(p);
                                    setIsLeadProjectModalOpen(true);
                                  }}
                                  className="w-7 h-7 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                  title="Edit"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteLeadProject(p)}
                                  className="w-7 h-7 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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
            </div>
          )}

          {activeTab === 'details' && (
            <div className="space-y-6">
              {/* Quick Status Bar */}
              <div className="flex items-center justify-between p-3 bg-white rounded-sm border border-gray-100 shadow-sm">
                <div className="flex gap-8">
                  <div className="space-y-1">
                    <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Pipeline Status</p>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-sm font-bold border ${STATUS_COLORS[lead.CM_Lead_Status]}`}>
                        {lead.CM_Lead_Status}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Follow-up Status</p>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-sm font-bold border ${STATUS_COLORS[lead.CM_Followup_Status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
                        {lead.CM_Followup_Status || 'Follow Up'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {lead.CM_Lead_Status !== "Converted" && (
                    <button
                      onClick={() => setIsConvertModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 text-white text-sm font-bold rounded-sm hover:bg-emerald-700 transition-all shadow-md"
                    >
                      Convert to Project <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    onClick={() => openEditModal(lead)}
                    className="w-8 h-8 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-md"
                    title="Edit Lead"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Information Sections in 4-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-6 bg-white p-6 rounded-sm border border-gray-200 shadow-sm">
                {/* 1. Full Name */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Full Name</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Client_Name || "—"}</p>
                </div>

                {/* 2. Mobile Number */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Mobile Number</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Phone || "—"}</p>
                </div>

                {/* 3. Company Name */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Company Name</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Company_Name || "—"}</p>
                </div>

                {/* 4. Sales Executive */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Sales Executive</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.Executive_Name || "—"}</p>
                </div>

                {/* 5. Email Address */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Email Address</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Email || "—"}</p>
                </div>

                {/* 6. Alt Phone */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Alt Phone</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Alt_Phone || "—"}</p>
                </div>

                {/* 7. City */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">City</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_City || "—"}</p>
                </div>

                {/* 8. Lead Source */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Lead Source</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Lead_Source || "—"}</p>
                </div>

                {/* 9. Industrial */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Industrial</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Industrial_Name || "—"}</p>
                </div>

                {/* 10. Category */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Category</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Category_Name || "—"}</p>
                </div>

                {/* 11. Subcategory */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Subcategory</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Subcategory_Name || "—"}</p>
                </div>

                {/* 12. Expected Budget */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Expected Budget</p>
                  <p className="text-sm font-semibold text-gray-800">
                    {lead.CM_Expected_Budget ? `₹${Number(lead.CM_Expected_Budget).toLocaleString()}` : "—"}
                  </p>
                </div>

                {/* 13. Next Follow-up Date */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Next Follow-up Date</p>
                  <p className="text-sm font-semibold text-gray-800">{formatFollowUpDate(lead.CM_Next_Follow_Up_Date)}</p>
                </div>

                {/* 14. Next Follow-up Time */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Next Follow-up Time</p>
                  <p className="text-sm font-semibold text-gray-800">{formatFollowUpTime(lead.CM_Next_Follow_Up_Time)}</p>
                </div>

                {/* 15. Pipeline Status */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Pipeline Status</p>
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded text-sm font-bold border ${STATUS_COLORS[lead.CM_Lead_Status]}`}>
                      {lead.CM_Lead_Status}
                    </span>
                  </div>
                </div>

                {/* 16. Follow-up Status */}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Follow-up Status</p>
                  <div>
                    <span className={`inline-block px-2 py-0.5 rounded text-sm font-bold border ${STATUS_COLORS[lead.CM_Followup_Status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
                      {lead.CM_Followup_Status || 'Follow Up'}
                    </span>
                  </div>
                </div>

                {/* 17. Product Required (spans 2 columns) */}
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Product Required</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Product_Required || "—"}</p>
                </div>

                {/* 18. Full Address (spans 2 columns) */}
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-sm font-bold text-slate-700 uppercase tracking-wider">Full Address</p>
                  <p className="text-sm font-semibold text-gray-800">{lead.CM_Address || "—"}</p>
                </div>
              </div>

              <div className="space-y-1 bg-white p-4 rounded-sm border border-gray-100 shadow-sm">
                <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Remarks</p>
                <div className="p-3 bg-gray-50 rounded-sm text-sm text-gray-600 leading-relaxed italic">
                  "{lead.CM_Remarks || "No additional remarks recorded."}"
                </div>
              </div>

              {lead.CM_Proposal_Doc && (
                <div className="space-y-1 bg-white p-4 rounded-sm border border-gray-100 shadow-sm">
                  <p className="text-[12px] font-bold text-gray-400 uppercase tracking-widest">Proposal Document</p>
                  <div className="flex items-center justify-between p-3 bg-blue-50/50 rounded-sm border border-blue-100">
                    <div className="flex items-center gap-2">
                      <span className="p-2 bg-red-100 text-red-700 rounded-sm font-bold text-sm">PDF</span>
                      <div>
                        <p className="text-sm font-bold text-gray-700">Proposal Document Attached</p>
                        <p className="text-[12px] text-gray-400">Stored securely in database</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = lead.CM_Proposal_Doc;
                        link.download = `${lead.CM_Client_Name || 'Lead'}_Proposal.pdf`;
                        link.click();
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-sm font-bold rounded-sm hover:bg-blue-700 transition-all shadow-sm"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Proposal
                    </button>
                  </div>
                </div>
              )}

            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              {loadingVisits ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                  <p className="text-sm text-gray-500 font-medium">Loading visit history...</p>
                </div>
              ) : leadVisits.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-sm border border-dashed border-gray-200">
                  <MessageSquare className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 font-bold">No visits recorded yet</p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 shadow-sm rounded-sm overflow-hidden">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full min-w-[850px] text-left border-collapse table-fixed">
                      <thead>
                        <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-10 text-center border border-slate-200">#</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-24 border border-slate-200">Visit Date</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-36 border border-slate-200">Purpose</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-48 border border-slate-200">Remarks</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-28 border border-slate-200">Executive</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-24 border border-slate-200">Next Follow-up</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-28 text-center border border-slate-200">Status</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-28 text-center border border-slate-200">Product</th>
                          <th className="px-2 py-2 text-[11px] sm:text-xs font-bold uppercase w-20 text-center border border-slate-200">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadVisits.map((v, idx) => (
                          <tr
                            key={v.CM_Visit_ID}
                            className={`hover:bg-blue-50/30 transition-colors ${idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                          >
                            <td className="px-2 py-2 text-xs text-gray-500 text-center border border-slate-200 font-medium">{idx + 1}</td>
                            <td className="px-2 py-2 border border-slate-200 text-xs">
                              <p className="font-bold text-gray-700 whitespace-nowrap">
                                {new Date(v.CM_Visit_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                              </p>
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs">
                              <p className="font-bold text-[#A64D20] whitespace-normal break-words leading-tight">{v.CM_Purpose}</p>
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs">
                              <p className="text-[11px] text-gray-600 whitespace-normal break-words leading-relaxed">{v.CM_Remarks || "No remarks recorded"}</p>
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs text-gray-700 font-semibold truncate" title={v.Executive_Name || "Unassigned"}>
                              {v.Executive_Name || "Unassigned"}
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs">
                              {v.CM_Next_Followup_Date ? (
                                <p className="font-bold text-amber-600 whitespace-nowrap">
                                  {new Date(v.CM_Next_Followup_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                                </p>
                              ) : <span className="text-gray-300">—</span>}
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs text-center">
                              <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap inline-block ${visitStatusColorsMap[v.CM_Visit_Status] || "bg-gray-100 text-gray-600 border-gray-200"}`}>
                                {v.CM_Visit_Status}
                              </span>
                            </td>
                            <td className="px-2 py-2 border border-slate-200 text-xs text-center">
                              {v.CM_Visit_Products ? (
                                <div className="flex flex-wrap gap-1 justify-center">
                                  {v.CM_Visit_Products
                                    .split(",")
                                    .map((product, index) => {
                                      const name = product.trim();

                                      return (
                                        <span
                                          key={index}
                                          className={`px-1.5 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap inline-block ${visitProductColorsMap[name] ||
                                            "bg-gray-100 text-gray-600 border-gray-200"
                                            }`}
                                        >
                                          {name}
                                        </span>
                                      );
                                    })}
                                </div>
                              ) : (
                                <span className="text-gray-300">—</span>
                              )}
                            </td>
                            <td className="px-1.5 py-2 border border-slate-200 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="flex justify-center items-center gap-1">
                                <button
                                  onClick={() => openEditVisitModal(v, lead)}
                                  className="w-6 h-6 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-xs"
                                  title="Edit"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button
                                  onClick={() => handleDeleteVisit(v.CM_Visit_ID)}
                                  className="w-6 h-6 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full transition-all hover:scale-105 shadow-xs"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3 w-3" />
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
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-4">
              {loadingPayments ? (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                  <p className="text-sm text-gray-500 font-medium">Loading payment history...</p>
                </div>
              ) : leadPayments.length === 0 ? (
                <div className="text-center py-10 bg-white rounded-sm border border-dashed border-gray-200">
                  <Receipt className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500 font-bold">No payments recorded yet</p>
                </div>
              ) : (
                <div className="bg-white border border-gray-200 shadow-sm rounded-sm overflow-hidden">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full min-w-[650px] text-left border-collapse table-fixed">
                      <thead>
                        <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                          <th className="px-2 py-2 text-xs font-bold uppercase w-10 text-center border border-slate-200">#</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-24 border border-slate-200">Date</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-24 border border-slate-200">Amount</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-28 border border-slate-200">Type</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-24 border border-slate-200">Mode</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-24 text-center border border-slate-200">Status</th>
                          <th className="px-2 py-2 text-xs font-bold uppercase w-20 text-center border border-slate-200">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadPayments.map((p, idx) => (
                          <tr
                            key={p.CM_Payment_ID}
                            className={`hover:bg-blue-50/30 transition-colors ${idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                          >
                            <td className="px-3 py-1.5 text-sm text-gray-500 text-center border border-slate-200 font-medium">{idx + 1}</td>
                            <td className="px-3 py-1.5 border border-slate-200 text-sm">
                              <p className="font-bold text-gray-700">
                                {new Date(p.CM_Payment_Date).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </p>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-200 text-sm">
                              <p className="font-extrabold text-gray-900">₹{Number(p.CM_Amount).toLocaleString()}</p>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-200 text-sm">
                              <span className={`px-2 py-0.5 rounded text-[12px] font-bold border whitespace-nowrap ${p.CM_Payment_Type === "Advance" ? "bg-blue-100 text-[#A64D20] border-blue-200" : p.CM_Payment_Type === "Partial Payment" ? "bg-purple-100 text-purple-700 border-purple-200" : p.CM_Payment_Type === "Final Payment" ? "bg-indigo-100 text-indigo-700 border-indigo-200" : p.CM_Payment_Type === "Domain Payment" ? "bg-teal-100 text-teal-700 border-teal-200" : "bg-gray-100 text-gray-600 border-gray-200"}`}>
                                {p.CM_Payment_Type}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-200 text-sm font-medium text-gray-700">
                              {p.CM_Payment_Mode}
                            </td>
                            <td className="px-3 py-1.5 border border-slate-200 text-sm">
                              <span className={`px-2 py-0.5 rounded text-[12px] font-bold border whitespace-nowrap ${p.CM_Payment_Status === "Pending" ? "bg-amber-100 text-amber-700 border-amber-200" : p.CM_Payment_Status === "Paid" ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-red-100 text-red-700 border-red-200"}`}>
                                {p.CM_Payment_Status}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-200" onClick={(e) => e.stopPropagation()}>
                              <div className="flex justify-center gap-1.5">
                                <button
                                  onClick={() => openEditPaymentModal(p, lead)}
                                  className="w-7 h-7 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                  title="Edit"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeletePayment(p.CM_Payment_ID)}
                                  className="w-7 h-7 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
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
            </div>
          )}
        </div>
      </div>
    );
  };

  const exportToExcel = () => {
    const ws = XLSX.utils.json_to_sheet(leads.map((l) => ({
      "Lead ID": l.CM_Lead_ID,
      "Client Name": l.CM_Client_Name,
      "Company": l.CM_Company_Name,
      "Phone": l.CM_Phone,
      "Email": l.CM_Email,
      "Status": l.CM_Lead_Status,
      "Product": l.CM_Product_Required,
      "Executive": l.Executive_Name,
      "Created At": new Date(l.CM_Created_At).toLocaleString()
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Leads");
    XLSX.writeFile(wb, "Sales_Leads.xlsx");
  };

  const totalPages = Math.ceil(total / limit);


  return (
    <div className="flex flex-col h-[100dvh] bg-white overflow-hidden text-slate-800">
      {/* Ribbon / Top Toolbar */}
      <div className="bg-white border-b border-slate-300 p-2 sm:p-2.5 shadow-2xs shrink-0 flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-2.5">
        {/* Title & Actions Row */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 pl-1">
            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-sm border border-indigo-100 shrink-0">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-800 leading-tight">Lead Management</h1>
              <p className="text-[10px] text-slate-500 hidden sm:block">Track and manage your sales pipeline efficiently</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={exportToExcel}
              className="flex items-center gap-1.5 h-7 px-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 text-[11px] font-bold rounded-xs shadow-2xs transition-colors"
              title="Export to Excel"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" />
              <span>Export</span>
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center gap-1.5 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors"
              title="Add New Lead"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Lead</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Search + Executive + Status pill */}
          <div className="flex items-center bg-slate-50 px-2 py-1.5 rounded-xs border border-slate-300 shrink-0">
            <Search className="h-3.5 w-3.5 text-slate-400 mr-1.5 shrink-0" />
            <input
              type="text"
              placeholder="Search name, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleSearch(e);
                }
              }}
              className="bg-transparent text-[11px] text-slate-700 outline-none h-5 w-24 sm:w-36 placeholder-slate-400"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  if (page !== 1) setPage(1);
                  else fetchLeads("");
                }}
                className="text-slate-400 hover:text-slate-600 ml-1 shrink-0"
                title="Clear search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={execFilter}
              onChange={(e) => { setExecFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[105px] truncate"
            >
              <option value="">All Executives</option>
              {executives.map(e => <option key={e.CM_User_ID} value={e.CM_User_ID}>{e.CM_Full_Name}</option>)}
            </select>
            <div className="w-[1px] h-3.5 bg-slate-300 mx-1.5 shrink-0" />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-transparent text-[11px] font-bold text-slate-700 outline-none h-5 cursor-pointer max-w-[95px] truncate"
            >
              <option value="">All Statuses</option>
              {visitStatusOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Date Range Picker */}
          <div className="flex items-center bg-slate-50 px-2 py-1.5 rounded-xs border border-slate-300 shrink-0 gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => { setFromDate(e.target.value); setDateQuickFilter(""); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            <span className="text-slate-400 text-[11px] font-medium">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => { setToDate(e.target.value); setDateQuickFilter(""); }}
              className="bg-transparent text-[11px] font-medium text-slate-700 outline-none h-5 cursor-pointer"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => { setFromDate(""); setToDate(""); setDateQuickFilter(""); }}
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

            {(search || statusFilter || execFilter || industrialFilter || categoryFilter || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setStatusFilter("");
                  setExecFilter("");
                  setIndustrialFilter("");
                  setCategoryFilter("");
                  setDateQuickFilter("");
                  setFromDate("");
                  setToDate("");
                  if (page !== 1) setPage(1);
                  else fetchLeads("");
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

      {/* Status Tabs (Like Sales Report design) */}
      <div className="flex items-end bg-white border-b border-slate-300 overflow-x-auto scrollbar-none shrink-0 px-2 pt-1 gap-1 mb-1">
        {[
          { label: "Total Leads", count: summaryStats.total || total, filterVal: "" },
          { label: "New Leads", count: summaryStats.newLead ?? leads.filter(l => l.CM_Lead_Status === "New Lead").length, filterVal: "New Lead" },
          { label: "Converted", count: summaryStats.converted ?? leads.filter(l => l.CM_Lead_Status === "Converted" || l.CM_Followup_Status === "Converted").length, filterVal: "Converted" },
          { label: "Proposal Sent", count: summaryStats.proposalSent ?? leads.filter(l => l.CM_Lead_Status === "Proposal Sent" || l.CM_Followup_Status === "Proposal Sent").length, filterVal: "Proposal Sent" },
          { label: "Not Interested", count: summaryStats.notInterested ?? leads.filter(l => ["Rejected", "Not Interested"].includes(l.CM_Lead_Status)).length, filterVal: "Not Interested" },
        ].map((tab, idx) => (
          <button
            key={idx}
            onClick={() => { setMainView("leads"); setStatusFilter(tab.filterVal); setPage(1); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mainView === "leads" && statusFilter === tab.filterVal
                ? "border-blue-600 text-[#A64D20] bg-blue-50/60"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            }`}
          >
            <span>{tab.label}</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
              mainView === "leads" && statusFilter === tab.filterVal ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-700"
            }`}>
              {tab.count}
            </span>
          </button>
        ))}

        <button
          onClick={() => { setMainView("followup_days"); setStatusFilter(""); setPage(1); }}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            mainView === "followup_days"
              ? "border-[#A64D20] text-[#A64D20] bg-[#fff7fa]"
              : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Follow-up Days</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
            mainView === "followup_days" ? "bg-[#A64D20] text-white" : "bg-slate-200 text-slate-700"
          }`}>
            {summaryStats.total || total}
          </span>
        </button>
      </div>

      {/* Main Table Content */}
      <div className="flex-1 p-1 overflow-auto bg-white shadow-2xs rounded-xs min-h-0">
        {mainView === "followup_days" ? (
          <table className="w-full min-w-[980px] text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
              <tr>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center w-10">#</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Client / Company</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Executive</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Lead Created</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Last Follow-up</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Follow-up Days</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Status</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-right">Payments</th>
                <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center w-20">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white text-[11px]">
              {loading ? (
                <tr><td colSpan="9" className="px-6 py-12 text-center border border-slate-300"><LoadingState fullscreen={false} message="Loading follow-up days..." /></td></tr>
              ) : leads.length === 0 ? (
                <tr><td colSpan="9" className="px-6 py-6 text-center text-slate-500 border border-slate-300">No leads found</td></tr>
              ) : (
                leads.map((lead, idx) => {
                  const spanDays = Number(lead.followup_span_days ?? 0);
                  const visitCount = Number(lead.visit_count || 0);
                  const visitDays = Number(lead.followup_visit_days || 0);
                  const paid = Number(lead.total_paid || 0);
                  const pending = Number(lead.total_pending || 0);

                  return (
                    <tr
                      key={lead.CM_Lead_ID}
                      onClick={() => openFollowupModal(lead)}
                      className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      <td className="px-2 py-1.5 text-center text-slate-400 font-mono border border-slate-300">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="px-2 py-1.5 border border-slate-300">
                        <p className="font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors">
                          {lead.CM_Client_Name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {lead.CM_Company_Name || "Individual"}{lead.CM_Phone ? ` • ${lead.CM_Phone}` : ""}
                        </p>
                      </td>
                      <td className="px-2 py-1.5 font-semibold text-slate-700 border border-slate-300">
                        {lead.Executive_Name || "Unassigned"}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-700 border border-slate-300 whitespace-nowrap">
                        {formatFollowUpDate(lead.CM_Created_At)}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-700 border border-slate-300 whitespace-nowrap">
                        {lead.last_visit_date ? formatFollowUpDate(lead.last_visit_date) : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-center border border-slate-300">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-[#A64D20] border border-amber-200 font-extrabold text-[11px] whitespace-nowrap">
                            {spanDays} {spanDays === 1 ? "Day" : "Days"}
                          </span>
                          <span className="text-[9.5px] text-slate-500 font-medium whitespace-nowrap">
                            {visitCount} {visitCount === 1 ? "visit" : "visits"} ({visitDays} {visitDays === 1 ? "day" : "days"})
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-1.5 text-center border border-slate-300 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${STATUS_COLORS[lead.CM_Lead_Status] || "bg-slate-100 text-slate-600 border-slate-300"}`}>
                          {lead.CM_Lead_Status || "New Lead"}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-right border border-slate-300 whitespace-nowrap">
                        {paid > 0 && (
                          <div className="font-bold text-emerald-700">₹{paid.toLocaleString("en-IN")} Paid</div>
                        )}
                        {pending > 0 && (
                          <div className="text-[10px] font-semibold text-amber-700">₹{pending.toLocaleString("en-IN")} Pending</div>
                        )}
                        {paid === 0 && pending === 0 && (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-center border border-slate-300" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openFollowupModal(lead)}
                          className="px-2 py-0.5 text-[10px] font-bold text-[#A64D20] hover:bg-[#fff7fa] border border-slate-300 rounded-xs transition-colors cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
        <table className="w-full min-w-[1100px] text-left border-collapse table-fixed">
                <thead className="sticky top-0 z-10 shadow-sm">
                  <tr className="bg-white border-b border-slate-200 text-[#A64D20]">
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-10 text-center border border-slate-200 text-[#A64D20]">#</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[17%] border border-slate-200 text-[#A64D20]">Client / Company</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[11%] border border-slate-200 text-[#A64D20]">Contact No</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[14%] border border-slate-200 text-[#A64D20]">Industrial </th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[13%] border border-slate-200 text-[#A64D20]">Requirement</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[12%] border border-slate-200 text-[#A64D20]">Next Follow-up</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[10%] text-center border border-slate-200 text-[#A64D20]">Status</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[11%] text-center border border-slate-200 text-[#A64D20]">Follow-up Status</th>
                    <th className="px-2 py-2 text-[11px] sm:text-[12px] font-bold uppercase w-[12%] min-w-[92px] text-center border border-slate-200 text-[#A64D20]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan="9" className="px-6 py-12 text-center border border-slate-200"><LoadingState fullscreen={false} message="Loading leads..." /></td></tr>
                  ) : leads.length === 0 ? (
                    <tr><td colSpan="9" className="px-6 py-2 text-center text-gray-500 border border-slate-200">No leads found</td></tr>
                  ) : (
                    Object.entries(
                      leads.reduce((acc, lead) => {
                        const execName = lead.Executive_Name || "Unassigned";
                        if (!acc[execName]) acc[execName] = [];
                        acc[execName].push(lead);
                        return acc;
                      }, {})
                    ).map(([execName, execLeads]) => (
                      <React.Fragment key={execName}>
                        <tr className="bg-gray-100">
                          <td colSpan="9" className="px-2 py-1.5 font-bold text-gray-800 border border-slate-200">
                            <div className="flex items-center gap-1.5">
                              <User className="h-3.5 w-3.5" />
                              <span className="text-sm text-blue-600">{execName}</span> <span className="text-[12px] font-normal text-gray-600 bg-gray-200 px-1.5 py-0.5 rounded-sm border border-gray-300">{execLeads.length} Leads</span>
                            </div>
                          </td>
                        </tr>
                        {execLeads.map((lead, idx) => (
                          <React.Fragment key={lead.CM_Lead_ID}>
                            <tr
                              onClick={() => openDetail(lead)}
                              className={`hover:bg-blue-50/20 transition-colors cursor-pointer ${selectedLead?.CM_Lead_ID === lead.CM_Lead_ID && isDetailOpen ? 'bg-blue-100/50' : idx % 2 === 0 ? 'bg-[#f4f7ff]/50' : 'bg-white'}`}
                            >
                              <td className="px-2 py-2 text-[12px] text-gray-500 text-center border border-slate-200">{(page - 1) * limit + leads.indexOf(lead) + 1}</td>
                              <td className="px-2 py-2 border border-slate-200">
                                <div>
                                  <div className="flex justify-between items-start gap-1">
                                    <p className="text-sm font-bold text-gray-900 truncate max-w-full">{lead.CM_Client_Name}</p>
                                    {Number(lead.proposal_count || 0) > 0 && (
                                      <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold shrink-0 shadow-xs" title={`${lead.proposal_count} Proposal(s)`}>
                                        <FileText className="h-2.5 w-2.5" />
                                        {lead.proposal_count}
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[12px] text-gray-500">{lead.CM_Company_Name || "Individual"}</p>
                                  <p className="flex items-center gap-1 text-[12px] text-gray-500">
                                    <MapPin className="h-3 w-3" />
                                    <span className="text-sm font-medium text-blue-500">{lead.CM_City || ""}</span>
                                  </p>
                                </div>
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-sm font-medium text-gray-700" onClick={(e) => e.stopPropagation()}>
                                {lead.CM_Phone}
                              </td>
                              <td className="px-2 py-1.5 border border-slate-200 text-sm text-gray-600">
                                <div className="text-xs text-[#A64D20] font-bold truncate max-w-full" title={lead.CM_Industrial_Name}>{lead.CM_Industrial_Name || "—"}</div>
                                <div className="text-[11px] text-gray-600 truncate max-w-full" title={lead.CM_Category_Name}>{lead.CM_Category_Name || "—"}</div>
                                {lead.CM_Subcategory_Name && <div className="text-[10px] text-gray-400 truncate max-w-full" title={lead.CM_Subcategory_Name}>{lead.CM_Subcategory_Name}</div>}
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-sm text-gray-600">
                                <p className="whitespace-normal break-words">{lead.CM_Product_Required || "—"}</p>
                                {lead.CM_Expected_Budget && <p className="text-[12px] font-bold text-blue-600">₹{Number(lead.CM_Expected_Budget).toLocaleString()}</p>}
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-[12px] text-gray-600">
                                <div className="flex items-center gap-1 text-blue-600 font-semibold">
                                  <Calendar className="h-3 w-3" />
                                  <span>{formatFollowUpDate(lead.CM_Next_Follow_Up_Date)}</span>
                                </div>
                                <div className="flex items-center gap-1 text-gray-600 mt-0.5">
                                  <Clock className="h-3 w-3" />
                                  <span>{formatFollowUpTime(lead.CM_Next_Follow_Up_Time)}</span>
                                </div>
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-center">
                                <span className={`px-1.5 py-0.5 rounded-sm text-[12px] font-bold border ${STATUS_COLORS[lead.CM_Lead_Status] || "bg-gray-100 text-gray-600 border-gray-300"}`}>
                                  {lead.CM_Lead_Status}
                                </span>
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-center">
                                <span className={`px-1.5 py-0.5 rounded-sm text-[12px] font-bold border ${STATUS_COLORS[lead.CM_Followup_Status] || "bg-gray-100 text-gray-600 border-gray-300"}`}>
                                  {lead.CM_Followup_Status || "Follow Up"}
                                </span>
                              </td>
                              <td className="px-2 py-2 border border-slate-200 text-center" onClick={(e) => e.stopPropagation()}>
                                <div className="flex justify-center gap-1.5">
                                  <button
                                    onClick={() => openEditModal(lead)}
                                    className="w-7 h-7 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                    title="Edit"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => openDetail(lead)}
                                    className="w-7 h-7 flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                    title="View"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(lead.CM_Lead_ID)}
                                    className="w-7 h-7 flex items-center justify-center bg-red-500 hover:bg-red-600 text-white rounded-full transition-all hover:scale-105 shadow-sm"
                                    title="Delete"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {selectedLead?.CM_Lead_ID === lead.CM_Lead_ID && isDetailOpen && (
                              <tr>
                                <td colSpan="9" className="px-1 py-3 bg-gray-50 border border-gray-300">
                                  {renderDetailTabs(lead)}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    ))
                  )}
                </tbody>
              </table>
        )}
      </div>

      {/* Pagination Footer */}
      {total > 0 && (
        <div className="flex-shrink-0 bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-center sm:text-left flex-wrap">
            <div className="text-[11px] text-slate-600">
              Showing <span className="font-bold text-slate-800">{leads.length > 0 ? (page - 1) * limit + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(page * limit, total)}</span> of <span className="font-bold text-slate-800">{total}</span> records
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

      {/* Add/Edit Modal */}
      <LeadFormModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedLead(null); }}
        selectedLead={selectedLead}
        user={user}
        onSuccess={() => fetchLeads()}
      />

      {/* Lead Project Form Modal */}
      <LeadProjectFormModal
        isOpen={isLeadProjectModalOpen}
        onClose={() => {
          setIsLeadProjectModalOpen(false);
          setSelectedLeadProject(null);
        }}
        selectedProject={selectedLeadProject}
        leadId={selectedLead?.CM_Lead_ID}
        leadName={selectedLead?.CM_Client_Name}
        user={user}
        onSuccess={() => {
          if (selectedLead) {
            fetchLeadProjects(selectedLead.CM_Lead_ID);
          }
          fetchLeads();
        }}
      />

      {/* Detail Slide-over removed, details are rendered inline in expanded row */}

      {/* Visit Add/Edit Modal */}
      {isVisitModalOpen && (
        <VisitFormModal
          isOpen={isVisitModalOpen}
          onClose={() => { setIsVisitModalOpen(false); setSelectedVisit(null); }}
          selectedVisit={selectedVisit}
          preselectedLeadId={selectedLead?.CM_Lead_ID}
          preselectedLead={selectedLead}
          user={user}
          onSuccess={() => {
            if (selectedLead) {
              fetchLeadVisits(selectedLead.CM_Lead_ID);
            }
            fetchLeads();
          }}
        />
      )}

      {/* Payment Add/Edit Modal */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm text-gray-800">
          <div className="bg-white rounded-sm shadow-lg w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-500 text-white">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                {selectedPayment ? "Edit Payment" : "Record New Payment"}
              </h2>
              <button onClick={() => setIsPaymentModalOpen(false)} className="hover:bg-white/10 p-1 rounded-sm transition-colors"><X className="h-6 w-6" /></button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1 md:col-span-2">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Lead Name</label>
                <input
                  type="text"
                  readOnly
                  value={selectedLead?.CM_Client_Name || ""}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm bg-gray-50 outline-none text-gray-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Payment Date *</label>
                <input
                  required
                  type="date"
                  value={paymentFormData.CM_Payment_Date || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Payment_Date: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Amount *</label>
                <input
                  required
                  type="number"
                  value={paymentFormData.CM_Amount || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Amount: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none"
                  placeholder="e.g. 50000"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Payment Type</label>
                <select
                  value={paymentFormData.CM_Payment_Type || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Payment_Type: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none"
                >
                  <option value="Advance">Advance</option>
                  <option value="Partial Payment">Partial Payment</option>
                  <option value="Final Payment">Final Payment</option>
                  <option value="Domain Payment">Domain Payment</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Payment Mode</label>
                <select
                  value={paymentFormData.CM_Payment_Mode || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Payment_Mode: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="UPI">UPI</option>
                  <option value="Credit Card">Credit Card</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Payment Status</label>
                <select
                  value={paymentFormData.CM_Payment_Status || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Payment_Status: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Failed">Failed</option>
                </select>
              </div>

              <div className="md:col-span-2 space-y-1">
                <label className="text-[12px] font-bold text-gray-600 uppercase tracking-widest">Remarks</label>
                <textarea
                  rows="2"
                  value={paymentFormData.CM_Remarks || ""}
                  onChange={(e) => setPaymentFormData({ ...paymentFormData, CM_Remarks: e.target.value })}
                  className="w-full px-4 py-1.5 border border-gray-200 rounded-sm focus:ring focus:ring-blue-500 outline-none resize-none"
                  placeholder="Transaction ID or notes..."
                />
              </div>

              <div className="md:col-span-2 flex gap-3 mt-4">
                <button type="button" onClick={() => setIsPaymentModalOpen(false)} className="flex-1 px-4 py-1.5 border border-gray-200 text-gray-600 rounded-sm hover:bg-gray-50 font-bold transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting} className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-sm hover:bg-blue-700 font-bold shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {selectedPayment ? "Update Payment" : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Conversion Confirmation Modal */}
      {isConvertModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-200">
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Check className="h-10 w-10 text-emerald-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Convert to Project?</h2>
              <p className="text-gray-500 mb-6">
                This will automatically create a new project in the system using <strong>{selectedLead?.CM_Client_Name}</strong>'s details.
              </p>

              <div className="text-left space-y-2 mb-6">
                <label className="text-sm font-bold text-gray-400 uppercase tracking-widest ml-1">Handover Remarks</label>
                <textarea
                  rows="3"
                  value={conversionRemarks}
                  onChange={(e) => setConversionRemarks(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-none"
                  placeholder="e.g. Scope confirmed, advance received..."
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setIsConvertModalOpen(false)}
                  className="flex-1 px-6 py-3 text-gray-500 font-bold rounded-2xl hover:bg-gray-100 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConvert}
                  disabled={isSubmitting}
                  className="flex-1 px-6 py-3 bg-emerald-600 text-white font-bold rounded-2xl hover:bg-emerald-700 shadow-lg shadow-emerald-100 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Confirm Conversion"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Manage Statuses Modal */}
      {isManageStatusModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] overflow-y-auto p-4 md:p-8">
          <div className="bg-slate-50 min-h-[80vh] rounded-2xl shadow-2xl relative max-w-5xl mx-auto">
            <div className="pt-2 pb-6">
              <VisitStatusMasterPage onClose={() => { setIsManageStatusModalOpen(false); fetchVisitStatuses(); }} />
            </div>
          </div>
        </div>
      )}

      {/* Manage Products Modal */}
      {isManageProductModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[80] overflow-y-auto p-4 md:p-8">
          <div className="bg-slate-50 min-h-[80vh] rounded-2xl shadow-2xl relative max-w-5xl mx-auto">
            <div className="pt-2 pb-6">
              <VisitProductsMasterPage onClose={() => { setIsManageProductModalOpen(false); fetchVisitProducts(); }} />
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

      {/* Follow-up Lead Details Modal (Visit History & Payment Details) */}
      {followupModalLead && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setFollowupModalLead(null)}
        >
          <div
            className="bg-white rounded-xs shadow-2xl border border-slate-300 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 py-3 border-b border-slate-300 flex items-center justify-between bg-slate-50 shrink-0 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#A64D20] text-white flex items-center justify-center shrink-0">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {followupModalLead.CM_Client_Name}
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    {followupModalLead.CM_Company_Name || "Individual"}
                    {followupModalLead.CM_Phone ? ` • ${followupModalLead.CM_Phone}` : ""}
                    {followupModalLead.Executive_Name ? ` • Exec: ${followupModalLead.Executive_Name}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFollowupModalLead(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-xs transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-white border-b border-slate-200 shrink-0">
              <div className="p-2 rounded-xs border border-amber-200 bg-amber-50/60">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Follow-up Days</p>
                <p className="text-sm sm:text-base font-extrabold text-[#A64D20]">
                  {Number(followupModalLead.followup_span_days ?? 0)} {Number(followupModalLead.followup_span_days ?? 0) === 1 ? "Day" : "Days"}
                </p>
                {followupModalLead.first_visit_date && followupModalLead.last_visit_date && (
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {formatFollowUpDate(followupModalLead.first_visit_date)} → {formatFollowUpDate(followupModalLead.last_visit_date)}
                  </p>
                )}
              </div>
              <div className="p-2 rounded-xs border border-blue-200 bg-blue-50/60">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Total Visits</p>
                <p className="text-sm sm:text-base font-extrabold text-blue-700">
                  {followupModalLead.visit_count || 0} ({followupModalLead.followup_visit_days || 0} days)
                </p>
              </div>
              <div className="p-2 rounded-xs border border-emerald-200 bg-emerald-50/60">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Total Paid</p>
                <p className="text-sm sm:text-base font-extrabold text-emerald-700">
                  ₹{Number(followupModalLead.total_paid || 0).toLocaleString("en-IN")}
                </p>
              </div>
              <div className="p-2 rounded-xs border border-rose-200 bg-rose-50/60">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Pending Amount</p>
                <p className="text-sm sm:text-base font-extrabold text-rose-700">
                  ₹{Number(followupModalLead.total_pending || 0).toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* Scrollable Body: Visit History + Payment Details */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 bg-slate-50/50">
              {/* Visit History */}
              <div className="bg-white border border-slate-300 rounded-xs overflow-hidden">
                <div className="px-3 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#A64D20] uppercase flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Visit History ({leadVisits.length})
                  </h3>
                </div>
                {loadingVisits ? (
                  <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#A64D20]" />
                    Loading visit history...
                  </div>
                ) : leadVisits.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No visits recorded for this lead.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-center w-9">#</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Visit Date</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Purpose</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Remarks</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Executive</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-center">Next Follow-up</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-center">Status</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Product</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadVisits.map((v, i) => (
                          <tr key={v.CM_Visit_ID || i} className="even:bg-slate-50 hover:bg-[#fff7fa]/70">
                            <td className="px-2 py-1.5 text-center text-slate-400 font-mono border border-slate-300">{i + 1}</td>
                            <td className="px-2 py-1.5 font-semibold text-slate-800 border border-slate-300 whitespace-nowrap">
                              {v.CM_Visit_Date ? new Date(v.CM_Visit_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                            </td>
                            <td className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">{v.CM_Purpose || "—"}</td>
                            <td className="px-2 py-1.5 text-slate-600 border border-slate-300">{v.CM_Remarks || "—"}</td>
                            <td className="px-2 py-1.5 text-slate-700 font-medium border border-slate-300 whitespace-nowrap">{v.Executive_Name || "Unassigned"}</td>
                            <td className="px-2 py-1.5 text-center font-semibold text-amber-700 border border-slate-300 whitespace-nowrap">
                              {v.CM_Next_Followup_Date ? new Date(v.CM_Next_Followup_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-center border border-slate-300 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${visitStatusColorsMap[v.CM_Visit_Status] || "bg-slate-100 text-slate-600 border-slate-300"}`}>
                                {v.CM_Visit_Status || "—"}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-slate-700 border border-slate-300">{v.CM_Visit_Products || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Payment Details */}
              <div className="bg-white border border-slate-300 rounded-xs overflow-hidden">
                <div className="px-3 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#A64D20] uppercase flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5" />
                    Payment Details ({leadPayments.length})
                  </h3>
                </div>
                {loadingPayments ? (
                  <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#A64D20]" />
                    Loading payment details...
                  </div>
                ) : leadPayments.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No payments recorded for this lead.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-center w-9">#</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Date</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-right">Amount</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Type</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300">Mode</th>
                          <th className="px-2 py-1.5 font-bold text-[#A64D20] border border-slate-300 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadPayments.map((p, i) => (
                          <tr key={p.CM_Payment_ID || i} className="even:bg-slate-50 hover:bg-[#fff7fa]/70">
                            <td className="px-2 py-1.5 text-center text-slate-400 font-mono border border-slate-300">{i + 1}</td>
                            <td className="px-2 py-1.5 font-semibold text-slate-800 border border-slate-300 whitespace-nowrap">
                              {p.CM_Payment_Date ? new Date(p.CM_Payment_Date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                            </td>
                            <td className="px-2 py-1.5 text-right font-extrabold text-slate-900 border border-slate-300 whitespace-nowrap">
                              ₹{Number(p.CM_Amount || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="px-2 py-1.5 font-semibold text-slate-700 border border-slate-300">{p.CM_Payment_Type || "—"}</td>
                            <td className="px-2 py-1.5 text-slate-700 border border-slate-300">{p.CM_Payment_Mode || "—"}</td>
                            <td className="px-2 py-1.5 text-center border border-slate-300 whitespace-nowrap">
                              <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase border ${
                                p.CM_Payment_Status === "Paid"
                                  ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                  : p.CM_Payment_Status === "Pending"
                                    ? "bg-amber-100 text-amber-700 border-amber-200"
                                    : "bg-rose-100 text-rose-700 border-rose-200"
                              }`}>
                                {p.CM_Payment_Status || "—"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
