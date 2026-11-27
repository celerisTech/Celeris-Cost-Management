"use client";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import {
    Loader2, Key, Check, Plus, Users, Edit, Save, X,
    Search, Filter, RefreshCw, Shield, AlertCircle, ArrowLeft
} from "lucide-react";
import { useAuthStore } from "../store/useAuthScreenStore";
import Navbar from '../components/Navbar';
import LoadingState from "@/app/components/LoadingState";
import { formatTitleCase, formatSentenceCase } from "../utils/textUtils";

function RolesManagement() {
    const { user } = useAuthStore();
    const [roles, setRoles] = useState([]);
    const [showAddForm, setShowAddForm] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingRoles, setIsLoadingRoles] = useState(true);
    const [editingRole, setEditingRole] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [roleData, setRoleData] = useState({
        CM_Role_Description: "",
        CM_Company_ID: user?.CM_Company_ID || "",
        CM_Is_Status: "Active",
        CM_Created_By: user?.CM_Full_Name || "",
    });

    // Update form data when user changes
    useEffect(() => {
        if (user) {
            setRoleData(prev => ({
                ...prev,
                CM_Company_ID: user.CM_Company_ID || "",
                CM_Created_By: user.CM_Full_Name || ""
            }));
        }
    }, [user]);

    // Fetch roles on component mount
    useEffect(() => {
        fetchRoles();
    }, []);

    // Filter roles based on search query and status filter
    const filteredRoles = roles.filter(role => {
        const matchesSearch = role.CM_Role_Description.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus =
            statusFilter === "all" ||
            role.CM_Is_Status.toLowerCase() === statusFilter.toLowerCase();

        return matchesSearch && matchesStatus;
    });

    const fetchRoles = async () => {
        try {
            setIsLoadingRoles(true);
            const res = await fetch("/api/get-role");

            if (!res.ok) {
                throw new Error("Failed to fetch roles");
            }

            const result = await res.json();
            if (result.success) {
                setRoles(result.roles || []);
            }
        } catch (error) {
            console.error("Error fetching roles:", error);
            toast.error("Failed to load roles");
        } finally {
            setIsLoadingRoles(false);
        }
    };

    const handleInputChange = (field, value) => {
        let formattedValue = value;
        if (field === "CM_Role_Description") {
            formattedValue = formatTitleCase(value);
        }
        setRoleData(prev => ({ ...prev, [field]: formattedValue }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);

        if (!roleData.CM_Role_Description?.trim()) {
            toast.error("Role description is required");
            setIsLoading(false);
            return;
        }

        if (!user || !roleData.CM_Company_ID || !roleData.CM_Created_By) {
            toast.error("User information is missing. Please log in again.");
            setIsLoading(false);
            return;
        }

        try {
            const res = await fetch("/api/get-role", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(roleData),
            });

            if (!res.ok) {
                const err = await res.json();
                if (err.error === "Role already exists for this company") {
                    toast.error("⚠️ A role with this name already exists.");
                } else {
                    toast.error(`❌ ${err.error || "Failed to create role"}`);
                }
                setIsLoading(false);
                return;
            }


            const result = await res.json();
            toast.success("✅ Role added successfully");

            setRoleData({
                CM_Role_Description: "",
                CM_Company_ID: user?.CM_Company_ID || "",
                CM_Is_Status: "Active",
                CM_Created_By: user?.CM_Full_Name || "",
            });

            setShowAddForm(false);
            fetchRoles();
        } catch (error) {
            toast.error(`❌ ${error.message}`);
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleEditClick = (role) => {
        setEditingRole({
            ...role,
            isEditing: true
        });
    };

    const handleCancelEdit = () => {
        setEditingRole(null);
    };

    const handleEditInputChange = (field, value) => {
        let formattedValue = value;
        if (field === "CM_Role_Description") {
            formattedValue = formatTitleCase(value);
        }
        setEditingRole(prev => ({
            ...prev,
            [field]: formattedValue
        }));
    };

    const handleUpdateRole = async () => {
        if (!editingRole?.CM_Role_Description?.trim()) {
            toast.error("Role description is required");
            return;
        }

        try {
            setIsLoading(true);
            const res = await fetch("/api/get-role?_method=PUT", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    CM_Role_ID: editingRole.CM_Role_ID,
                    CM_Role_Description: editingRole.CM_Role_Description,
                    CM_Is_Status: editingRole.CM_Is_Status,
                    CM_Updated_By: user?.CM_Full_Name || "",
                }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Failed to update role");
            }

            toast.success("✅ Role updated successfully");
            setEditingRole(null);
            fetchRoles();
        } catch (error) {
            toast.error(`❌ ${error.message}`);
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const totalRolesCount = roles.length;
    const activeRolesCount = roles.filter(r => (r.CM_Is_Status || "").toLowerCase() === "active").length;
    const inactiveRolesCount = totalRolesCount - activeRolesCount;

    return (
        <div
            className="flex h-screen text-[#0f2847]"
            style={{
                background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
            }}
        >
            {/* Sidebar */}
            <Navbar />

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto min-h-screen flex flex-col">
                {/* Sticky Top Header */}
                <header
                    className="sticky top-0 z-20 border-b border-slate-200/70 shadow-xs"
                    style={{
                        background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
                    }}
                >
                    <div className="px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-2 bg-[#A64D20] rounded-full text-white shadow-sm shrink-0">
                                <Shield className="h-4 w-4 sm:h-5 sm:w-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-lg font-bold text-[#0f2847] tracking-tight truncate">
                                    Role Management
                                </h1>
                                <p className="text-[11px] text-slate-500 truncate">
                                    Create and manage user roles for your organization
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {!showAddForm && (
                                <button
                                    onClick={() => setShowAddForm(true)}
                                    className="bg-[#A64D20] hover:bg-[#8d3f19] text-white px-3.5 py-2 rounded-xs text-xs font-bold transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Plus className="h-4 w-4" />
                                    Add Role
                                </button>
                            )}
                            <button
                                onClick={() => (showAddForm ? setShowAddForm(false) : window.history.back())}
                                className="flex items-center gap-1.5 px-3 py-2 text-slate-700 bg-white hover:text-[#A64D20] border border-slate-200 rounded-xs text-xs font-bold transition-colors cursor-pointer"
                                aria-label="Go back"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back
                            </button>
                            {!showAddForm && (
                                <button
                                    onClick={fetchRoles}
                                    className="p-2 text-[#A64D20] hover:bg-white rounded-full border border-slate-200 transition-colors shadow-2xs shrink-0 cursor-pointer"
                                    title="Refresh roles"
                                >
                                    <RefreshCw className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>
                </header>

                {!showAddForm ? (
                    <main className="flex-1 p-3 lg:p-4 space-y-4 w-full">
                        {/* KPI Summary Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                            <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-1">
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                                        Total Roles
                                    </p>
                                    <div className="p-1 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                                        <Shield className="h-3.5 w-3.5" />
                                    </div>
                                </div>
                                <p className="text-lg sm:text-xl font-black text-indigo-700 mt-1">{totalRolesCount}</p>
                            </div>

                            <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-1">
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                                        Active Roles
                                    </p>
                                    <div className="p-1 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                                        <Check className="h-3.5 w-3.5" />
                                    </div>
                                </div>
                                <p className="text-lg sm:text-xl font-black text-emerald-600 mt-1">{activeRolesCount}</p>
                            </div>

                            <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                                <div className="flex items-center justify-between gap-1">
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                                        Inactive Roles
                                    </p>
                                    <div className="p-1 bg-rose-50 text-rose-600 rounded-md shrink-0">
                                        <AlertCircle className="h-3.5 w-3.5" />
                                    </div>
                                </div>
                                <p className="text-lg sm:text-xl font-black text-rose-600 mt-1">{inactiveRolesCount}</p>
                            </div>
                        </div>

                        {/* Tabs + Search Bar */}
                        <div className="bg-white rounded-xs border border-slate-200 p-2.5 sm:p-3 shadow-2xs">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                                    {[
                                        { key: "all", label: "All Roles", count: totalRolesCount, activeCls: "bg-[#A64D20] text-white shadow-xs" },
                                        { key: "active", label: "Active", count: activeRolesCount, activeCls: "bg-emerald-600 text-white shadow-xs" },
                                        { key: "inactive", label: "Inactive", count: inactiveRolesCount, activeCls: "bg-rose-600 text-white shadow-xs" },
                                    ].map((tab) => (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setStatusFilter(tab.key)}
                                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs text-[11px] font-bold transition-all cursor-pointer ${
                                                statusFilter === tab.key
                                                    ? tab.activeCls
                                                    : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                                            }`}
                                        >
                                            <span>{tab.label}</span>
                                            <span
                                                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                                    statusFilter === tab.key ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        </button>
                                    ))}
                                </div>

                                <div className="relative flex-1 md:max-w-xs">
                                    <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search roles..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xs focus:outline-none focus:ring-1 focus:ring-[#A64D20] w-full"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Roles Grid */}
                        <div className="space-y-3">
                            <h2 className="text-xs sm:text-sm font-bold text-[#0f2847] uppercase tracking-wider">
                                {statusFilter === "all" ? "All Roles" : statusFilter === "active" ? "Active Roles" : "Inactive Roles"} ({filteredRoles.length})
                            </h2>

                            {isLoadingRoles ? (
                                <LoadingState fullscreen={false} message="Loading Roles..." />
                            ) : filteredRoles.length === 0 ? (
                                <div className="bg-white rounded-xs border border-dashed border-slate-300 p-10 text-center">
                                    <AlertCircle className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                                    <p className="text-sm font-bold text-slate-700">
                                        {searchQuery || statusFilter !== "all" ? "No matching roles found" : "No roles found"}
                                    </p>
                                    <p className="text-xs text-slate-400 mt-1">
                                        {searchQuery || statusFilter !== "all"
                                            ? "Try adjusting your search or filter criteria"
                                            : "Create your first role to get started"}
                                    </p>
                                    {(searchQuery || statusFilter !== "all") && (
                                        <button
                                            onClick={() => {
                                                setSearchQuery("");
                                                setStatusFilter("all");
                                            }}
                                            className="mt-4 px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xs transition-colors cursor-pointer"
                                        >
                                            Clear Filters
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                                    {filteredRoles.map((role) => (
                                        <div
                                            key={role.CM_Role_ID}
                                            className={`group bg-white rounded-xs border p-4 shadow-2xs transition-all ${
                                                editingRole && editingRole.CM_Role_ID === role.CM_Role_ID
                                                    ? "border-[#A64D20] ring-1 ring-[#A64D20]/30"
                                                    : "border-slate-200 hover:shadow-md hover:border-[#A64D20]/60"
                                            }`}
                                        >
                                            {editingRole && editingRole.CM_Role_ID === role.CM_Role_ID ? (
                                                <div className="space-y-3">
                                                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#A64D20]">
                                                        Edit Role
                                                    </h3>

                                                    <div>
                                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                            Role Description
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={editingRole.CM_Role_Description}
                                                            onChange={(e) => handleEditInputChange("CM_Role_Description", e.target.value)}
                                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#A64D20]"
                                                            required
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                            Status
                                                        </label>
                                                        <select
                                                            value={editingRole.CM_Is_Status}
                                                            onChange={(e) => handleEditInputChange("CM_Is_Status", e.target.value)}
                                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xs text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#A64D20]"
                                                        >
                                                            <option value="Active">Active</option>
                                                            <option value="Inactive">Inactive</option>
                                                        </select>
                                                    </div>

                                                    <div className="flex gap-2 pt-2">
                                                        <button
                                                            onClick={handleUpdateRole}
                                                            disabled={isLoading}
                                                            className="flex-1 flex items-center justify-center gap-1.5 bg-[#A64D20] hover:bg-[#8d3f19] text-white px-3 py-2 rounded-xs text-xs font-bold transition-colors disabled:opacity-70 cursor-pointer"
                                                        >
                                                            {isLoading ? <Loader2 className="animate-spin h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                                                            {isLoading ? "Saving..." : "Save"}
                                                        </button>

                                                        <button
                                                            onClick={handleCancelEdit}
                                                            className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xs text-xs font-bold transition-colors cursor-pointer"
                                                        >
                                                            <X className="h-3.5 w-3.5" />
                                                            Cancel
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col h-full justify-between">
                                                    <div>
                                                        <div className="flex justify-between items-start mb-3">
                                                            <span
                                                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                                    role.CM_Is_Status === "Active"
                                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                        : "bg-slate-100 text-slate-600 border-slate-200"
                                                                }`}
                                                            >
                                                                <span
                                                                    className={`w-1.5 h-1.5 rounded-full ${
                                                                        role.CM_Is_Status === "Active" ? "bg-emerald-500" : "bg-slate-400"
                                                                    }`}
                                                                />
                                                                {role.CM_Is_Status}
                                                            </span>
                                                            <button
                                                                onClick={() => handleEditClick(role)}
                                                                className="p-1.5 text-slate-500 hover:text-[#A64D20] hover:bg-[#fff7fa] border border-slate-200 rounded-xs transition-colors cursor-pointer"
                                                                title="Edit role"
                                                            >
                                                                <Edit className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>

                                                        <h3 className="font-bold text-[#0f2847] group-hover:text-[#A64D20] transition-colors text-sm sm:text-base line-clamp-2">
                                                            {role.CM_Role_Description}
                                                        </h3>
                                                    </div>

                                                    <div className="pt-3 mt-3 border-t border-slate-100 text-[11px] text-slate-500">
                                                        <div>Created by: <span className="font-semibold text-slate-700">{role.CM_Created_By || "System"}</span></div>
                                                        {role.CM_Updated_By && (
                                                            <div className="mt-0.5">Updated by: <span className="font-semibold text-slate-700">{role.CM_Updated_By}</span></div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </main>
                ) : (
                    // Add Role Form View (Centered)
                    <main className="flex-1 flex justify-center items-center p-4 sm:p-6">
                        <div className="w-full max-w-xl bg-white rounded-xs shadow-sm p-6 border border-slate-200">
                            <div className="flex justify-between items-center pb-4 mb-5 border-b border-slate-200">
                                <h2 className="text-base sm:text-lg font-bold text-[#0f2847]">Create New Role</h2>
                                <button
                                    onClick={() => setShowAddForm(false)}
                                    className="p-1.5 hover:bg-slate-100 text-slate-500 rounded-xs transition-colors cursor-pointer"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-5">
                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                        Role Description <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                        <input
                                            type="text"
                                            placeholder="Enter role description"
                                            value={roleData.CM_Role_Description}
                                            onChange={(e) =>
                                                handleInputChange("CM_Role_Description", e.target.value)
                                            }
                                            className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xs text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#A64D20]"
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                                        Status
                                    </label>
                                    <select
                                        value={roleData.CM_Is_Status}
                                        onChange={(e) => handleInputChange("CM_Is_Status", e.target.value)}
                                        className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xs text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#A64D20]"
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>
                                </div>

                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="flex-1 py-2.5 px-4 bg-[#A64D20] hover:bg-[#8d3f19] text-white text-xs font-bold rounded-xs flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                        {isLoading ? (
                                            <Loader2 className="animate-spin h-4 w-4 mr-1.5" />
                                        ) : (
                                            <Check className="h-4 w-4 mr-1.5" />
                                        )}
                                        {isLoading ? "Creating..." : "Create Role"}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setShowAddForm(false)}
                                        className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xs flex items-center justify-center transition-colors cursor-pointer"
                                    >
                                        <ArrowLeft className="h-4 w-4 mr-1.5" />
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    </main>
                )}
            </div>
        </div>
    );
}

export default RolesManagement;