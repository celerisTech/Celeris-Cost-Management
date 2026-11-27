"use client";

import { useEffect, useState, useMemo } from "react";
import { useAuthStore } from "@/app/store/useAuthScreenStore";
import LoadingState from "@/app/components/LoadingState";
import toast from "react-hot-toast";
import {
  Package,
  Users,
  CheckCircle2,
  Tv,
  FileText,
  Search,
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Clock,
  IndianRupee,
  Receipt,
  X,
  Download,
  Building2,
  User,
  Filter,
  RefreshCw,
  ExternalLink,
  Layers,
  Sparkles,
  Info,
  CalendarDays,
  FileCheck2,
  AlertCircle
} from "lucide-react";

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
const fmtCurrency = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 0 });
const getDisplayStatus = (c) => (c?.last_visit_status || c?.CM_Lead_Status || "New Lead").trim();

const STATUS_COLORS = {
  "New Lead": "bg-blue-50 text-blue-700 border-blue-200",
  "Follow-up Call": "bg-teal-50 text-teal-700 border-teal-200",
  "Visited": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Demo Given": "bg-purple-50 text-purple-700 border-purple-200",
  "Proposal Sent": "bg-amber-50 text-amber-700 border-amber-200",
  "Negotiation": "bg-orange-50 text-orange-700 border-orange-200",
  "Converted": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Rejected": "bg-rose-50 text-rose-700 border-rose-200",
  "On Hold": "bg-gray-50 text-gray-600 border-gray-200",
  "Follow-up Needed": "bg-yellow-50 text-yellow-800 border-yellow-200",
  "Interested": "bg-cyan-50 text-cyan-700 border-cyan-200",
  "Not Interested": "bg-rose-50 text-rose-700 border-rose-200",
  "Already Have": "bg-slate-50 text-slate-700 border-slate-200",
  "Completed": "bg-emerald-50 text-emerald-800 border-emerald-200"
};

const COLOR_MAP = {
  indigo: { bg: "bg-indigo-500", light: "bg-indigo-50", text: "text-indigo-700", border: "border-indigo-200", ring: "ring-indigo-400" },
  emerald: { bg: "bg-emerald-500", light: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", ring: "ring-emerald-400" },
  blue: { bg: "bg-blue-500", light: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", ring: "ring-blue-400" },
  purple: { bg: "bg-purple-500", light: "bg-purple-50", text: "text-purple-700", border: "border-purple-200", ring: "ring-purple-400" },
  teal: { bg: "bg-teal-500", light: "bg-teal-50", text: "text-teal-700", border: "border-teal-200", ring: "ring-teal-400" },
  amber: { bg: "bg-amber-500", light: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", ring: "ring-amber-400" },
  red: { bg: "bg-rose-500", light: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", ring: "ring-rose-400" },
  cyan: { bg: "bg-cyan-500", light: "bg-cyan-50", text: "text-cyan-700", border: "border-cyan-200", ring: "ring-cyan-400" },
};

export default function ProductReportsPage() {
  const { user } = useAuthStore();

  // Main state
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    totalCustomers: 0,
    totalConverted: 0,
    totalDemos: 0,
    totalProposals: 0,
    totalFollowups: 0
  });

  // Search & date filter in products list
  const [productSearch, setProductSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Selected Product Drilldown
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loadingProductDetails, setLoadingProductDetails] = useState(false);
  const [productCustomers, setProductCustomers] = useState([]);
  const [productCounts, setProductCounts] = useState({
    totalCustomers: 0,
    convertedCount: 0,
    demoCount: 0,
    proposalCount: 0,
    followupCount: 0
  });

  // Tabs for the selected product: "total" | "convert" | "demo" | "proposal" | "followup"
  const [activeTab, setActiveTab] = useState("total");
  const [customerSearch, setCustomerSearch] = useState("");
  const [executiveFilter, setExecutiveFilter] = useState("All");

  // Customer List Pagination (100 per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);

  // Customer Details Modal
  const [selectedCustomerModal, setSelectedCustomerModal] = useState(null);
  const [customerModalTab, setCustomerModalTab] = useState("details"); // "details" | "visits" | "payments"
  const [loadingCustomerDetails, setLoadingCustomerDetails] = useState(false);
  const [customerDetailData, setCustomerDetailData] = useState(null);

  // Safe JSON response parser protecting against HTML error pages / redirects
  const safeJson = async (res) => {
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const text = await res.text();
      if (text.includes("<!DOCTYPE") || res.status === 401 || res.status === 403 || res.redirected) {
        throw new Error("Session expired or server returned HTML response. Please refresh or log in.");
      }
      throw new Error(`Server returned non-JSON (${res.status})`);
    }
    return res.json();
  };

  // Load summary & product list
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const queryStr = params.toString();
      const res = await fetch(`/api/sales-product-reports${queryStr ? `?${queryStr}` : ""}`, {
        headers: { "Cache-Control": "no-cache" }
      });
      const data = await safeJson(res);
      if (data.success) {
        setProducts(data.products || []);
        if (data.summary) {
          setSummary(data.summary);
        }
      } else {
        toast.error(data.error || "Failed to load product report");
      }
    } catch (err) {
      console.warn("Notice loading product reports:", err.message);
      toast.error(err.message || "Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    if (selectedProduct) {
      handleSelectProduct(selectedProduct);
    }
  }, [fromDate, toDate]);

  // When a product is selected, fetch its associated customers
  const handleSelectProduct = async (prod) => {
    try {
      setSelectedProduct(prod);
      setActiveTab("total");
      setCustomerSearch("");
      setExecutiveFilter("All");
      setLoadingProductDetails(true);

      const params = new URLSearchParams({ productId: String(prod.Product_ID) });
      if (fromDate) params.set("fromDate", fromDate);
      if (toDate) params.set("toDate", toDate);
      const res = await fetch(`/api/sales-product-reports?${params.toString()}`);
      const data = await safeJson(res);
      if (data.success) {
        setProductCustomers(data.customers || []);
        if (data.counts) {
          setProductCounts(data.counts);
        }
      } else {
        toast.error(data.error || "Failed to load product customers");
      }
    } catch (err) {
      console.warn("Notice fetching product customers:", err.message);
      toast.error(err.message || "Failed to fetch product customer breakdown");
    } finally {
      setLoadingProductDetails(false);
    }
  };

  // When a customer is clicked from any tab, open the modal with complete details
  const handleOpenCustomerModal = async (leadId) => {
    try {
      setSelectedCustomerModal(leadId);
      setCustomerModalTab("details");
      setLoadingCustomerDetails(true);

      const params = new URLSearchParams({ leadId: String(leadId) });
      if (selectedProduct?.Product_ID) {
        params.set("productId", String(selectedProduct.Product_ID));
      }
      const res = await fetch(`/api/sales-product-reports?${params.toString()}`);
      const data = await safeJson(res);
      if (data.success) {
        setCustomerDetailData(data);
      } else {
        toast.error(data.error || "Failed to load customer details");
      }
    } catch (err) {
      console.warn("Notice loading customer full details:", err.message);
      toast.error(err.message || "Failed to load customer details");
    } finally {
      setLoadingCustomerDetails(false);
    }
  };

  const handleCloseCustomerModal = () => {
    setSelectedCustomerModal(null);
    setCustomerDetailData(null);
  };

  // Filter products by search
  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return products;
    const q = productSearch.toLowerCase().trim();
    return products.filter((p) => p.Product_Name.toLowerCase().includes(q));
  }, [products, productSearch]);

  // Filter customers by active tab & filters
  const filteredCustomers = useMemo(() => {
    if (!productCustomers) return [];
    let list = [...productCustomers];

    // Filter by Tab
    if (activeTab === "convert") {
      list = list.filter((c) => c.is_converted === 1);
    } else if (activeTab === "demo") {
      list = list.filter((c) => c.is_demo_given === 1);
    } else if (activeTab === "proposal") {
      list = list.filter((c) => c.is_proposal_sent === 1);
    } else if (activeTab === "followup") {
      list = list.filter((c) => c.is_followup === 1);
    }
    // "total" shows all

    // Filter by Executive
    if (executiveFilter !== "All") {
      list = list.filter((c) => c.Executive_Name === executiveFilter);
    }

    // Filter by search
    if (customerSearch.trim()) {
      const q = customerSearch.toLowerCase().trim();
      list = list.filter(
        (c) =>
          (c.CM_Client_Name && c.CM_Client_Name.toLowerCase().includes(q)) ||
          (c.CM_Company_Name && c.CM_Company_Name.toLowerCase().includes(q)) ||
          (c.CM_Phone && c.CM_Phone.includes(q)) ||
          (c.CM_City && c.CM_City.toLowerCase().includes(q))
      );
    }

    // Always push "Not Interested" and "Rejected" customers to the end of the list
    list.sort((a, b) => {
      const aStatus = getDisplayStatus(a).toLowerCase();
      const bStatus = getDisplayStatus(b).toLowerCase();
      const aLast = aStatus === "not interested" || aStatus === "rejected" ? 1 : 0;
      const bLast = bStatus === "not interested" || bStatus === "rejected" ? 1 : 0;
      return aLast - bLast;
    });

    return list;
  }, [productCustomers, activeTab, executiveFilter, customerSearch]);

  // Reset to page 1 when filters or selected product change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, customerSearch, executiveFilter, selectedProduct]);

  // Pagination calculations (100 items per page)
  const totalPages = Math.ceil(filteredCustomers.length / pageSize) || 1;

  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, currentPage, pageSize]);

  // Available Executives for dropdown
  const availableExecutives = useMemo(() => {
    const set = new Set();
    productCustomers.forEach((c) => {
      if (c.Executive_Name) set.add(c.Executive_Name);
    });
    return Array.from(set).sort();
  }, [productCustomers]);

  const getColorTheme = (colorCode) => {
    const key = (colorCode || "").toLowerCase().trim();
    return COLOR_MAP[key] || COLOR_MAP.blue;
  };

  return (
    <div
      className={`flex flex-col text-[#0f2847] ${selectedProduct ? "h-[100dvh] overflow-hidden" : "min-h-screen overflow-x-hidden"}`}
      style={{
        background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
      }}
    >
      {/* Top Header / Ribbon */}
      <header
        className="sticky top-0 z-20 border-b border-slate-200/70 shadow-xs"
        style={{
          background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
        }}
      >
        <div className="px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 pr-12 sm:pr-0">
            {selectedProduct ? (
              <button
                onClick={() => setSelectedProduct(null)}
                className="p-3 -ml-1 text-slate-600 hover:text-[#A64D20] hover:bg-white rounded-full transition-colors flex items-center gap-1 font-semibold text-xs shrink-0"
                title="Back to All Products"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : null}

            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="p-2 bg-[#A64D20] rounded-full text-white shadow-sm shrink-0">
                <Package className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-bold text-slate-900 tracking-tight flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {selectedProduct ? (
                    <>
                      <span className="truncate">{selectedProduct.Product_Name}</span>
                      <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                        Product Report
                      </span>
                    </>
                  ) : (
                    "Product Report & Analytics"
                  )}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
            {!selectedProduct && (
              <div className="relative flex-1 min-w-[150px] sm:w-44 xl:w-56 sm:flex-initial">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 border border-slate-200 rounded-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all w-full"
                />
              </div>
            )}

            {/* Date Range Filter + Refresh kept together on one row */}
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
                <span className="text-slate-400 text-[11px] font-medium shrink-0">to</span>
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
                    className="text-[10px] text-rose-600 font-bold hover:bg-rose-100 px-1 py-0.5 rounded transition-colors shrink-0"
                    title="Clear date range"
                  >
                    CLEAR
                  </button>
                )}
              </div>

              <button
                onClick={() => {
                  if (selectedProduct) {
                    handleSelectProduct(selectedProduct);
                  } else {
                    fetchProducts();
                  }
                }}
                className="p-2 text-[#A64D20] hover:bg-white rounded-full border border-slate-200 transition-colors shadow-2xs shrink-0"
                title="Refresh Data"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={`flex-1 w-full mx-auto ${selectedProduct ? "min-h-0 flex flex-col overflow-hidden p-2 sm:p-3 pb-2" : "p-3 lg:p-3 max-w-auto"}`}>
        {/* ============================================================== */}
        {/* VIEW 1: ALL PRODUCTS GRID & SUMMARY (Default View) */}
        {/* ============================================================== */}
        {!selectedProduct ? (
          <div className="space-y-4 sm:space-y-4">
            {/* Top KPI Metrics Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5 lg:gap-3">
                {/* Card : Total Products */}
                <div className="bg-white p-2 sm:p-2 rounded-none border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Products
                    </p>
                    <div className="p-1 bg-blue-50 text-blue-600 rounded-md shrink-0">
                      <Package className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-slate-900 ">{fmt(summary.totalProducts)}</p>
                </div>

                {/* Card : Total Customers */}
                <div className="bg-white p-2 sm:p-2 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Total Customers
                    </p>
                    <div className="p-1 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                      <Users className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-indigo-700">{fmt(summary.totalCustomers)}</p>
                 </div>

                {/* Card : Converted */}
                <div className="bg-white p-2 sm:p-2 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Converted
                    </p>
                    <div className="p-1 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-emerald-600">{fmt(summary.totalConverted)}</p>
                </div>

                {/* Card : Demo Given */}
                <div className="bg-white p-2 sm:p-2 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Demo Given
                    </p>
                    <div className="p-1 bg-purple-50 text-purple-600 rounded-md shrink-0">
                      <Tv className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-purple-700">{fmt(summary.totalDemos)}</p>
                </div>

                {/* Card : Proposals Sent */}
                <div className="bg-white p-2 sm:p-2 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Proposals
                    </p>
                    <div className="p-1 bg-amber-50 text-amber-600 rounded-md shrink-0">
                      <FileText className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-amber-700">{fmt(summary.totalProposals)}</p>
                </div>

                {/* Card : Follow-up */}
                <div className="bg-white p-2 sm:p-2 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[8.5px] sm:text-[9.5px] lg:text-[10px] font-bold text-slate-500 uppercase tracking-tight leading-tight">
                      Follow-up
                    </p>
                    <div className="p-1 bg-teal-50 text-teal-600 rounded-md shrink-0">
                      <Clock className="h-3.5 w-3.5" />
                    </div>
                  </div>
                  <p className="text-base sm:text-lg lg:text-xl font-black text-teal-700">{fmt(summary.totalFollowups)}</p>
                </div>
              </div>

            {/* Products Grid */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider">
                    All Products ({filteredProducts.length})
                  </h2>
                </div>
              </div>

              {loading ? (
                <LoadingState
                  fullscreen={false}
                  message="Loading Product Analytics..."
                  subtext="Fetching counts from live database"
                />
              ) : filteredProducts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 sm:p-12 text-center">
                  <Package className="h-9 w-9 sm:h-10 sm:w-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">No products found</p>
                  <p className="text-xs text-slate-400">Try adjusting your search query</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4">
                  {filteredProducts.map((p) => {
                    const theme = getColorTheme(p.Color_Code);
                    const conversionRate =
                      p.totalCustomers > 0 ? ((p.convertedCount / p.totalCustomers) * 100).toFixed(0) : 0;

                    return (
                      <div
                        key={p.Product_ID}
                        onClick={() => handleSelectProduct(p)}
                        className="group bg-white rounded-xs border border-slate-200 p-3.5 sm:p-4 shadow-2xs hover:shadow-md hover:border-[#A64D20]/60 transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          {/* Card Header */}
                          <div className="flex items-start justify-between gap-2 pb-2.5">
                            <div className="min-w-0 flex-1">
                              <h3 className="text-sm sm:text-base font-bold text-[#0f2847] group-hover:text-[#A64D20] transition-colors truncate">
                                {p.Product_Name}
                              </h3>
                            </div>
                            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-50 group-hover:bg-[#A64D20]/10 flex items-center justify-center text-slate-400 group-hover:text-[#A64D20] transition-all shrink-0">
                              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 group-hover:translate-x-0.5 transition-transform" />
                            </div>
                          </div>

                          {/* 5 Counters Grid */}
                          <div className="grid grid-cols-3 xl:grid-cols-5 gap-1.5 pt-3 border-t border-slate-100">
                            {/* 1. Total Customers */}
                            <div className="text-center p-1 sm:p-1.5 rounded-lg bg-slate-50 group-hover:bg-indigo-50/50 transition-colors overflow-hidden">
                              <p className="text-[8.5px] sm:text-[9.5px] font-bold text-slate-500 uppercase tracking-tight truncate" title="Total Customers">
                                Customers
                              </p>
                              <p className="text-xs sm:text-sm font-black text-indigo-700 mt-0.5">{fmt(p.totalCustomers)}</p>
                            </div>

                            {/* 2. Converted */}
                            <div className="text-center p-1 sm:p-1.5 rounded-lg bg-slate-50 group-hover:bg-emerald-50/50 transition-colors overflow-hidden">
                              <p className="text-[8.5px] sm:text-[9.5px] font-bold text-slate-500 uppercase tracking-tight truncate" title="Converted Customers">
                                Converted
                              </p>
                              <p className="text-xs sm:text-sm font-black text-emerald-700 mt-0.5">{fmt(p.convertedCount)}</p>
                            </div>

                            {/* 3. Demo Given */}
                            <div className="text-center p-1 sm:p-1.5 rounded-lg bg-slate-50 group-hover:bg-purple-50/50 transition-colors overflow-hidden">
                              <p className="text-[8.5px] sm:text-[9.5px] font-bold text-slate-500 uppercase tracking-tight truncate" title="Demos Given">
                                Demo
                              </p>
                              <p className="text-xs sm:text-sm font-black text-purple-700 mt-0.5">{fmt(p.demoCount)}</p>
                            </div>

                            {/* 4. Proposal Sent */}
                            <div className="text-center p-1 sm:p-1.5 rounded-lg bg-slate-50 group-hover:bg-amber-50/50 transition-colors overflow-hidden">
                              <p className="text-[8.5px] sm:text-[9.5px] font-bold text-slate-500 uppercase tracking-tight truncate" title="Proposals Sent">
                                Proposal
                              </p>
                              <p className="text-xs sm:text-sm font-black text-amber-700 mt-0.5">{fmt(p.proposalCount)}</p>
                            </div>

                            {/* 5. Follow-up */}
                            <div className="text-center p-1 sm:p-1.5 rounded-lg bg-slate-50 group-hover:bg-teal-50/50 transition-colors overflow-hidden">
                              <p className="text-[8.5px] sm:text-[9.5px] font-bold text-slate-500 uppercase tracking-tight truncate" title="Follow-up Customers">
                                Follow-up
                              </p>
                              <p className="text-xs sm:text-sm font-black text-teal-700 mt-0.5">{fmt(p.followupCount)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ============================================================== */
          /* VIEW 2: PRODUCT DRILL-DOWN (4 TABS)                           */
          /* ============================================================== */
          <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
            {/* Tabs + Filter Header */}
            <div className="bg-white rounded-xs border border-slate-200 p-1.5 shadow-2xs shrink-0">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                {/* 5 Main Tabs */}
                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 w-full xl:w-auto">
                  <button
                    onClick={() => setActiveTab("total")}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap ${
                      activeTab === "total"
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Total Customers</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        activeTab === "total" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {productCounts.totalCustomers}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("convert")}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap ${
                      activeTab === "convert"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Convert Customer</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        activeTab === "convert" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {productCounts.convertedCount}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("demo")}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap ${
                      activeTab === "demo"
                        ? "bg-purple-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                    }`}
                  >
                    <Tv className="h-3.5 w-3.5" />
                    <span>Demo Given</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        activeTab === "demo" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {productCounts.demoCount}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("proposal")}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap ${
                      activeTab === "proposal"
                        ? "bg-amber-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Proposal Sent</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        activeTab === "proposal" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {productCounts.proposalCount}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("followup")}
                    className={`flex items-center gap-1 px-2 py-1.5 rounded-xs text-[11px] font-bold transition-all shrink-0 whitespace-nowrap ${
                      activeTab === "followup"
                        ? "bg-teal-600 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Follow-up</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                        activeTab === "followup" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {productCounts.followupCount}
                    </span>
                  </button>
                </div>

                {/* Sub-Filters: Search & Executive */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full xl:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search customer, phone, city..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-full"
                    />
                  </div>

                  {availableExecutives.length > 0 && (
                    <select
                      value={executiveFilter}
                      onChange={(e) => setExecutiveFilter(e.target.value)}
                      className="px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xs outline-none cursor-pointer w-full sm:w-auto sm:max-w-[170px] truncate shrink-0"
                    >
                      <option value="All">All Executives</option>
                      {availableExecutives.map((exec) => (
                        <option key={exec} value={exec}>
                          {exec}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* Customers Table / List */}
            <div className="flex-1 min-h-0 bg-white rounded-xs border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
              {loadingProductDetails ? (
                <div className="p-8 sm:p-12 text-center">
                  <RefreshCw className="h-7 w-7 text-blue-500 animate-spin mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">Loading Customers...</p>
                  <p className="text-xs text-slate-400">Fetching customer details and visit metrics</p>
                </div>
              ) : filteredCustomers.length === 0 ? (
                <div className="p-8 sm:p-12 text-center">
                  <Users className="h-9 w-9 sm:h-10 sm:w-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">No customers found</p>
                  <p className="text-xs text-slate-400">
                    {customerSearch || executiveFilter !== "All"
                      ? "No records matching your search/filter criteria."
                      : "No customers in this tab for the selected product."}
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile Cards View (< md) */}
                  <div className="md:hidden flex-1 overflow-auto divide-y divide-slate-100">
                    {paginatedCustomers.map((c, idx) => {
                      const paid = parseFloat(c.total_paid || 0);
                      const pending = parseFloat(c.total_pending || 0);
                      const itemIndex = (currentPage - 1) * pageSize + idx + 1;

                      return (
                        <div
                          key={c.CM_Lead_ID}
                          onClick={() => handleOpenCustomerModal(c.CM_Lead_ID)}
                          className="p-3.5 hover:bg-blue-50/30 transition-colors cursor-pointer space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded px-1.5 py-0.5">
                                  #{itemIndex}
                                </span>
                                <p className="font-bold text-slate-900 text-sm truncate">
                                  {c.CM_Client_Name || "Unnamed Client"}
                                </p>
                              </div>
                              {c.CM_Company_Name && (
                                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1 mt-0.5 truncate">
                                  <Building2 className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_Company_Name}
                                </p>
                              )}
                            </div>
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 whitespace-nowrap ${
                                STATUS_COLORS[getDisplayStatus(c)] || "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {getDisplayStatus(c)}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50/70 p-2 rounded-lg">
                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Contact</p>
                              {c.CM_Phone ? (
                                <p className="font-semibold text-slate-700 flex items-center gap-1 truncate mt-0.5">
                                  <Phone className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_Phone}
                                </p>
                              ) : (
                                <span className="text-slate-400 mt-0.5 block">—</span>
                              )}
                            </div>

                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Location</p>
                              {c.CM_City ? (
                                <p className="font-medium text-slate-600 flex items-center gap-1 truncate mt-0.5">
                                  <MapPin className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_City}
                                </p>
                              ) : (
                                <span className="text-slate-400 mt-0.5 block">—</span>
                              )}
                            </div>

                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Executive</p>
                              <p className="font-semibold text-slate-700 truncate mt-0.5">
                                {c.Executive_Name || <span className="text-slate-400">Unassigned</span>}
                              </p>
                            </div>

                            <div>
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Payments</p>
                              {paid > 0 ? (
                                <span className="font-bold text-emerald-600 block mt-0.5">{fmtCurrency(paid)}</span>
                              ) : pending > 0 ? (
                                <span className="font-bold text-amber-600 block mt-0.5">{fmtCurrency(pending)}</span>
                              ) : (
                                <span className="text-slate-400 mt-0.5 block">—</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <span className="text-[11px] font-semibold text-slate-500">
                              Visits: <span className="font-bold text-slate-700">{c.total_visits || 0}</span>
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenCustomerModal(c.CM_Lead_ID);
                              }}
                              className="px-2.5 py-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:bg-blue-50 border border-blue-200 rounded-lg transition-all"
                            >
                              View Details
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop / Tablet Table (md+) */}
                  <div className="hidden md:block flex-1 overflow-auto w-full">
                    <table className="w-full table-fixed text-left border-collapse">
                      <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
                        <tr>
                          <th className="py-1.5 px-1 w-9 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">#</th>
                          <th className="py-1.5 px-2 w-[23%] text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Customer / Company</th>
                          <th className="py-1.5 px-1.5 w-[14%] text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Contact</th>
                          <th className="py-1.5 px-1.5 w-[11%] text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Location</th>
                          <th className="py-1.5 px-1.5 w-[14%] text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Executive</th>
                          <th className="py-1.5 px-1 w-[14%] text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Status</th>
                          <th className="py-1.5 px-1 w-11 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Visits</th>
                          <th className="py-1.5 px-1.5 w-[11%] text-right text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Payments</th>
                          <th className="py-1.5 px-1 w-14 sm:w-16 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Action</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white text-[11px]">
                        {paginatedCustomers.map((c, idx) => {
                          const paid = parseFloat(c.total_paid || 0);
                          const pending = parseFloat(c.total_pending || 0);
                          const itemIndex = (currentPage - 1) * pageSize + idx + 1;

                          return (
                            <tr
                              key={c.CM_Lead_ID}
                              onClick={() => handleOpenCustomerModal(c.CM_Lead_ID)}
                              className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                            >
                              <td className="py-1.5 px-1 text-center text-slate-400 font-mono border border-slate-300">
                                {itemIndex}
                              </td>

                              <td className="py-1.5 px-2 min-w-0 overflow-hidden border border-slate-300">
                                <p className="font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors truncate">
                                  {c.CM_Client_Name || "Unnamed Client"}
                                </p>
                                {c.CM_Company_Name && (
                                  <p className="text-[10px] text-slate-500 font-medium flex items-center gap-1 mt-0.5 truncate">
                                    <Building2 className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_Company_Name}
                                  </p>
                                )}
                              </td>

                              <td className="py-1.5 px-1.5 min-w-0 overflow-hidden border border-slate-300">
                                {c.CM_Phone ? (
                                  <p className="font-semibold text-slate-700 flex items-center gap-1 truncate">
                                    <Phone className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_Phone}
                                  </p>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                                {c.CM_Email && (
                                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                    {c.CM_Email}
                                  </p>
                                )}
                              </td>

                              <td className="py-1.5 px-1.5 min-w-0 overflow-hidden text-slate-600 font-medium border border-slate-300">
                                {c.CM_City ? (
                                  <span className="flex items-center gap-1 truncate">
                                    <MapPin className="h-3 w-3 text-slate-400 shrink-0" /> {c.CM_City}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>

                              <td className="py-1.5 px-1.5 min-w-0 overflow-hidden text-slate-700 font-semibold truncate border border-slate-300">
                                {c.Executive_Name || <span className="text-slate-400">Unassigned</span>}
                              </td>

                              <td className="py-1.5 px-1 text-center min-w-0 overflow-hidden border border-slate-300">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold border truncate max-w-full ${
                                    STATUS_COLORS[getDisplayStatus(c)] || "bg-slate-100 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  {getDisplayStatus(c)}
                                </span>
                              </td>

                              <td className="py-1.5 px-1 text-center border border-slate-300">
                                <span className="inline-flex items-center justify-center px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 min-w-[20px]">
                                  {c.total_visits || 0}
                                </span>
                              </td>

                              <td className="py-1.5 px-1.5 text-right min-w-0 overflow-hidden border border-slate-300">
                                {paid > 0 ? (
                                  <span className="font-bold text-emerald-600 block truncate">{fmtCurrency(paid)}</span>
                                ) : pending > 0 ? (
                                  <span className="font-bold text-amber-600 block truncate">{fmtCurrency(pending)}</span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>

                              <td className="py-1.5 px-1 text-center border border-slate-300" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => handleOpenCustomerModal(c.CM_Lead_ID)}
                                  className="px-2 py-0.5 text-[10px] font-bold text-[#A64D20] hover:bg-[#fff7fa] border border-slate-300 rounded-xs transition-all whitespace-nowrap"
                                  title="View Customer Details"
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Footer */}
                  {filteredCustomers.length > 0 && (
                    <div className="flex-shrink-0 bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-center sm:text-left flex-wrap">
                        <div className="text-[11px] text-slate-600">
                          Showing <span className="font-bold text-slate-800">{paginatedCustomers.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(currentPage * pageSize, filteredCustomers.length)}</span> of <span className="font-bold text-slate-800">{filteredCustomers.length}</span> records
                        </div>
                        <select
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setCurrentPage(1);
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
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Prev
                        </button>
                        <span className="text-slate-700 text-[11px] font-bold px-2">
                          Page {currentPage} of {totalPages || 1}
                        </span>
                        <button
                          disabled={currentPage * pageSize >= filteredCustomers.length}
                          onClick={() => setCurrentPage((p) => p + 1)}
                          className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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

      {/* ============================================================== */}
      {/* CUSTOMER DETAILS MODAL (Drilldown: Details, Visits, Payments)  */}
      {/* ============================================================== */}
      {selectedCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="bg-white rounded-xs shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 shrink-0 gap-2">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <User className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base lg:text-lg font-black text-slate-900 flex flex-wrap items-center gap-1 sm:gap-2">
                    <span className="truncate">{customerDetailData?.customer?.CM_Client_Name || "Customer Record"}</span>
                    {customerDetailData?.customer?.CM_Company_Name && (
                      <span className="text-xs font-normal text-slate-500 truncate">
                        ({customerDetailData.customer.CM_Company_Name})
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                    <span>Lead ID: #{selectedCustomerModal}</span>
                    <span>•</span>
                    <span
                      className={`px-2 py-0.2 rounded font-bold border ${
                        STATUS_COLORS[customerDetailData?.customer?.CM_Lead_Status] ||
                        "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {customerDetailData?.customer?.CM_Lead_Status || "Lead"}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleCloseCustomerModal}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Sub-Tabs: Details | Visit History | Payment */}
            <div className="px-3 sm:px-5 border-b border-slate-200 bg-white flex items-center gap-2 sm:gap-4 text-xs font-bold shrink-0 overflow-x-auto scrollbar-thin">
              <button
                onClick={() => setCustomerModalTab("details")}
                className={`py-2.5 sm:py-3 border-b-2 flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap ${
                  customerModalTab === "details"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Info className="h-4 w-4" /> Customer Details
              </button>

              <button
                onClick={() => setCustomerModalTab("visits")}
                className={`py-2.5 sm:py-3 border-b-2 flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap ${
                  customerModalTab === "visits"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <CalendarDays className="h-4 w-4" /> Visit History
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px]">
                  {customerDetailData?.visits?.length || 0}
                </span>
              </button>

              <button
                onClick={() => setCustomerModalTab("payments")}
                className={`py-2.5 sm:py-3 border-b-2 flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap ${
                  customerModalTab === "payments"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Receipt className="h-4 w-4" /> Payments
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-[10px]">
                  {customerDetailData?.payments?.length || 0}
                </span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              {loadingCustomerDetails ? (
                <div className="py-16 text-center">
                  <RefreshCw className="h-8 w-8 text-blue-500 animate-spin mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">Loading Customer Data...</p>
                  <p className="text-xs text-slate-400">Fetching visits and payment transactions</p>
                </div>
              ) : !customerDetailData ? (
                <div className="py-16 text-center text-slate-400">
                  <AlertCircle className="h-8 w-8 mx-auto mb-2 text-rose-400" />
                  <p className="text-sm font-bold text-slate-700">Unable to load details</p>
                </div>
              ) : (
                <>
                  {/* TAB 1: CUSTOMER DETAILS */}
                  {customerModalTab === "details" && (
                    <div className="space-y-4 sm:space-y-4">
                      {/* Grid of Attributes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 bg-slate-50 p-3 sm:p-4 rounded-xs border border-slate-200">
                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Client Name</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Client_Name || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Company Name</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Company_Name || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Phone / Mobile</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Phone || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Alternate Phone</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Alt_Phone || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Email Address</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Email || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sales Executive</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.Executive_Name || "Unassigned"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">City</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_City || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Lead Source</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Lead_Source || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Expected Budget</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Expected_Budget
                              ? fmtCurrency(customerDetailData.customer.CM_Expected_Budget)
                              : "—"}
                          </p>
                        </div>

                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            Product Required
                          </p>
                          <p className="text-sm font-bold text-indigo-700 mt-0.5">
                            {customerDetailData.customer.CM_Product_Required || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Followup Status</p>
                          <p className="text-sm font-bold text-slate-800 mt-0.5">
                            {customerDetailData.customer.CM_Followup_Status || "Follow Up"}
                          </p>
                        </div>

                        <div className="sm:col-span-3">
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Full Address</p>
                          <p className="text-sm font-medium text-slate-700 mt-0.5">
                            {customerDetailData.customer.CM_Address || "No address provided"}
                          </p>
                        </div>
                      </div>

                      {/* Proposal Document download if present */}
                      {customerDetailData.customer.CM_Proposal_Doc && (
                        <div className="bg-blue-50/70 p-3 sm:p-4 rounded-xl border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <FileCheck2 className="h-5 w-5 text-blue-600 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-blue-900">Proposal Document Attached</p>
                              <p className="text-[11px] text-blue-700">Official proposal file saved in database</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const link = document.createElement("a");
                              link.href = customerDetailData.customer.CM_Proposal_Doc;
                              link.download = `${
                                customerDetailData.customer.CM_Client_Name || "Customer"
                              }_Proposal.pdf`;
                              link.click();
                            }}
                            className="px-3 py-1.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center justify-center gap-1 shadow-2xs w-full sm:w-auto"
                          >
                            <Download className="h-3.5 w-3.5" /> Download Proposal PDF
                          </button>
                        </div>
                      )}

                      {/* Conversion info if converted */}
                      {customerDetailData.conversion && (
                        <div className="bg-emerald-50/70 p-3 sm:p-3 rounded-xs border border-emerald-200">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                            <div>
                              <p className="text-xs font-bold text-emerald-900">Converted to Project</p>
                              <p className="text-[11px] text-emerald-700">
                                Project: {customerDetailData.conversion.CM_Project_Name} (
                                {customerDetailData.conversion.CM_Project_Code})
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: VISIT HISTORY */}
                  {customerModalTab === "visits" && (
                    <div className="space-y-3">
                      {customerDetailData.visits.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-xs border border-dashed border-slate-200">
                          <CalendarDays className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                          <p className="text-sm font-bold text-slate-700">No visits recorded</p>
                          <p className="text-xs text-slate-400">No sales visits logged for this customer yet</p>
                        </div>
                      ) : (
                        customerDetailData.visits.map((v, vIdx) => (
                          <div
                            key={v.CM_Visit_ID}
                            className="bg-white p-3 sm:p-3 rounded-xs border border-slate-200 shadow-2xs space-y-2 hover:border-slate-300 transition-colors"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded text-xs font-black bg-blue-100 text-blue-700">
                                  Visit #{customerDetailData.visits.length - vIdx}
                                </span>
                                <span className="text-xs font-bold text-slate-700">
                                  {v.CM_Visit_Date
                                    ? new Date(v.CM_Visit_Date).toLocaleDateString("en-IN", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric"
                                      })
                                    : "No date"}
                                </span>
                                {v.CM_Visit_Time && (
                                  <span className="text-[11px] text-slate-400">({v.CM_Visit_Time})</span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    STATUS_COLORS[v.CM_Visit_Status] || "bg-slate-100 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  {v.CM_Visit_Status || "Visited"}
                                </span>

                                <span
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    v.CM_Demo_Given === "Yes"
                                      ? "bg-purple-100 text-purple-700 border-purple-200"
                                      : "bg-slate-100 text-slate-500 border-slate-200"
                                  }`}
                                >
                                  Demo: {v.CM_Demo_Given || "No"}
                                </span>
                              </div>
                            </div>

                            {/* Visit Details */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs pt-1">
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Purpose</p>
                                <p className="font-semibold text-slate-800 mt-0.5">
                                  {v.CM_Purpose || "General Visit"}
                                </p>
                              </div>

                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Product Discussed</p>
                                <p className="font-semibold text-indigo-700 mt-0.5">
                                  {v.CM_Visit_Products || v.CM_Product_Discussed || "—"}
                                </p>
                              </div>

                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Sales Executive</p>
                                <p className="font-semibold text-slate-800 mt-0.5">
                                  {v.Executive_Name || "Unassigned"}
                                </p>
                              </div>

                              {v.CM_Proposal_Value > 0 && (
                                <div>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase">Proposal Value</p>
                                  <p className="font-bold text-amber-700 mt-0.5">
                                    {fmtCurrency(v.CM_Proposal_Value)} ({v.CM_GST_Type || "Exclusive"})
                                  </p>
                                </div>
                              )}

                              {v.CM_Next_Followup_Date && (
                                <div>
                                  <p className="text-[10px] font-bold text-slate-400 uppercase">Next Followup</p>
                                  <p className="font-bold text-blue-600 mt-0.5">
                                    {new Date(v.CM_Next_Followup_Date).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric"
                                    })}
                                  </p>
                                </div>
                              )}
                            </div>

                            {v.CM_Remarks && (
                              <div className="bg-slate-50 p-2.5 rounded-lg text-xs text-slate-600 italic mt-1">
                                "{v.CM_Remarks}"
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* TAB 3: PAYMENTS */}
                  {customerModalTab === "payments" && (
                    <div className="space-y-4">
                      {/* Financial Summary */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 bg-slate-50 p-2.5 sm:p-3 rounded-xs border border-slate-200">
                        <div className="text-center p-2 rounded-xs bg-white border border-slate-200">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Total Collected (Paid)</p>
                          <p className="text-base sm:text-lg font-black text-emerald-600 mt-0.5">
                            {fmtCurrency(customerDetailData?.paymentSummary?.totalPaid || 0)}
                          </p>
                        </div>

                        <div className="text-center p-2 rounded-xs bg-white border border-slate-200">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Pending Amount</p>
                          <p className="text-base sm:text-lg font-black text-amber-600 mt-0.5">
                            {fmtCurrency(customerDetailData?.paymentSummary?.totalPending || 0)}
                          </p>
                        </div>

                        <div className="text-center p-2 rounded-xs bg-white border border-slate-200">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Transactions</p>
                          <p className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                            {customerDetailData?.paymentSummary?.totalTransactions || 0}
                          </p>
                        </div>
                      </div>

                      {(!customerDetailData?.payments || customerDetailData.payments.length === 0) ? (
                        <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-xs border border-dashed border-slate-200">
                          <Receipt className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                          <p className="text-sm font-bold text-slate-700">No payment records</p>
                          <p className="text-xs text-slate-400">No advance or final payments logged yet</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xs border border-slate-200">
                          <table className="w-full min-w-[550px] text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 uppercase text-[10px]">
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3">Type</th>
                                <th className="py-2.5 px-3">Amount</th>
                                <th className="py-2.5 px-3">Mode</th>
                                <th className="py-2.5 px-3 text-center">Status</th>
                                <th className="py-2.5 px-3">Ref / Remarks</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(customerDetailData?.payments || []).map((p) => (
                                <tr key={p.CM_Payment_ID} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-3 font-semibold text-slate-700">
                                    {p.CM_Payment_Date
                                      ? new Date(p.CM_Payment_Date).toLocaleDateString("en-IN", {
                                          day: "2-digit",
                                          month: "short",
                                          year: "numeric"
                                        })
                                      : "—"}
                                  </td>

                                  <td className="py-2.5 px-3 font-medium text-slate-700">
                                    {p.CM_Payment_Type}
                                  </td>

                                  <td className="py-2.5 px-3 font-bold text-slate-900">
                                    {fmtCurrency(p.CM_Amount)}
                                  </td>

                                  <td className="py-2.5 px-3 text-slate-600 font-medium">
                                    {p.CM_Payment_Mode || "Online"}
                                  </td>

                                  <td className="py-2.5 px-3 text-center">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                        p.CM_Payment_Status === "Paid"
                                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                                          : p.CM_Payment_Status === "Pending"
                                          ? "bg-amber-100 text-amber-800 border-amber-200"
                                          : "bg-rose-100 text-rose-800 border-rose-200"
                                      }`}
                                    >
                                      {p.CM_Payment_Status}
                                    </span>
                                  </td>

                                  <td className="py-2.5 px-3 text-slate-500">
                                    {p.CM_Reference_Number ? (
                                      <span className="font-mono text-[11px] block">{p.CM_Reference_Number}</span>
                                    ) : null}
                                    {p.CM_Remarks && (
                                      <span className="italic text-[11px] block">{p.CM_Remarks}</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
              <button
                onClick={handleCloseCustomerModal}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs transition-colors shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
