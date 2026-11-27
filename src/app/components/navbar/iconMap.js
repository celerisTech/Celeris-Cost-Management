// src/app/components/navbar/iconMap.js
import {
  LayoutGrid,
  Users,
  Settings,
  FileText,
  Calendar,
  MessageSquare,
  Bell,
  CalendarCheck2,
  BarChart,
  Briefcase,
  Clipboard,
  Database,
  UserCog,
  Shield,
  ChevronRight,
  Sparkles,
  DollarSign,
  FileCheck,
  Calculator,
  Receipt,
  Clock,
  User,
  Users2,
  Cog,
  Package,
  Target,
  MapPin,
  CreditCard,
  TrendingUp,
  BarChart3
} from "lucide-react";

// Complete map of label to icon component with all your navigation items
const iconMap = {
  // General/Dashboard items
  "Dashboard": LayoutGrid,
  "Overview": LayoutGrid,

  // User related
  "Users": Users,
  "Clients": Users2,
  "Employees": Users,
  "Teams & Members": User,

  // Finance related
  "Expenses": DollarSign,
  "Budgets": Calculator,
  "Invoices": Receipt,
  "Project Invoices": Receipt,
  "Create Invoice": FileText,

  // Resources
  "Projects": Briefcase,

  // Operations
  "Employees": Cog,
  "Employees Attendance": Clock,
  "Work Logs": CalendarCheck2,

  // Document related
  "Documents": FileText,
  "Reports": FileText,
  "Engineer Report": BarChart3,
  "Forms": FileCheck,

  // Communication
  "Messages": MessageSquare,
  "Notifications": Bell,

  // Organization
  "Calendar": Calendar,
  "Settings": Settings,
  "Admin": UserCog,
  "Security": Shield,

  // Data & Analytics
  "Tasks": Clipboard,
  "Analytics": BarChart,
  "Database": Database,

  // Misc
  "Privileges": Database,
  "Assigned Projects": Briefcase,
  "Project Expenses": DollarSign,

  // CRM / Sales
  "Sales Dashboard": TrendingUp,
  "Sales Leads": Target,
  "Visit Tracking": MapPin,
  "Sales Payments": CreditCard,
  "Sales AMC": CalendarCheck2,
  "Sales Reports": BarChart3,
  "Product Report": Package
};

export { Sparkles, ChevronRight };
export default iconMap;