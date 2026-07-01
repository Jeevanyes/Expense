import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useClaim } from '../../src/context/ClaimContext';
import { Attachment } from '../../src/types';

// Remove hardcoded EXPENSE_TYPES

const COST_CENTERS = [
  'CC-SA',
  'CC-ENG-GLOBAL',
  'CC-MARKETING-UK',
  'CC-FINANCE-HQ',
  'CC-IT-INFRA',
];

export default function CreateClaimScreen() {
  const router = useRouter();
  const { currentUser } = useAuth();
  const params = useLocalSearchParams();
  const editingClaimId = (params?.claimId as string) || '';
  const { addClaim, policyLimit, autoApprovalThreshold, expenseTypes, fetchExpenseTypes, getClaimById } = useClaim();

  // If currentUser is null (e.g. during a page reload before redirecting to login), don't render to prevent crashes
  if (!currentUser) return null;

  // Fetch expense types on mount
  useEffect(() => {
    fetchExpenseTypes();
  }, []);

  // Use dynamic types for picker, fallback to empty if still loading
  const dynamicExpenseTypes = expenseTypes.map(et => et.name);

  // Form State
  const [claimDate, setClaimDate] = useState(new Date().toISOString().split('T')[0]);
  const [expenseType, setExpenseType] = useState(dynamicExpenseTypes[0] || 'Select Expense Type');

  // Update default selected value when types finish loading
  useEffect(() => {
    if (expenseTypes.length > 0 && expenseType === 'Select Expense Type') {
      setExpenseType(expenseTypes[0].name);
    }
  }, [expenseTypes]);
  const [amountStr, setAmountStr] = useState('');
  const [costCenter, setCostCenter] = useState(COST_CENTERS[0]);
  const [justification, setJustification] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);

  // Success Modal State
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  // Selection Modal state for custom picker on mobile
  const [typeModalVisible, setTypeModalVisible] = useState(false);
  const [ccModalVisible, setCcModalVisible] = useState(false);

  // Duplicate Warning State
  const [duplicateWarnModal, setDuplicateWarnModal] = useState(false);
  const [pendingDraftFlag, setPendingDraftFlag] = useState(false);
  const [existingClaimId, setExistingClaimId] = useState('');

  useEffect(() => {
    if (!editingClaimId) return;
    const claim = getClaimById(editingClaimId);
    if (!claim) return;

    setExistingClaimId(claim.id);
    setClaimDate(claim.claimDate);
    setExpenseType(claim.expenseType);
    setAmountStr(String(claim.amount));
    setCostCenter(claim.costCenter);
    setJustification(claim.justification);
    setAttachments(claim.attachments || []);
  }, [editingClaimId, getClaimById]);

  const parsedAmount = parseFloat(amountStr) || 0;
  const exceedsPolicyLimit = parsedAmount > policyLimit;
  const isAutoApprove = parsedAmount > 0 && parsedAmount < autoApprovalThreshold;

  const handlePickAttachment = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const newAtt: Attachment = {
          id: `att-${Date.now()}`,
          name: asset.name || 'document.pdf',
          uri: asset.uri,
          size: asset.size,
        };
        setAttachments(prev => [...prev, newAtt]);
      }
    } catch (err) {
      // Fallback for simulation environment
      const fallbackAtt: Attachment = {
        id: `att-${Date.now()}`,
        name: 'scanned_receipt_simulated.pdf',
        uri: 'https://sample-videos.com/pdf/Sample-pdf-5mb.pdf',
        size: 245000,
      };
      setAttachments(prev => [...prev, fallbackAtt]);
      Alert.alert('Attachment Simulator', 'Simulated receipt attached successfully.');
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments(prev => prev.filter(a => a.id !== id));
  };

  const handleSubmit = async (isDraft: boolean, ignoreDuplicateWarn = false) => {
    const claimData = {
      employeeId: currentUser.employeeId,
      employeeName: currentUser.employeeName,
      department: currentUser.department,
      designation: currentUser.designation,
      claimDate,
      expenseType,
      amount: parsedAmount,
      costCenter,
      justification,
      attachments,
    };

    console.log('[CREATE] Submitting claim:', claimData);
    const result = await addClaim(claimData, isDraft, ignoreDuplicateWarn, existingClaimId);
    console.log('[CREATE] addClaim result:', result);

    if (!result.success) {
      console.log('[CREATE] Submission failed:', result.warning);
      if (result.warning?.startsWith('DUPLICATE_DETECTED')) {
        setPendingDraftFlag(isDraft);
        setDuplicateWarnModal(true);
        return;
      } else {
        Alert.alert('Validation Error', result.warning);
        return;
      }
    }

    // Success
    console.log('[CREATE] Submission successful, showing alert');
    setSuccessMessage(
      isDraft
        ? 'Your expense claim has been saved as a draft.'
        : `Your claim has been successfully submitted.${isAutoApprove ? ' Amount is below threshold (₹100), claim has been auto-approved!' : ''}`
    );
    setSuccessModalVisible(true);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.pageTitle}>Create Expense Claim</Text>

      {/* Auto-populated Employee Info */}
      <View style={styles.cardSection}>
        <Text style={styles.sectionHeading}>Employee Information (Auto-populated)</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Employee ID</Text>
          <Text style={styles.infoValue}>{currentUser.employeeId}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Name</Text>
          <Text style={styles.infoValue}>{currentUser.employeeName}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Department</Text>
          <Text style={styles.infoValue}>{currentUser.department}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Designation</Text>
          <Text style={styles.infoValue}>{currentUser.designation}</Text>
        </View>
      </View>

      {/* Claim Details Form */}
      <View style={styles.cardSection}>
        <Text style={styles.sectionHeading}>Claim Details</Text>

        <Text style={styles.inputLabel}>Claim Date *</Text>
        <TextInput
          style={styles.textInput}
          value={claimDate}
          onChangeText={setClaimDate}
          placeholder="YYYY-MM-DD"
        />

        <Text style={styles.inputLabel}>Expense Type *</Text>
        <TouchableOpacity style={styles.selectorBtn} onPress={() => setTypeModalVisible(true)}>
          <Text style={styles.selectorBtnText}>{expenseType}</Text>
          <Ionicons name="chevron-down" size={20} color="#64748B" />
        </TouchableOpacity>

        <Text style={styles.inputLabel}>Amount (₹) *</Text>
        <TextInput
          style={styles.textInput}
          value={amountStr}
          onChangeText={setAmountStr}
          placeholder="0.00"
          keyboardType="numeric"
        />

        {/* BR-004: Policy Limit Warning Banner */}
        {exceedsPolicyLimit && (
          <View style={styles.warningBanner}>
            <Ionicons name="warning-outline" size={20} color="#B45309" />
            <View style={styles.warningTextCol}>
              <Text style={styles.warningTitle}>Policy Limit Exceeded</Text>
              <Text style={styles.warningDesc}>
                This claim exceeds the company policy limit of ₹${policyLimit}. You may proceed with submission, but it will require additional executive review.
              </Text>
            </View>
          </View>
        )}

        {/* BR-006: Auto Approval Threshold Info Indicator */}
        {isAutoApprove && (
          <View style={styles.autoApproveBanner}>
            <Ionicons name="checkmark-circle-outline" size={20} color="#047857" />
            <Text style={styles.autoApproveText}>
              Claim is under ₹100 threshold. Will be automatically approved upon submission!
            </Text>
          </View>
        )}

        <Text style={styles.inputLabel}>Cost Center *</Text>
        <TouchableOpacity style={styles.selectorBtn} onPress={() => setCcModalVisible(true)}>
          <Text style={styles.selectorBtnText}>{costCenter}</Text>
          <Ionicons name="chevron-down" size={20} color="#64748B" />
        </TouchableOpacity>

        <Text style={styles.inputLabel}>Business Justification</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          value={justification}
          onChangeText={setJustification}
          placeholder="State the business purpose for this expense..."
          multiline
          numberOfLines={3}
        />
      </View>

      {/* Attachments Section (BR-003) */}
      <View style={styles.cardSection}>
        <View style={styles.attachmentHeader}>
          <Text style={styles.sectionHeading}>Supporting Documents *</Text>
          <Text style={styles.subtext}>At least 1 attachment is mandatory</Text>
        </View>

        {attachments.map(att => (
          <View key={att.id} style={styles.attachmentItem}>
            <Ionicons name="document-text" size={22} color="#005A9E" />
            <Text style={styles.attachmentName} numberOfLines={1}>{att.name}</Text>
            <TouchableOpacity onPress={() => handleRemoveAttachment(att.id)}>
              <Ionicons name="trash-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity style={styles.uploadBtn} onPress={handlePickAttachment}>
          <Ionicons name="cloud-upload-outline" size={20} color="#005A9E" />
          <Text style={styles.uploadBtnText}>Add Attachment / Scanned Receipt</Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity style={styles.draftBtn} onPress={() => handleSubmit(true)}>
          <Ionicons name="save-outline" size={20} color="#005A9E" />
          <Text style={styles.draftBtnText}>Save as Draft</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.submitBtn} onPress={() => handleSubmit(false)}>
          <Ionicons name="send" size={20} color="#FFFFFF" />
          <Text style={styles.submitBtnText}>Submit Claim</Text>
        </TouchableOpacity>
      </View>

      {/* Expense Type Select Modal */}
      <Modal visible={typeModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setTypeModalVisible(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>Select Expense Type</Text>
            <ScrollView style={styles.modalOptionList} nestedScrollEnabled>
              {dynamicExpenseTypes.map((type, index) => (
                <TouchableOpacity
                  key={type}
                  style={styles.modalOption}
                  onPress={() => {
                    setExpenseType(type);
                    setTypeModalVisible(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{type}</Text>
                  {expenseType === type && <Ionicons name="checkmark" size={20} color="#005A9E" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      {/* Cost Center Select Modal */}
      <Modal visible={ccModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setCcModalVisible(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>Select Cost Center</Text>
            <ScrollView style={styles.modalOptionList} nestedScrollEnabled>
              {COST_CENTERS.map(item => (
                <TouchableOpacity
                  key={item}
                  style={styles.modalOption}
                  onPress={() => {
                    setCostCenter(item);
                    setCcModalVisible(false);
                  }}
                >
                  <Text style={styles.modalOptionText}>{item}</Text>
                  {costCenter === item && <Ionicons name="checkmark" size={20} color="#005A9E" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      {/* Duplicate Claim Warning Modal (BR-005) */}
      <Modal visible={duplicateWarnModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.duplicateModalBox}>
            <View style={styles.duplicateModalIcon}>
              <Ionicons name="alert-circle" size={48} color="#DC2626" />
            </View>
            <Text style={styles.duplicateModalTitle}>Potential Duplicate Detected</Text>
            <Text style={styles.duplicateModalDesc}>
              A claim with the exact same Employee ID ({currentUser.employeeId}), Claim Date ({claimDate}), and Amount (₹{parsedAmount}) already exists in the system.
            </Text>
            <Text style={styles.duplicateModalQuestion}>Do you wish to proceed and create this claim anyway?</Text>

            <View style={styles.duplicateModalActions}>
              <TouchableOpacity style={styles.cancelModalBtn} onPress={() => setDuplicateWarnModal(false)}>
                <Text style={styles.cancelModalBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.proceedModalBtn}
                onPress={() => {
                  setDuplicateWarnModal(false);
                  handleSubmit(pendingDraftFlag, true);
                }}
              >
                <Text style={styles.proceedModalBtnText}>Continue Submission</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal visible={successModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.successModalBox}>
            <View style={styles.successModalIcon}>
              <Ionicons name="checkmark-circle" size={60} color="#10B981" />
            </View>
            <Text style={styles.successModalTitle}>
              {successMessage.includes('draft') ? 'Draft Saved' : 'Claim Submitted'}
            </Text>
            <Text style={styles.successModalDesc}>{successMessage}</Text>

            <TouchableOpacity
              style={styles.successModalBtn}
              onPress={() => {
                console.log('[CREATE] Success modal dismissed, redirecting to dashboard');
                setSuccessModalVisible(false);
                // Reset form and navigate
                setAmountStr('');
                setJustification('');
                setAttachments([]);
                router.replace('/(tabs)');
              }}
            >
              <Text style={styles.successModalBtnText}>Go to Dashboard</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 16,
  },
  cardSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#1E293B',
  },
  textArea: {
    textAlignVertical: 'top',
    height: 80,
  },
  selectorBtn: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectorBtnText: {
    fontSize: 14,
    color: '#1E293B',
    fontWeight: '500',
  },
  warningBanner: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  warningTextCol: {
    flex: 1,
    marginLeft: 10,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  warningDesc: {
    fontSize: 12,
    color: '#B45309',
    lineHeight: 16,
  },
  autoApproveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  autoApproveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#065F46',
    marginLeft: 10,
    flex: 1,
  },
  attachmentHeader: {
    marginBottom: 10,
  },
  subtext: {
    fontSize: 12,
    color: '#64748B',
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
  },
  attachmentName: {
    flex: 1,
    marginLeft: 10,
    fontSize: 13,
    color: '#1E293B',
    fontWeight: '500',
  },
  uploadBtn: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#005A9E',
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  uploadBtnText: {
    color: '#005A9E',
    fontWeight: '600',
    fontSize: 13,
    marginLeft: 8,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  draftBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#005A9E',
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  draftBtnText: {
    color: '#005A9E',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: '#005A9E',
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxHeight: '80%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
  },
  modalBoxTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  modalOptionList: {
    maxHeight: 320,
  },
  modalOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalOptionText: {
    fontSize: 15,
    color: '#334155',
  },
  duplicateModalBox: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  duplicateModalIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  duplicateModalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  duplicateModalDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  duplicateModalQuestion: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 24,
  },
  duplicateModalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelModalBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelModalBtnText: {
    fontWeight: '600',
    color: '#475569',
    fontSize: 14,
  },
  proceedModalBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  proceedModalBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 14,
  },
  successModalBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    width: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  successModalIcon: {
    marginBottom: 16,
  },
  successModalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 12,
    textAlign: 'center',
  },
  successModalDesc: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  successModalBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  successModalBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 14,
  },
});
