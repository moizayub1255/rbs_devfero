import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarOff,
  Wallet,
  ShieldCheck,
  Target,
  Building2,
  ClipboardList,
  MessageSquareWarning,
  MessagesSquare,
  FileSpreadsheet,
} from "lucide-react";

export const adminNav = [
  {
    section: "Overview",
    items: [
      {
        label: "Dashboard",
        path: "/admin/dashboard",
        icon: LayoutDashboard,
        perm: "dashboard",
      },
    ],
  },
  {
    section: "HR",
    items: [
      {
        label: "Employees",
        path: "/admin/employees",
        icon: Users,
        perm: "employees",
      },
      {
        label: "Attendance",
        path: "/admin/attendance",
        icon: CalendarCheck,
        perm: "attendance",
      },
      {
        label: "Leave",
        path: "/admin/leave",
        icon: CalendarOff,
        perm: "leave",
      },
      {
        label: "Payroll",
        path: "/admin/payroll",
        icon: Wallet,
        perm: "payroll",
      },
      {
        label: "Mock Evaluations",
        path: "/admin/mock-evaluations",
        icon: ClipboardList,
        perm: "mock_evaluations",
      },
    ],
  },
  {
    section: "Admin",
    items: [
      {
        label: "Manage Logins",
        path: "/admin/manage-logins",
        icon: ShieldCheck,
        perm: "manage_logins",
      },
    ],
  },
  {
    section: "Operations",
    items: [
      { label: "Leads", path: "/admin/leads", icon: Target, perm: "leads" },
      {
        label: "Customers",
        path: "/admin/customers",
        icon: Building2,
        perm: "customers",
      },
      {
        label: "Sales Records",
        path: "/admin/sales-records",
        icon: FileSpreadsheet,
        perm: "sales_records",
      },
      {
        label: "Tasks",
        path: "/admin/tasks",
        icon: ClipboardList,
        perm: "tasks",
      },
      {
        label: "Objections",
        path: "/admin/objections",
        icon: MessageSquareWarning,
        perm: "objections",
      },
    ],
  },
  {
    section: "CMMS",
    items: [
      {
        label: "Team Chat",
        path: "/admin/chat",
        icon: MessagesSquare,
        perm: "team_chat",
      },
    ],
  },
];

export const employeeNav = [
  {
    section: null,
    items: [
      {
        label: "Dashboard",
        path: "/employee/dashboard",
        icon: LayoutDashboard,
        perm: "dashboard",
      },
      {
        label: "Attendance",
        path: "/employee/attendance",
        icon: CalendarCheck,
        perm: "attendance",
      },
      {
        label: "Leave",
        path: "/employee/leave",
        icon: CalendarOff,
        perm: "leave",
      },
      {
        label: "Payslips",
        path: "/employee/payslips",
        icon: Wallet,
        perm: "payroll",
      },
      { label: "Leads", path: "/employee/leads", icon: Target, perm: "leads" },
      {
        label: "Customers",
        path: "/employee/customers",
        icon: Building2,
        perm: "customers",
      },
      {
        label: "Tasks",
        path: "/employee/tasks",
        icon: ClipboardList,
        perm: "tasks",
      },
      {
        label: "Objections",
        path: "/employee/objections",
        icon: MessageSquareWarning,
        perm: "objections",
      },
      {
        label: "Mock Evaluations",
        path: "/employee/mock-evaluations",
        icon: ClipboardList,
        perm: "mock_evaluations",
      },
    ],
  },
  {
    section: "CMMS",
    items: [
      {
        label: "Team Chat",
        path: "/employee/chat",
        icon: MessagesSquare,
        perm: "team_chat",
      },
    ],
  },
];
