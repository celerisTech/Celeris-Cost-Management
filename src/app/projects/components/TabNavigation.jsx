"use client";

import React, { useState } from "react";
import { Building2 } from "lucide-react";
import CreateFranchiseModal from "./CreateFranchiseModal";

export default function TabNavigation({
  activeTab,
  setActiveTab,
  setSelectedProject,
  onNewTaskClick,
  projects = []
}) {
  const [isFranchiseModalOpen, setIsFranchiseModalOpen] = useState(false);

  const handleTabClick = (tab) => {
    setActiveTab(tab);
    if (tab !== 'view') {
      setSelectedProject(null);
    }
  };

  return (
    <div className="">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Left Section */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Projects Tab */}
          <button
            onClick={() => handleTabClick("projects")}
            className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === "projects"
                ? "bg-blue-500 text-white shadow-lg"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
            role="tab"
            aria-selected={activeTab === "projects"}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 7h18M3 12h18M3 17h18"
              />
            </svg>
            All Projects
          </button>

          {/* New Project */}
          <button
            onClick={() => handleTabClick("new")}
            className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === "new"
                ? "bg-blue-500 text-white shadow-lg"
                : "bg-blue-100 text-blue-700 hover:bg-blue-100"
            }`}
            role="tab"
            aria-selected={activeTab === "new"}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Project
          </button>

          {/* Option 1: Create Franchise Task right near New Project */}
          <button
            type="button"
            onClick={() => setIsFranchiseModalOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-sm font-semibold transition-all duration-200 bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 cursor-pointer shadow-xs hover:shadow-sm"
          >
            <Building2 className="w-4 h-4 text-amber-600" />
            <span>Create Franchise Task</span>
          </button>
        </div>

        {/* Right Section */}
        <div className="flex items-center justify-end">
          {/* Add Task Button */}
          <button
            onClick={onNewTaskClick}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-md text-sm font-semibold shadow-md transition-all duration-200 hover:scale-105 cursor-pointer"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Task
          </button>
        </div>
      </div>

      {/* Create Franchise Task Modal */}
      <CreateFranchiseModal
        isOpen={isFranchiseModalOpen}
        onClose={() => setIsFranchiseModalOpen(false)}
        projects={projects}
      />
    </div>
  );
}
