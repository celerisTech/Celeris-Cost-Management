'use client';

import { Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import axios from 'axios';
import Navbar from "@/app/components/Navbar";
import SummaryCards from './components/SummaryCards';
import TabNavigation from './components/TabNavigation';
import ProjectsTab from './components/ProjectsTab';
import ProjectChargesTab from './components/ProjectChargesTab';
import NewProjectTab from './components/NewProjectTab';
import ProjectViewTab from './components/ProjectViewTab/ProjectViewTab';
import ProjectPayments from './components/ProjectPayments';
import { useAuthStore } from '@/app/store/useAuthScreenStore';
import GlobalNewTaskModal from './components/GlobalNewTaskModal';
import LoadingState from '@/app/components/LoadingState';

function ProjectPageContent() {
  const { user: authUser } = useAuthStore();
  const searchParams = useSearchParams();
  const projectIdParam = searchParams.get('projectId') || searchParams.get('id');
  const lastLoadedIdRef = useRef(null);

  const [projects, setProjects] = useState([]);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);

  // Updated form state with correct field names
  const [form, setForm] = useState({
    CM_Project_ID: '',
    CM_Project_Code: '',
    CM_Company_ID: '',
    CM_Project_Name: '',
    CM_Project_Type: 'Web Development',
    CM_Description: '',
    CM_Project_Location: '',
    CM_Project_Customer: '',
    CM_Project_Customer_Phone: '',
    CM_Alternative_Phone: '',
    CM_Customer_Address: '',
    CM_Estimated_Cost: '',
    CM_Actual_Cost: '',
    CM_Status: '',
    CM_Project_Status: '',
    CM_Planned_Start_Date: '',
    CM_Plenned_End_Date: '',
    CM_Actual_Start_Date: '',
    CM_Actual_End_Date: '',
    CM_Payment_Terms: '',
    CM_Project_Leader_ID: '',
    CM_Created_By: '',
    CM_Uploaded_By: '',
    CM_Longitude: null,
    CM_Radius_Meters: 150,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('projects');
  const [selectedProject, setSelectedProject] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showExpenseTracker, setShowExpenseTracker] = useState(false);

  const fetchProjects = async () => {
    setIsLoading(true);
    setError(null);
    try {
      console.log('Starting project fetch request...');

      const res = await fetch('/api/projects', {
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) {
        let errorMessage = `Failed to fetch projects. Status: ${res.status} ${res.statusText}`;
        try {
          const errorData = await res.json();
          if (errorData && errorData.error) {
            errorMessage = `${errorMessage}. Details: ${errorData.error}`;
          }
        } catch (parseError) {
          console.error('Could not parse error response:', parseError);
        }

        throw new Error(errorMessage);
      }

      const data = await res.json();

      if (Array.isArray(data) && data.length === 0) {
        console.warn('API returned an empty array of projects');
      }

      if (!Array.isArray(data)) {
        console.warn('API did not return an array. Received:', typeof data, data);
      }

      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Project fetch error details:', {
        name: err.name,
        message: err.message,
        stack: err.stack
      });

      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        setError('Network error: Could not connect to the API. Please check your connection.');
      } else {
        setError(err.message || 'An unknown error occurred while fetching projects');
      }

      setProjects([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  // Listen to projectIdParam from URL and auto-open ProjectViewTab
  useEffect(() => {
    if (!projectIdParam) {
      lastLoadedIdRef.current = null;
      return;
    }

    if (lastLoadedIdRef.current === projectIdParam && selectedProject) {
      return;
    }

    // Try finding in current projects array
    if (projects && projects.length > 0) {
      const matched = projects.find(
        (p) =>
          String(p.CM_Project_ID) === String(projectIdParam) ||
          String(p.CM_Project_Code) === String(projectIdParam) ||
          String(p.CM_Project_Name).toLowerCase() === String(projectIdParam).toLowerCase()
      );
      if (matched) {
        setSelectedProject(matched);
        setActiveTab('view');
        lastLoadedIdRef.current = projectIdParam;
        return;
      }
    }

    // Fetch directly from API
    let isCancelled = false;
    const fetchSingleProject = async () => {
      try {
        const res = await fetch(`/api/projects?projectId=${encodeURIComponent(projectIdParam)}`, {
          cache: 'no-store'
        });
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && data && (data.CM_Project_ID || data.CM_Project_Name)) {
            setSelectedProject(data);
            setActiveTab('view');
            lastLoadedIdRef.current = projectIdParam;
          }
        }
      } catch (err) {
        console.error('Error fetching project by query param:', err);
      }
    };

    fetchSingleProject();

    return () => {
      isCancelled = true;
    };
  }, [projectIdParam, projects, selectedProject]);

  // Enhanced summary data calculation with proper field names
  const summaryData = useMemo(() => {
    if (!projects || projects.length === 0) {
      return {
        totalProjects: 0,
        activeProjects: 0,
        completedProjects: 0,
        inProgressProjects: 0,
        plannedProjects: 0,
        onHoldProjects: 0,
        cancelledProjects: 0,
        totalBudget: 0,
        totalActualCost: 0,
        budgetVariance: 0
      };
    }

    const totalProjects = projects.length;

    // Count by CM_Status
    const activeProjects = projects.filter(p =>
      p.CM_Status === 'Active' || p.CM_Status === 'active'
    ).length;

    // Count by CM_Project_Status
    const completedProjects = projects.filter(p =>
      p.CM_Project_Status === 'Completed' || p.CM_Status === 'Completed'
    ).length;

    const inProgressProjects = projects.filter(p =>
      p.CM_Project_Status === 'In Progress'
    ).length;

    const plannedProjects = projects.filter(p =>
      p.CM_Project_Status === 'Planning'
    ).length;

    const onHoldProjects = projects.filter(p =>
      p.CM_Project_Status === 'On Hold'
    ).length;

    const cancelledProjects = projects.filter(p =>
      p.CM_Project_Status === 'Cancelled'
    ).length;

    // Calculate budget metrics
    const totalBudget = projects.reduce((sum, project) => {
      return sum + (parseFloat(project.CM_Estimated_Cost) || 0);
    }, 0);

    const totalActualCost = projects.reduce((sum, project) => {
      return sum + (parseFloat(project.CM_Actual_Cost) || 0);
    }, 0);

    const budgetVariance = totalActualCost - totalBudget;

    return {
      totalProjects,
      activeProjects,
      completedProjects,
      inProgressProjects,
      plannedProjects,
      onHoldProjects,
      cancelledProjects,
      totalBudget,
      totalActualCost,
      budgetVariance
    };
  }, [projects]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({
      CM_Project_ID: '',
      CM_Project_Code: '',
      CM_Company_ID: '',
      CM_Project_Name: '',
      CM_Project_Type: 'Web Development',
      CM_Description: '',
      CM_Project_Location: '',
      CM_Project_Customer: '',
      CM_Project_Customer_Phone: '',
      CM_Alternative_Phone: '',
      CM_Customer_Address: '',
      CM_Estimated_Cost: '',
      CM_Actual_Cost: '',
      CM_Status: '',
      CM_Project_Status: '',
      CM_Planned_Start_Date: '',
      CM_Plenned_End_Date: '',
      CM_Actual_Start_Date: '',
      CM_Actual_End_Date: '',
      CM_Payment_Terms: '',
      CM_Project_Leader_ID: '',
      CM_Created_By: '',
      CM_Uploaded_By: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Validate required fields
    if (!form.CM_Project_Name || !form.CM_Company_ID || !form.CM_Project_Leader_ID) {
      setError('Project Name, Company ID, and Project Leader ID are required.');
      return;
    }

    try {
      if (isEditMode) {
        const response = await axios.post('/api/projects?_method=PUT', form);
        console.log('Update response:', response.data);
      } else {
        const response = await axios.post('/api/projects', form);
        console.log('Create response:', response.data);
      }

      resetForm();
      fetchProjects();
      setIsEditMode(false);
      handleTabChange('projects');

    } catch (err) {
      console.error('Submit error:', err);
      const errorMessage = err?.response?.data?.error ||
        err?.response?.data?.details ||
        err.message ||
        'An error occurred';
      setError(errorMessage);
      alert(errorMessage);
    }
  };

  const handleEdit = (project) => {
    console.log('Editing project:', project);

    const formatDateForInput = (dateString) => {
      if (!dateString) return '';
      try {
        return dateString.split('T')[0];
      } catch {
        return '';
      }
    };

    setForm({
      CM_Project_ID: project.CM_Project_ID || '',
      CM_Project_Code: project.CM_Project_Code || '',
      CM_Company_ID: project.CM_Company_ID || '',
      CM_Project_Name: project.CM_Project_Name || '',
      CM_Project_Type: project.CM_Project_Type || 'Web Development',
      CM_Description: project.CM_Description || '',
      CM_Project_Location: project.CM_Project_Location || '',
      CM_Project_Customer: project.CM_Project_Customer || '',
      CM_Project_Customer_Phone: project.CM_Project_Customer_Phone || '',
      CM_Alternative_Phone: project.CM_Alternative_Phone || '',
      CM_Latitude: project.CM_Latitude || null,
      CM_Longitude: project.CM_Longitude || null,
      CM_Radius_Meters: project.CM_Radius_Meters || 200,
      CM_Customer_Address: project.CM_Customer_Address || '',
      CM_Estimated_Cost: project.CM_Estimated_Cost || '',
      CM_Actual_Cost: project.CM_Actual_Cost || '',
      CM_Status: project.CM_Status || '',
      CM_Project_Status: project.CM_Project_Status || '',
      CM_Planned_Start_Date: formatDateForInput(project.CM_Planned_Start_Date),
      CM_Plenned_End_Date: formatDateForInput(project.CM_Plenned_End_Date),
      CM_Actual_Start_Date: formatDateForInput(project.CM_Actual_Start_Date),
      CM_Actual_End_Date: formatDateForInput(project.CM_Actual_End_Date),
      CM_Payment_Terms: project.CM_Payment_Terms || '',
      CM_Project_Leader_ID: project.CM_Project_Leader_ID || '',
      CM_Created_By: project.CM_Created_By || '',
      CM_Uploaded_By: project.CM_Uploaded_By || ''
    });

    // Update selectedProject to reflect changes instantly in the view
    setSelectedProject(project);
    // Refresh the project list to update summary cards and other tabs
    fetchProjects();

    setIsEditMode(true);
    setActiveTab('view');
    window.scrollTo(0, 0);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab !== 'view' && tab !== 'payments' && tab !== 'services') {
      setSelectedProject(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/projects');
      }
      fetchProjects();
    }
  };

  const handleView = (project) => {
    setSelectedProject(project);
    setActiveTab('view');
    if (typeof window !== 'undefined' && project?.CM_Project_ID) {
      window.history.replaceState(null, '', `/projects?projectId=${encodeURIComponent(project.CM_Project_ID)}`);
    }
  };

  // ✅ Updated handlePayment function
  const handlePayment = (project) => {
    setSelectedProject(project);
    setActiveTab('payments');
  };

  // ✅ Updated handleServices function
  const handleServices = (project) => {
    setSelectedProject(project);
    setActiveTab('services');
  };

  // ✅ Expense tracker handler
  const handleExpenseTracker = (project) => {
    const url = `/expense-tracker?projectId=${encodeURIComponent(project.CM_Project_ID)}&projectName=${encodeURIComponent(project.CM_Project_Name)}&projectCode=${encodeURIComponent(project.CM_Project_Code || '')}&mode=project-specific`;
    window.location.href = url;
  };

  const handleCancel = () => {
    resetForm();
    setIsEditMode(false);
    setSelectedProject(null);
    handleTabChange('projects');
    fetchProjects();
  };

  return (
    <div className="flex h-screen">
      <Navbar />
      <div className="min-h-screen flex-1 overflow-y-auto p-2">
        <div className="mx-auto px-4 sm:px-4 lg:px-4 py-4">
          <div className="mb-3">
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Project Management</h1>
          </div>
          <SummaryCards data={summaryData} />

          <TabNavigation
            activeTab={activeTab}
            setActiveTab={handleTabChange}
            selectedProject={selectedProject}
            isEditMode={isEditMode}
            setSelectedProject={setSelectedProject}
            onNewTaskClick={() => setIsNewTaskModalOpen(true)}
            projects={projects}
          />

          {/* Tab Content */}
          <div className="mt-8">
            {activeTab === 'projects' && (
              <ProjectsTab
                projects={projects}
                isLoading={isLoading}
                error={error}
                handleView={handleView}
                handleEdit={handleEdit}
                handlePayment={handlePayment}
                handleServices={handleServices}
                handleExpenseTracker={handleExpenseTracker}
                status={projects.CM_Status}
                onDeleteSuccess={fetchProjects}
              />
            )}

            {activeTab === 'new' && (
              <NewProjectTab
                form={form}
                setForm={setForm}
                handleChange={handleChange}
                handleSubmit={handleSubmit}
                handleCancel={handleCancel}
                isEditMode={isEditMode}
                error={error}
                initialProjectId={form.CM_Project_ID || null}
                refreshProjects={fetchProjects}
              />
            )}

            {activeTab === 'view' && selectedProject && (
              <ProjectViewTab
                selectedProject={selectedProject}
                handleEdit={handleEdit}
                setActiveTab={handleTabChange}
                authUser={authUser}
              />
            )}

            {activeTab === 'view' && !selectedProject && (
              <div className="flex flex-col items-center justify-center p-16 bg-white rounded-xl shadow-sm border border-gray-100">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
                <p className="text-sm font-medium text-gray-600">Loading project details...</p>
              </div>
            )}

            {/* ✅ Add ProjectPayments tab */}
            {activeTab === 'payments' && selectedProject && (
              <ProjectPayments
                project={selectedProject}
                onBack={() => handleTabChange('projects')}
              />
            )}

            {/* ✅ Add ProjectChargesTab tab */}
            {activeTab === 'services' && selectedProject && (
              <ProjectChargesTab
                project={selectedProject}
                onBack={() => handleTabChange('projects')}
              />
            )}
          </div>

          <GlobalNewTaskModal
            isOpen={isNewTaskModalOpen}
            onClose={() => setIsNewTaskModalOpen(false)}
            projects={projects}
            authUser={authUser}
            onTaskCreated={fetchProjects}
          />
        </div>
      </div>
    </div>
  );
}

export default function ProjectPage() {
  return (
    <Suspense fallback={<LoadingState message="Loading projects..." />}>
      <ProjectPageContent />
    </Suspense>
  );
}
