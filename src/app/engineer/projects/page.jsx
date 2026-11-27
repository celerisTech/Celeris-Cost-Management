'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAuthStore } from '@/app/store/useAuthScreenStore';
import { useRouter } from 'next/navigation';
import Navbar from '@/app/components/Navbar';
import LoadingState from '@/app/components/LoadingState';
import UserFranchiseModal from './components/UserFranchiseModal';
import { Building2 } from 'lucide-react';

export default function EngineerProjectsPage() {
  const { user } = useAuthStore();
  const currentUserId = user?.CM_User_ID || user?.id || user?.userId || user?.user_id;
  const [projects, setProjects] = useState([]);
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [expandedProject, setExpandedProject] = useState(null);

  // Filter and search states
  const [searchTerm, setSearchTerm] = useState('');
  const [franchiseTasks, setFranchiseTasks] = useState([]);
  const [loadingFranchise, setLoadingFranchise] = useState(false);
  const [showFranchiseModal, setShowFranchiseModal] = useState(false);

  // Only count Pending tasks (including tasks with active follow-ups)
  const pendingFranchiseCount = useMemo(() => {
    return franchiseTasks.filter(
      (t) => t.CM_Status === 'Pending' || t.CM_Follow_Up_Needed === 'Yes'
    ).length;
  }, [franchiseTasks]);

  const fetchFranchiseTasks = async () => {
    if (!currentUserId) return;
    setLoadingFranchise(true);
    try {
      const res = await fetch(`/api/tasks/franchise?memberId=${currentUserId}`, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setFranchiseTasks(json.tasks || []);
        }
      }
    } catch (e) {
      console.error('Failed to load franchise tasks:', e);
    } finally {
      setLoadingFranchise(false);
    }
  };

  useEffect(() => {
    if (currentUserId) {
      fetchFranchiseTasks();
    }
  }, [currentUserId]);
  const [projectTypeFilter, setProjectTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [projectTypes, setProjectTypes] = useState([]);

  const router = useRouter();

  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);

    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  useEffect(() => {
    if (currentUserId) {
      async function fetchProjects() {
        try {
          const res = await fetch(`/api/engineer-projects?engineerId=${currentUserId}`);
          if (!res.ok) throw new Error('Failed to fetch projects');
          const data = await res.json();

          const projectsWithMilestones = data.reduce((acc, item) => {
            const projectId = item.CM_Project_ID;

            // Initialize project if it doesn't exist
            if (!acc[projectId]) {
              acc[projectId] = {
                CM_Project_ID: item.CM_Project_ID,
                CM_Project_Code: item.CM_Project_Code,
                CM_Project_Type: item.CM_Project_Type,
                Project_Leader_Name: item.Project_Leader_Name,
                CM_Project_Name: item.CM_Project_Name,
                CM_Project_Location: item.CM_Project_Location,
                CM_Customer_Name: item.CM_Customer_Name,
                CM_Status: item.CM_Status,
                CM_Planned_Start_Date: item.CM_Planned_Start_Date,
                CM_Planned_End_Date: item.CM_Planned_End_Date,
                CM_Created_At: item.CM_Created_At,
                latest_task_date: null,
                milestones: {}
              };
            }

            // Track latest task or assignment date for sorting
            const taskDate = item.CM_Assign_Date || item.task_created_at || item.CM_Planned_Start_Date;
            if (taskDate) {
              if (!acc[projectId].latest_task_date || new Date(taskDate) > new Date(acc[projectId].latest_task_date)) {
                acc[projectId].latest_task_date = taskDate;
              }
            }

            // If there's a milestone or a task in this row
            if (item.CM_Milestone_ID || item.CM_Task_ID) {
              const milestoneId = item.CM_Milestone_ID || `general_${projectId}`;
              const milestoneName = item.CM_Milestone_Name || 'General Tasks';

              // Initialize milestone if it doesn't exist
              if (!acc[projectId].milestones[milestoneId]) {
                acc[projectId].milestones[milestoneId] = {
                  CM_Milestone_ID: item.CM_Milestone_ID || null,
                  CM_Milestone_Name: milestoneName,
                  milestone_description: item.milestone_description || '',
                  milestone_status: item.milestone_status || 'In Progress',
                  milestone_start_date: item.milestone_start_date,
                  milestone_end_date: item.milestone_end_date,
                  milestone_weightage: item.milestone_weightage || 0,
                  tasks: []
                };
              }

              // Add the task to the milestone if it exists
              if (item.CM_Task_ID) {
                // Prevent duplicate tasks by checking if it already exists
                const existingTaskIndex = acc[projectId].milestones[milestoneId].tasks.findIndex(t => t.CM_Task_ID === item.CM_Task_ID);
                
                if (existingTaskIndex === -1) {
                  // Check if task_status exists, if not fall back to active_status
                  const taskStatus = item.task_status || (item.task_active_status === 'Active' ? 'Pending' : 'Inactive');

                  acc[projectId].milestones[milestoneId].tasks.push({
                    CM_Task_ID: item.CM_Task_ID,
                    CM_Task_Name: item.CM_Task_Name,
                    CM_Engineer_ID: item.CM_Engineer_ID,
                    CM_Assign_Date: item.CM_Assign_Date,
                    CM_Due_Date: item.CM_Due_Date,
                    task_status: taskStatus
                  });
                }
              }
            }

            return acc;
          }, {});

          // Convert to array and convert milestone objects to arrays
          const projectsArray = Object.values(projectsWithMilestones).map(project => {
            project.milestones = Object.values(project.milestones);
            return project;
          });

          setProjects(projectsArray);
          setFilteredProjects(projectsArray);

          // Extract unique project types
          const types = [...new Set(projectsArray.map(p => p.CM_Project_Type).filter(Boolean))];
          setProjectTypes(types);
        } catch (err) {
          console.error('Error loading projects:', err);
        } finally {
          setLoading(false);
        }
      }
      fetchProjects();
    }
  }, [user]);

  // Apply filters, search, and sort
  useEffect(() => {
    let filtered = [...projects];

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(project =>
        project.CM_Project_Name?.toLowerCase().includes(term) ||
        project.CM_Project_Code?.toLowerCase().includes(term) ||
        project.CM_Customer_Name?.toLowerCase().includes(term)
      );
    }

    // Apply project type filter
    if (projectTypeFilter !== 'all') {
      filtered = filtered.filter(project => project.CM_Project_Type === projectTypeFilter);
    }

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(project => project.CM_Status === statusFilter);
    }

    // Sort projects:
    // 1. Projects with pending/active tasks ALWAYS come first
    // 2. Sort by most recently assigned task / project date so new assignments appear right at the TOP!
    filtered.sort((a, b) => {
      const getPendingCount = (project) => {
        if (!project.milestones || project.milestones.length === 0) return 0;
        let pendingCount = 0;
        project.milestones.forEach(milestone => {
          if (milestone.tasks) {
            milestone.tasks.forEach(task => {
              if (task.task_status !== 'Completed') {
                pendingCount++;
              }
            });
          }
        });
        return pendingCount;
      };

      const pendingA = getPendingCount(a);
      const pendingB = getPendingCount(b);

      const hasPendingA = pendingA > 0;
      const hasPendingB = pendingB > 0;

      // Projects with pending tasks ALWAYS come first
      if (hasPendingA && !hasPendingB) return -1;
      if (!hasPendingA && hasPendingB) return 1;

      // When both have pending tasks OR both are completed/idle:
      // Sort by latest task assignment / creation date descending (newest first!)
      const timeA = new Date(a.latest_task_date || a.CM_Created_At || a.CM_Planned_Start_Date || 0).getTime();
      const timeB = new Date(b.latest_task_date || b.CM_Created_At || b.CM_Planned_Start_Date || 0).getTime();
      if (timeA !== timeB) {
        return timeB - timeA;
      }

      // If dates match, sort by lower completion progress first
      const statsA = getTaskStats(a);
      const statsB = getTaskStats(b);
      const progA = statsA.total > 0 ? (statsA.completed / statsA.total) : 0;
      const progB = statsB.total > 0 ? (statsB.completed / statsB.total) : 0;

      if (progA !== progB) {
        return progA - progB;
      }

      // Tertiary sort alphabetically by project name
      return (a.CM_Project_Name || '').localeCompare(b.CM_Project_Name || '');
    });

    setFilteredProjects(filtered);
  }, [searchTerm, projectTypeFilter, statusFilter, projects]);

  const toggleProjectExpansion = (projectId) => {
    setExpandedProject(expandedProject === projectId ? null : projectId);
  };

  const handleUpdateTasks = (project) => {
    router.push(
      `/engineer/taskupdate?projectId=${project.CM_Project_ID}&projectName=${encodeURIComponent(project.CM_Project_Name)}`
    );
  };

  const isOverdue = (dueDate, status) => {
    // If task is already completed, it's not overdue
    if (status === 'Completed') return false;

    if (!dueDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    return due < today;
  };

  const getTaskStatusBadge = (status) => {
    const statusConfig = {
      'Active': 'bg-green-100 text-green-800 border border-green-200',
      'Inactive': 'bg-gray-100 text-gray-500 border border-gray-200',
      'Completed': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      'On Hold': 'bg-yellow-100 text-yellow-800 border border-yellow-200',
      'In Progress': 'bg-blue-100 text-blue-800 border border-blue-200',
      'Pending': 'bg-gray-100 text-gray-800 border border-gray-200',
      'Overdue': 'bg-red-100 text-red-800 border border-red-200',
      'Not Started': 'bg-gray-100 text-gray-800 border border-gray-200'
    };

    // If status is null/undefined, default to 'Pending'
    if (!status) return statusConfig['Pending'];

    return statusConfig[status] || 'bg-gray-100 text-gray-800 border border-gray-200';
  };

  // Get color for project type
  const getProjectTypeColor = (projectType) => {
    const colorMap = {
      'Construction': 'bg-purple-100 text-purple-800 border-purple-200',
      'Maintenance': 'bg-orange-100 text-orange-800 border-orange-200',
      'Installation': 'bg-blue-100 text-blue-800 border-blue-200',
      'Renovation': 'bg-pink-100 text-pink-800 border-pink-200',
      'Inspection': 'bg-indigo-100 text-indigo-800 border-indigo-200',
      'Repair': 'bg-red-100 text-red-800 border-red-200',
      'Development': 'bg-green-100 text-green-800 border-green-200',
      'Research': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'Web Development': 'bg-cyan-100 text-cyan-800 border-cyan-200',
      'Mobile Application': 'bg-teal-100 text-teal-800 border-teal-200',
      'Others': 'bg-gray-100 text-gray-800 border-gray-200'
    };

    return colorMap[projectType] || 'bg-blue-200 text-gray-700 border-blue-500';
  };

  const getTaskStats = (project) => {
    if (!project.milestones || project.milestones.length === 0) {
      return { total: 0, completed: 0, inProgress: 0, pending: 0, overdue: 0 };
    }

    // Flatten all tasks from all milestones
    const allTasks = project.milestones.reduce((tasks, milestone) => {
      return tasks.concat(milestone.tasks || []);
    }, []);

    return {
      total: allTasks.length,
      completed: allTasks.filter(task => task.task_status === 'Completed').length,
      inProgress: allTasks.filter(task => task.task_status === 'In Progress').length,
      pending: allTasks.filter(task => task.task_status !== 'Completed').length,
      overdue: allTasks.filter(task =>
        task.task_status !== 'Completed' && isOverdue(task.CM_Due_Date, task.task_status)
      ).length
    };
  };

  const clearFilters = () => {
    setSearchTerm('');
    setProjectTypeFilter('all');
    setStatusFilter('all');
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-4">
        <div className="bg-white border border-red-200 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-lg">
          <div className="flex justify-center mb-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-red-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 sm:w-10 sm:h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path>
              </svg>
            </div>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-3 text-center">Access Required</h2>
          <p className="text-gray-600 text-center mb-6 text-sm sm:text-base">Please log in to view your allocated projects.</p>
          <button
            onClick={() => router.push('/login')}
            className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-lg text-sm sm:text-base"
          >
            Login
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-screen">
        <Navbar />
        <div className="flex-1 overflow-y-auto">
          <LoadingState message="Loading Projects..." />
        </div>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <div className="flex h-screen">
        <Navbar />
        <div className="flex-1 p-3 sm:p-4 md:p-6">
          <div className="max-w-7xl mx-auto">
            <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6 mb-4 sm:mb-6">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800 mb-2">My Allocated Projects & Tasks</h1>
            </div>

            <div className="flex items-center justify-center min-h-[50vh]">
              <div className="bg-white rounded-2xl shadow-lg p-6 sm:p-8 max-w-md w-full text-center">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
                  <svg className="w-8 h-8 sm:w-10 sm:h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                  </svg>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-gray-700 mb-2 sm:mb-3">No Projects Assigned</h2>
                <p className="text-gray-500 mb-4 sm:mb-6 text-sm sm:text-base">You currently don't have any projects allocated. Check back later or contact your manager.</p>
                <button
                  onClick={() => window.location.reload()}
                  className="px-4 sm:px-6 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors duration-200 text-sm sm:text-base"
                >
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen ">
      {/* Navbar */}
      <Navbar />

      {/* Main Content */}
      <div className="flex-1 p-3 sm:p-4 md:p-6 overflow-y-auto">
        <div className="max-w-7xl mx-auto w-full 2xl:max-w-[1800px]">
          {/* Toolbar (Header & Filters) - Excel Style */}
          <div className="mb-3 flex flex-col md:flex-row items-center justify-between gap-3 bg-white">
            {/* Left: Title & Stats */}
            <div className="flex items-center gap-4 border-r border-slate-300 pr-4">
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight whitespace-nowrap">
                Projects
              </h1>
              <div className="flex items-center gap-3 text-sm">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-slate-700">Total:</span>
                  <span className="text-blue-600">{projects.length}</span>
                </div>
              </div>
            </div>

            {/* Right: Filters */}
            <div className="flex flex-1 items-center gap-2 w-full justify-end">
                            {/* Franchise Tasks Button */}
              <button
                type="button"
                onClick={() => setShowFranchiseModal(true)}
                className="inline-flex items-center gap-2 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-sm font-semibold text-xs shadow-xs transition-all whitespace-nowrap cursor-pointer hover:shadow-sm"
                title="View your assigned Franchise Tasks"
              >
                <Building2 className="w-4 h-4 text-amber-600" />
                <span>Franchise Tasks</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  pendingFranchiseCount > 0 ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-700'
                }`}>
                  {pendingFranchiseCount}
                </span>
              </button>

{/* Search Input */}
              <div className="relative max-w-xs w-full">
                <div className="absolute inset-y-0 left-0 flex items-center pl-2 pointer-events-none">
                  <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search projects..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-7 pr-2 py-2 text-sm border border-slate-300 text-gray-700 rounded-sm focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-slate-50"
                />
              </div>

              {/* Project Type Filter */}
              <select
                value={projectTypeFilter}
                onChange={(e) => setProjectTypeFilter(e.target.value)}
                className="px-2 py-2 text-sm border text-gray-700 border-slate-300 rounded-sm focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-slate-50 min-w-[120px]"
              >
                <option value="all">All Types</option>
                <option value="Web Development">Web Development</option>
                <option value="Mobile Application">Mobile Application</option>
                <option value="Web Application">Web Application</option>
                <option value="Others">Others</option>
                {projectTypes
                  .filter(type => !['Web Development', 'Mobile Application','Web Application', 'Others'].includes(type))
                  .map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))
                }
              </select>

              {/* Clear Filters Button */}
              <button
                onClick={clearFilters}
                className="px-2 py-2 text-sm border text-gray-700 border-slate-300 rounded-sm hover:bg-blue-500 hover:text-white transition-colors flex items-center gap-1 text-xs font-medium"
                title="Clear Filters"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Clear
              </button>
            </div>
          </div>

          {/* Desktop View (Table) */}
          <div className="hidden md:block bg-white shadow-sm border border-slate-300 overflow-hidden animate-slide-in">
            {/* Table Container */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-white border-b border-slate-200 text-[#A64D20] text-xs font-bold uppercase tracking-wider">
                    <th className="px-3 py-2 text-left font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Project Name</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Code</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Type</th>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Status</th>
                    <th className="px-3 py-2 text-center font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Tasks</th>
                    <th className="px-3 py-2 text-center font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Progress</th>
                    <th className="px-3 py-2 text-center font-semibold text-slate-700 border border-slate-300 whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-8 text-center border border-slate-300">
                        <svg className="w-10 h-10 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <h3 className="text-sm font-semibold text-slate-700 mb-1">No projects found</h3>
                        <p className="text-slate-500 text-xs mb-3">Try adjusting your search or filters</p>
                        <button
                          onClick={clearFilters}
                          className="px-3 py-1 bg-blue-600 text-white font-medium rounded hover:bg-blue-700 transition-colors text-xs"
                        >
                          Clear Filters
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((project) => {
                      const taskStats = getTaskStats(project);
                      const progressPercentage = taskStats.total > 0 
                        ? Math.round((taskStats.completed / taskStats.total) * 100) 
                        : 0;

                      return (
                        <tr 
                          key={project.CM_Project_ID}
                          className="hover:bg-blue-50 transition-colors duration-150 odd:bg-white even:bg-slate-50"
                        >
                          {/* Project Name */}
                          <td className="px-3 py-2 border border-slate-300 min-w-[200px]">
                            <div className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-gray-900 truncate">{project.CM_Project_Name || '-'}</p>
                                <p className="text-xs text-gray-500">{project.Project_Leader_Name || '-'}</p>
                              </div>
                            </div>
                          </td>

                          {/* Code */}
                          <td className="px-3 py-2 border border-slate-300 whitespace-nowrap">
                            <span className="text-xs font-medium text-gray-700">{project.CM_Project_Code || '-'}</span>
                          </td>

                          {/* Type */}
                          <td className="px-3 py-2 border border-slate-300 whitespace-nowrap">
                            {project.CM_Project_Type && (
                              <span className={`inline-flex px-1.5 py-0.5 text-[11px] font-semibold rounded border ${getProjectTypeColor(project.CM_Project_Type)}`}>
                                {project.CM_Project_Type}
                              </span>
                            )}
                          </td>

                          

                          {/* Status */}
                          <td className="px-3 py-2 border border-slate-300 whitespace-nowrap">
                            <span className={`inline-flex px-1.5 py-0.5 text-[11px] font-semibold rounded ${getTaskStatusBadge(project.CM_Status)}`}>
                              {project.CM_Status || 'Unknown'}
                            </span>
                          </td>

                          {/* Tasks */}
                          <td className="px-3 py-2 border border-slate-300 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2">
                              <div className="text-xs font-bold text-gray-900" title="Total Tasks">{taskStats.total}</div>
                              <div className="flex items-center gap-0.5 text-[11px]" title="Completed Tasks">
                                <span className="inline-flex items-center justify-center w-4 h-4 bg-emerald-100 text-emerald-700 rounded-full font-semibold">✓</span>
                                <span className="text-emerald-700 font-medium">{taskStats.completed}</span>
                              </div>
                              <div className="flex items-center gap-0.5 text-[11px]" title="Pending Tasks">
                                <span className="inline-flex items-center justify-center w-4 h-4 bg-amber-100 text-amber-700 rounded-full font-semibold text-[9px]">⏳</span>
                                <span className="text-amber-700 font-medium">{taskStats.pending}</span>
                              </div>
                            </div>
                          </td>

                          {/* Progress Bar */}
                          <td className="px-3 py-2 border border-slate-300 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-300"
                                  style={{ width: `${progressPercentage}%` }}
                                ></div>
                              </div>
                              <span className="text-xs font-semibold text-gray-700 w-8">{progressPercentage}%</span>
                            </div>
                          </td>

                          {/* Action */}
                          <td className="px-3 py-2 border border-slate-300 text-center whitespace-nowrap">
                            <button
                              onClick={() => handleUpdateTasks(project)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold rounded shadow-sm hover:shadow-md transition-all duration-150"
                              title="View Project Tasks"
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
            </div>
          </div>

          {/* Mobile Grid View (Shown on screens smaller than md) */}
          <div className="md:hidden grid grid-cols-1 sm:grid-cols-2 gap-4 animate-slide-in">
            {filteredProjects.length === 0 ? (
              <div className="col-span-full bg-white border border-slate-200 rounded-xl p-8 text-center">
                <svg className="w-10 h-10 text-slate-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-sm font-semibold text-slate-700 mb-1">No projects found</h3>
                <p className="text-slate-500 text-xs mb-3">Try adjusting your search or filters</p>
                <button
                  onClick={clearFilters}
                  className="px-3 py-1 bg-blue-600 text-white font-medium rounded hover:bg-blue-700 transition-colors text-xs"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              filteredProjects.map((project) => {
                const taskStats = getTaskStats(project);
                const progressPercentage = taskStats.total > 0 
                  ? Math.round((taskStats.completed / taskStats.total) * 100) 
                  : 0;

                return (
                  <div
                    key={project.CM_Project_ID}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow space-y-3"
                  >
                    {/* Top Bar: Name, Leader, and Status */}
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-slate-900 truncate">
                          {project.CM_Project_Name || '-'}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium">
                          Leader: {project.Project_Leader_Name || '-'}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold shrink-0 ${getTaskStatusBadge(project.CM_Status)}`}>
                        {project.CM_Status || 'Unknown'}
                      </span>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Code</span>
                        <span className="font-semibold text-slate-700">{project.CM_Project_Code || '-'}</span>
                      </div>

                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Type</span>
                        {project.CM_Project_Type ? (
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold border ${getProjectTypeColor(project.CM_Project_Type)}`}>
                            {project.CM_Project_Type}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </div>

                      
                    </div>

                    {/* Task Stats & Progress */}
                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-600">Tasks Breakdown:</span>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-700 font-bold" title="Total">Total: {taskStats.total}</span>
                          <span className="text-emerald-700 font-bold" title="Completed">✓ {taskStats.completed}</span>
                          <span className="text-amber-700 font-bold" title="Pending">⏳ {taskStats.pending}</span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-blue-600 rounded-full transition-all duration-300"
                            style={{ width: `${progressPercentage}%` }}
                          ></div>
                        </div>
                        <span className="text-xs font-bold text-slate-700 w-9 text-right">{progressPercentage}%</span>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="pt-1">
                      <button
                        onClick={() => handleUpdateTasks(project)}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1.5"
                      >
                        View
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>


        </div>
      </div>

      {/* Franchise Tasks Modal for User */}
      <UserFranchiseModal
        isOpen={showFranchiseModal}
        onClose={() => setShowFranchiseModal(false)}
        tasks={franchiseTasks}
        onRefresh={fetchFranchiseTasks}
        loading={loadingFranchise}
      />

      {/* Slide-in Animation */}
      <style jsx global>{`
        @keyframes slideInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-slide-in {
          animation: slideInUp 0.4s ease-out forwards;
          opacity: 0;
        }

        /* Extra large screens (4K and above) */
        @media (min-width: 2560px) {
          .container\? {
            max-width: 2400px !important;
          }
        }
      `}</style>
    </div>
  );
}
