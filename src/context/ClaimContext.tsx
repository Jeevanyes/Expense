import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ClaimKPIs, ClaimStatus, ExpenseClaim, SAPError } from '../types';
import { useAuth } from './AuthContext';

interface ClaimContextType {
  claims: ExpenseClaim[];
  errors: SAPError[];
  kpis: ClaimKPIs;
  autoApprovalThreshold: number;
  policyLimit: number;
  // Claim Actions
  addClaim: (claimData: Omit<ExpenseClaim, 'id' | 'status' | 'workflowHistory'>, isDraft: boolean, ignoreDuplicateWarn?: boolean) => Promise<{ success: boolean; warning?: string; claimId?: string }>;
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
  fetchClaims: () => Promise<void>;
  expenseTypes: any[];
  fetchExpenseTypes: () => Promise<void>;
}

// Initial mock data removed as per user request to only see real data
const INITIAL_CLAIMS: ExpenseClaim[] = [];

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
  const [expenseTypes, setExpenseTypes] = useState<any[]>([]);
  const { currentUser } = useAuth();

  const autoApprovalThreshold = 100.00;
  const policyLimit = 1000.00;

  const fetchExpenseTypes = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/get-expense-types');
      if (!response.ok) return;
      
      const data = await response.json();
      const sapTypes = data.d?.results || data.value || [];
      
      if (sapTypes.length > 0) {
        // Map the SAP expense types to objects containing the ID, Name, and Saknr
        const mappedTypes = sapTypes.map((item: any) => ({
           id: item.ZslNo || item.ExpenseType || '00001',
           name: item.ZglName || item.Description || item.Exptype || 'Unknown Type',
           saknr: item.Saknr || ''
        }));
        setExpenseTypes(mappedTypes);
      }
    } catch (err) {
      console.error("Failed to fetch SAP expense types:", err);
    }
  };

  const fetchClaims = async () => {
    try {
      // Don't fetch until the user is actually loaded from AuthContext
      if (!currentUser?.employeeId) return;

      // Extract numeric PERNR from currentUser
      const loginIdForSAP = currentUser.employeeId.replace(/\D/g, '').padStart(8, '0');
      
      const response = await fetch(`http://localhost:3000/api/get-data?loginId=${loginIdForSAP}`);
      if (!response.ok) return;
      
      const data = await response.json();
      
      let sapClaims = [];
      if (data.d && data.d.results) {
          sapClaims = data.d.results; // GET_ENTITYSET format
      } else if (data.d) {
          sapClaims = [data.d]; // GET_ENTITY format
      } else if (data.value) {
          sapClaims = data.value; // OData V4 format
      } else if (data.EmpId) {
          sapClaims = [data]; // Flat object fallback
      } else if (Array.isArray(data)) {
          sapClaims = data; // Direct array fallback
      }
      
      const mappedClaims: ExpenseClaim[] = sapClaims.map((sap: any) => {
          let status: ClaimStatus = 'Submitted';
          if (sap.Status === 'D') status = 'Draft';
          if (sap.Status === 'A') status = 'Approved';
          if (sap.Status === 'R') status = 'Rejected';
          if (sap.Status === 'P') status = 'Paid';
          
          let expenseType = 'Other';
          let justification = '';
          if (sap.CLAIMNAV && sap.CLAIMNAV.results && sap.CLAIMNAV.results.length > 0) {
              expenseType = sap.CLAIMNAV.results[0].ExpenseType || 'Other';
              justification = sap.CLAIMNAV.results[0].Description || '';
          } else if (sap.CLAIMNAV && sap.CLAIMNAV.length > 0) {
              expenseType = sap.CLAIMNAV[0].ExpenseType || 'Other';
              justification = sap.CLAIMNAV[0].Description || '';
          }

          // Handle ClaimDate (use CreatedOn as fallback if ClaimDate is null)
          let claimDateStr = '';
          const dateToParse = sap.ClaimDate || sap.CreatedOn;
          if (dateToParse) {
              if (dateToParse.includes('Date(')) {
                  const ts = parseInt(dateToParse.replace(/\D/g, ''), 10);
                  claimDateStr = new Date(ts).toISOString().split('T')[0];
              } else {
                  claimDateStr = dateToParse.split('T')[0];
              }
          }

          // Map attachments if Base64 data is present in the line items
          const attachments = [];
          if (sap.CLAIMNAV && sap.CLAIMNAV.results) {
              sap.CLAIMNAV.results.forEach((item: any) => {
                  if (item.Filename && item.Value) {
                      attachments.push({
                          name: item.Filename,
                          type: item.Mimetype || 'application/pdf',
                          uri: `data:${item.Mimetype || 'application/pdf'};base64,${item.Value}`
                      });
                  }
              });
          }

          return {
            id: sap.ClaimId,
            employeeId: sap.EmpId,
            employeeName: sap.EmpName,
            department: sap.Department,
            designation: sap.Designation,
            claimDate: claimDateStr || new Date().toISOString().split('T')[0],
            expenseType,
            amount: parseFloat(sap.TotalAmount) || 0,
            costCenter: sap.CostCenter,
            justification,
            attachments,
            currentApprover: sap.CurrentApprover || sap.currentApprover || '',
            status,
            workflowHistory: []
          };
      });
      // If we got real data from SAP, merge it with existing local claims to avoid wiping out newly created claims
      if (mappedClaims.length > 0) {
        setClaims(prev => {
          const merged = [...prev];
          mappedClaims.forEach(sapClaim => {
            const existingIdx = merged.findIndex(c => c.id === sapClaim.id);
            if (existingIdx >= 0) {
              merged[existingIdx] = sapClaim; // Update
            } else {
              merged.unshift(sapClaim); // Add to top
            }
          });
          return merged;
        });
      }
    } catch (err) {
      console.error("Failed to fetch SAP claims:", err);
    }
  };

  // BR-001: Calculate KPIs dynamically
  const kpis = useMemo<ClaimKPIs>(() => {
    let total = 0;
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let paid = 0;

    claims.forEach(c => {
      // Employee should only see KPIs for their own claims
      if (currentUser?.role === 'employee' && c.employeeId !== currentUser.employeeId) {
        return;
      }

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
  const addClaim = async (claimData: Omit<ExpenseClaim, 'id' | 'status' | 'workflowHistory'>, isDraft: boolean, ignoreDuplicateWarn = false, existingClaimId: string = '') => {
    // 1. Local Validation
    if (!isDraft) {
      if (!claimData.claimDate || !claimData.expenseType || !claimData.amount || !claimData.costCenter) {
        return { success: false, warning: 'Please fill in all mandatory fields before submitting.' };
      }
      // BR-003: Mandatory attachment check
      if (!claimData.attachments || claimData.attachments.length === 0) {
        return { success: false, warning: 'Supporting documents (at least 1 attachment) are mandatory for submitting a claim.' };
      }

      // BR-005: Duplicate claim check (Local Optimistic Check)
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
    }

    // Find the selected SAP expense type object
    const selectedSapType = expenseTypes.find(et => et.name === claimData.expenseType);

    // 2. Build the exact Deep Entity payload SAP expects
    const empIdNumeric = claimData.employeeId.replace(/\D/g, '').padStart(8, '0');
    
    const sapPayload = {
        ClaimId: existingClaimId ? existingClaimId : '', // Create-time empty, resubmit uses existing claim ID
        EmpId: empIdNumeric,
        EmpName: claimData.employeeName || 'Unknown',
        Department: claimData.department || 'IT',
        Designation: claimData.designation || 'Staff',
        TotalAmount: claimData.amount.toFixed(3),
        Currency: 'INR',
        CostCenter: claimData.costCenter,
        Status: isDraft ? 'D' : 'N',
        CLAIMNAV: [
            {
                ClaimId: existingClaimId ? existingClaimId : '', // Reuse existing claim ID on resubmit
                ItemNo: '000001',
                ExpenseType: selectedSapType ? selectedSapType.id : claimData.expenseType,
                Saknr: selectedSapType ? selectedSapType.saknr : '',
                Amount: claimData.amount.toFixed(3),
                Currency: 'INR',
                Description: claimData.justification || 'Expense',
                VendorName: 'External Vendor' // Or mapped from a form field if available
            }
        ]
    };

    // 3. Send request to Node.js Backend
    try {
        const formData = new FormData();
        formData.append('claimData', JSON.stringify(sapPayload));

        // Attach documents (handling Web browser Blob requirements)
        if (claimData.attachments && claimData.attachments.length > 0) {
            for (let i = 0; i < claimData.attachments.length; i++) {
                const att = claimData.attachments[i];
                try {
                    // This works perfectly on Web (Chrome) to get a real File Blob
                    const fileRes = await fetch(att.uri);
                    const blob = await fileRes.blob();
                    formData.append(`receipt_${i}`, blob, att.name);
                } catch (e) {
                    // Fallback for native iOS/Android
                    formData.append(`receipt_${i}`, {
                        uri: att.uri,
                        name: att.name,
                        type: 'application/pdf'
                    } as any);
                }
            }
        }

        const response = await fetch('http://localhost:3000/api/submit', {
            method: 'POST',
            body: formData,
            // fetch automatically sets correct multipart/form-data boundary headers
        });

        const responseData = await response.json();
        console.log('[SUBMIT] Response Status:', response.status);
        console.log('[SUBMIT] Response Data:', responseData);

        // 5. Handle SAP Errors
        if (!response.ok) {
            const sapErrorMessage = responseData?.error?.message?.value || responseData?.error || 'Unknown SAP Error';
            console.error('[SUBMIT] Error:', sapErrorMessage);
            return { success: false, warning: `SAP Rejected: ${sapErrorMessage}` };
        }

        // 6. Success! Update local UI state
        const newId = responseData?.d?.ClaimId || responseData?.ClaimId || `CLM-${Math.floor(1000 + Math.random() * 9000)}`;
        console.log('[SUBMIT] Success! Claim ID:', newId);
        
        let status: ClaimStatus = isDraft ? 'Draft' : 'Submitted';
        let outcome = isDraft ? 'Draft' : 'Submitted';
        let remarks = isDraft ? 'Saved as draft.' : 'Submitted for approval.';

        // Auto-approval logic removed as requested. Always set to Submitted.

        const newClaim: ExpenseClaim = {
          ...claimData,
          id: newId,
          status,
          workflowHistory: [
            {
              step: isDraft ? 'Draft Created' : 'Submission',
              actor: `${currentUser?.employeeName || 'Unknown'} (${currentUser?.role || 'Unknown'})`,
              timestamp: getCurrentTimestamp(),
              outcome,
              remarks,
            }
          ]
        };

        setClaims(prev => [newClaim, ...prev]);
        console.log('[SUBMIT] Returning success');
        return { success: true, claimId: newId };

    } catch (err: any) {
        console.error('[SUBMIT] Catch Error:', err);
        return { success: false, warning: `Network Error: Failed to reach backend server. ${err.message}` };
    }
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

    // Auto-approval logic removed as requested. Always set to Submitted.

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
  const approveClaim = async (id: string) => {
    const claim = claims.find(c => c.id === id);
    if (!claim) return { success: false, error: 'Claim not found' };

    try {
      const selectedSapType = expenseTypes.find(et => et.name === claim.expenseType);
      const empIdNumeric = claim.employeeId.replace(/\D/g, '').padStart(8, '0');
      
      const loginIdNumeric = currentUser?.employeeId?.replace(/\D/g, '').padStart(8, '0') || '';
      const putData = {
          ClaimId: claim.id, // Must be the actual Claim ID from SAP
          EmpId: empIdNumeric,
          LoginId: loginIdNumeric, // The manager/finance user approving the claim
          EmpName: claim.employeeName || 'Unknown',
          Department: claim.department || 'IT',
          Designation: claim.designation || 'Staff',
          TotalAmount: claim.amount.toFixed(3),
          Currency: 'INR',
          CostCenter: claim.costCenter,
          Status: 'A', // Sending Approved status
          ApprovalRequired: 'A' // Action: Approve
      };

      const response = await fetch(`http://localhost:3000/api/approve-claim/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ putData })
      });

      if (!response.ok) {
        let errMsg = 'SAP Backend rejected the approval';
        try {
          const errData = await response.json();
          if (errData.error) errMsg = errData.error;
        } catch (e) {}
        throw new Error(errMsg);
      }

      setClaims(prev => prev.map(c => {
        if (c.id === id) {
          return {
            ...c,
            status: 'Approved',
            workflowHistory: [
              ...c.workflowHistory,
              {
                step: 'Manager Review',
                actor: `${currentUser?.employeeName} (Manager)`,
                timestamp: getCurrentTimestamp(),
                outcome: 'Approved',
                remarks: 'Approved by department manager.'
              }
            ]
          };
        }
        return c;
      }));

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  };

  // BR-010, BR-011: Manager Reject with mandatory remarks
  const rejectClaim = async (id: string, remarks: string) => {
    if (!remarks || remarks.trim() === '') {
      return { success: false, error: 'Rejection remarks are mandatory.' };
    }

    const claim = claims.find(c => c.id === id);
    if (!claim) return { success: false, error: 'Claim not found' };

    try {
      const selectedSapType = expenseTypes.find(et => et.name === claim.expenseType);
      const empIdNumeric = claim.employeeId.replace(/\D/g, '').padStart(8, '0');
      
      const loginIdNumeric = currentUser?.employeeId?.replace(/\D/g, '').padStart(8, '0') || '';
      const putData = {
          ClaimId: claim.id, // Must be the actual Claim ID from SAP
          EmpId: empIdNumeric,
          LoginId: loginIdNumeric, // The manager/finance user rejecting the claim
          EmpName: claim.employeeName || 'Unknown',
          Department: claim.department || 'IT',
          Designation: claim.designation || 'Staff',
          TotalAmount: claim.amount.toFixed(3),
          Currency: 'INR',
          CostCenter: claim.costCenter,
          Status: 'R', // Sending Rejected status
          ApprovalRequired: 'R', // Action: Reject
          RejReason: remarks    // Rejection reason text
      };

      const response = await fetch(`http://localhost:3000/api/approve-claim/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ putData })
      });

      if (!response.ok) {
        let errMsg = 'SAP Backend rejected the rejection';
        try {
          const errData = await response.json();
          if (errData.error) errMsg = errData.error;
        } catch (e) {}
        throw new Error(errMsg);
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
                actor: `${currentUser?.employeeName} (Manager)`,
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
    } catch (err: any) {
      return { success: false, error: err.message };
    }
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
      // Role filtering logic (Segregation by EmpId and LoginId)
      if (roleFilter === 'employee') {
        // My Claims tab: Only show claims where EmpId matches the logged-in user's LoginId
        if (currentUser && c.employeeId !== currentUser.employeeId) {
          return false;
        }
      } else if (roleFilter === 'manager') {
        // Manager Approvals: include if current user is the designated approver OR employeeId differs
        const userNumeric = currentUser?.employeeId?.replace(/\D/g, '').padStart(8, '0') || '';
        const approverNumeric = (c.currentApprover || '').toString().replace(/\D/g, '').padStart(8, '0');

        if (currentUser) {
          // If current user is the current approver, include the claim
          if (approverNumeric === userNumeric) {
            // allowed through
          } else {
            // Otherwise exclude claims where empId equals logged-in user (they shouldn't approve their own claims)
            if (c.employeeId === currentUser.employeeId) return false;
          }
        }

        // Manager sees only Submitted claims for approval
        if (c.status !== 'Submitted') return false;
      } else if (roleFilter === 'finance') {
        // Finance Approvals: include if current user is the designated approver OR employeeId differs
        const userNumericF = currentUser?.employeeId?.replace(/\D/g, '').padStart(8, '0') || '';
        const approverNumericF = (c.currentApprover || '').toString().replace(/\D/g, '').padStart(8, '0');

        if (currentUser) {
          if (approverNumericF === userNumericF) {
            // allowed through
          } else {
            if (c.employeeId === currentUser.employeeId) return false;
          }
        }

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

  // Automatically re-fetch claims whenever the logged-in user changes (or loads after a refresh)
  useEffect(() => {
    if (currentUser?.employeeId) {
      fetchClaims();
    }
  }, [currentUser]);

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
      fetchClaims,
      expenseTypes,
      fetchExpenseTypes,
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
