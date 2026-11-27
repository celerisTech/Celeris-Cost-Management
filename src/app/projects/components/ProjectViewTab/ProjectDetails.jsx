// src/app/projects/components/ProjectViewTab/ProjectDetails.jsx
import React from 'react';

export default function ProjectDetails({
  selectedProject,
  solarEstimate,
  estimateLoading,
  isEditing,
  editProject,
  handleProjectChange,
  handleSaveProject,
  toggleEdit,
  formatDate,
  formatCurrency,
  toDateInputValue,
  engineers
}) {
  const todayStr = React.useMemo(() => new Date().toISOString().split('T')[0], []);
  const startDateVal = toDateInputValue(editProject?.CM_Planned_Start_Date);
  const endDateVal = toDateInputValue(editProject?.CM_Planned_End_Date);

  let startDateError = "";
  if (startDateVal && startDateVal < todayStr) {
    startDateError = "Planned start date cannot be in the past.";
  }

  let endDateError = "";
  if (endDateVal) {
    if (endDateVal < todayStr) {
      endDateError = "Planned end date cannot be in the past.";
    } else if (startDateVal && endDateVal < startDateVal) {
      endDateError = "Planned end date cannot be earlier than start date.";
    }
  }

  const hasDateError = Boolean(startDateError || endDateError);

  return (
    <div className="p-4 sm:p-3 lg:p-3 text-black">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6 pb-4 border-b border-gray-200">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
          Project Information
        </h2>

        {/* Button Group */}
        <div className="flex flex-col sm:flex-row gap-3">
          {isEditing && (
            <button
              type="button"
              onClick={toggleEdit}
              className="px-4 py-2 rounded-lg text-white font-medium text-sm sm:text-base bg-gray-500 hover:bg-gray-600 w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
            >
              Cancel
            </button>
          )}
          <button
            onClick={isEditing ? (!hasDateError ? handleSaveProject : undefined) : toggleEdit}
            disabled={isEditing && hasDateError}
            className={`px-4 py-2 rounded-lg text-white font-medium text-sm sm:text-base w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all
            ${isEditing
                ? hasDateError
                  ? 'bg-gray-400 cursor-not-allowed opacity-60'
                  : 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
                : 'bg-gray-600 hover:bg-gray-900 focus:ring-gray-900'}`}
          >
            {isEditing ? 'Save Changes' : 'Edit'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Basic Details */}
        <div className="lg:col-span-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Basic Details</h3>
          <div className="space-y-4">
            <div>
              <label htmlFor="CM_Project_Name" className="block text-sm font-medium text-gray-600 mb-1">
                Project Name
              </label>
              {isEditing ? (
                <input
                  id="CM_Project_Name"
                  type="text"
                  name="CM_Project_Name"
                  value={editProject.CM_Project_Name || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Riverfront Development"
                />
              ) : (
                <p className="text-gray-900">{selectedProject.CM_Project_Name || '—'}</p>
              )}
            </div>

            <div>
              <label htmlFor="CM_Project_Code" className="block text-sm font-medium text-gray-600 mb-1">
                Project Code
              </label>
              {isEditing ? (
                <input
                  id="CM_Project_Code"
                  type="text"
                  name="CM_Project_Code"
                  value={editProject.CM_Project_Code || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. PROJ-2025-01"
                />
              ) : (
                <p className="text-gray-900">{selectedProject.CM_Project_Code || '—'}</p>
              )}
            </div>

            <div>
              <label htmlFor="CM_Project_Leader_ID" className="block text-sm font-medium text-gray-600 mb-1">
                Project Leader
              </label>
              {isEditing ? (
                <select
                  id="CM_Project_Leader_ID"
                  name="CM_Project_Leader_ID"
                  value={editProject.CM_Project_Leader_ID || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select team member</option>
                  {engineers.map((engineer) => (
                    <option key={engineer.CM_User_ID} value={engineer.CM_User_ID}>
                      {engineer.CM_Full_Name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-gray-900">{selectedProject.Project_Leader_Name || '—'}</p>
              )}
            </div>

            <div>
              <label htmlFor="CM_Status" className="block text-sm font-medium text-gray-600 mb-1">
                Status
              </label>
              {isEditing ? (
                <select
                  id="CM_Status"
                  name="CM_Status"
                  value={editProject.CM_Status || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              ) : (
                <p className="text-gray-900">
                  {selectedProject.CM_Project_Status || selectedProject.CM_Status || '—'}
                </p>
              )}
            </div>

            {/* Project Type */}
            <div>
              <label htmlFor="CM_Project_Type" className="block text-sm font-medium text-gray-600 mb-1">
                Project Type
              </label>
              {isEditing ? (
                <select
                  id="CM_Project_Type"
                  name="CM_Project_Type"
                  value={editProject.CM_Project_Type || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select project type</option>
                  <option value="Others">Others</option>
                  <option value="Web Development">Web Development</option>
                  <option value="Mobile Application">Mobile Application</option>
                  <option value="Web Application">Web Application</option>
                </select>
              ) : (
                <p className="text-gray-900">{selectedProject.CM_Project_Type || '—'}</p>
              )}
            </div>
          </div>
        </div>

        {/* Schedule, Financials, Description */}
        <div className="space-y-6 lg:col-span-2">
          {/* Schedule */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Schedule</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="CM_Planned_Start_Date" className="block text-sm font-medium text-gray-600 mb-1">
                  Planned Start
                </label>
                {isEditing ? (
                  <>
                    <input
                      id="CM_Planned_Start_Date"
                      type="date"
                      name="CM_Planned_Start_Date"
                      min={todayStr}
                      value={toDateInputValue(editProject.CM_Planned_Start_Date) || ''}
                      onChange={handleProjectChange}
                      className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
                        startDateError
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:ring-rose-400'
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                    />
                    {startDateError && (
                      <p className="text-xs text-rose-600 font-semibold mt-1 flex items-center gap-1">
                        <span>⚠️ {startDateError}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-900">{formatDate(selectedProject.CM_Planned_Start_Date) || '—'}</p>
                )}
              </div>
              <div>
                <label htmlFor="CM_Planned_End_Date" className="block text-sm font-medium text-gray-600 mb-1">
                  Planned End
                </label>
                {isEditing ? (
                  <>
                    <input
                      id="CM_Planned_End_Date"
                      type="date"
                      name="CM_Planned_End_Date"
                      min={startDateVal || todayStr}
                      value={toDateInputValue(editProject.CM_Planned_End_Date) || ''}
                      onChange={handleProjectChange}
                      className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
                        endDateError
                          ? 'border-rose-400 bg-rose-50/20 text-rose-900 focus:ring-rose-400'
                          : 'border-gray-300 focus:ring-blue-500'
                      }`}
                    />
                    {endDateError && (
                      <p className="text-xs text-rose-600 font-semibold mt-1 flex items-center gap-1">
                        <span>⚠️ {endDateError}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-900">{formatDate(selectedProject.CM_Planned_End_Date) || '—'}</p>
                )}
              </div>
            </div>
          </div>

          {/* Financials */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Budget</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="CM_Estimated_Cost" className="block text-sm font-medium text-gray-600 mb-1">
                  Estimated Budget
                </label>
                {isEditing ? (
                  <input
                    id="CM_Estimated_Cost"
                    type="number"
                    name="CM_Estimated_Cost"
                    value={editProject.CM_Estimated_Cost !== undefined && editProject.CM_Estimated_Cost !== null && editProject.CM_Estimated_Cost !== '' ? editProject.CM_Estimated_Cost : (solarEstimate?.CM_Total || '')}
                    onChange={handleProjectChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                    min="0"
                    step="any"
                  />
                ) : (
                  <p className="text-gray-900">
                    {formatCurrency(
                      (selectedProject?.CM_Estimated_Cost && Number(selectedProject.CM_Estimated_Cost) > 0)
                        ? selectedProject.CM_Estimated_Cost
                        : (solarEstimate?.CM_Total && Number(solarEstimate.CM_Total) > 0)
                          ? solarEstimate.CM_Total
                          : (selectedProject?.CM_Estimated_Cost || 0)
                    ) || '—'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Description</h3>
            <div className="bg-gray-50 p-4 rounded-lg">
              {isEditing ? (
                <textarea
                  name="CM_Description"
                  value={editProject.CM_Description || ''}
                  onChange={handleProjectChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  placeholder="Describe the project scope, goals, or notes..."
                />
              ) : (
                <p className="text-gray-700 whitespace-pre-line">
                  {selectedProject.CM_Description || '—'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
