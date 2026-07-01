import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useClaim } from '../../src/context/ClaimContext';
import { ExpenseClaim } from '../../src/types';

const EXPENSE_TYPES = ['All', 'Travel & Accommodation', 'Meals & Per Diem', 'Client Entertainment', 'Office Supplies', 'Hardware Reimbursement', 'Software Subscriptions'];
const STATUSES = ['All', 'Draft', 'Submitted', 'Approved', 'Pending Release', 'Paid', 'Rejected'];

export default function MyClaimsScreen() {
  const router = useRouter();
  const { filterClaims } = useClaim();

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedExpenseType, setSelectedExpenseType] = useState('All');
  const getInitialStatus = () => {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        const sp = new URLSearchParams(window.location.search);
        const s = sp.get('status');
        return s || 'All';
      }
    } catch (e) {}
    return 'All';
  };

  const [selectedStatus, setSelectedStatus] = useState(getInitialStatus);
  
  // Modal states for filters on mobile
  const [typeFilterModal, setTypeFilterModal] = useState(false);
  const [statusFilterModal, setStatusFilterModal] = useState(false);

  // Update selected status if the URL search changes (web)
  React.useEffect(() => {
    const onChange = () => setSelectedStatus(getInitialStatus());
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', onChange);
      window.addEventListener('pushstate' as any, onChange);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('popstate', onChange);
        window.removeEventListener('pushstate' as any, onChange);
      }
    };
  }, []);

  const filteredClaims = filterClaims('employee', searchQuery, selectedExpenseType, selectedStatus);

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

  const handleExportExcel = () => {
    Alert.alert('Export to Excel', 'Simulating export... The filtered claims list has been exported to an Excel spreadsheet successfully.');
  };

  const handleAdvancedSort = () => {
    Alert.alert('Advanced Sorting', 'Sorting placeholder activated. Claims are sorted by Submission Date (Latest first).');
  };

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <Text style={styles.pageTitle}>My Submitted Claims</Text>
        
        {/* Search Bar (BR-007) */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by Claim ID, Cost Center, or Type..."
            placeholderTextColor="#94A3B8"
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter & Action Bar (BR-008) */}
        <View style={styles.filterActionsBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
            {/* Expense Type Filter */}
            <TouchableOpacity style={styles.filterPill} onPress={() => setTypeFilterModal(true)}>
              <Text style={styles.filterPillLabel}>Type: {selectedExpenseType}</Text>
              <Ionicons name="chevron-down" size={14} color="#005A9E" />
            </TouchableOpacity>

            {/* Status Filter */}
            <TouchableOpacity style={styles.filterPill} onPress={() => setStatusFilterModal(true)}>
              <Text style={styles.filterPillLabel}>Status: {selectedStatus}</Text>
              <Ionicons name="chevron-down" size={14} color="#005A9E" />
            </TouchableOpacity>

            {/* Advanced Sort Placeholder */}
            <TouchableOpacity style={styles.actionPill} onPress={handleAdvancedSort}>
              <Ionicons name="funnel-outline" size={14} color="#475569" />
              <Text style={styles.actionPillLabel}>Sort</Text>
            </TouchableOpacity>

            {/* Export to Excel Placeholder */}
            <TouchableOpacity style={styles.actionPillExcel} onPress={handleExportExcel}>
              <Ionicons name="download-outline" size={14} color="#059669" />
              <Text style={styles.actionPillExcelLabel}>Export Excel</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* Claims List */}
      <ScrollView style={styles.listContainer} contentContainerStyle={styles.listContent}>
        {filteredClaims.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={48} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No Claims Found</Text>
            <Text style={styles.emptySub}>No expense claims match your active search or filter criteria.</Text>
          </View>
        ) : (
          filteredClaims.map(claim => {
            const badge = getStatusBadge(claim.status);
            return (
              <TouchableOpacity
                key={claim.id}
                style={styles.claimCard}
                onPress={() => router.push(`/claim/${claim.id}`)}
              >
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.claimId}>{claim.id}</Text>
                    <Text style={styles.claimType}>{claim.expenseType}</Text>
                  </View>
                  <View style={styles.amountBadgeCol}>
                    <Text style={styles.amount}>₹{claim.amount.toFixed(2)}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.statusText, { color: badge.text }]}>{claim.status}</Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.justification} numberOfLines={2}>{claim.justification}</Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.metaText}>Cost Center: {claim.costCenter}</Text>
                  <Text style={styles.metaText}>Submitted: {claim.claimDate}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Expense Type Filter Modal */}
      <Modal visible={typeFilterModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setTypeFilterModal(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>Filter by Expense Type</Text>
            {EXPENSE_TYPES.map(item => (
              <TouchableOpacity
                key={item}
                style={styles.modalOption}
                onPress={() => {
                  setSelectedExpenseType(item);
                  setTypeFilterModal(false);
                }}
              >
                <Text style={styles.modalOptionText}>{item}</Text>
                {selectedExpenseType === item && <Ionicons name="checkmark" size={20} color="#005A9E" />}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Status Filter Modal */}
      <Modal visible={statusFilterModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setStatusFilterModal(false)}>
          <View style={styles.modalBox}>
            <Text style={styles.modalBoxTitle}>Filter by Status</Text>
            {STATUSES.map(item => (
              <TouchableOpacity
                key={item}
                style={styles.modalOption}
                onPress={() => {
                  setSelectedStatus(item);
                  setStatusFilterModal(false);
                }}
              >
                <Text style={styles.modalOptionText}>{item}</Text>
                {selectedStatus === item && <Ionicons name="checkmark" size={20} color="#005A9E" />}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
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
    marginBottom: 12,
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
  filterActionsBar: {
    flexDirection: 'row',
  },
  filterScroll: {
    gap: 8,
    paddingVertical: 4,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  filterPillLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#005A9E',
    marginRight: 4,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  actionPillLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginLeft: 4,
  },
  actionPillExcel: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  actionPillExcelLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#059669',
    marginLeft: 4,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#475569',
    marginTop: 12,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    maxWidth: 260,
  },
  claimCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  claimId: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  claimType: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  amountBadgeCol: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  justification: {
    fontSize: 13,
    color: '#334155',
    marginBottom: 14,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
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
    borderRadius: 16,
    padding: 20,
  },
  modalBoxTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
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
});
