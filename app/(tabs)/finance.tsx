import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useClaim } from '../../src/context/ClaimContext';
import { Ionicons } from '@expo/vector-icons';
import { ExpenseClaim } from '../../src/types';

export default function FinanceScreen() {
  const router = useRouter();
  const { filterClaims, validateClaimFinance, releasePayment } = useClaim();
  const [searchQuery, setSearchQuery] = useState('');

  // Finance view gets Approved and Pending Release claims
  const financeClaims = filterClaims('finance', searchQuery);

  const handleValidate = (id: string) => {
    Alert.alert(
      'Simulate SAP Financial Validation',
      `Run simulated SAP compliance checks and verify posting readiness for claim ${id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Validate Claim', 
          onPress: () => {
            validateClaimFinance(id);
            Alert.alert('Validation Successful', `Claim ${id} passed financial checks. Status changed to Pending Release.`);
          } 
        }
      ]
    );
  };

  const handleRelease = (id: string) => {
    Alert.alert(
      'Release Payment',
      `Authorize payment release and post payment document in SAP FI for claim ${id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Release Payment', 
          onPress: () => {
            releasePayment(id);
            Alert.alert('Payment Released', `Claim ${id} has been marked as Paid. Transaction recorded in workflow history.`);
          } 
        }
      ]
    );
  };

  const getStatusBadge = (status: ExpenseClaim['status']) => {
    switch (status) {
      case 'Approved':
        return { bg: '#D1FAE5', text: '#065F46' };
      case 'Pending Release':
        return { bg: '#FEF3C7', text: '#92400E' };
      default:
        return { bg: '#F1F5F9', text: '#475569' };
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <Text style={styles.pageTitle}>Finance Processing</Text>
        <Text style={styles.pageSubtitle}>Validate approved claims and release payments (SAP FI Simulation)</Text>
        
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by Claim ID, Employee, Cost Center..."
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
        {financeClaims.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="card-outline" size={54} color="#10B981" />
            <Text style={styles.emptyTitle}>All Payments Processed</Text>
            <Text style={styles.emptySub}>There are no approved or pending release claims requiring finance action right now.</Text>
          </View>
        ) : (
          financeClaims.map(claim => {
            const badge = getStatusBadge(claim.status);
            return (
              <View key={claim.id} style={styles.claimCard}>
                <TouchableOpacity 
                  style={styles.cardMainContent}
                  onPress={() => router.push(`/claim/${claim.id}`)}
                >
                  <View style={styles.cardHeader}>
                    <View>
                      <Text style={styles.claimId}>{claim.id}</Text>
                      <Text style={styles.employeeName}>{claim.employeeName} ({claim.department})</Text>
                    </View>
                    <View style={styles.amountBadgeCol}>
                      <Text style={styles.amount}>₹{claim.amount.toFixed(2)}</Text>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusText, { color: badge.text }]}>{claim.status}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.justificationBox}>
                    <Text style={styles.expenseType}>{claim.expenseType}</Text>
                    <Text style={styles.justification} numberOfLines={2}>{claim.justification}</Text>
                  </View>

                  <View style={styles.cardMetaRow}>
                    <Text style={styles.metaText}>Cost Center: {claim.costCenter}</Text>
                    <Text style={styles.metaText}>Date: {claim.claimDate}</Text>
                  </View>
                </TouchableOpacity>

                {/* Action Buttons based on Flow */}
                <View style={styles.actionsFooter}>
                  {claim.status === 'Approved' ? (
                    <TouchableOpacity style={styles.actionBtnValidate} onPress={() => handleValidate(claim.id)}>
                      <Ionicons name="shield-checkmark-outline" size={18} color="#005A9E" />
                      <Text style={styles.actionBtnValidateText}>Validate Claim (SAP Check)</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity style={styles.actionBtnRelease} onPress={() => handleRelease(claim.id)}>
                      <Ionicons name="cash-outline" size={18} color="#FFFFFF" />
                      <Text style={styles.actionBtnReleaseText}>Release Payment (SAP Pay)</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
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
  amountBadgeCol: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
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
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  actionsFooter: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
  },
  actionBtnValidate: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#005A9E',
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionBtnValidateText: {
    color: '#005A9E',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
  actionBtnRelease: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 12,
  },
  actionBtnReleaseText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    marginLeft: 6,
  },
});
