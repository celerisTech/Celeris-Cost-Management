"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import LoadingState from "@/app/components/LoadingState";
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Users,
  CheckCircle2,
  XCircle,
  FileText,
  Presentation,
  Search,
  Loader2,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

const formatNumber = (value) => Number(value || 0).toLocaleString("en-IN");
const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export default function ExecutivePerformancePage() {
  const router = useRouter();
  const [executives, setExecutives] = useState([]);
  const [salaryEmployees, setSalaryEmployees] = useState([]);
  const [salaryTotals, setSalaryTotals] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const fetchPerformance = async (startDate = "", endDate = "") => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ type: "executive-performance" });
      if (startDate) params.set("fromDate", startDate);
      if (endDate) params.set("toDate", endDate);

      const res = await fetch(`/api/sales-leads?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load executive performance");
      const data = await res.json();
      setExecutives(data.executives || []);
    } catch (error) {
      console.error(error);
      setExecutives([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSalaryReport = async (startDate = "", endDate = "") => {
    try {
      const selectedDate = startDate || endDate || new Date().toISOString().slice(0, 10);
      const parsed = selectedDate ? new Date(selectedDate) : new Date();
      const month = String(parsed.getMonth() + 1);
      const year = String(parsed.getFullYear());

      const params = new URLSearchParams({ month, year });
      const res = await fetch(`/api/salary-report?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load salary report");

      const data = await res.json();
      setSalaryEmployees(data.employees || []);
      setSalaryTotals(data.totals || {});
    } catch (error) {
      console.error(error);
      setSalaryEmployees([]);
      setSalaryTotals({});
    }
  };

  useEffect(() => {
    fetchPerformance(fromDate, toDate);
    fetchSalaryReport(fromDate, toDate);
  }, [fromDate, toDate]);

  const filteredExecutives = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return executives;

    return executives.filter((item) => {
      const name = (item.executive_name || "").toLowerCase();
      return name.includes(query);
    });
  }, [executives, searchTerm]);

  const totalLeads = filteredExecutives.reduce((sum, item) => sum + (item.total_leads || 0), 0);
  const totalDemos = filteredExecutives.reduce((sum, item) => sum + (item.demo_count || 0), 0);
  const totalProposals = filteredExecutives.reduce((sum, item) => sum + (item.proposal_sent_count || 0), 0);
  const totalConversions = filteredExecutives.reduce((sum, item) => sum + (item.converted_count || 0), 0);
  const totalRejected = filteredExecutives.reduce((sum, item) => sum + (item.not_interested_count || 0), 0);
  const totalVisits = filteredExecutives.reduce((sum, item) => sum + (item.visit_count || 0), 0);
  const totalCallVisits = filteredExecutives.reduce((sum, item) => sum + (item.call_count || 0), 0);
  const totalFollowUps = filteredExecutives.reduce((sum, item) => sum + (item.followup_count || 0), 0);

  const statCards = [
    { label: "Total Leads", value: totalLeads, icon: Users, color: "text-blue-600", bg: "bg-blue-50/50", border: "border-blue-500" },
    { label: "Demos", value: totalDemos, icon: Presentation, color: "text-violet-600", bg: "bg-violet-50/50", border: "border-violet-500" },
    { label: "Proposals Sent", value: totalProposals, icon: FileText, color: "text-orange-600", bg: "bg-orange-50/50", border: "border-orange-500" },
    { label: "Converted", value: totalConversions, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50/50", border: "border-emerald-500" },
    { label: "Rejected / NI", value: totalRejected, icon: XCircle, color: "text-red-600", bg: "bg-red-50/50", border: "border-red-500" },
    { label: "Visits", value: totalVisits, icon: BarChart3, color: "text-cyan-600", bg: "bg-cyan-50/50", border: "border-cyan-500" },
    { label: "Calls", value: totalCallVisits, icon: FileText, color: "text-pink-600", bg: "bg-pink-50/50", border: "border-pink-500" },
    { label: "Follow-ups", value: totalFollowUps, icon: Clock, color: "text-amber-600", bg: "bg-amber-50/50", border: "border-amber-500" },
  ];

  const chartData = useMemo(() => {
    return filteredExecutives
      .slice()
      .sort((a, b) => (b.total_leads || 0) - (a.total_leads || 0))
      .slice(0, 8)
      .map((item) => ({
        name: item.executive_name || "Unassigned",
        Leads: Number(item.total_leads || 0),
        Demos: Number(item.demo_count || 0),
        Proposals: Number(item.proposal_sent_count || 0),
        Converted: Number(item.converted_count || 0),
        Rejected: Number(item.not_interested_count || 0),
        Visits: Number(item.visit_count || 0),
        Calls: Number(item.call_count || 0),
        Followups: Number(item.followup_count || 0),
      }));
  }, [filteredExecutives]);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <button
              onClick={() => router.push("/dashboard/crm")}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Executive Performance</h1>
              <p className="text-sm text-slate-600">Track lead, demo, proposal, conversion and rejection counts by executive.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <CalendarDays size={16} className="text-slate-500" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-transparent text-sm text-slate-700 outline-none"
              />
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <CalendarDays size={16} className="text-slate-500" />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-transparent text-sm text-slate-700 outline-none"
              />
            </div>
            <button
              onClick={() => fetchPerformance(fromDate, toDate)}
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-4">
        {/* Stats Cards for Executives */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-6">
          {statCards.map((s, i) => (
            <div key={i} className={`p-3 rounded-xl border-l-4 ${s.border} ${s.bg} text-slate-800 shadow-sm transition-transform hover:scale-[1.02]`}>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 truncate">{s.label}</p>
              <div className="flex items-center justify-between">
                <p className={`text-xl font-extrabold ${s.color}`}>{formatNumber(s.value)}</p>
                <s.icon className={`h-5 w-5 ${s.color} opacity-40`} />
              </div>
            </div>
          ))}
        </div>

        <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Performance Graph</h2>
              <p className="text-sm text-slate-500">Bar and line views for executive leads, demos, proposals, conversions, rejections, visits and follow-ups</p>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-indigo-700">
              <BarChart3 size={16} />
              <span className="text-sm font-semibold">Executive Insights</span>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-72 items-center justify-center rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
              No chart data available for the selected range.
            </div>
          ) : (
            <div className="space-y-8 text-gray-800">
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                    <Bar dataKey="Leads" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Demos" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Proposals" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Converted" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Rejected" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Visits" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Calls" fill="#ec4899" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: "12px", border: "1px solid #e2e8f0", boxShadow: "0 10px 25px rgba(15, 23, 42, 0.08)" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                    <Line type="monotone" dataKey="Leads" stroke="#4f46e5" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Demos" stroke="#8b5cf6" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Proposals" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Converted" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Visits" stroke="#06b6d4" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Calls" stroke="#ec4899" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Followups" stroke="#f97316" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        <div className="h-[calc(100dvh-140px)] min-h-[420px] rounded-xs border border-slate-300 bg-white shadow-sm flex flex-col overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between shrink-0">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Executive Breakdown</h2>
              <p className="text-sm text-slate-500">Sorted by total leads</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search executive"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {loading ? (
            <LoadingState fullscreen={false} message="Loading performance data..." />
          ) : filteredExecutives.length === 0 ? (
            <div className="flex min-h-[220px] items-center justify-center px-4 text-center text-slate-500">
              No executive performance data found for the selected range.
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
                    <tr>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Executive</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Leads</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Demo</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Proposal</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Convert</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Rejected</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Visits</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Calls</th>
                      <th className="px-2 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Follow-up</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {filteredExecutives
                      .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                      .map((item, index) => (
                        <tr key={item.executive_id || index} className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors">
                          <td className="px-2 py-1.5 text-[11px] font-bold text-slate-800 border border-slate-300 uppercase">{item.executive_name || "Unassigned"}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.total_leads)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.demo_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.proposal_sent_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.converted_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.not_interested_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.visit_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.call_count)}</td>
                          <td className="px-2 py-1.5 text-[11px] font-mono text-slate-700 border border-slate-300 text-center">{formatNumber(item.followup_count)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="text-[11px] text-slate-600">
                    Showing{" "}
                    <span className="font-bold text-slate-800">
                      {(currentPage - 1) * pageSize + 1}
                    </span>{" "}
                    to{" "}
                    <span className="font-bold text-slate-800">
                      {Math.min(currentPage * pageSize, filteredExecutives.length)}
                    </span>{" "}
                    of{" "}
                    <span className="font-bold text-slate-800">
                      {filteredExecutives.length}
                    </span>{" "}
                    records
                  </div>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="text-[11px] border border-slate-300 rounded px-2 py-0.5 bg-white outline-none focus:border-[#A64D20] font-medium text-slate-700 cursor-pointer"
                  >
                    <option value={10}>10 per page</option>
                    <option value={20}>20 per page</option>
                    <option value={50}>50 per page</option>
                    <option value={100}>100 per page</option>
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Prev
                  </button>
                  <span className="text-slate-700 text-[11px] font-bold px-2">
                    Page {currentPage} of {Math.ceil(filteredExecutives.length / pageSize) || 1}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage * pageSize >= filteredExecutives.length}
                    onClick={() => setCurrentPage((p) => p + 1)}
                    className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
