"use client";
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from '../components/Navbar';
import AlertModal from '@/app/components/AlertModal';
import { useAuthStore } from "../store/useAuthScreenStore";
import { FiSearch, FiUser, FiUsers, FiSmartphone, FiUserCheck, FiMail, FiUserX, FiCheckCircle, FiList, FiTarget, FiCheck, FiX, FiLock, FiGrid, FiBox, FiFilter, FiEye, FiEyeOff, FiChevronRight, FiBriefcase, FiAlertCircle, FiXCircle } from 'react-icons/fi';
import { BiSelectMultiple } from 'react-icons/bi';
import { MdOutlineFilterList, MdGridView, MdList } from 'react-icons/md';

const ExcelRow = ({ label, children, required }) => (
  <div className="flex flex-col sm:flex-row border-b border-gray-300 last:border-b-0">
    <div className="sm:w-1/3 bg-gray-100 p-3 text-sm font-medium text-gray-700 border-b sm:border-b-0 sm:border-r border-gray-300 flex items-center">
      {label} {required && <span className="text-red-500 ml-1">*</span>}
    </div>
    <div className="sm:w-2/3 bg-white relative flex items-center min-h-[42px] px-3 py-2">
      {children}
    </div>
  </div>
);

// User Avatar Component with Image & Name First Letter Fallback
const UserAvatar = ({ src, name, size = "md", className = "" }) => {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [src]);

  const firstLetter = (name?.trim()?.[0] || "U").toUpperCase();

  const sizeClasses = {
    sm: "w-8 h-8 text-xs font-bold",
    md: "w-10 h-10 text-sm font-bold",
    lg: "w-16 h-16 text-xl font-black rounded-2xl",
  };

  const currentSizeClass = sizeClasses[size] || sizeClasses.md;

  if (src && !imageError) {
    return (
      <img
        src={src}
        alt={name || "User"}
        onError={() => setImageError(true)}
        className={`${size === 'lg' ? 'rounded-2xl' : 'rounded-full'} object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`${currentSizeClass} ${size === 'lg' ? 'rounded-2xl' : 'rounded-full'} bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-sm shrink-0 uppercase select-none ${className}`}
    >
      {firstLetter}
    </div>
  );
};

const PrivilegeAssignment = () => {
  const [navigationLinks, setNavigationLinks] = useState([]);
  const [selectedPrivileges, setSelectedPrivileges] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [sections, setSections] = useState([]);
  const { user, setUser } = useAuthStore();
  const [assignmentMode, setAssignmentMode] = useState('user'); // 'user' or 'role'

  // Custom Alert Modal State
  const [alertConfig, setAlertConfig] = useState({
    show: false,
    type: 'success', // 'success' | 'error' | 'warning'
    title: '',
    message: ''
  });

  const showAlert = (type, title, message) => {
    setAlertConfig({ show: true, type, title, message });
  };

  const closeAlert = () => {
    setAlertConfig(prev => ({ ...prev, show: false }));
  };

  // User search states
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [existingPrivileges, setExistingPrivileges] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Filter states
  const [selectedRole, setSelectedRole] = useState('all');
  const [roles, setRoles] = useState([]);
  const [activeSection, setActiveSection] = useState('all');
  const [searchNavbar, setSearchNavbar] = useState('');
  const [filteredLinks, setFilteredLinks] = useState([]);

  // View mode & pagination state
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedRole]);

  // Role ordering: Owner -> Manager -> Engineer -> Others
  const getRoleOrder = (userItem) => {
    const roleDesc = (userItem.CM_Role_Description || "").toLowerCase();
    const roleId = userItem.CM_Role_ID || "";

    if (roleDesc.includes("owner") || roleDesc.includes("proprietor") || roleId === "ROL000001") {
      return 1;
    }
    if (roleDesc.includes("manager") || roleId === "ROL000002") {
      return 2;
    }
    if (roleDesc.includes("engineer") || roleId === "ROL000003") {
      return 3;
    }
    return 4;
  };

  const sortedSearchResults = [...searchResults].sort((a, b) => {
    const orderA = getRoleOrder(a);
    const orderB = getRoleOrder(b);
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return (a.CM_Full_Name || "").localeCompare(b.CM_Full_Name || "");
  });

  // Fetch all navigation links and users on component mount
  useEffect(() => {
    fetchNavigationLinks();
    fetchAllUsers();
  }, []);

  // Fetch existing privileges when user is selected
  useEffect(() => {
    if (selectedUser) {
      fetchExistingPrivileges(selectedUser, assignmentMode);
    }
  }, [selectedUser]);

  // Filter navigation links based on search and active section
  useEffect(() => {
    let filtered = [...navigationLinks];

    if (activeSection !== 'all') {
      filtered = filtered.filter(link => link.CM_Section === activeSection);
    }

    if (searchNavbar) {
      filtered = filtered.filter(link =>
        link.CM_Name.toLowerCase().includes(searchNavbar.toLowerCase()) ||
        link.CM_Section.toLowerCase().includes(searchNavbar.toLowerCase())
      );
    }

    setFilteredLinks(filtered);
  }, [navigationLinks, activeSection, searchNavbar]);

  // Filter users based on search term and role
  useEffect(() => {
    let filtered = [...users];

    if (selectedRole !== 'all') {
      filtered = filtered.filter(user => user.CM_Role_Description === selectedRole);
    }

    if (searchTerm.trim() !== '') {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(user =>
        user.CM_Full_Name?.toLowerCase().includes(lowerSearch) ||
        user.CM_Phone_Number?.toLowerCase().includes(lowerSearch) ||
        user.CM_Email?.toLowerCase().includes(lowerSearch) ||
        user.CM_User_ID?.toString().includes(lowerSearch)
      );
    }
    setSearchResults(filtered);
  }, [searchTerm, selectedRole, users]);

  const fetchNavigationLinks = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/navigation-links');
      if (response.data.success) {
        setNavigationLinks(response.data.data);
        const uniqueSections = [...new Set(response.data.data.map(item => item.CM_Section))];
        setSections(uniqueSections);
        setFilteredLinks(response.data.data);
      } else {
        setMessage('Error loading navigation links');
      }
    } catch (error) {
      console.error('Error fetching navigation links:', error);
      setMessage('Error loading navigation links');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/users-search?search=');
      if (response.data.success) {
        setUsers(response.data.data);
        setSearchResults(response.data.data);
        // Extract unique roles
        const uniqueRoles = [...new Set(response.data.data.map(u => u.CM_Role_Description))].filter(Boolean);
        setRoles(uniqueRoles);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
      setMessage('Error loading users');
    } finally {
      setLoading(false);
    }
  };

  const searchUsers = async () => {
    if (!searchTerm.trim()) return;

    setSearchLoading(true);
    try {
      const response = await axios.get(`/api/users-search?search=${encodeURIComponent(searchTerm)}`);
      if (response.data.success) {
        setSearchResults(response.data.data);
      } else {
        setSearchResults([]);
        setMessage('No users found');
      }
    } catch (error) {
      console.error('Error searching users:', error);
      setMessage('Error searching users');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const fetchExistingPrivileges = async (targetUser = selectedUser, modeToFetch = assignmentMode) => {
    if (!targetUser) return;
    try {
      setLoading(true);
      const response = await axios.get(`/api/user-privileges?userId=${targetUser.CM_User_ID}&roleId=${targetUser.CM_Role_ID}&mode=${modeToFetch}&_t=${Date.now()}`);
      if (response.data.success) {
        setExistingPrivileges(response.data.data);
        setSelectedPrivileges(response.data.data.map(priv => priv.CM_Nav_Link_ID));
      }
    } catch (error) {
      console.error('Error fetching existing privileges:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAssignmentModeChange = (newMode) => {
    if (newMode === assignmentMode) return;
    setAssignmentMode(newMode);
    if (selectedUser) {
      fetchExistingPrivileges(selectedUser, newMode);
    }
  };

  const handleUserSelect = (userItem) => {
    setSelectedUser(userItem);
    setSearchTerm('');
    setMessage('');
    setActiveSection('all');
    setSearchNavbar('');
    setViewMode('grid');
    setAssignmentMode('user');
    fetchExistingPrivileges(userItem, 'user');
  };

  const handlePrivilegeToggle = (navLinkId) => {
    setSelectedPrivileges(prev => {
      if (prev.includes(navLinkId)) {
        return prev.filter(id => id !== navLinkId);
      } else {
        return [...prev, navLinkId];
      }
    });
  };

  const handleSelectAll = (section = null) => {
    if (section) {
      const sectionLinks = navigationLinks
        .filter(link => link.CM_Section === section)
        .map(link => link.CM_Nav_Link_ID);

      setSelectedPrivileges(prev => {
        const newSelection = [...prev];
        sectionLinks.forEach(linkId => {
          if (!newSelection.includes(linkId)) {
            newSelection.push(linkId);
          }
        });
        return newSelection;
      });
    } else {
      const allFilteredLinkIds = filteredLinks.map(link => link.CM_Nav_Link_ID);
      setSelectedPrivileges(prev => {
        const newSelection = [...prev];
        allFilteredLinkIds.forEach(linkId => {
          if (!newSelection.includes(linkId)) {
            newSelection.push(linkId);
          }
        });
        return newSelection;
      });
    }
  };

  const handleDeselectAll = (section = null) => {
    if (section) {
      const sectionLinks = navigationLinks
        .filter(link => link.CM_Section === section)
        .map(link => link.CM_Nav_Link_ID);

      setSelectedPrivileges(prev =>
        prev.filter(linkId => !sectionLinks.includes(linkId))
      );
    } else {
      const allFilteredLinkIds = filteredLinks.map(link => link.CM_Nav_Link_ID);
      setSelectedPrivileges(prev =>
        prev.filter(linkId => !allFilteredLinkIds.includes(linkId))
      );
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedUser) {
      const msg = 'Please select a user first before assigning privileges.';
      setMessage(msg);
      showAlert('warning', 'User Selection Required', msg);
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const privilegeData = {
        userId: selectedUser.CM_User_ID,
        roleId: selectedUser.CM_Role_ID,
        companyId: selectedUser.CM_Company_ID,
        navLinkIds: selectedPrivileges,
        createdBy: user?.CM_Full_Name || "",
        assignmentMode: assignmentMode,
      };

      const response = await axios.post('/api/assign-privileges', privilegeData);

      if (response.data.success) {
        const successMsg = `Successfully assigned ${selectedPrivileges.length} privilege(s) in ${assignmentMode === 'user' ? 'User-Specific' : 'Role-Default'} mode for ${selectedUser.CM_Full_Name}.`;
        setMessage(`✅ ${successMsg}`);
        showAlert('success', 'Privileges Updated Successfully', successMsg);
        fetchExistingPrivileges();

        // If assigning to self, force refresh sidebar
        if (selectedUser.CM_User_ID === user?.CM_User_ID) {
          const { refreshNavLinks } = useAuthStore.getState();
          if (refreshNavLinks) {
            refreshNavLinks(true); // Force refresh
          }
        }
      } else {
        const errorMsg = response.data.message || 'Failed to assign privileges';
        setMessage(`❌ ${errorMsg}`);
        showAlert('error', 'Assignment Failed', errorMsg);
      }
    } catch (error) {
      console.error('Error assigning privileges:', error);
      const errorMsg = error.response?.data?.message || 'Error occurred while assigning privileges';
      setMessage(`❌ ${errorMsg}`);
      showAlert('error', 'Error Occurred', errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const clearSelection = () => {
    setSelectedUser(null);
    setSelectedPrivileges([]);
    setExistingPrivileges([]);
    setMessage('');
    setActiveSection('all');
    setSearchNavbar('');
    setViewMode('grid');
    setAssignmentMode('user');
  };

  const getPrivilegeCountBySection = (section) => {
    if (section === 'all') {
      return selectedPrivileges.length;
    }

    const sectionLinks = navigationLinks
      .filter(link => link.CM_Section === section)
      .map(link => link.CM_Nav_Link_ID);

    return selectedPrivileges.filter(id => sectionLinks.includes(id)).length;
  };

  const getSectionCount = (section) => {
    if (section === 'all') return navigationLinks.length;
    return navigationLinks.filter(link => link.CM_Section === section).length;
  };

  const totalUsersCount = users.length;
  const activeUsersCount = users.filter(u => (u.CM_Is_Active || "Active") === "Active").length;
  const inactiveUsersCount = totalUsersCount - activeUsersCount;

  const totalPages = Math.ceil(sortedSearchResults.length / pageSize) || 1;
  const paginatedUsers = sortedSearchResults.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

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
                <FiLock className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-lg font-bold text-[#0f2847] tracking-tight truncate">
                  Privilege Assignment
                </h1>
                <p className="text-[11px] text-slate-500 truncate">
                  Manage user &amp; role-based navigation access
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedUser ? (
                <>
                  <div className="px-3 py-1.5 bg-white border border-slate-300 rounded-xs text-xs font-bold text-[#0f2847] flex items-center gap-2">
                    <span className="text-slate-500 font-medium">Selected:</span>
                    <span className="text-[#A64D20]">{selectedUser.CM_Full_Name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="flex items-center justify-center bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-xs text-xs font-bold shadow-2xs transition-colors cursor-pointer gap-1.5"
                  >
                    <FiUserX size={14} />
                    Change User
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={fetchAllUsers}
                  className="flex items-center justify-center bg-[#A64D20] hover:bg-[#8c3f19] text-white px-3.5 py-2 rounded-xs text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                >
                  Refresh
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Body */}
        {!selectedUser ? (
          <main className="flex-1 min-h-0 p-3 lg:p-4 flex flex-col gap-3 w-full overflow-hidden">
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 shrink-0">
              <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                    Total Users
                  </p>
                  <div className="p-1 bg-indigo-50 text-indigo-600 rounded-md shrink-0">
                    <FiUsers className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-lg sm:text-xl font-black text-indigo-700 mt-1">{totalUsersCount}</p>
              </div>

              <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                    Active Users
                  </p>
                  <div className="p-1 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                    <FiCheckCircle className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-lg sm:text-xl font-black text-emerald-600 mt-1">{activeUsersCount}</p>
              </div>

              <div className="bg-white p-2.5 sm:p-3 rounded-xs border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow flex flex-col justify-between">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">
                    Inactive Users
                  </p>
                  <div className="p-1 bg-rose-50 text-rose-600 rounded-md shrink-0">
                    <FiUserX className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="text-lg sm:text-xl font-black text-rose-600 mt-1">{inactiveUsersCount}</p>
              </div>
            </div>

            {/* Filter + Search Header */}
            <div className="bg-white rounded-xs border border-slate-200 p-2.5 sm:p-3 shadow-2xs shrink-0">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[180px]">
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="w-full py-2 pl-8 pr-8 bg-slate-50 border border-slate-200 rounded-xs focus:outline-none focus:ring-1 focus:ring-[#A64D20] appearance-none text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">All Roles ({totalUsersCount})</option>
                      {roles.map(role => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </select>
                    <FiUserCheck className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <MdOutlineFilterList className="h-3.5 w-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                {/* Search */}
                <div className="relative w-full md:w-80">
                  <FiSearch className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by name, ID, mobile or email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xs focus:outline-none focus:ring-1 focus:ring-[#A64D20] w-full"
                  />
                </div>
              </div>
            </div>

            {/* Members Display */}
            <div className="flex-1 min-h-0 bg-white rounded-xs border border-slate-300 shadow-2xs flex flex-col overflow-hidden">
              {searchLoading || (loading && sortedSearchResults.length === 0) ? (
                <div className="flex-1 flex flex-col justify-center items-center p-8">
                  <div className="animate-spin rounded-full h-10 w-10 border-4 border-slate-200 border-b-[#A64D20]"></div>
                  <p className="mt-3 text-xs font-bold text-slate-500">Loading Users...</p>
                </div>
              ) : sortedSearchResults.length === 0 ? (
                <div className="flex-1 flex flex-col justify-center items-center p-8 text-center">
                  <FiUserX className="h-9 w-9 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">No matching users</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Try adjusting your filters or search term.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden lg:block flex-1 overflow-auto w-full">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
                        <tr>
                          <th className="py-1.5 px-2 w-12 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">#</th>
                          <th className="py-1.5 px-2 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Member</th>
                          <th className="py-1.5 px-2 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Contact</th>
                          <th className="py-1.5 px-2 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Designation</th>
                          <th className="py-1.5 px-2 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Status</th>
                          <th className="py-1.5 px-2 text-center text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white text-[11px]">
                        {paginatedUsers.map((u, idx) => {
                          const itemIndex = (currentPage - 1) * pageSize + idx + 1;
                          return (
                            <tr
                              key={u.CM_User_ID}
                              onClick={() => handleUserSelect(u)}
                              className="hover:bg-[#fff7fa]/70 even:bg-slate-50 transition-colors cursor-pointer group"
                            >
                              <td className="py-1.5 px-2 text-center text-slate-400 font-mono border border-slate-300">
                                {itemIndex}
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="flex items-center gap-2.5">
                                  <div className="relative">
                                    <UserAvatar
                                      src={u.CM_Photo_URL}
                                      name={u.CM_Full_Name}
                                      size="sm"
                                      className="w-7 h-7 border border-slate-200"
                                    />
                                    <span className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${(u.CM_Is_Active || "Active") === "Active" ? "bg-emerald-500" : "bg-red-500"}`} />
                                  </div>
                                  <p className="font-bold text-slate-900 group-hover:text-[#A64D20] transition-colors">
                                    {u.CM_Full_Name}
                                  </p>
                                </div>
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <div className="text-slate-700 font-medium">{u.CM_Email || "—"}</div>
                                <div className="text-[10px] text-slate-400">{u.CM_Phone_Number || "—"}</div>
                              </td>
                              <td className="py-1.5 px-2 border border-slate-300">
                                <span className="inline-flex px-2 py-0.5 text-[10px] font-bold rounded border bg-slate-100 text-slate-700 border-slate-300">
                                  {u.CM_Role_Description || "-"}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${(u.CM_Is_Active || "Active") === "Active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`}>
                                  {u.CM_Is_Active || "Active"}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-center border border-slate-300" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => handleUserSelect(u)}
                                  className="px-2.5 py-1 bg-[#A64D20] hover:bg-[#8c3f19] text-white text-[10px] font-bold rounded-xs shadow-2xs transition-colors cursor-pointer"
                                >
                                  Assign Privileges
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards View */}
                  <div className="lg:hidden flex-1 overflow-auto divide-y divide-slate-100">
                    {paginatedUsers.map((u, idx) => {
                      const itemIndex = (currentPage - 1) * pageSize + idx + 1;
                      return (
                        <div
                          key={u.CM_User_ID}
                          onClick={() => handleUserSelect(u)}
                          className="p-3.5 hover:bg-[#fff7fa]/80 transition-colors space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <UserAvatar
                                src={u.CM_Photo_URL}
                                name={u.CM_Full_Name}
                                size="sm"
                                className="w-10 h-10 border border-slate-200 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 rounded px-1.5 py-0.5">
                                    #{itemIndex}
                                  </span>
                                  <p className="font-bold text-slate-900 text-sm truncate">
                                    {u.CM_Full_Name}
                                  </p>
                                </div>
                                <span className="mt-1 inline-block text-[10px] font-bold px-2 py-0.5 rounded border bg-slate-100 text-slate-700 border-slate-300">
                                  {u.CM_Role_Description || "-"}
                                </span>
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border shrink-0 ${(u.CM_Is_Active || "Active") === "Active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`}>
                              {u.CM_Is_Active || "Active"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50/70 p-2 rounded-lg">
                            <div className="truncate">
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Email</p>
                              <p className="font-medium text-slate-700 truncate mt-0.5">{u.CM_Email || "—"}</p>
                            </div>
                            <div className="truncate">
                              <p className="text-[9px] font-bold text-slate-400 uppercase">Phone</p>
                              <p className="font-semibold text-slate-700 truncate mt-0.5">{u.CM_Phone_Number || "—"}</p>
                            </div>
                          </div>

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUserSelect(u);
                              }}
                              className="px-3 py-1 bg-[#A64D20] hover:bg-[#8c3f19] text-white rounded-xs text-xs font-bold shadow-2xs"
                            >
                              Assign Privileges
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Footer */}
                  <div className="flex-shrink-0 bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2 flex flex-col sm:flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <div className="text-[11px] text-slate-600">
                        Showing{" "}
                        <span className="font-bold text-slate-800">
                          {paginatedUsers.length > 0 ? (currentPage - 1) * pageSize + 1 : 0}
                        </span>{" "}
                        to{" "}
                        <span className="font-bold text-slate-800">
                          {Math.min(currentPage * pageSize, sortedSearchResults.length)}
                        </span>{" "}
                        of{" "}
                        <span className="font-bold text-slate-800">
                          {sortedSearchResults.length}
                        </span>{" "}
                        records
                      </div>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="text-[11px] border border-slate-300 rounded px-2 py-0.5 bg-white outline-none focus:border-[#A64D20] font-medium text-slate-700 cursor-pointer"
                      >
                        <option value={10}>10 per page</option>
                        <option value={20}>20 per page</option>
                        <option value={50}>50 per page</option>
                        <option value={100}>100 per page</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="text-slate-700 text-[11px] font-bold px-2">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={currentPage * pageSize >= sortedSearchResults.length}
                        onClick={() => setCurrentPage((p) => p + 1)}
                        className="px-2.5 py-1 bg-white border border-slate-300 text-slate-700 text-[11px] font-bold rounded hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </main>
        ) : (
          /* Privilege Assignment Section */
          <main className="flex-1 min-h-0 p-3 lg:p-4 flex flex-col gap-3 w-full overflow-hidden">
            {/* Target User & Assignment Mode Card */}
            <div className="bg-white border border-slate-300 rounded-xs shadow-2xs overflow-hidden text-black shrink-0">
              <div className="bg-slate-100 border-b border-slate-300 px-3 py-2 text-xs font-bold text-[#A64D20] uppercase tracking-wider flex justify-between items-center">
                <span>Target User &amp; Assignment Mode</span>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold normal-case">
                  <span className="px-2 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                    Existing: {existingPrivileges.length}
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                    Selected: {selectedPrivileges.length}
                  </span>
                  <span className="px-2 py-0.5 bg-white text-slate-700 border border-slate-300 rounded">
                    Total: {navigationLinks.length}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="p-2.5 flex items-center gap-3">
                  <UserAvatar
                    src={selectedUser.CM_Photo_URL}
                    name={selectedUser.CM_Full_Name}
                    size="sm"
                    className="w-9 h-9 border border-slate-300"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-slate-900 truncate">{selectedUser.CM_Full_Name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{selectedUser.CM_Role_Description} • {selectedUser.CM_Email || selectedUser.CM_Phone_Number}</p>
                  </div>
                </div>

                <div
                  onClick={() => handleAssignmentModeChange('user')}
                  className={`p-2.5 flex items-start gap-2.5 cursor-pointer transition-colors ${
                    assignmentMode === 'user' ? 'bg-[#fff7fa]' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="assignmentMode"
                    value="user"
                    checked={assignmentMode === 'user'}
                    onChange={() => handleAssignmentModeChange('user')}
                    className="mt-0.5 w-3.5 h-3.5 text-[#A64D20] cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">User-Specific Privilege</span>
                    <span className="text-[10.5px] text-slate-500 block">Customize access for {selectedUser.CM_First_Name || selectedUser.CM_Full_Name} only</span>
                  </div>
                </div>

                <div
                  onClick={() => handleAssignmentModeChange('role')}
                  className={`p-2.5 flex items-start gap-2.5 cursor-pointer transition-colors ${
                    assignmentMode === 'role' ? 'bg-[#fff7fa]' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="assignmentMode"
                    value="role"
                    checked={assignmentMode === 'role'}
                    onChange={() => handleAssignmentModeChange('role')}
                    className="mt-0.5 w-3.5 h-3.5 text-[#A64D20] cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">Role-Default Privilege</span>
                    <span className="text-[10.5px] text-slate-500 block">Update default access for all {selectedUser.CM_Role_Description} users</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Privileges Table Container */}
            <div className="flex-1 min-h-0 bg-white border border-slate-300 rounded-xs shadow-2xs flex flex-col overflow-hidden">
              {/* Filter & Bulk Action Toolbar */}
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-300 flex flex-col md:flex-row justify-between items-center gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input
                      type="text"
                      placeholder="Search navigation privileges..."
                      value={searchNavbar}
                      onChange={(e) => setSearchNavbar(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-xs text-xs text-slate-800 bg-white focus:outline-none focus:border-[#A64D20]"
                    />
                  </div>

                  <select
                    value={activeSection}
                    onChange={(e) => setActiveSection(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-[#A64D20] cursor-pointer"
                  >
                    <option value="all">All Sections ({getSectionCount('all')})</option>
                    {sections.map((section) => (
                      <option key={section} value={section}>
                        {section} ({getSectionCount(section)})
                      </option>
                    ))}
                  </select>

                  <span className="text-[11px] text-slate-500 font-medium">
                    Showing {filteredLinks.length} of {navigationLinks.length}
                  </span>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => handleSelectAll()}
                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <FiEye size={13} /> Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeselectAll()}
                    className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold rounded-xs shadow-2xs transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <FiEyeOff size={13} /> Deselect All
                  </button>
                </div>
              </div>

              {/* Scrollable Table */}
              <div className="flex-1 overflow-auto bg-white">
                {filteredLinks.length === 0 ? (
                  <div className="p-10 text-center text-slate-500 text-xs">
                    <FiSearch className="mx-auto text-slate-300 text-3xl mb-2" />
                    No navigation privileges matched your criteria.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse min-w-max">
                    <thead className="sticky top-0 z-20 bg-slate-100 shadow-[0_1px_0_0_#cbd5e1] ring-1 ring-slate-300">
                      <tr>
                        <th className="w-12 px-2 py-1.5 bg-slate-100 border border-slate-300 text-center">
                          <input
                            type="checkbox"
                            checked={filteredLinks.length > 0 && filteredLinks.every(l => selectedPrivileges.includes(l.CM_Nav_Link_ID))}
                            onChange={(e) => e.target.checked ? handleSelectAll() : handleDeselectAll()}
                            className="w-3.5 h-3.5 text-[#A64D20] rounded cursor-pointer"
                          />
                        </th>
                        <th className="px-3 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Privilege Name</th>
                        <th className="px-3 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300">Section</th>
                        <th className="px-3 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Assignment Status</th>
                        <th className="px-3 py-1.5 text-[11px] font-bold text-[#A64D20] bg-slate-100 border border-slate-300 text-center">Access Granted</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white text-[11px]">
                      {filteredLinks.map((link) => {
                        const isExisting = existingPrivileges.some(
                          (priv) => priv.CM_Nav_Link_ID === link.CM_Nav_Link_ID
                        );
                        const isSelected = selectedPrivileges.includes(link.CM_Nav_Link_ID);

                        return (
                          <tr
                            key={link.CM_Nav_Link_ID}
                            onClick={() => handlePrivilegeToggle(link.CM_Nav_Link_ID)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? "bg-[#fff7fa] hover:bg-[#fff0f5]" : "even:bg-slate-50 hover:bg-[#fff7fa]/70"
                            }`}
                          >
                            <td className="px-2 py-1.5 border border-slate-300 text-center" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handlePrivilegeToggle(link.CM_Nav_Link_ID)}
                                className="w-3.5 h-3.5 text-[#A64D20] rounded cursor-pointer"
                              />
                            </td>
                            <td className="px-3 py-1.5 border border-slate-300 font-bold text-slate-900">
                              <div className="flex items-center gap-2">
                                <FiBox className={isSelected ? "text-[#A64D20]" : "text-slate-400"} size={14} />
                                <span>{link.CM_Name}</span>
                              </div>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-300">
                              <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-semibold text-slate-700">
                                {link.CM_Section}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 border border-slate-300 text-center">
                              {isExisting ? (
                                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold inline-flex items-center gap-1">
                                  <FiCheck size={11} /> Assigned
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded text-[10px] font-medium">
                                  Not Assigned
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-1.5 border border-slate-300 text-center">
                              <span className={`px-2 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                                isSelected ? "bg-[#A64D20] text-white" : "bg-slate-200 text-slate-600"
                              }`}>
                                {isSelected ? "Allowed" : "Blocked"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Action Footer Bar */}
              <div className="bg-slate-50 border-t border-slate-300 px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row justify-between items-center gap-2 shrink-0">
                <div className="text-[11px] text-slate-700">
                  <strong>{selectedPrivileges.length}</strong> privilege(s) selected for <strong>{selectedUser.CM_Full_Name}</strong> ({assignmentMode === 'user' ? 'User-Specific' : 'Role-Default'} mode).
                </div>
                <button
                  onClick={handleSubmit}
                  disabled={loading || selectedPrivileges.length === 0}
                  className="px-4 py-1.5 bg-[#A64D20] hover:bg-[#8c3f19] text-white rounded-xs text-xs font-bold shadow-2xs flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white"></div>
                      Assigning Privileges...
                    </>
                  ) : (
                    <>
                      <FiLock size={13} />
                      Save &amp; Assign {selectedPrivileges.length} Privilege{selectedPrivileges.length !== 1 ? 's' : ''}
                    </>
                  )}
                </button>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Styled Custom Alert Modal */}
      <AlertModal
        show={alertConfig.show}
        type={alertConfig.type}
        title={alertConfig.title}
        message={alertConfig.message}
        confirmText="Okay, Got it"
        onClose={closeAlert}
      />
    </div>
  );
};

export default PrivilegeAssignment;