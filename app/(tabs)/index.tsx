import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useClaim } from '../../src/context/ClaimContext';
import { ExpenseClaim } from '../../src/types';

export default function DashboardScreen() {
  const router = useRouter();
  const { kpis, claims } = useClaim();
  const { activeRole, currentUser, logout } = useAuth();
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  const handleLogout = () => {
    const completeLogout = () => {
      logout();
      router.replace('/login');
    };
    // Open centered modal for confirmation
    setLogoutModalVisible(true);
  };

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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerSection}>
        <View style={styles.userRow}>
          <View style={styles.userInfo}>
            <View style={styles.userIcon}>
              <Ionicons name="person" size={20} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.userLabel}>Logged in as</Text>
              <Text style={styles.userText}>{currentUser?.employeeId || 'Unknown User'}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color="#005A9E" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Modal visible={logoutModalVisible} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setLogoutModalVisible(false)}>
          <View style={styles.logoutModalBox}>
            <Text style={styles.logoutModalTitle}>Are you sure you want to logout?</Text>
            <View style={styles.logoutModalActions}>
              <TouchableOpacity style={styles.logoutModalCancel} onPress={() => setLogoutModalVisible(false)}>
                <Text style={styles.logoutModalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.logoutModalConfirm} onPress={() => { setLogoutModalVisible(false); logout(); router.replace('/login'); }}>
                <Text style={styles.logoutModalConfirmText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* KPI Cards Section (BR-001) */}
      <Text style={styles.sectionTitle}>Key Performance Indicators</Text>
      <View style={styles.kpiGrid}>
        <View style={[styles.kpiCard, styles.cardBlue]}>
          <Text style={styles.kpiCount}>{kpis.total}</Text>
          <Text style={styles.kpiLabel}>Total Claims</Text>
          <Ionicons name="documents-outline" size={24} color="#005A9E" style={styles.kpiIcon} />
        </View>

        <View style={[styles.kpiCard, styles.cardYellow]}>
          <Text style={styles.kpiCount}>{kpis.pending}</Text>
          <Text style={styles.kpiLabel}>Pending Approval</Text>
          <Ionicons name="time-outline" size={24} color="#D97706" style={styles.kpiIcon} />
        </View>

        <View style={[styles.kpiCard, styles.cardGreen]}>
          <Text style={styles.kpiCount}>{kpis.approved}</Text>
          <Text style={styles.kpiLabel}>Approved / Pending Pay</Text>
          <Ionicons name="checkmark-circle-outline" size={24} color="#059669" style={styles.kpiIcon} />
        </View>

        <View style={[styles.kpiCard, styles.cardEmerald]}>
          <Text style={styles.kpiCount}>{kpis.paid}</Text>
          <Text style={styles.kpiLabel}>Paid Claims</Text>
          <Ionicons name="cash-outline" size={24} color="#10B981" style={styles.kpiIcon} />
        </View>

        <TouchableOpacity style={[styles.kpiCard, styles.cardRed]} onPress={() => router.push('/(tabs)/my-claims?status=Rejected')}>
          <Text style={styles.kpiCount}>{kpis.rejected}</Text>
          <Text style={styles.kpiLabel}>Rejected Claims</Text>
          <Ionicons name="close-circle-outline" size={24} color="#DC2626" style={styles.kpiIcon} />
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.actionBanner}>
        <View style={styles.bannerTextCol}>
          <Text style={styles.bannerTitle}>Need to submit a reimbursement?</Text>
          <Text style={styles.bannerSub}>Attach receipts and route to your manager instantly.</Text>
        </View>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => {
            router.push('/(tabs)/create');
          }}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionBtnText}>Create Claim</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Claims Section */}
      <View style={styles.recentSectionHeader}>
        <Text style={styles.sectionTitle}>Recent Claims Activity</Text>
        {activeRole === 'employee' && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/my-claims')}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.recentList}>
        {claims.slice(0, 5).map(claim => {
          const badge = getStatusBadge(claim.status);
          return (
            <TouchableOpacity
              key={claim.id}
              style={styles.claimRow}
              onPress={() => router.push(`/claim/${claim.id}`)}
            >
              <View style={styles.claimLeft}>
                <Text style={styles.claimId}>{claim.id} • {claim.expenseType}</Text>
                <Text style={styles.claimDesc} numberOfLines={1}>{claim.justification}</Text>
                <Text style={styles.claimMeta}>{claim.employeeName} | Date: {claim.claimDate}</Text>
              </View>
              <View style={styles.claimRight}>
                <Text style={styles.claimAmount}>₹{claim.amount.toFixed(2)}</Text>
                <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.statusText, { color: badge.text }]}>{claim.status}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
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
  headerSection: {
    marginBottom: 20,
  },
  appSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005A9E',
    letterSpacing: 1,
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  kpiCard: {
    flexGrow: 1,
    width: '46%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardBlue: { borderBottomWidth: 4, borderBottomColor: '#005A9E' },
  cardYellow: { borderBottomWidth: 4, borderBottomColor: '#D97706' },
  cardGreen: { borderBottomWidth: 4, borderBottomColor: '#059669' },
  cardEmerald: { borderBottomWidth: 4, borderBottomColor: '#10B981' },
  cardRed: { borderBottomWidth: 4, borderBottomColor: '#DC2626' },
  userRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#005A9E',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  userLabel: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 2,
  },
  userText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  logoutText: {
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#005A9E',
  },
  kpiCount: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  kpiLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  kpiIcon: {
    position: 'absolute',
    top: 16,
    right: 16,
    opacity: 0.2,
  },
  actionBanner: {
    backgroundColor: '#005A9E',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  bannerTextCol: {
    flex: 1,
    marginRight: 16,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  bannerSub: {
    fontSize: 13,
    color: '#E0F2FE',
    lineHeight: 18,
  },
  actionBtn: {
    backgroundColor: '#002E5D',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    marginLeft: 4,
  },
  recentSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#005A9E',
  },
  recentList: {
    gap: 10,
  },
  claimRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  claimLeft: {
    flex: 1,
    marginRight: 12,
  },
  claimId: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  claimDesc: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 6,
  },
  claimMeta: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  claimRight: {
    alignItems: 'flex-end',
  },
  claimAmount: {
    fontSize: 16,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  logoutModalBox: {
    width: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  logoutModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
    textAlign: 'center',
  },
  logoutModalActions: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    gap: 12,
  },
  logoutModalCancel: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  logoutModalCancelText: {
    color: '#334155',
    fontWeight: '700',
  },
  logoutModalConfirm: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#DC2626',
  },
  logoutModalConfirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
