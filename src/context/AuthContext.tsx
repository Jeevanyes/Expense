import React, { createContext, useContext, useState } from 'react';
import { UserRole, EmployeeProfile } from '../types';

interface AuthContextType {
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  currentUser: EmployeeProfile;
}

const PROFILES: Record<UserRole, EmployeeProfile> = {
  employee: {
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    role: 'employee',
  },
  manager: {
    employeeId: 'MGR-4052',
    employeeName: 'Sarah Connor',
    department: 'Sales & Marketing',
    designation: 'Regional Sales Manager',
    role: 'manager',
  },
  finance: {
    employeeId: 'FIN-1092',
    employeeName: 'Robert Miller',
    department: 'Finance & Accounts',
    designation: 'Financial Claims Analyst',
    role: 'finance',
  },
  admin: {
    employeeId: 'ADM-8801',
    employeeName: 'Alex Wong',
    department: 'IT Systems & Integration',
    designation: 'SAP System Administrator',
    role: 'admin',
  },
  audit: {
    employeeId: 'AUD-5521',
    employeeName: 'Emma Watson',
    department: 'Compliance & Governance',
    designation: 'Senior Internal Auditor',
    role: 'audit',
  },
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole>('employee');

  const currentUser = PROFILES[activeRole];

  return (
    <AuthContext.Provider value={{ activeRole, setActiveRole, currentUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
