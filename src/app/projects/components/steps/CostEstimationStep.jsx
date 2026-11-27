import React, { useState, useEffect } from 'react';
import { useAuthStore } from "../../../store/useAuthScreenStore";

const CostEstimationStep = ({
  costEstimationData = {},
  setCostEstimationData = () => {},
  createdProjectId,
  form = {},
  setForm,
  handleChange,
  setActiveStep,
  refreshProjects
}) => {
  const authUser = useAuthStore((state) => state.user);

  const [projectDetails, setProjectDetails] = useState({
    projectName: form.CM_Project_Name || '',
    projectCode: form.CM_Project_Code || '',
    projectId: form.CM_Project_ID || createdProjectId || '',
    companyId: form.CM_Company_ID || authUser?.CM_Company_ID || '',
    projectType: form.CM_Project_Type || 'Web Development',
    startDate: form.CM_Planned_Start_Date || '',
    endDate: form.CM_Planned_End_Date || form.CM_Plenned_End_Date || ''
  });

  const [estimatedCost, setEstimatedCost] = useState(
    form.CM_Estimated_Cost || costEstimationData?.totals?.total || ''
  );
  const [savingEstimate, setSavingEstimate] = useState(false);
  const [estimateMessage, setEstimateMessage] = useState('');

  // Update project details whenever form data changes
  useEffect(() => {
    setProjectDetails({
      projectName: form.CM_Project_Name || '',
      projectCode: form.CM_Project_Code || '',
      projectId: form.CM_Project_ID || createdProjectId || '',
      companyId: form.CM_Company_ID || authUser?.CM_Company_ID || '',
      projectType: form.CM_Project_Type || 'Web Development',
      startDate: form.CM_Planned_Start_Date || '',
      endDate: form.CM_Planned_End_Date || form.CM_Plenned_End_Date || '',
    });
    if (form.CM_Estimated_Cost !== undefined && form.CM_Estimated_Cost !== '') {
      setEstimatedCost(form.CM_Estimated_Cost);
    }
  }, [form, createdProjectId, authUser]);

  const handleCostChange = (e) => {
    const val = e.target.value;
    setEstimatedCost(val);
    if (handleChange) {
      handleChange({ target: { name: 'CM_Estimated_Cost', value: val } });
    }
    if (setForm) {
      setForm((prev) => ({ ...prev, CM_Estimated_Cost: val }));
    }
  };

  const formatDateDisplay = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  // Save estimate to backend
  const saveEstimate = async () => {
    try {
      setSavingEstimate(true);
      setEstimateMessage('');

      const companyId =
        (projectDetails.companyId && String(projectDetails.companyId).trim()) ||
        (form?.CM_Company_ID && String(form.CM_Company_ID).trim()) ||
        (authUser?.CM_Company_ID && String(authUser.CM_Company_ID).trim()) || 'COM000001';

      const projectId =
        (projectDetails.projectId && String(projectDetails.projectId).trim()) ||
        (createdProjectId && String(createdProjectId).trim()) || '';

      const numericCost = parseFloat(estimatedCost) || 0;

      const estimate = {
        projectDetails: {
          ...projectDetails,
          companyId
        },
        equipmentItems: [],
        laborItems: [],
        otherItems: [],
        totals: {
          equipmentTotal: 0,
          laborTotal: 0,
          otherTotal: 0,
          total: numericCost,
          gstPercentage: 0,
          gstAmount: 0,
          grandTotal: numericCost
        },
        CM_Project_ID: projectId,
        CM_Company_ID: companyId
      };

      if (setCostEstimationData) {
        setCostEstimationData(estimate);
      }

      if (handleChange) {
        handleChange({ target: { name: 'CM_Estimated_Cost', value: numericCost.toString() } });
      }
      if (setForm) {
        setForm((prev) => ({ ...prev, CM_Estimated_Cost: numericCost.toString() }));
      }

      // Update project estimated cost in backend if project exists
      if (projectId) {
        await fetch('/api/projects?_method=PUT', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            CM_Project_ID: projectId,
            CM_Estimated_Cost: numericCost
          })
        }).catch(() => {});
      }

      // Save estimate object if endpoint available
      await fetch('/api/estimatedCost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estimate)
      }).catch(() => {});

      setEstimateMessage('✅ Cost estimate saved successfully!');
      if (refreshProjects) refreshProjects();
      setTimeout(() => setActiveStep(3), 300);
    } catch (error) {
      console.error('Error saving estimate:', error);
      setEstimateMessage(`❌ Error saving estimate: ${error.message}`);
    } finally {
      setSavingEstimate(false);
    }
  };

  const handleContinueWithoutSaving = () => {
    setActiveStep(3);
  };

  return (
    <div className="min-h-full space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          Project Cost Estimation
        </h2>
      </div>

      {/* Project Overview */}
      <section className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm text-black">
        <div className="flex items-center mb-4">
          <div className="w-1.5 h-6 bg-blue-600 rounded-full mr-3"></div>
          <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider">Project Overview</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Project Name</label>
            <div className="px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold truncate">
              {projectDetails.projectName || form.CM_Project_Name || '—'}
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Project Code</label>
            <div className="px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold font-mono">
              {projectDetails.projectCode || form.CM_Project_Code || '—'}
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Project Type</label>
            <div className="px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold">
              {form.CM_Project_Type || projectDetails.projectType || 'Web Development'}
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">Start Date</label>
            <div className="px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold">
              {formatDateDisplay(projectDetails.startDate || form.CM_Planned_Start_Date)}
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">End Date</label>
            <div className="px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-800 font-semibold">
              {formatDateDisplay(projectDetails.endDate || form.CM_Planned_End_Date || form.CM_Plenned_End_Date)}
            </div>
          </div>
        </div>
      </section>

      {/* Estimated Project Budget Card */}
      <section className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm text-black">
        <div className="flex items-center mb-4">
          <div className="w-1.5 h-6 bg-blue-600 rounded-full mr-3"></div>
          <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wider">Estimated Project Budget</h2>
        </div>
        
        <div className="max-w-md space-y-2">
          <label className="block text-xs font-medium text-gray-700">
            Total Estimated Budget (₹)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-semibold text-sm">₹</span>
            <input
              type="number"
              min="0"
              step="any"
              name="CM_Estimated_Cost"
              value={estimatedCost}
              onChange={handleCostChange}
              placeholder="0.00"
              className="w-full pl-8 pr-3 py-2.5 text-sm font-semibold border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
            />
          </div>
          <p className="text-xs text-gray-500">
            Enter the overall estimated or approved budget amount for this project.
          </p>
        </div>
      </section>

      {estimateMessage && (
        <div className={`p-3 rounded-lg text-sm ${estimateMessage.includes("✅") ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
          {estimateMessage}
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex justify-between items-center pt-4 border-t border-gray-200">
        <button
          type="button"
          onClick={() => setActiveStep(1)}
          className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 transition text-sm font-medium shadow-sm"
        >
          Previous
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleContinueWithoutSaving}
            className="px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition text-sm font-medium shadow-sm"
          >
            Skip Cost Estimation
          </button>
          <button
            type="button"
            onClick={saveEstimate}
            disabled={savingEstimate}
            className="px-5 py-2 border border-transparent rounded-lg text-white bg-blue-600 hover:bg-blue-700 transition flex items-center disabled:opacity-70 text-sm font-medium shadow-sm"
          >
            {savingEstimate ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                Saving...
              </>
            ) : "Save Estimate & Continue"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CostEstimationStep;
