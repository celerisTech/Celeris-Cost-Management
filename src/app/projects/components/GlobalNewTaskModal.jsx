import React, { useState, useEffect } from 'react';
import { X, Users, UserCheck } from 'lucide-react';

export default function GlobalNewTaskModal({ isOpen, onClose, projects, onTaskCreated, authUser }) {
  const [newTask, setNewTask] = useState({
    CM_Project_ID: '',
    CM_Milestone_ID: '',
    CM_Task_Type: 'Development',
    CM_Task_Name: '',
    CM_Engineer_ID: '',
    CM_Assign_Date: '',
    CM_Working_Date: '',
    CM_Due_Date: '',
    CM_Is_Active: 'Active',
    CM_Image_URL: ''
  });

  const [roles, setRoles] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [engineers, setEngineers] = useState([]);
  const [milestones, setMilestones] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [loadingEngineers, setLoadingEngineers] = useState(false);
  const [loadingMilestones, setLoadingMilestones] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  const [projectSearchTerm, setProjectSearchTerm] = useState('');
  const [isProjectDropdownOpen, setIsProjectDropdownOpen] = useState(false);

  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [isMemberDropdownOpen, setIsMemberDropdownOpen] = useState(false);
  const memberDropdownRef = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (memberDropdownRef.current && !memberDropdownRef.current.contains(e.target)) {
        setIsMemberDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredProjects = projects.filter(p => 
    p.CM_Project_Name?.toLowerCase().includes(projectSearchTerm.toLowerCase())
  );

  useEffect(() => {
    if (isOpen) {
      fetchRoles();
      fetchEngineers();
      setSelectedTeam('');
      setError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (newTask.CM_Project_ID) {
      fetchMilestones(newTask.CM_Project_ID);
    } else {
      setMilestones([]);
      setNewTask(prev => ({ ...prev, CM_Milestone_ID: '' }));
    }
  }, [newTask.CM_Project_ID]);

  const fetchRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await fetch('/api/roles');
      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.roles)) {
          setRoles(data.roles);
        }
      }
    } catch (err) {
      console.error('Error fetching roles:', err);
    } finally {
      setLoadingRoles(false);
    }
  };

  const fetchEngineers = async () => {
    setLoadingEngineers(true);
    try {
      const response = await fetch('/api/projects?type=engineers');
      if (response.ok) {
        const data = await response.json();
        setEngineers(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching engineers:', err);
    } finally {
      setLoadingEngineers(false);
    }
  };

  const fetchMilestones = async (projectId) => {
    setLoadingMilestones(true);
    try {
      const response = await fetch(`/api/milestones?projectId=${projectId}`);
      if (response.ok) {
        const data = await response.json();
        setMilestones(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching milestones:', err);
    } finally {
      setLoadingMilestones(false);
    }
  };

  const handleTeamChange = (e) => {
    const roleId = e.target.value;
    setSelectedTeam(roleId);
    setNewTask(prev => ({ ...prev, CM_Engineer_ID: '' }));
  };

  const teamMembers = engineers.filter(e => {
    if (!selectedTeam) return false;
    return String(e.CM_Role_ID) === String(selectedTeam);
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "CM_Milestone_ID" && value) {
      const selectedMilestone = milestones.find(m => m.CM_Milestone_ID === value);
      
      const toDateInputValue = (val) => {
          if (!val) return '';
          try {
              const date = new Date(val);
              if (isNaN(date.getTime())) return '';
              const year = date.getFullYear();
              const month = String(date.getMonth() + 1).padStart(2, '0');
              const day = String(date.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
          } catch {
              return '';
          }
      };

      if (selectedMilestone) {
        setNewTask(prev => ({
          ...prev,
          [name]: value,
          CM_Assign_Date: selectedMilestone.CM_Planned_Start_Date ? toDateInputValue(selectedMilestone.CM_Planned_Start_Date) : prev.CM_Assign_Date,
          CM_Working_Date: selectedMilestone.CM_Planned_Start_Date ? toDateInputValue(selectedMilestone.CM_Planned_Start_Date) : prev.CM_Working_Date,
          CM_Due_Date: selectedMilestone.CM_Planned_End_Date ? toDateInputValue(selectedMilestone.CM_Planned_End_Date) : prev.CM_Due_Date
        }));
        return;
      }
    }

    if (name === 'CM_Assign_Date') {
      setNewTask(prev => ({
        ...prev,
        CM_Assign_Date: value,
        CM_Working_Date: prev.CM_Working_Date ? prev.CM_Working_Date : value,
        CM_Due_Date: prev.CM_Due_Date && prev.CM_Due_Date < value ? value : prev.CM_Due_Date
      }));
      return;
    }

    setNewTask(prev => ({ ...prev, [name]: value }));
  };

  const calculateDelayDays = (dueDate, workingDate) => {
    if (!dueDate || !workingDate) return 0;
    const due = new Date(dueDate);
    const work = new Date(workingDate);
    due.setHours(0, 0, 0, 0);
    work.setHours(0, 0, 0, 0);
    if (work > due) {
      const timeDiff = work.getTime() - due.getTime();
      return Math.max(0, Math.floor(timeDiff / (1000 * 3600 * 24)));
    }
    return 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!newTask.CM_Project_ID || !newTask.CM_Task_Name || !newTask.CM_Assign_Date || !newTask.CM_Working_Date || !newTask.CM_Due_Date || !newTask.CM_Engineer_ID) {
      if (!newTask.CM_Engineer_ID) {
        setError('Please choose a member.');
      } else {
        setError('Please fill in all required fields.');
      }
      return;
    }

    if (newTask.CM_Due_Date < newTask.CM_Assign_Date) {
      setError('Due date must be on or after the assign date.');
      return;
    }
    const aYear = parseInt((newTask.CM_Assign_Date || '').split('-')[0], 10);
    const wYear = parseInt((newTask.CM_Working_Date || '').split('-')[0], 10);
    const dYear = parseInt((newTask.CM_Due_Date || '').split('-')[0], 10);
    if (isNaN(aYear) || aYear < 2000 || isNaN(wYear) || wYear < 2000 || isNaN(dYear) || dYear < 2000) {
      setError('Please enter a valid 4-digit year (year 2000 or later).');
      return;
    }

    setSubmitting(true);
    try {
      const selectedProject = projects.find(p => p.CM_Project_ID === newTask.CM_Project_ID);
      
      const formattedTask = {
        ...newTask,
        CM_Task_Type: newTask.CM_Task_Type || 'Development',
        CM_Company_ID: selectedProject?.CM_Company_ID || authUser?.company?.CM_Company_ID || authUser?.CM_Company_ID,
        CM_Created_By: authUser?.CM_Full_Name || 'Unknown User',
        CM_Milestone_ID: newTask.CM_Milestone_ID || null
      };

      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formattedTask),
      });

      if (response.ok) {
        setNewTask({
          CM_Project_ID: '',
          CM_Milestone_ID: '',
          CM_Task_Type: 'Development',
          CM_Task_Name: '',
          CM_Engineer_ID: '',
          CM_Assign_Date: '',
          CM_Working_Date: '',
          CM_Due_Date: '',
          CM_Is_Active: 'Active',
          CM_Image_URL: ''
        });
        setSelectedTeam('');
        if (onTaskCreated) onTaskCreated();
        onClose();
      } else {
        const errData = await response.json();
        setError(errData.details ? `${errData.error || errData.message}: ${errData.details}` : (errData.message || errData.error || 'Failed to create task'));
      }
    } catch (err) {
      console.error('Error creating task:', err);
      setError('An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-gray-50/50">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Add New Task</h2>
            <p className="text-sm text-gray-500 mt-1">Create a new task across any project</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-gray-700">
            <div className="relative md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Project *</label>
              
              <div 
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white cursor-pointer flex justify-between items-center focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"
                onClick={() => setIsProjectDropdownOpen(!isProjectDropdownOpen)}
              >
                <span className={newTask.CM_Project_ID ? 'text-gray-900 truncate' : 'text-gray-500'}>
                  {newTask.CM_Project_ID 
                    ? projects.find(p => p.CM_Project_ID === newTask.CM_Project_ID)?.CM_Project_Name 
                    : '-- Choose Project --'}
                </span>
                <span className="text-gray-400 text-xs flex-shrink-0 ml-2">▼</span>
              </div>
              
              {isProjectDropdownOpen && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto top-full">
                  <div className="sticky top-0 bg-white p-2 border-b border-gray-200 z-10">
                    <input 
                      type="text" 
                      className="w-full p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="Search project..."
                      value={projectSearchTerm}
                      onChange={(e) => setProjectSearchTerm(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      autoFocus
                    />
                  </div>
                  {filteredProjects.length > 0 ? (
                    filteredProjects.map(p => (
                      <div 
                        key={p.CM_Project_ID}
                        className="p-2.5 hover:bg-gray-100 cursor-pointer text-sm"
                        onClick={() => {
                          handleChange({ target: { name: 'CM_Project_ID', value: p.CM_Project_ID } });
                          setIsProjectDropdownOpen(false);
                          setProjectSearchTerm('');
                        }}
                      >
                        {p.CM_Project_Name}
                      </div>
                    ))
                  ) : (
                    <div className="p-2.5 text-sm text-gray-500 text-center">No projects found</div>
                  )}
                </div>
              )}
            </div>

            {/* 1st: Task Type Option */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Task Type *</label>
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                <button
                  type="button"
                  onClick={() => handleChange({ target: { name: 'CM_Task_Type', value: 'Development' } })}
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
                  onClick={() => handleChange({ target: { name: 'CM_Task_Type', value: 'Issues' } })}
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
              <label className="block text-sm font-medium text-gray-700 mb-1">Task Name *</label>
              <textarea
                name="CM_Task_Name"
                rows={2}
                value={newTask.CM_Task_Name}
                onChange={handleChange}
                placeholder="Enter task name"
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                required
              />
            </div>

            {/* Choose Member (Searchable with letter suggestions) */}
            <div className="md:col-span-2 relative" ref={memberDropdownRef}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Choose Member *
                {loadingEngineers && <span className="ml-2 text-blue-500 text-xs">Loading...</span>}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={
                    isMemberDropdownOpen
                      ? memberSearchTerm
                      : (engineers.find(e => e.CM_User_ID === newTask.CM_Engineer_ID)?.CM_Full_Name || '')
                  }
                  onChange={(e) => {
                    setMemberSearchTerm(e.target.value);
                    setIsMemberDropdownOpen(true);
                  }}
                  onFocus={() => {
                    setMemberSearchTerm('');
                    setIsMemberDropdownOpen(true);
                  }}
                  placeholder="Type letter or name to search member..."
                  className="w-full p-2.5 pr-8 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                  required={!newTask.CM_Engineer_ID}
                />
                <div
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer text-xs"
                  onClick={() => setIsMemberDropdownOpen(!isMemberDropdownOpen)}
                >
                  {isMemberDropdownOpen ? '▲' : '▼'}
                </div>
              </div>

              {isMemberDropdownOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-xl max-h-56 overflow-y-auto">
                  {engineers
                    .filter((e) => {
                      if (!memberSearchTerm.trim()) return true;
                      const q = memberSearchTerm.toLowerCase();
                      const name = (e.CM_Full_Name || '').toLowerCase();
                      const role = (roles.find(r => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description || '').toLowerCase();
                      return name.includes(q) || role.includes(q);
                    })
                    .map((e) => {
                      const roleName = roles.find(r => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description;
                      const isSelected = e.CM_User_ID === newTask.CM_Engineer_ID;
                      return (
                        <div
                          key={e.CM_User_ID}
                          onClick={() => {
                            handleChange({ target: { name: 'CM_Engineer_ID', value: e.CM_User_ID } });
                            setMemberSearchTerm(e.CM_Full_Name);
                            setIsMemberDropdownOpen(false);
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
                    if (!memberSearchTerm.trim()) return true;
                    const q = memberSearchTerm.toLowerCase();
                    const name = (e.CM_Full_Name || '').toLowerCase();
                    const role = (roles.find(r => r.CM_Role_ID === e.CM_Role_ID)?.CM_Role_Description || '').toLowerCase();
                    return name.includes(q) || role.includes(q);
                  }).length === 0 && (
                    <div className="p-3 text-center text-xs text-gray-500">
                      No members found matching "{memberSearchTerm}"
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dates: Assign Date, Due Date */}
            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Date *</label>
                <input
                  type="date"
                  name="CM_Assign_Date"
                  value={newTask.CM_Assign_Date}
                  onChange={(e) => {
                    handleChange(e);
                    const newAssign = e.target.value;
                    handleChange({ target: { name: 'CM_Working_Date', value: newAssign } });
                    if (newAssign && newTask.CM_Due_Date && newTask.CM_Due_Date < newAssign) {
                      handleChange({ target: { name: 'CM_Due_Date', value: newAssign } });
                    }
                  }}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                <input
                  type="date"
                  name="CM_Due_Date"
                  min={newTask.CM_Assign_Date || undefined}
                  value={newTask.CM_Due_Date}
                  onChange={handleChange}
                  className={`w-full p-2.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none ${
                    newTask.CM_Due_Date && newTask.CM_Assign_Date && newTask.CM_Due_Date < newTask.CM_Assign_Date
                      ? 'border-red-500 bg-red-50'
                      : 'border-gray-300'
                  }`}
                  required
                />
                {newTask.CM_Due_Date && newTask.CM_Assign_Date && newTask.CM_Due_Date < newTask.CM_Assign_Date && (
                  <p className="text-xs text-red-600 mt-1 font-medium">⚠️ Due date cannot be earlier than assign date ({newTask.CM_Assign_Date}).</p>
                )}
              </div>
            </div>

            {/* Status & Task Image on same line */}
            <div className="col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                name="CM_Is_Active"
                value={newTask.CM_Is_Active || 'Active'}
                onChange={handleChange}
                className="w-full p-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Task Image (Optional)
              </label>
              <div className="flex items-center gap-2">
                {newTask.CM_Image_URL && (
                  <div className="relative w-10 h-10 flex-shrink-0 group">
                    <img
                      src={newTask.CM_Image_URL}
                      alt="Preview"
                      className="w-full h-full object-cover rounded border border-gray-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        handleChange({
                          target: { name: 'CM_Image_URL', value: '' }
                        });
                      }}
                      className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 text-[10px] hover:bg-red-600 shadow-md transition"
                      title="Remove Image"
                    >
                      <X size={10} />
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
                        handleChange({
                          target: { name: 'CM_Image_URL', value: reader.result }
                        });
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full p-1.5 border border-gray-300 rounded-lg text-xs bg-gray-50 text-gray-700 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 font-medium transition-colors"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              {submitting ? (
                <>
                  <span className="animate-spin w-4 h-4 border-2 border-white/20 border-t-white rounded-full mr-2"></span>
                  Creating...
                </>
              ) : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
