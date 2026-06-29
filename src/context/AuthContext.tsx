import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserRole, EmployeeProfile } from '../types';

interface AuthContextType {
  activeRole: UserRole | null;
  currentUser: EmployeeProfile | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (employeeId: string, role: UserRole) => boolean;
  logout: () => void;
  setActiveRole: (role: UserRole | null) => void;
  validEmployeeIds: string[];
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
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const currentUser = activeRole ? PROFILES[activeRole] : null;
  const isAuthenticated = !!activeRole;

  const validEmployeeIds = Object.values(PROFILES).map(p => p.employeeId);

  useEffect(() => {
    // Always start logged out for testing
    setIsInitializing(false);
  }, []);

  const login = (employeeId: string, role: UserRole): boolean => {
    setActiveRole(role);
    if (PROFILES[role]) {
      PROFILES[role].employeeId = employeeId;
      // Save session securely
      AsyncStorage.setItem('user_session', JSON.stringify({ role, employeeId })).catch(console.error);
    }
    return true;
  };

  const logout = () => {
    setActiveRole(null);
    AsyncStorage.removeItem('user_session').catch(console.error);
  };

  return (
    <AuthContext.Provider value={{ activeRole, currentUser, isAuthenticated, isInitializing, login, logout, setActiveRole, validEmployeeIds }}>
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
