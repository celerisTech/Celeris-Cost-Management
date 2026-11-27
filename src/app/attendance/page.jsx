"use client";

import React, { useState } from "react";
import Labor from "./components/Labor";
import Temporary from "./components/Temporary";
import Permanent from "./components/Permanent";
import Contract from "./components/Contract";
import Office from "./components/Office";
import Navbar from "../components/Navbar";
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from "framer-motion";
import { FiClipboard, FiUsers, FiBriefcase, FiGrid } from "react-icons/fi";
import { CheckSquare } from "lucide-react";
import { useAuthStore } from "@/app/store/useAuthScreenStore";

export default function AttendancePage() {
    const { user } = useAuthStore();
    const [activeTab, setActiveTab] = useState("permanent");
    const router = useRouter();

    const renderContent = () => {
        switch (activeTab) {
            case "temporary":
                return <Temporary />;
            case "permanent":
                return <Permanent />;
            case "contract":
                return <Contract />;
            case "office":
                return <Office />;
            default:
                return <Labor />;
        }
    };

    const allTabs = [
        { id: "permanent", label: "Permanent", icon: FiUsers },
        { id: "office", label: "Office", icon: FiBriefcase },
        { id: "temporary", label: "Temporary", icon: FiUsers },
        { id: "contract", label: "Contract", icon: FiUsers },
        { id: "labor", label: "Labor", icon: FiUsers },
    ];

    // Filter tabs for ROL000003 (Engineer) - Show ONLY "Labor"
    const tabs = user?.CM_Role_ID === "ROL000003"
        ? allTabs.filter(tab => tab.id === "labor")
        : allTabs;

    return (
        <div
            className="flex h-screen text-[#0f2847]"
            style={{
                background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
            }}
        >
            <Navbar />

            {/* Main Content */}
            <div className="flex-1 overflow-hidden h-[100dvh] flex flex-col">
                {/* Sticky Top Header (matching Teams page) */}
                <header
                    className="sticky top-0 z-20 border-b border-slate-200/70 shadow-xs shrink-0"
                    style={{
                        background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
                    }}
                >
                    <div className="px-3 sm:px-6 py-2.5 sm:py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="p-2 bg-[#A64D20] rounded-full text-white shadow-sm shrink-0">
                                <FiGrid className="h-4 w-4 sm:h-5 sm:w-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-lg font-bold text-[#0f2847] tracking-tight truncate">
                                    Attendance Entry Register
                                </h1>
                                <p className="text-[11px] text-slate-500 truncate">
                                    Manage daily attendance across permanent, office, temporary, contract &amp; labor teams
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                onClick={() => router.push("/labors/day-wise-report")}
                                className="flex items-center justify-center bg-[#A64D20] hover:bg-[#8d3f19] text-white px-3.5 py-2 rounded-xs text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                            >
                                <CheckSquare size={15} className="mr-1.5" />
                                <span>Attendance Logs</span>
                            </button>
                        </div>
                    </div>
                </header>

                <main className="flex-1 min-h-0 p-3 lg:p-4 flex flex-col gap-3 w-full overflow-hidden">
                    {/* Tabs Header */}
                    <div className="bg-white rounded-xs border border-slate-200 p-2 sm:p-2.5 shadow-2xs shrink-0">
                        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                            {tabs.map((tab) => {
                                const IconComponent = tab.icon;
                                const isActive = activeTab === tab.id;

                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xs text-[11px] sm:text-xs font-bold transition-all cursor-pointer ${
                                            isActive
                                                ? "bg-[#A64D20] text-white shadow-xs"
                                                : "text-slate-600 hover:bg-slate-100 bg-slate-50 sm:bg-transparent"
                                        }`}
                                    >
                                        <IconComponent className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-white" : "text-[#A64D20]"}`} />
                                        <span className="truncate">{tab.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 min-h-0 bg-white rounded-xs border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
                        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeTab}
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -5 }}
                                    transition={{ duration: 0.2 }}
                                    className="w-full"
                                >
                                    {renderContent()}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
