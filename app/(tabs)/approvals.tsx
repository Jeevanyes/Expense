import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity, Alert, Modal, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useClaim } from '../../src/context/ClaimContext';
import { Ionicons } from '@expo/vector-icons';

export default function ApprovalsScreen() {
  const router = useRouter();
  const { filterClaims, approveClaim, rejectClaim, requestClarification } = useClaim();

  const [searchQuery, setSearchQuery] = useState('');
  
  // Reject Modal State
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [selectedClaimId, setSelectedClaimId] = useState('');
  const [rejectionRemarks, setRejectionRemarks] = useState('');

  // Clarification Modal State
  const [clarifyModalVisible, setClarifyModalVisible] = useState(false);
  const [clarificationRemarks, setClarificationRemarks] = useState('');

  // Filter for Manager view (shows Submitted claims)
  const pendingClaims = filterClaims('manager', searchQuery);

  const handleApprove = (id: string) => {
    Alert.alert(
      'Approve Claim',
      `Are you sure you want to approve claim ${id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Approve', 
          onPress: () => {
            approveClaim(id);
            Alert.alert('Success', `Claim ${id} has been approved and routed to Finance.`);
          } 
        }
      ]
    );
  };

  const handleOpenRejectModal = (id: string) => {
    setSelectedClaimId(id);
    setRejectionRemarks('');
    setRejectModalVisible(true);
  };

  const handleConfirmReject = () => {
    // BR-010: Mandatory rejection remarks
    const result = rejectClaim(selectedClaimId, rejectionRemarks);
    if (!result.success) {
      Alert.alert('Validation Error', result.error || 'Rejection remarks are mandatory.');
      return;
    }
    setRejectModalVisible(false);
    Alert.alert('Claim Rejected', `Claim ${selectedClaimId} has been rejected. Remarks saved to audit log.`);
  };

  const handleOpenClarifyModal = (id: string) => {
    setSelectedClaimId(id);
    setClarificationRemarks('');
    setClarifyModalVisible(true);
  };

  const handleConfirmClarify = () => {
    requestClarification(selectedClaimId, clarificationRemarks);
    setClarifyModalVisible(false);
    Alert.alert('Clarification Requested', `A clarification request has been sent to the employee for claim ${selectedClaimId}.`);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <Text style={styles.pageTitle}>Manager Approvals</Text>
        <Text style={styles.pageSubtitle}>Review and process pending employee claims (Amount ≥ $100)</Text>
        
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by Employee Name..."
            placeholderTextColor="#94A3B8"
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Claims List */}
      <ScrollView style={styles.listContainer} contentContainerStyle={styles.listContent}>
        {pendingClaims.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-done-circle-outline" size={54} color="#10B981" />
            <Text style={styles.emptyTitle}>All Caught Up!</Text>
            <Text style={styles.emptySub}>There are no pending expense claims requiring your approval at this time.</Text>
          </View>
        ) : (
          pendingClaims.map(claim => (
            <View key={claim.id} style={styles.claimCard}>
              <TouchableOpacity 
                style={styles.cardMainContent}
                onPress={() => router.push(`/claim/${claim.id}`)}
              >
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.claimId}>{claim.id}</Text>
                    <Text style={styles.employeeName}>{claim.employeeName} ({claim.designation})</Text>
                  </View>
                  <Text style={styles.amount}>${claim.amount.toFixed(2)}</Text>
                </View>

                <View style={styles.justificationBox}>
                  <Text style={styles.expenseType}>{claim.expenseType}</Text>
                  <Text style={styles.justification} numberOfLines={2}>{claim.justification}</Text>
                </View>

                <View style={styles.cardMetaRow}>
                  <Text style={styles.metaText}>Cost Center: {claim.costCenter}</Text>
                  <Text style={styles.metaText}>Date: {claim.claimDate}</Text>
                </View>

                {claim.attachments.length > 0 && (
                  <View style={styles.attachmentViewRow}>
                    <Ionicons name="document-text" size={16} color="#005A9E" />
                    <Text style={styles.attachmentViewText}>View Attached Receipt: {claim.attachments[0].name}</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Action Buttons */}
              <View style={styles.actionsFooter}>
                <TouchableOpacity style={styles.actionBtnReject} onPress={() => handleOpenRejectModal(claim.id)}>
                  <Ionicons name="close-circle-outline" size={18} color="#DC2626" />
                  <Text style={styles.actionBtnRejectText}>Reject</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtnClarify} onPress={() => handleOpenClarifyModal(claim.id)}>
                  <Ionicons name="help-circle-outline" size={18} color="#D97706" />
                  <Text style={styles.actionBtnClarifyText}>Clarify</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionBtnApprove} onPress={() => handleApprove(claim.id)}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.actionBtnApproveText}>Approve</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Reject Modal (BR-010) */}
      <Modal visible={rejectModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Reject Claim {selectedClaimId}</Text>
            <Text style={styles.modalSub}>
              Please provide a mandatory reason for rejecting this expense claim. This will be permanently recorded in the workflow audit log.
            </Text>

            <TextInput
              style={[styles.textInputArea]}
              value={rejectionRemarks}
              onChangeText={setRejectionRemarks}
              placeholder="Enter mandatory rejection remarks..."
              multiline
              numberOfLines={4}
            />

            <View style={styles.modalActionButtons}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setRejectModalVisible(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnConfirmReject} onPress={handleConfirmReject}>
                <Text style={styles.modalBtnConfirmRejectText}>Confirm Rejection</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Clarification Modal */}
      <Modal visible={clarifyModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Request Clarification</Text>
            <Text style={styles.modalSub}>
              Send a message to the employee requesting additional documentation or explanation for claim {selectedClaimId}.
            </Text>

            <TextInput
              style={[styles.textInputArea]}
              value={clarificationRemarks}
              onChangeText={setClarificationRemarks}
              placeholder="What details or documents do you need?"
              multiline
              numberOfLines={4}
            />

            <View style={styles.modalActionButtons}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setClarifyModalVisible(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnConfirmClarify} onPress={handleConfirmClarify}>
                <Text style={styles.modalBtnConfirmClarifyText}>Send Request</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  topSection: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 14,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  clearBtn: {
    padding: 4,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 70,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 14,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
  claimCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  cardMainContent: {
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  claimId: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  employeeName: {
    fontSize: 14,
    color: '#005A9E',
    fontWeight: '600',
  },
  amount: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  justificationBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  expenseType: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  justification: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  attachmentViewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  attachmentViewText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#005A9E',
    marginLeft: 6,
  },
  actionsFooter: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    gap: 8,
  },
  actionBtnReject: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionBtnRejectText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
  },
  actionBtnClarify: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionBtnClarifyText: {
    color: '#D97706',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
  },
  actionBtnApprove: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionBtnApproveText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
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
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  modalSub: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 16,
  },
  textInputArea: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#1E293B',
    textAlignVertical: 'top',
    height: 100,
    marginBottom: 20,
  },
  modalActionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtnCancel: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnCancelText: {
    fontWeight: '600',
    color: '#475569',
    fontSize: 14,
  },
  modalBtnConfirmReject: {
    flex: 1.5,
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnConfirmRejectText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 14,
  },
  modalBtnConfirmClarify: {
    flex: 1.5,
    backgroundColor: '#D97706',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalBtnConfirmClarifyText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 14,
  },
});
