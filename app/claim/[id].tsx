import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useClaim } from '../../src/context/ClaimContext';
import { WorkflowTimeline } from '../../src/components/WorkflowTimeline';
import { Ionicons } from '@expo/vector-icons';
import { ExpenseClaim } from '../../src/types';

export default function ClaimDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getClaimById } = useClaim();

  const claim = getClaimById(id || '');

  if (!claim) {
    return (
      <View style={styles.notFoundContainer}>
        <Ionicons name="alert-circle-outline" size={54} color="#94A3B8" />
        <Text style={styles.notFoundTitle}>Claim Not Found</Text>
        <Text style={styles.notFoundSub}>The requested claim ID does not exist or has been deleted.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const getStatusBadge = (status: ExpenseClaim['status']) => {
    switch (status) {
      case 'Approved':
      case 'Paid':
        return { bg: '#D1FAE5', text: '#065F46' };
      case 'Pending Release':
        return { bg: '#FEF3C7', text: '#92400E' };
      case 'Submitted':
        return { bg: '#DBEAFE', text: '#1E40AF' };
      case 'Rejected':
        return { bg: '#FEE2E2', text: '#991B1B' };
      default:
        return { bg: '#F1F5F9', text: '#475569' };
    }
  };

  const badge = getStatusBadge(claim.status);

  const handleViewAttachment = (name: string, uri: string) => {
    Alert.alert(
      'Document Viewer',
      `Opening attachment: ${name}\n\nURL: ${uri}\n\n(Simulating PDF document render in Fiori view)`,
      [{ text: 'Close', style: 'cancel' }]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <View>
            <Text style={styles.claimIdText}>{claim.id}</Text>
            <Text style={styles.expenseTypeText}>{claim.expenseType}</Text>
          </View>
          <View style={styles.amountCol}>
            <Text style={styles.amountText}>${claim.amount.toFixed(2)}</Text>
            <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.statusText, { color: badge.text }]}>{claim.status}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.label}>BUSINESS JUSTIFICATION</Text>
        <Text style={styles.justificationText}>{claim.justification}</Text>

        <View style={styles.divider} />

        <View style={styles.gridInfo}>
          <View style={styles.gridCol}>
            <Text style={styles.label}>EMPLOYEE NAME</Text>
            <Text style={styles.value}>{claim.employeeName}</Text>
          </View>
          <View style={styles.gridCol}>
            <Text style={styles.label}>EMPLOYEE ID</Text>
            <Text style={styles.value}>{claim.employeeId}</Text>
          </View>
        </View>

        <View style={styles.gridInfo}>
          <View style={styles.gridCol}>
            <Text style={styles.label}>DEPARTMENT</Text>
            <Text style={styles.value}>{claim.department}</Text>
          </View>
          <View style={styles.gridCol}>
            <Text style={styles.label}>COST CENTER</Text>
            <Text style={styles.value}>{claim.costCenter}</Text>
          </View>
        </View>

        <View style={styles.gridInfo}>
          <View style={styles.gridCol}>
            <Text style={styles.label}>DESIGNATION</Text>
            <Text style={styles.value}>{claim.designation}</Text>
          </View>
          <View style={styles.gridCol}>
            <Text style={styles.label}>CLAIM DATE</Text>
            <Text style={styles.value}>{claim.claimDate}</Text>
          </View>
        </View>
      </View>

      {/* Attachments Section */}
      <View style={styles.attachmentsCard}>
        <Text style={styles.cardTitle}>Supporting Documents</Text>
        {claim.attachments.length === 0 ? (
          <Text style={styles.noAttachmentsText}>No attachments provided for this claim.</Text>
        ) : (
          claim.attachments.map(att => (
            <TouchableOpacity 
              key={att.id} 
              style={styles.attachmentItem}
              onPress={() => handleViewAttachment(att.name, att.uri)}
            >
              <View style={styles.attachmentItemLeft}>
                <Ionicons name="document-text" size={24} color="#005A9E" />
                <View style={styles.attachmentTextCol}>
                  <Text style={styles.attachmentItemName}>{att.name}</Text>
                  <Text style={styles.attachmentItemSize}>
                    {att.size ? `${(att.size / 1024).toFixed(1)} KB` : 'PDF Document'}
                  </Text>
                </View>
              </View>
              <Ionicons name="eye-outline" size={22} color="#005A9E" />
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Workflow Timeline (BR-015, BR-016) */}
      <WorkflowTimeline events={claim.workflowHistory} />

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
  notFoundContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  notFoundTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 14,
    marginBottom: 6,
  },
  notFoundSub: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 24,
  },
  backBtn: {
    backgroundColor: '#005A9E',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 16,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  claimIdText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  expenseTypeText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  amountCol: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 4,
  },
  justificationText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 16,
  },
  gridInfo: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  gridCol: {
    flex: 1,
  },
  value: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  attachmentsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 14,
  },
  noAttachmentsText: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  attachmentItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  attachmentTextCol: {
    marginLeft: 12,
  },
  attachmentItemName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  attachmentItemSize: {
    fontSize: 12,
    color: '#94A3B8',
  },
});
