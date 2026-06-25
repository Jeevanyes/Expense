import React, { createContext, useContext, useState, useMemo } from 'react';
import { ExpenseClaim, ClaimStatus, WorkflowEvent, SAPError, ClaimKPIs, Attachment } from '../types';
import { useAuth } from './AuthContext';

interface ClaimContextType {
  claims: ExpenseClaim[];
  errors: SAPError[];
  kpis: ClaimKPIs;
  autoApprovalThreshold: number;
  policyLimit: number;
  // Claim Actions
  addClaim: (claimData: Omit<ExpenseClaim, 'id' | 'status' | 'workflowHistory'>, isDraft: boolean, ignoreDuplicateWarn?: boolean) => { success: boolean; warning?: string; claimId?: string };
  updateDraft: (id: string, claimData: Partial<ExpenseClaim>, isDraft: boolean) => { success: boolean; warning?: string };
  deleteClaim: (id: string) => void;
  // Manager Actions
  approveClaim: (id: string) => void;
  rejectClaim: (id: string, remarks: string) => { success: boolean; error?: string };
  requestClarification: (id: string, remarks: string) => void;
  // Finance Actions
  validateClaimFinance: (id: string) => void;
  releasePayment: (id: string) => void;
  // Error Management Actions
  retrySAPPosting: (errorId: string) => void;
  // Getters & Filters
  getClaimById: (id: string) => ExpenseClaim | undefined;
  filterClaims: (roleFilter?: 'employee' | 'manager' | 'finance', search?: string, expenseType?: string, status?: string) => ExpenseClaim[];
}

// Pre-seeded initial mock data mimicking an SAP Fiori backend
const INITIAL_CLAIMS: ExpenseClaim[] = [
  {
    id: 'CLM-1001',
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    claimDate: '2026-06-15',
    expenseType: 'Travel & Accommodation',
    amount: 850.00,
    costCenter: 'CC-SALES-US',
    justification: 'Flight and hotel for annual client summit in Chicago.',
    attachments: [{ id: 'att-1', name: 'flight_receipt.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 1024000 }],
    status: 'Paid',
    workflowHistory: [
      { step: 'Submission', actor: 'John Doe (Employee)', timestamp: '2026-06-15 09:30', outcome: 'Submitted', remarks: 'Submitted with flight receipt.' },
      { step: 'Manager Review', actor: 'Sarah Connor (Manager)', timestamp: '2026-06-15 14:15', outcome: 'Approved', remarks: 'Approved travel expense.' },
      { step: 'Finance Review', actor: 'Robert Miller (Finance)', timestamp: '2026-06-16 10:20', outcome: 'Validated', remarks: 'Passed SAP financial compliance check.' },
      { step: 'Payment Processing', actor: 'Robert Miller (Finance)', timestamp: '2026-06-17 12:00', outcome: 'Paid', remarks: 'Payment released via automated ACH transfer.' },
    ],
  },
  {
    id: 'CLM-1002',
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    claimDate: '2026-06-18',
    expenseType: 'Client Entertainment',
    amount: 1250.00,
    costCenter: 'CC-SALES-US',
    justification: 'Dinner with executive leadership of Acme Corp to close Q3 contract.',
    attachments: [{ id: 'att-2', name: 'steakhouse_bill.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 512000 }],
    status: 'Submitted',
    workflowHistory: [
      { step: 'Submission', actor: 'John Doe (Employee)', timestamp: '2026-06-18 21:10', outcome: 'Submitted', remarks: 'Policy limit exceeded warning acknowledged.' },
    ],
  },
  {
    id: 'CLM-1003',
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    claimDate: '2026-06-20',
    expenseType: 'Office Supplies',
    amount: 45.50,
    costCenter: 'CC-SALES-US',
    justification: 'Replacement wireless mouse and presenter remote for client pitches.',
    attachments: [{ id: 'att-3', name: 'bestbuy_receipt.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 128000 }],
    status: 'Approved',
    workflowHistory: [
      { step: 'Submission', actor: 'John Doe (Employee)', timestamp: '2026-06-20 11:05', outcome: 'Auto-Approved', remarks: 'Claim amount below $100 threshold. Auto-approved by system.' },
    ],
  },
  {
    id: 'CLM-1004',
    employeeId: 'EMP-8012',
    employeeName: 'Jane Smith',
    department: 'Sales & Marketing',
    designation: 'Account Executive',
    claimDate: '2026-06-21',
    expenseType: 'Software Subscriptions',
    amount: 350.00,
    costCenter: 'CC-SALES-US',
    justification: 'Annual license renewal for lead generation tooling.',
    attachments: [{ id: 'att-4', name: 'saas_invoice.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 450000 }],
    status: 'Submitted',
    workflowHistory: [
      { step: 'Submission', actor: 'Jane Smith (Employee)', timestamp: '2026-06-21 08:45', outcome: 'Submitted', remarks: 'Standard submission.' },
    ],
  },
  {
    id: 'CLM-1005',
    employeeId: 'EMP-7719',
    employeeName: 'Michael Chang',
    department: 'Engineering',
    designation: 'Staff Engineer',
    claimDate: '2026-06-22',
    expenseType: 'Hardware Reimbursement',
    amount: 1450.00,
    costCenter: 'CC-ENG-GLOBAL',
    justification: 'External 4K Monitor and ergonomic chair for home office setup.',
    attachments: [{ id: 'att-5', name: 'ergo_invoice.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 890000 }],
    status: 'Pending Release',
    workflowHistory: [
      { step: 'Submission', actor: 'Michael Chang (Employee)', timestamp: '2026-06-22 10:00', outcome: 'Submitted', remarks: 'Attached hardware approval form.' },
      { step: 'Manager Review', actor: 'David Ross (Manager)', timestamp: '2026-06-22 16:30', outcome: 'Approved', remarks: 'Approved per remote work policy.' },
      { step: 'Finance Review', actor: 'Robert Miller (Finance)', timestamp: '2026-06-23 09:15', outcome: 'Validated', remarks: 'Financial checks passed. Ready for payment release.' },
    ],
  },
  {
    id: 'CLM-1006',
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    claimDate: '2026-06-24',
    expenseType: 'Meals & Per Diem',
    amount: 120.00,
    costCenter: 'CC-SALES-US',
    justification: 'Team lunch during regional quarterly review.',
    attachments: [],
    status: 'Draft',
    workflowHistory: [
      { step: 'Draft Created', actor: 'John Doe (Employee)', timestamp: '2026-06-24 13:00', outcome: 'Draft', remarks: 'Saved as draft. Awaiting receipt attachment.' },
    ],
  },
  {
    id: 'CLM-1007',
    employeeId: 'EMP-9021',
    employeeName: 'John Doe',
    department: 'Sales & Marketing',
    designation: 'Senior Sales Representative',
    claimDate: '2026-06-22',
    expenseType: 'Client Entertainment',
    amount: 450.00,
    costCenter: 'CC-SALES-US',
    justification: 'Golf outing with prospective clients.',
    attachments: [{ id: 'att-7', name: 'club_receipt.pdf', uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf', size: 300000 }],
    status: 'Rejected',
    workflowHistory: [
      { step: 'Submission', actor: 'John Doe (Employee)', timestamp: '2026-06-22 14:00', outcome: 'Submitted', remarks: 'Submitted receipt.' },
      { step: 'Manager Review', actor: 'Sarah Connor (Manager)', timestamp: '2026-06-23 11:30', outcome: 'Rejected', remarks: 'Client golf outings require pre-approval from VP of Sales per updated Q2 guidelines.' },
    ],
  }
];

const INITIAL_ERRORS: SAPError[] = [
  {
    id: 'ERR-501',
    claimId: 'CLM-1005',
    errorType: 'SAP Posting Failure',
    errorMessage: 'Account assignment 650090 blocked for direct posting.',
    rootCause: 'Cost Center CC-ENG-GLOBAL is locked for the current fiscal period in FI module.',
    status: 'Failed',
    resolutionHistory: [
      { timestamp: '2026-06-23 09:16', resolvedBy: 'System AI Diagnostic', notes: 'Initial posting attempt failed during background sync.' }
    ]
  },
  {
    id: 'ERR-502',
    claimId: 'CLM-1001',
    errorType: 'RFC Gateway Timeout',
    errorMessage: 'Destination SAP_ERP_FIN unreachable.',
    rootCause: 'Temporary network disruption between SAP Cloud Connector and on-premise gateway.',
    status: 'Resolved',
    resolutionHistory: [
      { timestamp: '2026-06-16 10:21', resolvedBy: 'System AI Diagnostic', notes: 'Timeout detected.' },
      { timestamp: '2026-06-16 11:45', resolvedBy: 'Alex Wong (Admin)', notes: 'Manually re-triggered SAP RFC queue. Posting completed successfully.' }
    ]
  }
];

const ClaimContext = createContext<ClaimContextType | undefined>(undefined);

export const ClaimProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [claims, setClaims] = useState<ExpenseClaim[]>(INITIAL_CLAIMS);
  const [errors, setErrors] = useState<SAPError[]>(INITIAL_ERRORS);
  const { currentUser } = useAuth();

  const autoApprovalThreshold = 100.00;
  const policyLimit = 1000.00;

  // BR-001: Calculate KPIs dynamically
  const kpis = useMemo<ClaimKPIs>(() => {
    let total = 0;
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let paid = 0;

    claims.forEach(c => {
      if (c.status !== 'Draft') total++;
      if (c.status === 'Submitted') pending++;
      if (c.status === 'Approved' || c.status === 'Pending Release') approved++;
      if (c.status === 'Rejected') rejected++;
      if (c.status === 'Paid') paid++;
    });

    return { total, pending, approved, rejected, paid };
  }, [claims]);

  const getCurrentTimestamp = () => {
    const now = new Date();
    return now.toISOString().replace('T', ' ').substring(0, 16);
  };

  // BR-002, BR-003, BR-004, BR-005, BR-006: Create Claim Logic
  const addClaim = (claimData: Omit<ExpenseClaim, 'id' | 'status' | 'workflowHistory'>, isDraft: boolean, ignoreDuplicateWarn = false) => {
    // Validation for submission
    if (!isDraft) {
      if (!claimData.claimDate || !claimData.expenseType || !claimData.amount || !claimData.costCenter) {
        return { success: false, warning: 'Please fill in all mandatory fields before submitting.' };
      }
      // BR-003: Mandatory attachment check
      if (!claimData.attachments || claimData.attachments.length === 0) {
        return { success: false, warning: 'Supporting documents (at least 1 attachment) are mandatory for submitting a claim.' };
      }

      // BR-005: Duplicate claim check
      if (!ignoreDuplicateWarn) {
        const isDuplicate = claims.some(c => 
          c.employeeId === claimData.employeeId && 
          c.claimDate === claimData.claimDate && 
          c.amount === claimData.amount &&
          c.status !== 'Draft' &&
          c.status !== 'Rejected'
        );
        if (isDuplicate) {
          return { success: false, warning: 'DUPLICATE_DETECTED: A claim with the exact same Employee ID, Claim Date, and Amount already exists. Do you wish to continue?' };
        }
      }

      // BR-004: Policy limit check warning (let it proceed but inform if needed, or handle on UI level)
      // The UI will show the warning banner, but here we allow it to proceed.
    }

    const newId = `CLM-${Math.floor(1000 + Math.random() * 9000)}`;
    let status: ClaimStatus = isDraft ? 'Draft' : 'Submitted';
    let outcome = isDraft ? 'Draft' : 'Submitted';
    let remarks = isDraft ? 'Saved as draft.' : 'Submitted for approval.';

    // BR-006: Auto-approval logic (only if not draft)
    if (!isDraft && claimData.amount < autoApprovalThreshold) {
      status = 'Approved';
      outcome = 'Auto-Approved';
      remarks = `Claim amount ($${claimData.amount}) is below the $${autoApprovalThreshold} threshold. Automatically approved by system.`;
    }

    const newClaim: ExpenseClaim = {
      ...claimData,
      id: newId,
      status,
      workflowHistory: [
        {
          step: isDraft ? 'Draft Created' : 'Submission',
          actor: `${currentUser.employeeName} (${currentUser.role})`,
          timestamp: getCurrentTimestamp(),
          outcome,
          remarks,
        }
      ]
    };

    setClaims(prev => [newClaim, ...prev]);
    return { success: true, claimId: newId };
  };

  // Update draft claim
  const updateDraft = (id: string, claimData: Partial<ExpenseClaim>, isDraft: boolean) => {
    const existing = claims.find(c => c.id === id);
    if (!existing) return { success: false, warning: 'Claim not found.' };

    if (!isDraft) {
      const merged = { ...existing, ...claimData };
      if (!merged.claimDate || !merged.expenseType || !merged.amount || !merged.costCenter) {
        return { success: false, warning: 'Please fill in all mandatory fields before submitting.' };
      }
      if (!merged.attachments || merged.attachments.length === 0) {
        return { success: false, warning: 'Supporting documents (at least 1 attachment) are mandatory for submitting a claim.' };
      }
    }

    let status: ClaimStatus = isDraft ? 'Draft' : 'Submitted';
    let outcome = isDraft ? 'Draft Updated' : 'Submitted';
    let remarks = isDraft ? 'Updated draft details.' : 'Submitted from draft.';

    if (!isDraft && (claimData.amount ?? existing.amount) < autoApprovalThreshold) {
      status = 'Approved';
      outcome = 'Auto-Approved';
      remarks = `Claim amount is below the $${autoApprovalThreshold} threshold. Automatically approved by system.`;
    }

    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          ...claimData,
          status,
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: isDraft ? 'Draft Updated' : 'Submission',
              actor: `${currentUser.employeeName} (${currentUser.role})`,
              timestamp: getCurrentTimestamp(),
              outcome,
              remarks
            }
          ]
        };
      }
      return c;
    }));

    return { success: true };
  };

  const deleteClaim = (id: string) => {
    setClaims(prev => prev.filter(c => c.id !== id));
  };

  // BR-009, BR-011: Manager Approve
  const approveClaim = (id: string) => {
    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'Approved',
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: 'Manager Review',
              actor: `${currentUser.employeeName} (Manager)`,
              timestamp: getCurrentTimestamp(),
              outcome: 'Approved',
              remarks: 'Approved by department manager.'
            }
          ]
        };
      }
      return c;
    }));
  };

  // BR-010, BR-011: Manager Reject with mandatory remarks
  const rejectClaim = (id: string, remarks: string) => {
    if (!remarks || remarks.trim() === '') {
      return { success: false, error: 'Rejection remarks are mandatory.' };
    }

    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'Rejected',
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: 'Manager Review',
              actor: `${currentUser.employeeName} (Manager)`,
              timestamp: getCurrentTimestamp(),
              outcome: 'Rejected',
              remarks
            }
          ]
        };
      }
      return c;
    }));

    return { success: true };
  };

  // Clarification request placeholder
  const requestClarification = (id: string, remarks: string) => {
    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: 'Clarification Requested',
              actor: `${currentUser.employeeName} (${currentUser.role})`,
              timestamp: getCurrentTimestamp(),
              outcome: 'Clarification Requested',
              remarks: remarks || 'Please provide additional details regarding this claim.'
            }
          ]
        };
      }
      return c;
    }));
  };

  // BR-012, BR-014: Finance Validate Claim
  const validateClaimFinance = (id: string) => {
    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'Pending Release',
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: 'Finance Review',
              actor: `${currentUser.employeeName} (Finance)`,
              timestamp: getCurrentTimestamp(),
              outcome: 'Validated',
              remarks: 'Simulated SAP validation successful. Financial checks passed and posting readiness verified.'
            }
          ]
        };
      }
      return c;
    }));
  };

  // BR-013, BR-014: Finance Release Payment
  const releasePayment = (id: string) => {
    setClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: 'Paid',
          workflowHistory: [
            ...c.workflowHistory,
            {
              step: 'Payment Processing',
              actor: `${currentUser.employeeName} (Finance)`,
              timestamp: getCurrentTimestamp(),
              outcome: 'Paid',
              remarks: 'Payment released successfully. Accounting document posted.'
            }
          ]
        };
      }
      return c;
    }));
  };

  // BR-018, BR-019: Retry SAP Posting
  const retrySAPPosting = (errorId: string) => {
    setErrors(prev => prev.map(err => {
      if (err.id === errorId) {
        return {
          ...err,
          status: 'Resolved',
          resolutionHistory: [
            ...err.resolutionHistory,
            {
              timestamp: getCurrentTimestamp(),
              resolvedBy: `${currentUser.employeeName} (${currentUser.role})`,
              notes: 'Successfully re-triggered SAP posting queue. Integration error resolved.'
            }
          ]
        };
      }
      return err;
    }));
  };

  const getClaimById = (id: string) => {
    return claims.find(c => c.id === id);
  };

  // BR-007, BR-008: Filtering & Searching
  const filterClaims = (roleFilter?: 'employee' | 'manager' | 'finance', search?: string, expenseType?: string, status?: string) => {
    return claims.filter(c => {
      // Role filtering logic
      if (roleFilter === 'employee') {
        // Employee sees their own claims
        if (c.employeeId !== currentUser.employeeId && currentUser.role === 'employee') return false;
      } else if (roleFilter === 'manager') {
        // Manager sees Submitted claims for approval
        if (c.status !== 'Submitted') return false;
      } else if (roleFilter === 'finance') {
        // Finance sees Approved and Pending Release claims
        if (c.status !== 'Approved' && c.status !== 'Pending Release') return false;
      }

      // Search by employee name or claim ID or cost center
      if (search && search.trim() !== '') {
        const q = search.toLowerCase();
        const match = c.employeeName.toLowerCase().includes(q) || 
                      c.id.toLowerCase().includes(q) ||
                      c.costCenter.toLowerCase().includes(q) ||
                      c.expenseType.toLowerCase().includes(q);
        if (!match) return false;
      }

      // Filter by expense type
      if (expenseType && expenseType !== 'All') {
        if (c.expenseType !== expenseType) return false;
      }

      // Filter by status
      if (status && status !== 'All') {
        if (c.status !== status) return false;
      }

      return true;
    });
  };

  return (
    <ClaimContext.Provider value={{
      claims,
      errors,
      kpis,
      autoApprovalThreshold,
      policyLimit,
      addClaim,
      updateDraft,
      deleteClaim,
      approveClaim,
      rejectClaim,
      requestClarification,
      validateClaimFinance,
      releasePayment,
      retrySAPPosting,
      getClaimById,
      filterClaims,
    }}>
      {children}
    </ClaimContext.Provider>
  );
};

export const useClaim = () => {
  const context = useContext(ClaimContext);
  if (!context) {
    throw new Error('useClaim must be used within a ClaimProvider');
  }
  return context;
};
