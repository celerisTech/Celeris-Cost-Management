// src/app/projects/components/ProjectViewTab/EstimatedCost.jsx

import React, { useState, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { DollarSign, Save, X, Edit3, CheckCircle2, TrendingUp } from 'lucide-react';

export default function EstimatedCost({
  selectedProject,
  solarEstimate,
  estimateLoading,
  formatCurrency,
  onEstimateUpdate
}) {
  const [localEstimate, setLocalEstimate] = useState(solarEstimate);
  const [loading, setLoading] = useState(estimateLoading);
  const [isEditing, setIsEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const getEffectiveBudget = (est, proj) => {
    const estNum = parseFloat(est?.CM_Total);
    const projNum = parseFloat(proj?.CM_Estimated_Cost);
    if (!isNaN(estNum) && estNum > 0) return estNum;
    if (!isNaN(projNum) && projNum > 0) return projNum;
    if (!isNaN(estNum)) return estNum;
    if (!isNaN(projNum)) return projNum;
    return 0;
  };

  // Sync state when props change
  useEffect(() => {
    setLocalEstimate(solarEstimate);
    const initialCost = getEffectiveBudget(solarEstimate, selectedProject);
    setBudgetInput(initialCost ? String(initialCost) : '');
  }, [solarEstimate, selectedProject]);

  useEffect(() => {
    setLoading(estimateLoading);
  }, [estimateLoading]);

  const handleEditToggle = () => {
    const initialCost = getEffectiveBudget(localEstimate || solarEstimate, selectedProject);
    setBudgetInput(initialCost ? String(initialCost) : '');
    setIsEditing(!isEditing);
  };

  const handleSaveEstimate = async () => {
    setLoading(true);
    const numericCost = parseFloat(budgetInput) || 0;

    try {
      const projectId = selectedProject?.CM_Project_ID;
      const companyId = selectedProject?.CM_Company_ID || 'COM000001';

      if (!projectId) {
        throw new Error('Project ID is missing');
      }

      // Update project estimated cost in backend
      const projRes = await fetch('/api/projects?_method=PUT', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          CM_Project_ID: projectId,
          CM_Estimated_Cost: numericCost
        })
      });

      if (!projRes.ok) {
        const errData = await projRes.json().catch(() => ({}));
        console.warn('PUT /api/projects warning:', errData);
      }

      // Save estimate record in database
      const payload = {
        projectDetails: {
          projectName: selectedProject?.CM_Project_Name || '',
          projectCode: selectedProject?.CM_Project_Code || '',
          projectId: projectId,
          companyId: companyId,
          projectType: selectedProject?.CM_Project_Type || 'Web Development',
          startDate: selectedProject?.CM_Planned_Start_Date || '',
          endDate: selectedProject?.CM_Planned_End_Date || ''
        },
        equipmentItems: [],
        laborItems: [],
        otherItems: [],
        totals: {
          equipmentTotal: 0,
          laborTotal: 0,
          otherTotal: 0,
          subtotal: numericCost,
          total: numericCost,
          grandTotal: numericCost
        },
        CM_Project_ID: projectId,
        CM_Company_ID: companyId
      };

      const response = await fetch('/api/estimatedCost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to save estimate');
      }

      const updatedEstimate = {
        ...(localEstimate || {}),
        CM_Total: numericCost,
        CM_Project_ID: projectId,
        CM_Company_ID: companyId
      };

      setLocalEstimate(updatedEstimate);
      if (onEstimateUpdate) {
        onEstimateUpdate(updatedEstimate);
      }
      setIsEditing(false);
      toast.success('Estimated budget updated successfully!', {
        duration: 3500,
        position: 'top-center'
      });
    } catch (error) {
      console.error('Error saving estimate:', error);
      toast.error(error.message || 'Failed to save estimated budget. Please try again.', {
        duration: 4000,
        position: 'top-center'
      });
    } finally {
      setLoading(false);
    }
  };

  const currentBudget = getEffectiveBudget(localEstimate, selectedProject);

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
        <div className="flex justify-center items-center py-12">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-blue-600"></div>
          <p className="ml-3 text-gray-600 text-sm font-medium">Loading estimate data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <Toaster />
      
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Project Estimate</h2>
          <p className="text-xs text-gray-500 mt-0.5">Approved budget and cost planning</p>
        </div>
        <div>
          {!isEditing ? (
            <button
              onClick={handleEditToggle}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition shadow-xs"
            >
              <Edit3 size={15} />
              <span>Edit Budget</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveEstimate}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition shadow-xs disabled:opacity-50"
              >
                <Save size={15} />
                <span>{loading ? 'Saving...' : 'Save Changes'}</span>
              </button>
              <button
                onClick={handleEditToggle}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg text-sm font-medium transition"
              >
                <X size={15} />
                <span>Cancel</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="p-6">
        {/* Project Meta Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-gray-50 border border-gray-200/70 rounded-xl p-4">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Project Name</div>
            <div className="text-base font-semibold text-gray-900 truncate">
              {selectedProject?.CM_Project_Name || '—'}
            </div>
          </div>
          <div className="bg-gray-50 border border-gray-200/70 rounded-xl p-4">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Project Code</div>
            <div className="text-base font-semibold text-gray-900">
              {selectedProject?.CM_Project_Code || '—'}
            </div>
          </div>
          <div className="bg-gray-50 border border-gray-200/70 rounded-xl p-4">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Project Type</div>
            <div className="text-base font-semibold text-gray-900">
              {selectedProject?.CM_Project_Type || 'Web Development'}
            </div>
          </div>
        </div>

        {/* Estimated Budget Card */}
        {isEditing ? (
          <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-3 text-blue-900">
              <TrendingUp size={20} className="text-blue-600" />
              <h3 className="text-base font-semibold">Set Estimated Project Budget</h3>
            </div>
            <p className="text-xs text-gray-600 mb-4">
              Enter the overall planned budget for this project.
            </p>
            <div className="max-w-md">
              <label className="block text-xs font-medium text-gray-700 mb-1.5">
                Estimated Project Budget (₹) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 font-medium">₹</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="e.g. 500000"
                  className="w-full pl-8 pr-4 py-2.5 bg-white border border-gray-300 rounded-lg text-base font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-200/80 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
                  Total Estimated Budget
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold text-emerald-950 tracking-tight">
                {formatCurrency(currentBudget)}
              </div>
              <p className="text-xs text-emerald-700 font-medium">
                Overall allocated project cost
              </p>
            </div>

            <div className="flex items-center gap-2 bg-white/80 backdrop-blur-xs border border-emerald-200 px-4 py-2.5 rounded-lg text-xs font-medium text-emerald-800">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span>Budget verified for project</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
