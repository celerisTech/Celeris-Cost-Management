// src/app/projects/components/ProjectViewTab/TaskDetails.jsx

import React from 'react';
import { formatTitleCase, formatSentenceCase } from "../../../utils/textUtils";
import { Loader2, CheckCircle2, FlaskConical, Lock, Trash2 } from 'lucide-react';

export default function TaskDetails({
  projectTasks,
  loading,
  error,
  engineers,
  formatDate,
  toDateInputValue,
  editTask,
  setEditTask,
  handleEditTaskChange,
  handleUpdateTask,
  isAddingTask,
  setIsAddingTask,
  isSubmittingTask = false,
  newTask,
  handleTaskChange,
  handleAddTask,
  getStatusBadge,
  getTaskDelayInfo,
  showUpdatesModal,
  setShowUpdatesModal,
  fetchTaskDetailUpdates,
  fetchTaskUpdates,
  authUser,
  selectedTask,
  setSelectedTask,
  expandedImages,
  setExpandedImages,
  selectedProject,
  updatesLoading,
  updatesError,
  calculateDelayDays,
  milestones,
  onDeleteSuccess
}) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [alertInfo, setAlertInfo] = React.useState({ show: false, message: '', type: 'info' });
  const [deleteConfirmId, setDeleteConfirmId] = React.useState(null);
  const [previewImage, setPreviewImage] = React.useState(null);
  const [roles, setRoles] = React.useState([]);
  const [newTaskTeam, setNewTaskTeam] = React.useState('');
  const [editTaskTeam, setEditTaskTeam] = React.useState('');

  // Searchable Member Autocomplete States
  const [addMemberSearch, setAddMemberSearch] = React.useState('');
  const [isAddMemberDropdownOpen, setIsAddMemberDropdownOpen] = React.useState(false);
  const addMemberRef = React.useRef(null);

  const [editMemberSearch, setEditMemberSearch] = React.useState('');
  const [isEditMemberDropdownOpen, setIsEditMemberDropdownOpen] = React.useState(false);
  const editMemberRef = React.useRef(null);
  const [dateValidationWarning, setDateValidationWarning] = React.useState('');
  const [isSubmittingUpdate, setIsSubmittingUpdate] = React.useState(false);

  const isTaskAssignedForTesting = (task) => {
    if (!task) return false;
    // Check if tester has been assigned or testing has started/completed
    if (task.CM_Tester_ID || (task.Tester_Name && task.Tester_Name !== 'Unassigned')) return true;
    if (task.CM_Testing_Status && task.CM_Testing_Status !== 'Assign Task') return true;
    if (task.CM_Deployment_ID) return true;
    return false;
  };

  const getInitialUpdateStatus = (task) => {
    if (!task) return 'In Progress';
    const status = getTaskDelayInfo ? getTaskDelayInfo(task)?.latestStatus : null;
    if (status && ['In Progress', 'Completed', 'On Hold', 'Pending'].includes(status)) {
      return status;
    }
    return 'In Progress';
  };

  React.useEffect(() => {
    const handleClickOutside = (e) => {
      if (addMemberRef.current && !addMemberRef.current.contains(e.target)) {
        setIsAddMemberDropdownOpen(false);
      }
      if (editMemberRef.current && !editMemberRef.current.contains(e.target)) {
        setIsEditMemberDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  React.useEffect(() => {
    const fetchRoles = async () => {
      try {
        const res = await fetch('/api/roles');
        if (res.ok) {
          const data = await res.json();
          setRoles(Array.isArray(data) ? data : (data.roles || []));
        }
      } catch (err) {
        console.error("Failed to load roles", err);
      }
    };
    fetchRoles();
  }, []);

  const isMountedRef = React.useRef(true);
  const alertTimerRef = React.useRef(null);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, []);

  const showLocalAlert = (message, type = 'info') => {
    if (!isMountedRef.current) return;
    setAlertInfo({ show: true, message, type });
    if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setAlertInfo(prev => ({ ...prev, show: false }));
      }
    }, 4500);
  };

  const performDeleteTask = async (taskId) => {
    try {
      const response = await fetch('/api/tasks', {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: taskId,
          _method: "DELETE",
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        showLocalAlert(data.error || "Failed to delete task", "error");
        return;
      }

      showLocalAlert("Task deleted successfully", "success");
      if (onDeleteSuccess) {
        onDeleteSuccess();
      }
    } catch (err) {
      console.error("Error deleting task:", err);
      showLocalAlert("An error occurred while deleting the task", "error");
    }
  };

  const handleDeleteTask = (taskId) => {
    setDeleteConfirmId(taskId);
  };

  // State for edit modal
  const [isEditModalOpen, setIsEditModalOpen] = React.useState(false);

  // State for edit update modal
  const [showEditUpdateModal, setShowEditUpdateModal] = React.useState(false);
  const [editingUpdate, setEditingUpdate] = React.useState(null);
  const [editUpdateData, setEditUpdateData] = React.useState({
    updateDate: '',
    status: '',
    workHours: '',
    remarks: '',
    image: null
  });

  // State for add update modal
  const [showAddUpdateModal, setShowAddUpdateModal] = React.useState(false);
  const [addUpdateData, setAddUpdateData] = React.useState({
    status: '',
    workHours: '',
    remarks: '',
    image: null,
    updateDate: new Date().toISOString().split('T')[0]
  });

  const validateWorkHours = (hours) => {
    const num = parseFloat(hours);
    return !isNaN(num) && num >= 0 && num <= 24;
  };

  const getLatestInProgressDate = (taskId) => {
    if (!selectedTask || selectedTask.CM_Task_ID !== taskId || !selectedTask.updates) return null;
    const inProgressUpdates = selectedTask.updates.filter(u => u.CM_Status === "In Progress");
    if (inProgressUpdates.length === 0) return null;
    return new Date(Math.max(...inProgressUpdates.map(u => new Date(u.CM_Update_Date))));
  };

  const validateCompletionDate = (taskId, updateDate, status) => {
    if (status !== "Completed") return true;
    const latestInProgress = getLatestInProgressDate(taskId);
    if (!latestInProgress) return true;
    const completionDate = new Date(updateDate);
    completionDate.setHours(0, 0, 0, 0);
    latestInProgress.setHours(0, 0, 0, 0);
    return completionDate >= latestInProgress;
  };

  const handleSubmitEditUpdate = async (e) => {
    e.preventDefault();

    if (editUpdateData.workHours && !validateWorkHours(editUpdateData.workHours)) {
      showLocalAlert('Work hours must be between 0 and 24', 'error');
      return;
    }

    if (editUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, editUpdateData.updateDate, editUpdateData.status)) {
      showLocalAlert('Completion date cannot be earlier than the latest "In Progress" date', 'error');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('updateId', editingUpdate.CM_Update_ID);
      formData.append('projectId', selectedTask?.CM_Project_ID || selectedProject?.CM_Project_ID || '');
      formData.append('engineerId', editingUpdate.CM_Engineer_ID || '');
      formData.append('status', editUpdateData.status);
      formData.append('remarks', editUpdateData.remarks);
      formData.append('workHours', editUpdateData.workHours || '0');
      formData.append('updateDate', editUpdateData.updateDate);
      formData.append('uploadedBy', editingUpdate.CM_Uploaded_By || 'Project Manager');
      formData.append('currentImageUrl', editingUpdate.CM_Image_URL || '');

      if (editUpdateData.image) {
        formData.append('image', editUpdateData.image);
      }

      const response = await fetch(`/api/task-update/${selectedTask?.CM_Task_ID}/edit?_method=PUT`, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        showLocalAlert('Task update edited successfully!', 'success');
        setShowEditUpdateModal(false);
        if (fetchTaskDetailUpdates && selectedTask) {
          fetchTaskDetailUpdates(selectedTask.CM_Task_ID);
        }
        if (fetchTaskUpdates) {
          fetchTaskUpdates();
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to edit task update');
      }
    } catch (err) {
      console.error('Error editing task update:', err);
      showLocalAlert(`Error: ${err.message || 'Failed to edit task update'}. Please try again.`, 'error');
    }
  };

  const [deletingUpdateId, setDeletingUpdateId] = React.useState(null);

  const handleDeleteUpdate = async (updateId) => {
    if (!window.confirm("Are you sure you want to delete this task update?")) {
      return;
    }

    setDeletingUpdateId(updateId);
    try {
      const response = await fetch(`/api/task-updates?updateId=${updateId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to delete task update');
      }

      showLocalAlert('Task update deleted successfully!', 'success');

      if (fetchTaskDetailUpdates && selectedTask) {
        fetchTaskDetailUpdates(selectedTask.CM_Task_ID);
      }
      if (fetchTaskUpdates) {
        fetchTaskUpdates();
      }
    } catch (err) {
      console.error('Error deleting task update:', err);
      showLocalAlert(`Error: ${err.message || 'Failed to delete task update'}. Please try again.`, 'error');
    } finally {
      setDeletingUpdateId(null);
    }
  };

  const handleAddUpdateSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingUpdate) return;
    if (!addUpdateData.status) {
      showLocalAlert('Please select a status', 'warning');
      return;
    }
    if (addUpdateData.workHours && !validateWorkHours(addUpdateData.workHours)) {
      showLocalAlert('Work hours must be between 0 and 24', 'warning');
      return;
    }

    const currentWorkingDate = addUpdateData.updateDate || new Date().toISOString().split('T')[0];

    if (addUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, currentWorkingDate, addUpdateData.status)) {
      showLocalAlert('Completion date cannot be earlier than the latest "In Progress" date.', 'warning');
      return;
    }

    setIsSubmittingUpdate(true);
    try {
      const payload = {
        CM_Task_ID: selectedTask?.CM_Task_ID,
        CM_Project_ID: selectedProject?.CM_Project_ID || selectedTask?.CM_Project_ID,
        CM_Engineer_ID: selectedTask?.CM_Engineer_ID || null,
        CM_Status: addUpdateData.status,
        CM_Work_Hours: addUpdateData.workHours || 0,
        CM_Remarks: addUpdateData.remarks,
        CM_Image_URL: addUpdateData.image,
        CM_Update_Date: currentWorkingDate,
        CM_Uploaded_By: authUser?.CM_User_ID || authUser?.id || authUser?.user_id || selectedTask?.CM_Engineer_ID || null
      };

      const response = await fetch('/api/task-updates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        showLocalAlert('Task update added successfully!', 'success');
        setShowAddUpdateModal(false);
        if (fetchTaskDetailUpdates && selectedTask) {
          fetchTaskDetailUpdates(selectedTask.CM_Task_ID);
        }
        if (fetchTaskUpdates) {
          fetchTaskUpdates();
        }
      } else {
        const errorData = await response.json();
        const errorMsg = errorData.details
          ? `${errorData.error}: ${errorData.details}`
          : (errorData.error || 'Failed to add task update');
        throw new Error(errorMsg);
      }
    } catch (err) {
      console.error('Error adding task update:', err);
      showLocalAlert(`Error: ${err.message || 'Failed to add task update'}. Please try again.`, 'error');
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const [expandedTaskId, setExpandedTaskId] = React.useState(null);
  const [expandedMilestones, setExpandedMilestones] = React.useState({});

  const toggleMilestone = (milestoneId) => {
    setExpandedMilestones(prev => ({
      ...prev,
      [milestoneId]: !prev[milestoneId]
    }));
  };
  const [viewMode, setViewMode] = React.useState('status');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [filterStatus, setFilterStatus] = React.useState('All');
  const [filterEngineer, setFilterEngineer] = React.useState('All');

  const projectEngineers = React.useMemo(() => {
    if (!engineers || !projectTasks) return [];
    const activeEngineerIds = new Set(projectTasks.map(t => t.CM_Engineer_ID).filter(Boolean));
    return engineers.filter(e => activeEngineerIds.has(e.CM_User_ID));
  }, [engineers, projectTasks]);

  const filteredTasks = React.useMemo(() => {
    return projectTasks.filter(task => {
      const taskDelayInfo = getTaskDelayInfo(task);
      const latestStatus = taskDelayInfo.latestStatus || 'Not Started';

      const matchesSearch = task.CM_Task_Name?.toLowerCase().includes(searchTerm.toLowerCase());

      let matchesStatus = true;
      if (filterStatus !== 'All') {
        matchesStatus = latestStatus === filterStatus;
      }

      let matchesEngineer = true;
      if (filterEngineer !== 'All') {
        if (filterEngineer === 'Unassigned') {
          matchesEngineer = !task.CM_Engineer_ID;
        } else {
          matchesEngineer = String(task.CM_Engineer_ID) === String(filterEngineer);
        }
      }

      return matchesSearch && matchesStatus && matchesEngineer;
    });
  }, [projectTasks, searchTerm, filterStatus, filterEngineer, getTaskDelayInfo]);

  // Group tasks by status for side-by-side status board view (In Progress, Completed, Delayed)
  const tasksByStatus = React.useMemo(() => {
    const grouped = {
      'In Progress': [],
      Completed: [],
      Delayed: []
    };

    filteredTasks.forEach(task => {
      const delayInfo = getTaskDelayInfo(task);
      const isAssignedTesting = isTaskAssignedForTesting(task);
      const status = isAssignedTesting ? 'Completed' : (delayInfo.latestStatus || 'In Progress');

      if (status === 'Completed') {
        grouped.Completed.push(task);
      } else if (delayInfo.isDelayed || status === 'Delayed') {
        grouped.Delayed.push(task);
      } else {
        grouped['In Progress'].push(task);
      }
    });

    return grouped;
  }, [filteredTasks, getTaskDelayInfo]);

  // Group tasks by milestone with proper milestone data
  const tasksByMilestone = React.useMemo(() => {
    const grouped = { 'no-milestone': { milestone: null, tasks: [] } };

    filteredTasks.forEach(task => {
      if (task.CM_Milestone_ID) {
        const actualMilestone = milestones.find(m => m.CM_Milestone_ID === task.CM_Milestone_ID);
        if (actualMilestone) {
          if (!grouped[task.CM_Milestone_ID]) {
            grouped[task.CM_Milestone_ID] = {
              milestone: {
                CM_Milestone_ID: actualMilestone.CM_Milestone_ID,
                CM_Milestone_Name: actualMilestone.CM_Milestone_Name,
                CM_Status: actualMilestone.CM_Status || 'Not Started',
                CM_Planned_Start_Date: actualMilestone.CM_Planned_Start_Date,
                CM_Planned_End_Date: actualMilestone.CM_Planned_End_Date
              },
              tasks: []
            };
          }
          grouped[task.CM_Milestone_ID].tasks.push(task);
        } else {
          if (!grouped[task.CM_Milestone_ID]) {
            grouped[task.CM_Milestone_ID] = {
              milestone: {
                CM_Milestone_ID: task.CM_Milestone_ID,
                CM_Milestone_Name: task.CM_Milestone_Name || `Milestone ${task.CM_Milestone_ID}`,
                CM_Status: task.CM_Milestone_Status || 'Not Started',
                CM_Planned_Start_Date: task.CM_Milestone_Start_Date,
                CM_Planned_End_Date: task.CM_Milestone_End_Date
              },
              tasks: []
            };
          }
          grouped[task.CM_Milestone_ID].tasks.push(task);
        }
      } else {
        grouped['no-milestone'].tasks.push(task);
      }
    });

    return grouped;
  }, [filteredTasks, milestones]);

  // Get status display component
  const getStatusDisplay = (status) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full flex items-center">
            <span className="w-2 h-2 bg-green-500 rounded-full mr-1"></span>
            Completed
          </span>
        );
      case 'In Progress':
        return (
          <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-medium rounded-full flex items-center">
            <span className="w-2 h-2 bg-yellow-500 rounded-full mr-1 animate-pulse"></span>
            In Progress
          </span>
        );
      case 'On Hold':
        return (
          <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded-full flex items-center">
            <span className="w-2 h-2 bg-red-500 rounded-full mr-1"></span>
            On Hold
          </span>
        );
      case 'Not Started':
        return (
          <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs font-medium rounded-full flex items-center">
            <span className="w-2 h-2 bg-gray-500 rounded-full mr-1"></span>
            Not Started
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 bg-gray-200 text-gray-600 text-xs font-medium rounded-full">
            Not Updated
          </span>
        );
    }
  };

  // Get milestone status badge
  const getMilestoneStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return 'bg-green-500 text-white';
      case 'in progress':
        return 'bg-blue-500 text-white';
      case 'planning':
        return 'bg-purple-500 text-white';
      case 'on hold':
        return 'bg-yellow-500 text-white';
      case 'cancelled':
        return 'bg-red-500 text-white';
      case 'not started':
        return 'bg-gray-400 text-white';
      default:
        return 'bg-gray-400 text-white';
    }
  };

  // Format milestone dates for display
  const formatMilestoneDates = (startDate, endDate) => {
    if (!startDate && !endDate) return null;

    const formattedStart = startDate ? formatDate(startDate) : 'Not set';
    const formattedEnd = endDate ? formatDate(endDate) : 'Not set';

    return `${formattedStart} - ${formattedEnd}`;
  };

  const handleLocalTaskChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;

    if (name === "CM_Task_Name") {
      formattedValue = formatTitleCase(value);
    }

    handleTaskChange({
      ...e,
      target: {
        ...e.target,
        name,
        value: formattedValue
      }
    });
  };

  const handleLocalEditTaskChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;

    if (name === "CM_Task_Name") {
      formattedValue = formatTitleCase(value);
    }

    handleEditTaskChange({
      ...e,
      target: {
        ...e.target,
        name,
        value: formattedValue
      }
    });
  };

  return (
    <div className="bg-white">
      <div className="p-3 sm:p-4 border-b border-gray-200">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 w-full sm:w-auto">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              Project Tasks
            </h2>

          </div>
          <button
            onClick={() => setIsAddingTask(!isAddingTask)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors w-full sm:w-auto text-xs sm:text-sm font-semibold shadow-sm"
          >
            {isAddingTask ? 'Cancel' : '+ Add Task'}
          </button>
        </div>

        {/* Search and Filter */}
        <div className="mt-3 flex flex-col sm:flex-row gap-2 sm:gap-3">
          <div className="flex-1 relative w-full">
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border rounded-lg focus:ring focus:ring-blue-500 focus:border-blue-500 text-black text-xs sm:text-sm"
            />
            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none">
              <svg className="h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
          <div className="w-full sm:w-44">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full p-2 border rounded-lg focus:ring focus:ring-blue-500 focus:border-blue-500 text-black font-medium text-xs sm:text-sm"
            >
              <option value="All">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
              <option value="Delayed">Delayed</option>
              <option value="On Hold">On Hold</option>
              <option value="Not Started">Not Started</option>
            </select>
          </div>
          <div className="w-full sm:w-44">
            <select
              value={filterEngineer}
              onChange={(e) => setFilterEngineer(e.target.value)}
              className="w-full p-2 border rounded-lg focus:ring focus:ring-blue-500 focus:border-blue-500 text-black font-medium text-xs sm:text-sm"
            >
              <option value="All">All Engineers</option>
              {projectEngineers && projectEngineers.map((engineer) => (
                <option key={engineer.CM_User_ID} value={engineer.CM_User_ID}>
                  {engineer.CM_Full_Name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Add Task Modal */}
      {isAddingTask && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">

          {/* Modal Box */}
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-blue-500 text-white">
              <h2 className="text-xl font-semibold">Add New Task</h2>

              <button
                onClick={() => setIsAddingTask(false)}
                className="text-white hover:text-red-400 text-2xl"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 text-black">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                {/* 1st: Task Type Option (Development or Issues) */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Task Type *
                  </label>
                  <div className="grid grid-cols-2 gap-3 max-w-sm">
                    <button
                      type="button"
                      onClick={() => handleTaskChange({ target: { name: 'CM_Task_Type', value: 'Development' } })}
                      className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        (newTask.CM_Task_Type || 'Development') === 'Development'
                          ? 'bg-blue-50 border-blue-500 text-blue-700 shadow-sm ring-1 ring-blue-500'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <span>💻 Development</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTaskChange({ target: { name: 'CM_Task_Type', value: 'Issues' } })}
                      className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        newTask.CM_Task_Type === 'Issues'
                          ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-sm ring-1 ring-rose-500'
                          : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <span>⚠️ Issues</span>
                    </button>
                  </div>
                </div>

                {/* 2nd: Task Name */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Task Name *
                  </label>
                  <textarea
                    name="CM_Task_Name"
                    value={newTask.CM_Task_Name}
                    rows={2}
                    onChange={handleLocalTaskChange}
                    required
                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-black outline-none resize-none"
                    placeholder="Enter task name"
                  />
                </div>

                {/* Choose Member (Searchable with letter suggestions) */}
                <div className="md:col-span-2 relative" ref={addMemberRef}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Choose Member *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={
                        isAddMemberDropdownOpen
                          ? addMemberSearch
                          : (engineers.find((e) => e.CM_User_ID === newTask.CM_Engineer_ID)?.CM_Full_Name || '')
                      }
                      onChange={(e) => {
                        setAddMemberSearch(e.target.value);
                        setIsAddMemberDropdownOpen(true);
                      }}
                      onFocus={() => {
                        setAddMemberSearch('');
                        setIsAddMemberDropdownOpen(true);
                      }}
                      placeholder="Type letter or name to search member..."
                      className="w-full p-3 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white text-black text-sm"
                      required={!newTask.CM_Engineer_ID}
                    />
                    <div
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer text-xs"
                      onClick={() => setIsAddMemberDropdownOpen(!isAddMemberDropdownOpen)}
                    >
                      {isAddMemberDropdownOpen ? '▲' : '▼'}
                    </div>
                  </div>

                  {isAddMemberDropdownOpen && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-xl max-h-56 overflow-y-auto">
                      {engineers
                        .filter((eng) => {
                          if (!addMemberSearch.trim()) return true;
                          const q = addMemberSearch.toLowerCase();
                          const name = (eng.CM_Full_Name || '').toLowerCase();
                          const role = (roles.find((r) => r.CM_Role_ID === eng.CM_Role_ID)?.CM_Role_Description || eng.CM_Role_Name || '').toLowerCase();
                          return name.includes(q) || role.includes(q);
                        })
                        .map((eng) => {
                          const roleName = roles.find((r) => r.CM_Role_ID === eng.CM_Role_ID)?.CM_Role_Description || eng.CM_Role_Name;
                          const isSelected = eng.CM_User_ID === newTask.CM_Engineer_ID;
                          return (
                            <div
                              key={eng.CM_User_ID}
                              onClick={() => {
                                handleTaskChange({ target: { name: 'CM_Engineer_ID', value: eng.CM_User_ID } });
                                setAddMemberSearch(eng.CM_Full_Name);
                                setIsAddMemberDropdownOpen(false);
                              }}
                              className={`p-2.5 hover:bg-blue-50 cursor-pointer flex items-center justify-between text-sm border-b border-gray-100 last:border-b-0 transition-colors ${
                                isSelected ? 'bg-blue-50/70 font-semibold' : ''
                              }`}
                            >
                              <span className="text-gray-900">{eng.CM_Full_Name}</span>
                              {roleName && (
                                <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                  {roleName}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      {engineers.filter((eng) => {
                        if (!addMemberSearch.trim()) return true;
                        const q = addMemberSearch.toLowerCase();
                        const name = (eng.CM_Full_Name || '').toLowerCase();
                        const role = (roles.find((r) => r.CM_Role_ID === eng.CM_Role_ID)?.CM_Role_Description || eng.CM_Role_Name || '').toLowerCase();
                        return name.includes(q) || role.includes(q);
                      }).length === 0 && (
                        <div className="p-3 text-center text-xs text-gray-500">
                          No members found matching "{addMemberSearch}"
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Dates: Assign Date, Due Date */}
                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Assign Date */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Assign Date *
                    </label>

                    <input
                      type="date"
                      name="CM_Assign_Date"
                      value={newTask.CM_Assign_Date}
                      onChange={(e) => {
                        handleTaskChange(e);
                        const newAssign = e.target.value;
                        handleTaskChange({ target: { name: 'CM_Working_Date', value: newAssign } });
                        if (newAssign && newTask.CM_Due_Date && newTask.CM_Due_Date < newAssign) {
                          handleTaskChange({ target: { name: 'CM_Due_Date', value: newAssign } });
                          setDateValidationWarning('');
                        }
                      }}
                      required
                      className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-black outline-none border-gray-300 text-sm"
                    />
                  </div>

                  {/* Due Date */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Due Date *
                    </label>

                    <input
                      type="date"
                      name="CM_Due_Date"
                      min={newTask.CM_Assign_Date || undefined}
                      value={newTask.CM_Due_Date}
                      onChange={(e) => {
                        handleTaskChange(e);
                        if (e.target.validity && e.target.validity.badInput) {
                          setDateValidationWarning('Invalid date: check day count for this month (e.g. September only has 30 days).');
                        } else if (newTask.CM_Assign_Date && e.target.value && e.target.value < newTask.CM_Assign_Date) {
                          setDateValidationWarning(`Due date cannot be earlier than assign date (${newTask.CM_Assign_Date}).`);
                        } else {
                          setDateValidationWarning('');
                        }
                      }}
                      onBlur={(e) => {
                        if (e.target.validity && e.target.validity.badInput) {
                          setDateValidationWarning('Invalid date: check day count for this month (e.g. September only has 30 days).');
                        }
                      }}
                      required
                      className={`w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-black outline-none text-sm ${
                        dateValidationWarning || (newTask.CM_Due_Date && newTask.CM_Assign_Date && newTask.CM_Due_Date < newTask.CM_Assign_Date)
                          ? 'border-red-500 bg-red-50/50'
                          : 'border-gray-300'
                      }`}
                    />
                    {(dateValidationWarning || (newTask.CM_Due_Date && newTask.CM_Assign_Date && newTask.CM_Due_Date < newTask.CM_Assign_Date)) && (
                      <p className="text-xs text-red-600 mt-1 font-medium flex items-center gap-1">
                        ⚠️ {dateValidationWarning || `Due date cannot be earlier than assign date (${newTask.CM_Assign_Date}).`}
                      </p>
                    )}
                  </div>
                </div>

                {/* Status & Task Image on Same Line */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status
                  </label>

                  <select
                    name="CM_Is_Active"
                    value={newTask.CM_Is_Active}
                    onChange={handleTaskChange}
                    className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-black outline-none bg-white text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Task Image (Optional)
                  </label>
                  <div className="flex items-center gap-2">
                    {newTask.CM_Image_URL && (
                      <div className="relative w-11 h-11 flex-shrink-0 group">
                        <img
                          src={newTask.CM_Image_URL}
                          alt="Preview"
                          className="w-full h-full object-cover rounded border border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            handleTaskChange({
                              target: { name: 'CM_Image_URL', value: '' }
                            });
                          }}
                          className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-[10px] hover:bg-red-600 shadow-md transition"
                          title="Remove Image"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            handleTaskChange({
                              target: { name: 'CM_Image_URL', value: reader.result }
                            });
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full p-2 border rounded-lg text-xs bg-gray-50 text-black file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end gap-3 mt-8">
                <button
                  onClick={() => setIsAddingTask(false)}
                  disabled={isSubmittingTask}
                  className="px-5 py-2 rounded-lg border border-gray-300 hover:bg-gray-100 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  onClick={handleAddTask}
                  disabled={isSubmittingTask}
                  className="px-5 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSubmittingTask ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Adding...</span>
                    </>
                  ) : (
                    'Add Task'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {loading ? (
        <div className="flex justify-center items-center py-8 sm:py-12">
          <div className="animate-spin rounded-full h-8 w-8 sm:h-10 sm:w-10 border-b-2 border-blue-600"></div>
          <p className="ml-3 text-gray-500 text-sm sm:text-base">Loading tasks...</p>
        </div>
      ) : error ? (
        <div className="p-4 sm:p-6 text-center">
          <div className="text-red-500 mb-2 text-sm sm:text-base">Error loading tasks.</div>
          <div className="text-xs sm:text-sm text-gray-500">{error}.</div>
        </div>
      ) : projectTasks.length > 0 ? (
        <div className="relative">

          {/* SIDE-BY-SIDE STATUS BOARD VIEW */}
          {viewMode === 'status' ? (
            <div className="p-2 sm:p-4 bg-slate-50 overflow-x-auto">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full md:min-w-[850px]">
                {[
                  { key: 'In Progress', title: 'In Progress', headerBg: 'bg-blue-50 text-blue-800 border-blue-500', badgeBg: 'bg-blue-600' },
                  { key: 'Completed', title: 'Completed', headerBg: 'bg-emerald-50 text-emerald-800 border-emerald-500', badgeBg: 'bg-emerald-600' },
                  { key: 'Delayed', title: 'Delayed', headerBg: 'bg-rose-50 text-rose-800 border-rose-500', badgeBg: 'bg-rose-600' },
                ].map(col => {
                  const colTasks = tasksByStatus[col.key] || [];
                  return (
                    <div key={col.key} className="bg-slate-100/70 rounded-xl border border-slate-200 p-3 flex flex-col h-full min-h-[200px] md:min-h-[500px]">
                      {/* Column Header */}
                      <div className={`p-2.5 rounded-lg border-l-4 shadow-sm flex items-center justify-between mb-3 ${col.headerBg}`}>
                        <h4 className="font-bold text-xs uppercase tracking-wider">{col.title}</h4>
                        <span className={`text-white text-[11px] font-bold px-2 py-0.5 rounded-full ${col.badgeBg}`}>
                          {colTasks.length}
                        </span>
                      </div>

                      {/* Task Cards Container */}
                      <div className="flex-1 space-y-3 overflow-y-auto max-h-[700px] pr-1">
                        {colTasks.length > 0 ? (
                          colTasks.map((task) => {
                            const taskEngineer = engineers.find(e => e.CM_User_ID === task.CM_Engineer_ID);
                            const taskDelayInfo = getTaskDelayInfo(task);
                            const isTaskExpanded = expandedTaskId === task.CM_Task_ID;
                            const actualMilestone = milestones.find(m => m.CM_Milestone_ID === task.CM_Milestone_ID);

                            return (
                              <div
                                key={task.CM_Task_ID}
                                onClick={() => {
                                  if (expandedTaskId === task.CM_Task_ID) {
                                    setExpandedTaskId(null);
                                  } else {
                                    fetchTaskDetailUpdates(task.CM_Task_ID);
                                    setSelectedTask(task);
                                    setExpandedTaskId(task.CM_Task_ID);
                                  }
                                }}
                                className={`bg-white rounded-xl border transition-all duration-200 cursor-pointer p-3 flex flex-col justify-between space-y-2.5 shadow-sm ${
                                  isTaskExpanded
                                    ? 'border-blue-500 ring-2 ring-blue-500/20'
                                    : 'border-slate-200 hover:border-blue-300 hover:shadow'
                                }`}
                              >
                                <div>
                                  {/* Title & Delay Badge */}
                                  <div className="mb-1">
                                    {(task.CM_Task_Type === 'Issues' || task.CM_Task_Type === 'Issue') ? (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 inline-block mb-1">
                                        ⚠️ Issue
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 inline-block mb-1">
                                        💻 Development
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-start justify-between gap-1.5 mb-1.5">
                                    <h5 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug line-clamp-2">
                                      {task.CM_Task_Name}
                                    </h5>
                                    {taskDelayInfo.isDelayed && (
                                      <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 text-[10px] font-semibold rounded-full flex-shrink-0">
                                        {taskDelayInfo.delayDays}d delay
                                      </span>
                                    )}
                                  </div>

                                  {/* Engineer */}
                                  <div className="flex items-center text-[11px] text-slate-600 gap-1 mb-2">
                                    <span className="font-semibold text-slate-400">Engineer:</span>
                                    <span className="font-medium text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded text-[10px] truncate max-w-[140px]">
                                      {taskEngineer?.CM_Full_Name || task.Engineer_Name || 'Unassigned'}
                                    </span>
                                  </div>

                                  {/* Dates */}
                                  <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 pt-1.5 border-t border-slate-100">
                                    <div>
                                      <span className="text-slate-400 block font-semibold uppercase">Assign</span>
                                      <span className="font-medium text-slate-800">{formatDate(task.CM_Assign_Date)}</span>
                                    </div>
                                    <div>
                                      <span className="text-slate-400 block font-semibold uppercase">Due</span>
                                      <span className="font-medium text-slate-800">{formatDate(task.CM_Due_Date)}</span>
                                    </div>
                                  </div>

                                  {/* Image Thumbnail */}
                                  {task.CM_Image_URL && (
                                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                      <img
                                        src={task.CM_Image_URL}
                                        alt="Attachment"
                                        className="w-8 h-8 object-cover rounded border border-slate-200 cursor-zoom-in hover:scale-105 transition-transform"
                                        onClick={() => setPreviewImage(task.CM_Image_URL)}
                                      />
                                      <span className="text-[10px] text-slate-400 font-mono">Attachment</span>
                                    </div>
                                  )}
                                </div>

                                 {/* Action Buttons */}
                                {isTaskAssignedForTesting(task) ? (
                                  <div className="pt-2 border-t border-slate-100 flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                                    {task.CM_Testing_Status === 'Completed' || task.CM_Deployment_ID ? (
                                      <span className="w-full py-1.5 px-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-center text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-2xs">
                                        <CheckCircle2 size={13} className="text-emerald-600" />
                                        <span>QA Completed {task.Tester_Name ? `(${task.Tester_Name})` : ''}</span>
                                      </span>
                                    ) : (
                                      <span className="w-full py-1.5 px-2 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-center text-[11px] font-semibold flex items-center justify-center gap-1.5 shadow-2xs" title={`Testing assigned to ${task.Tester_Name || 'QA Tester'}`}>
                                        <FlaskConical size={13} className="text-purple-600" />
                                        <span className="truncate">In Testing ({task.Tester_Name || 'Assigned'})</span>
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTask(task);
                                        setAddUpdateData({ status: getInitialUpdateStatus(task), workHours: '', remarks: '', image: null, updateDate: new Date().toISOString().split('T')[0] });
                                        setShowAddUpdateModal(true);
                                      }}
                                      className="flex-1 py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors text-center"
                                    >
                                      Update
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const actualMilestone = milestones.find(m => m.CM_Milestone_ID === task.CM_Milestone_ID);
                                        const taskEng = engineers.find(eng => eng.CM_User_ID === task.CM_Engineer_ID);
                                        setEditTaskTeam(taskEng?.CM_Role_ID || '');
                                        setEditTask({
                                          ...task,
                                          CM_Assign_Date: toDateInputValue(task.CM_Assign_Date),
                                          CM_Working_Date: toDateInputValue(task.CM_Working_Date || task.CM_Assign_Date),
                                          CM_Due_Date: toDateInputValue(task.CM_Due_Date),
                                          _milestone: actualMilestone || null,
                                        });
                                        setIsEditModalOpen(true);
                                      }}
                                      className="flex-1 py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors text-center"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteTask(task.CM_Task_ID);
                                      }}
                                      className="flex-1 py-1.5 text-[11px] sm:text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors text-center"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                )}

                                {/* Expanded Task Updates Panel */}
                                {isTaskExpanded && selectedTask && selectedTask.CM_Task_ID === task.CM_Task_ID && (
                                  <div className="mt-2 pt-2 border-t border-slate-200 text-xs" onClick={(e) => e.stopPropagation()}>
                                    <div className="flex justify-between items-center mb-1.5">
                                      <h5 className="font-bold text-slate-800 text-[10px]">Updates</h5>
                                      {!isTaskAssignedForTesting(task) && (
                                        <button
                                          onClick={() => {
                                            setAddUpdateData({ status: getInitialUpdateStatus(selectedTask), workHours: '', remarks: '', image: null, updateDate: new Date().toISOString().split('T')[0] });
                                            setShowAddUpdateModal(true);
                                          }}
                                          className="px-1.5 py-0.5 text-[9px] font-medium text-white bg-emerald-600 rounded hover:bg-emerald-700"
                                        >
                                          + Add
                                        </button>
                                      )}
                                    </div>
                                    {updatesLoading ? (
                                      <div className="py-1 text-center text-slate-500 text-[10px]">Loading...</div>
                                    ) : updatesError ? (
                                      <div className="py-1 text-center text-rose-500 text-[10px]">{updatesError}</div>
                                    ) : selectedTask.updates && selectedTask.updates.length > 0 ? (
                                      <div className="space-y-1 max-h-36 overflow-y-auto">
                                        {selectedTask.updates.map((update) => (
                                          <div key={update.CM_Update_ID} className="p-1.5 bg-slate-50 rounded border border-slate-200 text-slate-800 text-[10px] relative hover:bg-slate-100/70 transition-colors">
                                            <div className="flex items-center justify-between gap-1">
                                              <div className="font-semibold text-slate-800">{update.CM_Status} ({update.CM_Work_Hours || 0}h)</div>
                                              <button
                                                type="button"
                                                disabled={deletingUpdateId === update.CM_Update_ID}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  handleDeleteUpdate(update.CM_Update_ID);
                                                }}
                                                className="p-0.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer disabled:opacity-50"
                                                title="Delete this update"
                                              >
                                                {deletingUpdateId === update.CM_Update_ID ? (
                                                  <Loader2 className="w-3 h-3 animate-spin text-rose-600" />
                                                ) : (
                                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                                )}
                                              </button>
                                            </div>
                                            <div className="text-[9px] text-slate-500">{formatDate(update.CM_Update_Date)}</div>
                                            {update.CM_Remarks && <div className="text-[9px] text-slate-600 mt-0.5 break-words">{update.CM_Remarks}</div>}
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="py-1 text-center text-slate-400 text-[10px]">No updates</div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        ) : (
                          <div className="p-4 text-center text-slate-400 text-xs italic bg-white/50 rounded-lg border border-dashed border-slate-200">
                            No {col.title.toLowerCase()} tasks
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Milestone Groups View */
            <>
              {Object.entries(tasksByMilestone).map(([milestoneId, group]) => {
            const isExpanded = expandedMilestones[milestoneId] !== false;
            return (
            <div key={milestoneId} className="border-b border-gray-200 last:border-b-0">
              {/* Milestone Header */}
              <div 
                className="bg-gray-50 px-4 py-3 sm:px-6 border-b border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                onClick={() => toggleMilestone(milestoneId)}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center space-x-3">
                    <div className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                      <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {group.milestone?.CM_Milestone_Name || 'Tasks without Milestone'}
                    </h3>
                  </div>
                  {/* Display milestone dates */}
                  {group.milestone && (
                    <div className="text-sm text-gray-500">
                      {formatMilestoneDates(
                        group.milestone.CM_Planned_Start_Date,
                        group.milestone.CM_Planned_End_Date
                      )}
                    </div>
                  )}
                </div>
                {group.tasks.length > 0 && (
                  <div className="mt-2 text-sm text-gray-600 pl-8">
                    {group.tasks.length} task{group.tasks.length !== 1 ? "s" : ""}
                  </div>
                )}
              </div>

              {/* Tasks Grid Listing for this Milestone */}
              {/* Tasks List Table Listing for this Milestone */}
              {isExpanded && group.tasks.length > 0 ? (
                <div className="overflow-x-auto border-t border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200 text-left">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider w-12 text-center">#</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Task</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Assigned To</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Assign Date</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Due Date</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Status</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Delay</th>
                        <th scope="col" className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {group.tasks.map((task, idx) => {
                        const taskEngineer = engineers.find(e => e.CM_User_ID === task.CM_Engineer_ID);
                        const taskDelayInfo = getTaskDelayInfo(task);
                        const isTaskExpanded = expandedTaskId === task.CM_Task_ID;

                        return (
                          <React.Fragment key={task.CM_Task_ID}>
                            <tr
                              onClick={() => {
                                if (expandedTaskId === task.CM_Task_ID) {
                                  setExpandedTaskId(null);
                                } else {
                                  fetchTaskDetailUpdates(task.CM_Task_ID);
                                  setSelectedTask(task);
                                  setExpandedTaskId(task.CM_Task_ID);
                                }
                              }}
                              className={`hover:bg-slate-50 transition-colors cursor-pointer text-xs ${idx % 2 === 0 ? "bg-[#f4f7ff]/30" : "bg-white"}`}
                            >
                              <td className="px-3 py-2.5 text-center font-medium text-gray-500 border-b border-gray-100">{idx + 1}</td>
                              <td className="px-3 py-2.5 font-bold text-gray-900 border-b border-gray-100 max-w-[200px]">
                                <div className="flex flex-col gap-0.5">
                                  <div>
                                    {(task.CM_Task_Type === 'Issues' || task.CM_Task_Type === 'Issue') ? (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200 inline-block mr-1">
                                        ⚠️ Issue
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200 inline-block mr-1">
                                        💻 Development
                                      </span>
                                    )}
                                  </div>
                                  <span className="break-words leading-tight">{task.CM_Task_Name}</span>
                                  {task.CM_Image_URL && (
                                    <span className="text-[10px] text-blue-500 mt-1 flex items-center gap-1" onClick={(e) => { e.stopPropagation(); setPreviewImage(task.CM_Image_URL); }}>
                                      🖼️ View Attachment
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-gray-700 border-b border-gray-100">
                                {taskEngineer?.CM_Full_Name || task.Engineer_Name || 'Unassigned'}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100">
                                {formatDate(task.CM_Assign_Date)}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 border-b border-gray-100">
                                {formatDate(task.CM_Due_Date)}
                              </td>
                              <td className="px-3 py-2.5 text-center border-b border-gray-100">
                                <span className={`px-2 py-1 rounded-full text-[10px] font-bold text-white ${getStatusBadge(taskDelayInfo.latestStatus)}`}>
                                  {taskDelayInfo.latestStatus || 'Not Started'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-center border-b border-gray-100">
                                {taskDelayInfo.isDelayed ? (
                                  <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-[10px] font-bold rounded-full inline-flex items-center">
                                    <span className="w-1.5 h-1.5 bg-rose-500 rounded-full mr-1"></span>
                                    {taskDelayInfo.delayDays}d
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                                    On Time
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-center border-b border-gray-100" onClick={(e) => e.stopPropagation()}>
                                {isTaskAssignedForTesting(task) ? (
                                  <div className="flex items-center justify-center">
                                    {task.CM_Testing_Status === 'Completed' || task.CM_Deployment_ID ? (
                                      <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded text-[10px] font-semibold flex items-center gap-1 shadow-2xs">
                                        <CheckCircle2 size={12} className="text-emerald-600" />
                                        <span>QA Completed {task.Tester_Name ? `(${task.Tester_Name})` : ''}</span>
                                      </span>
                                    ) : (
                                      <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-700 rounded text-[10px] font-semibold flex items-center gap-1 shadow-2xs" title={`Testing assigned to ${task.Tester_Name || 'QA Tester'}`}>
                                        <FlaskConical size={12} className="text-purple-600" />
                                        <span>In Testing ({task.Tester_Name || 'Assigned'})</span>
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedTask(task);
                                        setAddUpdateData({ status: getInitialUpdateStatus(task), workHours: '', remarks: '', image: null, updateDate: new Date().toISOString().split('T')[0] });
                                        setShowAddUpdateModal(true);
                                      }}
                                      className="px-2 py-1 bg-emerald-600 text-white font-bold rounded hover:bg-emerald-700 text-[10px] active:scale-95 transition-all cursor-pointer"
                                    >
                                      Update
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const actualMilestone = milestones.find(m => m.CM_Milestone_ID === task.CM_Milestone_ID);
                                        const taskEng = engineers.find(eng => eng.CM_User_ID === task.CM_Engineer_ID);
                                        setEditTaskTeam(taskEng?.CM_Role_ID || '');
                                        setEditTask({
                                          ...task,
                                          CM_Assign_Date: toDateInputValue(task.CM_Assign_Date),
                                          CM_Working_Date: toDateInputValue(task.CM_Working_Date || task.CM_Assign_Date),
                                          CM_Due_Date: toDateInputValue(task.CM_Due_Date),
                                          _milestone: actualMilestone || null,
                                        });
                                        setIsEditModalOpen(true);
                                      }}
                                      className="px-2 py-1 bg-blue-600 text-white font-bold rounded hover:bg-blue-700 text-[10px] active:scale-95 transition-all cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteTask(task.CM_Task_ID);
                                      }}
                                      className="px-2 py-1 bg-rose-600 text-white font-bold rounded hover:bg-rose-700 text-[10px] active:scale-95 transition-all cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>

                            {/* Task Updates nested inside row */}
                            {isTaskExpanded && (
                              <tr>
                                <td colSpan="8" className="bg-slate-50/70 p-4 border-b border-gray-200">
                                  <div className="space-y-3">
                                    <div className="flex justify-between items-center pb-2 border-b border-slate-200/60">
                                      <h6 className="font-bold text-slate-800 text-xs">Task Updates Log</h6>
                                      {!isTaskAssignedForTesting(task) && (
                                        <button
                                          onClick={() => {
                                            setSelectedTask(task);
                                            setAddUpdateData({ status: getInitialUpdateStatus(task), workHours: '', remarks: '', image: null, updateDate: new Date().toISOString().split('T')[0] });
                                            setShowAddUpdateModal(true);
                                          }}
                                          className="px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 rounded-md hover:bg-emerald-700 flex items-center gap-1 cursor-pointer"
                                        >
                                          + Add Update
                                        </button>
                                      )}
                                    </div>
                                    {updatesLoading ? (
                                      <div className="py-4 text-center text-slate-505 text-xs flex items-center justify-center gap-1.5">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> Loading updates...
                                      </div>
                                    ) : updatesError ? (
                                      <div className="py-2 text-center text-rose-500 text-xs">{updatesError}</div>
                                    ) : selectedTask?.updates && selectedTask.updates.length > 0 ? (
                                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {selectedTask.updates.map((update) => (
                                          <div key={update.CM_Update_ID} className="bg-white rounded-lg border border-slate-200 p-3 shadow-xs space-y-2 relative text-black">
                                            <div className="flex justify-between items-start">
                                              <div>
                                                <span className="text-[10px] text-slate-400 block font-semibold">{formatDate(update.CM_Update_Date)}</span>
                                                <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded mt-1 inline-block">
                                                  By: {update.CM_Uploaded_By || 'Engineer'}
                                                </span>
                                              </div>
                                              <div className="flex items-center gap-1.5">
                                                <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border ${
                                                  update.CM_Status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                  update.CM_Status === 'In Progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                  'bg-rose-50 text-rose-700 border-rose-200'
                                                }`}>
                                                  {update.CM_Status}
                                                </span>
                                                <button
                                                  onClick={() => {
                                                    setEditingUpdate(update);
                                                    setEditUpdateData({
                                                      updateDate: update.CM_Update_Date ? new Date(update.CM_Update_Date).toISOString().split('T')[0] : '',
                                                      status: update.CM_Status || '',
                                                      workHours: update.CM_Work_Hours || '',
                                                      remarks: update.CM_Remarks || '',
                                                      image: null
                                                    });
                                                    setShowEditUpdateModal(true);
                                                  }}
                                                  className="text-blue-600 hover:text-blue-800 text-[10px] font-semibold px-1.5 py-0.5 bg-blue-50 hover:bg-blue-100 rounded transition-colors cursor-pointer"
                                                >
                                                  Edit
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={deletingUpdateId === update.CM_Update_ID}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteUpdate(update.CM_Update_ID);
                                                  }}
                                                  className="text-rose-600 hover:text-rose-800 text-[10px] font-semibold px-1.5 py-0.5 bg-rose-50 hover:bg-rose-100 rounded transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-50"
                                                  title="Delete this update"
                                                >
                                                  {deletingUpdateId === update.CM_Update_ID ? (
                                                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                                  ) : (
                                                    <Trash2 className="w-2.5 h-2.5" />
                                                  )}
                                                  <span>Delete</span>
                                                </button>
                                              </div>
                                            </div>
                                            <p className="text-slate-700 text-xs leading-relaxed italic break-words">
                                              "{update.CM_Remarks || 'No comments'}"
                                            </p>
                                            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1.5 border-t border-slate-100">
                                              <span>Work: <strong className="text-slate-700">{update.CM_Work_Hours || 0} hrs</strong></span>
                                            </div>
                                            {update.CM_Image_URL && (
                                              <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                                                <img
                                                  src={update.CM_Image_URL}
                                                  alt="Update Attachment"
                                                  className="w-full max-h-32 object-cover rounded-md border border-slate-100 cursor-zoom-in hover:opacity-90 transition-opacity"
                                                  onClick={() => setPreviewImage(update.CM_Image_URL)}
                                                />
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="py-2 text-center text-slate-400 text-xs">No updates logged yet.</div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          );
          })}
          </>
        )}
        </div>
      ) : (
        <div className="text-center py-8 sm:py-12">
          <svg className="mx-auto h-12 w-12 sm:h-16 sm:w-16 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks found.</h3>
          <p className="mt-1 text-sm text-gray-500 px-4">
            There are no tasks assigned to this project yet.
          </p>
          <div className="mt-4">
            <button
              onClick={() => setIsAddingTask(true)}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Add first task.
            </button>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {isEditModalOpen && editTask && (
        <div className="fixed bg-black/50 inset-0 z-50 flex items-center justify-center bg-opacity-50 p-2 sm:p-4 text-black">
          <div className="bg-white rounded-lg sm:rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-auto  border border-blue-400">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">Edit Task</h2>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditTask(null);
                }}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                &times;
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {/* Editable Fields */}
              {/* 1st: Task Type Option */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Task Type *</label>
                <div className="grid grid-cols-2 gap-3 max-w-sm">
                  <button
                    type="button"
                    onClick={() => handleEditTaskChange({ target: { name: 'CM_Task_Type', value: 'Development' } })}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      (editTask.CM_Task_Type || 'Development') === 'Development'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 shadow-sm ring-1 ring-blue-500'
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span>💻 Development</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditTaskChange({ target: { name: 'CM_Task_Type', value: 'Issues' } })}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      editTask.CM_Task_Type === 'Issues'
                        ? 'bg-rose-50 border-rose-500 text-rose-700 shadow-sm ring-1 ring-rose-500'
                        : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span>⚠️ Issues</span>
                  </button>
                </div>
              </div>

              {/* 2nd: Task Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Task Name *</label>
                <input
                  type="text"
                  name="CM_Task_Name"
                  value={editTask.CM_Task_Name}
                  onChange={handleLocalEditTaskChange}
                  required
                  className="w-full p-2 border rounded text-sm"
                />
              </div>

              {/* 3rd: Choose Member (Searchable with letter suggestions) */}
              <div className="relative" ref={editMemberRef}>
                <label className="block text-sm font-medium text-gray-700 mb-1">Choose Member *</label>
                <div className="relative">
                  <input
                    type="text"
                    value={
                      isEditMemberDropdownOpen
                        ? editMemberSearch
                        : (engineers.find((e) => e.CM_User_ID === editTask.CM_Engineer_ID)?.CM_Full_Name || '')
                    }
                    onChange={(e) => {
                      setEditMemberSearch(e.target.value);
                      setIsEditMemberDropdownOpen(true);
                    }}
                    onFocus={() => {
                      setEditMemberSearch('');
                      setIsEditMemberDropdownOpen(true);
                    }}
                    placeholder="Type letter or name to search member..."
                    className="w-full p-2 pr-8 border rounded text-sm bg-white"
                    required={!editTask.CM_Engineer_ID}
                  />
                  <div
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer text-xs"
                    onClick={() => setIsEditMemberDropdownOpen(!isEditMemberDropdownOpen)}
                  >
                    {isEditMemberDropdownOpen ? '▲' : '▼'}
                  </div>
                </div>

                {isEditMemberDropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-xl max-h-52 overflow-y-auto">
                    {engineers
                      .filter((e) => {
                        if (!editMemberSearch.trim()) return true;
                        const q = editMemberSearch.toLowerCase();
                        const name = (e.CM_Full_Name || '').toLowerCase();
                        const role = (roles.find((r) => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description || e.CM_Role_Name || '').toLowerCase();
                        return name.includes(q) || role.includes(q);
                      })
                      .map((e) => {
                        const roleName = roles.find((r) => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description || e.CM_Role_Name;
                        const isSelected = e.CM_User_ID === editTask.CM_Engineer_ID;
                        return (
                          <div
                            key={e.CM_User_ID}
                            onClick={() => {
                              handleEditTaskChange({ target: { name: 'CM_Engineer_ID', value: e.CM_User_ID } });
                              setEditMemberSearch(e.CM_Full_Name);
                              setIsEditMemberDropdownOpen(false);
                            }}
                            className={`p-2.5 hover:bg-blue-50 cursor-pointer flex items-center justify-between text-sm border-b border-gray-100 last:border-b-0 transition-colors ${
                              isSelected ? 'bg-blue-50/70 font-semibold' : ''
                            }`}
                          >
                            <span className="text-gray-900">{e.CM_Full_Name}</span>
                            {roleName && (
                              <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                {roleName}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    {engineers.filter((e) => {
                      if (!editMemberSearch.trim()) return true;
                      const q = editMemberSearch.toLowerCase();
                      const name = (e.CM_Full_Name || '').toLowerCase();
                      const role = (roles.find((r) => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description || e.CM_Role_Name || '').toLowerCase();
                      return name.includes(q) || role.includes(q);
                    }).length === 0 && (
                      <div className="p-3 text-center text-xs text-gray-500">
                        No members found matching "{editMemberSearch}"
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assign Date *</label>
                  <input
                    type="date"
                    name="CM_Assign_Date"
                    value={editTask.CM_Assign_Date}
                    onChange={(e) => {
                      handleEditTaskChange(e);
                      const newAssign = e.target.value;
                      handleEditTaskChange({ target: { name: 'CM_Working_Date', value: newAssign } });
                      if (newAssign && editTask.CM_Due_Date && editTask.CM_Due_Date < newAssign) {
                        handleEditTaskChange({ target: { name: 'CM_Due_Date', value: newAssign } });
                      }
                    }}
                    required
                    className="w-full p-2 border rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                  <input
                    type="date"
                    name="CM_Due_Date"
                    min={editTask.CM_Assign_Date || undefined}
                    value={editTask.CM_Due_Date}
                    onChange={handleEditTaskChange}
                    required
                    className={`w-full p-2 border rounded text-sm ${
                      editTask.CM_Due_Date && editTask.CM_Assign_Date && editTask.CM_Due_Date < editTask.CM_Assign_Date
                        ? 'border-red-500 bg-red-50'
                        : ''
                    }`}
                  />
                  {editTask.CM_Due_Date && editTask.CM_Assign_Date && editTask.CM_Due_Date < editTask.CM_Assign_Date && (
                    <p className="text-xs text-red-600 mt-1 font-medium">⚠️ Due Date cannot be earlier than Assign Date</p>
                  )}
                </div>
              </div>

              {/* Status and Task Image on same line */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    name="CM_Is_Active"
                    value={editTask.CM_Is_Active || 'Active'}
                    onChange={handleEditTaskChange}
                    className="w-full p-2 border rounded text-sm text-black bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Task Image</label>
                {editTask.CM_Image_URL && (
                  <div className="mb-2 relative w-32 h-32 group">
                    <img
                      src={editTask.CM_Image_URL}
                      alt="Task Attachment"
                      className="w-full h-full object-cover rounded border border-gray-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setEditTask(prev => ({
                          ...prev,
                          CM_Image_URL: ''
                        }));
                      }}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 text-xs hover:bg-red-600 shadow-md transition"
                      title="Remove Image"
                    >
                      ✕
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setEditTask(prev => ({
                          ...prev,
                          CM_Image_URL: reader.result
                        }));
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full p-2 border rounded text-sm bg-gray-50 text-black"
                />
                <p className="text-[10px] text-gray-500 mt-1 font-mono">Select an image to attach/update. Stored in Base64 format.</p>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-6 py-4 bg-gray-50 flex justify-end gap-2">
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setEditTask(null);
                }}
                className="px-3 py-1.5 text-sm text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await handleUpdateTask();
                    setIsEditModalOpen(false);
                  } catch (e) {
                    console.error("Error saving task changes:", e);
                  }
                }}
                className="px-3 py-1.5 text-sm text-white bg-green-600 rounded hover:bg-green-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100 animate-in fade-in-0 zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-red-500 text-white flex items-center gap-2">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <h3 className="text-lg font-bold">Confirm Deletion</h3>
            </div>
            
            {/* Content */}
            <div className="p-6 text-black">
              <p className="text-gray-700 font-medium mb-1">Are you sure you want to delete this task?</p>
              <p className="text-gray-500 text-xs">This action is permanent and cannot be undone.</p>
            </div>
            
            {/* Action buttons */}
            <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t border-gray-100">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  performDeleteTask(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-semibold rounded-lg transition-colors shadow-md"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Premium Toast Alert */}
      {alertInfo.show && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-[9999] max-w-sm w-[90%] animate-fade-in-up">
          <div className={`rounded-xl shadow-xl px-4 py-3 sm:px-5 sm:py-3.5 flex items-center gap-3 border backdrop-blur-md transition-all duration-300 ${
            alertInfo.type === 'success'
              ? 'bg-green-50/95 border-green-200 text-green-800'
              : alertInfo.type === 'error'
              ? 'bg-red-50/95 border-red-200 text-red-800'
              : 'bg-blue-50/95 border-blue-200 text-blue-800'
          }`}>
            <div className="flex-shrink-0">
              {alertInfo.type === 'success' ? (
                <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : alertInfo.type === 'error' ? (
                <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate">{alertInfo.message}</p>
            </div>
            <button onClick={() => setAlertInfo(prev => ({ ...prev, show: false }))} className="ml-auto text-gray-400 hover:text-gray-600">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Image Preview Lightbox */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh] w-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img 
              src={previewImage} 
              alt="Task Attachment Fullscreen" 
              className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl animate-in zoom-in-95 duration-200"
            />
            <button 
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 bg-black/40 hover:bg-black/60 text-white rounded-full w-10 h-10 flex items-center justify-center font-bold text-xl shadow-lg transition-all"
              title="Close Fullscreen View"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Add Task Update Modal */}
      {showAddUpdateModal && (
        <div className="fixed bg-black/50 inset-0 z-[9999] flex items-center justify-center backdrop-blur-sm animate-fadeIn p-4">
          <div className="bg-white border border-emerald-500 rounded-xl shadow-2xl p-4 sm:p-6 md:p-8 w-full max-w-lg max-h-[90vh] overflow-y-auto transform transition-all duration-300 ease-out scale-95 hover:scale-100 text-black">
            <div className="flex justify-between items-center mb-4 sm:mb-6">
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-800 flex-1">Add Task Update</h3>
              <button
                onClick={() => setShowAddUpdateModal(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors ml-2"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 mb-4 sm:mb-6 break-words">
              Adding new update for task <span className="font-semibold text-blue-600">{selectedTask?.CM_Task_Name}</span>
            </p>

            <form onSubmit={handleAddUpdateSubmit} className="space-y-4 sm:space-y-5">
              <div>
                <label htmlFor="addUpdateDate" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Working Date *
                </label>
                <input
                  type="date"
                  id="addUpdateDate"
                  name="addUpdateDate"
                  required
                  value={addUpdateData.updateDate || new Date().toISOString().split('T')[0]}
                  onChange={(e) => setAddUpdateData({ ...addUpdateData, updateDate: e.target.value })}
                  className="w-full text-black text-xs sm:text-sm px-3 sm:px-4 py-2 border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Due Date: {formatDate(selectedTask?.CM_Due_Date)} •
                  {calculateDelayDays(selectedTask?.CM_Due_Date, addUpdateData.updateDate || new Date().toISOString().split('T')[0]) > 0 ? (
                    <span className="text-red-600 font-medium">
                      {' '}Will be delayed by {calculateDelayDays(selectedTask?.CM_Due_Date, addUpdateData.updateDate || new Date().toISOString().split('T')[0])} day{calculateDelayDays(selectedTask?.CM_Due_Date, addUpdateData.updateDate || new Date().toISOString().split('T')[0]) !== 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="text-green-600 font-medium"> On Time</span>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="addStatus" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Status *</label>
                <select
                  id="addStatus"
                  name="addStatus"
                  required
                  value={addUpdateData.status}
                  onChange={(e) => setAddUpdateData({ ...addUpdateData, status: e.target.value })}
                  className="w-full px-3 sm:px-4 py-2 border border-gray-300 text-black text-xs sm:text-sm rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                >
                  <option value="" disabled>Select a status</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Pending">Pending</option>
                </select>

                {addUpdateData.status === "Completed" && (
                  <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-lg text-xs sm:text-sm">
                    <p className="font-medium text-yellow-700">
                      <span className="inline-block w-2 h-2 bg-yellow-500 rounded-full mr-2"></span>
                      Important:
                    </p>
                    <p className="text-yellow-600 text-xs mt-1">
                      {getLatestInProgressDate(selectedTask?.CM_Task_ID)
                        ? `Latest "In Progress" date: ${formatDate(getLatestInProgressDate(selectedTask?.CM_Task_ID))} - Completion date must be on or after this date.`
                        : 'No "In Progress" updates yet - you can complete this task on any date'}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="addWorkHours" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Work Hours * (0–24 hours)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="addWorkHours"
                    name="addWorkHours"
                    step="0.1"
                    min="0"
                    max="24"
                    required
                    value={addUpdateData.workHours}
                    onChange={(e) => setAddUpdateData({ ...addUpdateData, workHours: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2 border text-black text-xs sm:text-sm border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition pr-12"
                    placeholder="e.g., 8.5"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <span className="text-gray-500 text-xs sm:text-sm">hours</span>
                  </div>
                </div>
                <p className="text-xs text-gray-700 mt-1">
                  Must be between 0 and 24 hours. Current: {addUpdateData.workHours || 0}h
                  {addUpdateData.workHours && !validateWorkHours(addUpdateData.workHours) && (
                    <span className="text-red-600 font-medium ml-2">⚠️ Invalid hours</span>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="addRemarks" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Remarks (optional)</label>
                <textarea
                  id="addRemarks"
                  name="addRemarks"
                  rows="2"
                  value={addUpdateData.remarks}
                  onChange={(e) => setAddUpdateData({ ...addUpdateData, remarks: formatSentenceCase(e.target.value) })}
                  className="w-full px-3 sm:px-4 py-2 text-black text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                  placeholder="Add any relevant notes or comments..."
                ></textarea>
              </div>

              <div>
                <label htmlFor="addImage" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Upload Task Image (optional)
                </label>
                <input
                  type="file"
                  id="addImage"
                  name="addImage"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setAddUpdateData({ ...addUpdateData, image: reader.result });
                      };
                      reader.readAsDataURL(file);
                    } else {
                      setAddUpdateData({ ...addUpdateData, image: null });
                    }
                  }}
                  className="w-full text-xs sm:text-sm text-gray-800 file:mr-2 sm:file:mr-4 file:py-1 sm:file:py-2 file:px-2 sm:file:px-4 file:rounded-full file:border-0 file:text-xs sm:file:text-sm file:font-semibold file:bg-emerald-300 file:text-emerald-900 hover:file:bg-emerald-300"
                />
              </div>

              <div className="flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 pt-4 sm:pt-6">
                <button
                  type="button"
                  onClick={() => setShowAddUpdateModal(false)}
                  className="px-4 sm:px-5 py-2 bg-gray-200 text-gray-800 text-sm rounded-lg hover:bg-gray-300 transition-colors order-2 sm:order-1"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    isSubmittingUpdate ||
                    (addUpdateData.workHours && !validateWorkHours(addUpdateData.workHours)) ||
                    (addUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, new Date().toISOString().split('T')[0], addUpdateData.status))
                  }
                  className={`px-4 sm:px-5 py-2 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm hover:shadow-md order-1 sm:order-2 flex items-center justify-center gap-1.5
            ${isSubmittingUpdate || (addUpdateData.workHours && !validateWorkHours(addUpdateData.workHours)) ||
                      (addUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, new Date().toISOString().split('T')[0], addUpdateData.status))
                      ? 'bg-gray-400 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                >
                  {isSubmittingUpdate && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSubmittingUpdate ? "Saving..." : "Save Update"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Task Update Modal */}
      {showEditUpdateModal && editingUpdate && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center backdrop-blur-sm animate-fadeIn p-4">
          <div className="bg-white border-3 border-emerald-500 rounded-xl shadow-2xl p-4 sm:p-6 md:p-8 w-full max-w-lg max-h-[90vh] overflow-y-auto transform transition-all duration-300 ease-out scale-95 hover:scale-100 text-black">
            <div className="flex justify-between items-center mb-4 sm:mb-6">
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold text-gray-800 flex-1">Edit Task Update</h3>
              <button
                onClick={() => setShowEditUpdateModal(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors ml-2"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-600 mb-4 sm:mb-6 break-words">
              Editing update from <span className="font-semibold text-emerald-600">{formatDate(editingUpdate.CM_Update_Date)}</span>
              for task <span className="font-semibold text-blue-600">{selectedTask?.CM_Task_Name}</span>
            </p>

            <form onSubmit={handleSubmitEditUpdate} className="space-y-4 sm:space-y-5">
              <div>
                <label htmlFor="editUpdateDate" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Working Date *
                </label>
                <input
                  type="date"
                  id="editUpdateDate"
                  name="editUpdateDate"
                  required
                  value={editUpdateData.updateDate}
                  onChange={(e) => setEditUpdateData({ ...editUpdateData, updateDate: e.target.value })}
                  className="w-full text-black text-xs sm:text-sm px-3 sm:px-4 py-2 border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Due Date: {formatDate(selectedTask?.CM_Due_Date)} •
                  {calculateDelayDays(selectedTask?.CM_Due_Date, editUpdateData.updateDate) > 0 ? (
                    <span className="text-red-600 font-medium">
                      {' '}Will be delayed by {calculateDelayDays(selectedTask?.CM_Due_Date, editUpdateData.updateDate)} day{calculateDelayDays(selectedTask?.CM_Due_Date, editUpdateData.updateDate) !== 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="text-green-600 font-medium"> On Time</span>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="editStatus" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Status *</label>
                <select
                  id="editStatus"
                  name="editStatus"
                  required
                  value={editUpdateData.status}
                  onChange={(e) => setEditUpdateData({ ...editUpdateData, status: e.target.value })}
                  className="w-full px-3 sm:px-4 py-2 border border-gray-300 text-black text-xs sm:text-sm rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                >
                  <option value="" disabled>Select a status</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Delayed">Delayed</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Pending">Pending</option>
                </select>

                {editUpdateData.status === "Completed" && (
                  <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded-lg text-xs sm:text-sm">
                    <p className="font-medium text-yellow-700">
                      <span className="inline-block w-2 h-2 bg-yellow-500 rounded-full mr-2"></span>
                      Important:
                    </p>
                    <p className="text-yellow-600 text-xs mt-1">
                      {getLatestInProgressDate(selectedTask?.CM_Task_ID)
                        ? `Latest "In Progress" date: ${formatDate(getLatestInProgressDate(selectedTask?.CM_Task_ID))} - Completion date must be on or after this date.`
                        : 'No "In Progress" updates yet - you can complete this task on any date'}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="editWorkHours" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Work Hours * (0–24 hours)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    id="editWorkHours"
                    name="editWorkHours"
                    step="0.1"
                    min="0"
                    max="24"
                    required
                    value={editUpdateData.workHours}
                    onChange={(e) => setEditUpdateData({ ...editUpdateData, workHours: e.target.value })}
                    className="w-full px-3 sm:px-4 py-2 border text-black text-xs sm:text-sm border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition pr-12"
                    placeholder="e.g., 8.5"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <span className="text-gray-500 text-xs sm:text-sm">hours</span>
                  </div>
                </div>
                <p className="text-xs text-gray-700 mt-1">
                  Must be between 0 and 24 hours. Current: {editUpdateData.workHours || 0}h
                  {editUpdateData.workHours && !validateWorkHours(editUpdateData.workHours) && (
                    <span className="text-red-600 font-medium ml-2">⚠️ Invalid hours</span>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="editRemarks" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Remarks (optional)</label>
                <textarea
                  id="editRemarks"
                  name="editRemarks"
                  rows="2"
                  value={editUpdateData.remarks}
                  onChange={(e) => setEditUpdateData({ ...editUpdateData, remarks: formatSentenceCase(e.target.value) })}
                  className="w-full px-3 sm:px-4 py-2 text-black text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-emerald-500 focus:border-emerald-500 transition"
                  placeholder="Add any relevant notes or comments..."
                ></textarea>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">Current Image</label>
                {editingUpdate.CM_Image_URL ? (
                  <div className="flex items-center gap-3 mb-3">
                    <a
                      href={editingUpdate.CM_Image_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800 font-medium text-xs sm:text-sm flex items-center gap-1"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      View Current Image
                    </a>
                  </div>
                ) : (
                  <p className="text-gray-500 text-xs sm:text-sm mb-3">No image currently attached</p>
                )}

                <label htmlFor="editImage" className="block text-xs sm:text-sm font-medium text-gray-700 mb-1">
                  Upload New Image (optional)
                </label>
                <input
                  type="file"
                  id="editImage"
                  name="editImage"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setEditUpdateData({ ...editUpdateData, image: reader.result });
                      };
                      reader.readAsDataURL(file);
                    } else {
                      setEditUpdateData({ ...editUpdateData, image: null });
                    }
                  }}
                  className="w-full text-xs sm:text-sm text-gray-800 file:mr-2 sm:file:mr-4 file:py-1 sm:file:py-2 file:px-2 sm:file:px-4 file:rounded-full file:border-0 file:text-xs sm:file:text-sm file:font-semibold file:bg-emerald-300 file:text-emerald-900 hover:file:bg-emerald-300"
                />
                <p className="text-xs text-gray-500 mt-1">Leave empty to keep the current image</p>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center gap-2 sm:gap-3 pt-4 sm:pt-6">
                <button
                  type="button"
                  disabled={deletingUpdateId === editingUpdate.CM_Update_ID}
                  onClick={() => {
                    handleDeleteUpdate(editingUpdate.CM_Update_ID);
                    setShowEditUpdateModal(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  title="Delete this update"
                >
                  {deletingUpdateId === editingUpdate.CM_Update_ID ? (
                    <Loader2 className="w-4 h-4 animate-spin text-rose-600" />
                  ) : (
                    <Trash2 className="w-4 h-4 text-rose-600" />
                  )}
                  <span>Delete Update</span>
                </button>
                <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setShowEditUpdateModal(false)}
                    className="px-4 sm:px-5 py-2 bg-gray-200 text-gray-800 text-sm rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      (editUpdateData.workHours && !validateWorkHours(editUpdateData.workHours)) ||
                      (editUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, editUpdateData.updateDate, editUpdateData.status))
                    }
                    className={`px-4 sm:px-5 py-2 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm hover:shadow-md
              ${(editUpdateData.workHours && !validateWorkHours(editUpdateData.workHours)) ||
                        (editUpdateData.status === "Completed" && !validateCompletionDate(selectedTask?.CM_Task_ID, editUpdateData.updateDate, editUpdateData.status))
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
