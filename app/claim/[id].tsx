import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as WT from '../../src/components/WorkflowTimeline';

export default function ClaimDetailPage() {
  const params = useLocalSearchParams();
  const claimId = (params?.id as string) || params?.claimId || '';
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    if (!claimId) return;
    let mounted = true;
    const fetchClaim = async () => {
      setLoading(true);
      try {
        const resp = await fetch(`http://localhost:3000/api/claim-header/${claimId}?expand=CLAIMNAV`);
        if (!resp.ok) {
          const err = await resp.text();
          throw new Error(err || 'Failed to fetch claim');
        }
        const json = await resp.json();
        if (mounted) setData(json.d || json || null);
      } catch (e: any) {
        console.error('Failed to load claim detail', e);
        Alert.alert('Load error', e.message || String(e));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchClaim();
    return () => { mounted = false; };
  }, [claimId]);

  if (!claimId) return (
    <View style={styles.center}><Text style={styles.err}>No Claim ID supplied.</Text></View>
  );

  if (loading) return (
    <View style={styles.center}><ActivityIndicator size="large" color="#005A9E" /></View>
  );

  if (!data) return (
    <View style={styles.center}><Text style={styles.err}>Claim not found.</Text></View>
  );

  const header = data;
  const lines = data.CLAIMNAV?.results || data.CLAIMNAV || [];

  const formatDate = (value: string | undefined) => {
    if (!value) return '';
    const timestampMatch = value.match(/(\d+)/);
    if (timestampMatch) {
      return new Date(parseInt(timestampMatch[1], 10)).toISOString().split('T')[0];
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString().split('T')[0];
  };

  const handleOpenAttachment = async (ln: any) => {
    const mimetype = ln.Mimetype || ln.mimetype || 'application/pdf';
    const filename = ln.Filename || ln.filename || 'attachment.pdf';
    const value = ln.Value || ln.Value;
    if (!value) {
      Alert.alert('Attachment', 'No attachment data available');
      return;
    }
    const dataUri = `data:${mimetype};base64,${value}`;

    if (Platform.OS === 'web') {
      if (typeof document !== 'undefined' && document.createElement) {
        const a = document.createElement('a');
        a.href = dataUri;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
    }

    // Native fallback: try to open the data URI (may not work on all platforms)
    try {
      await Linking.openURL(dataUri);
    } catch (e) {
      Alert.alert('Attachment', 'Cannot open attachment on this platform. Please use the web app to download.');
    }
  };

  const TimelineComp = (WT as any)?.WorkflowTimeline || null;
  const normalizedStatus = header.Status === 'R' ? 'Rejected' : header.Status === 'A' ? 'Approved' : header.Status === 'N' ? 'Submitted' : header.Status;
  const canEdit = header.Status === 'R' || String(header.Status).toLowerCase() === 'rejected';
  const isRejectedClaim = canEdit;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Claim {header.ClaimId}</Text>
          <Text style={styles.sub}>{header.EmpName} • {formatDate(header.ClaimDate || header.CreatedOn)}</Text>
        </View>

        {canEdit ? (
          <TouchableOpacity style={styles.editBtn} onPress={() => router.push(`/(tabs)/create?claimId=${encodeURIComponent(header.ClaimId)}`)}>
            <Ionicons name="pencil" size={18} color="#FFFFFF" />
            <Text style={styles.editText}>Edit / Resubmit</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.cardRowItem}>
            <Text style={styles.label}>Total Amount</Text>
            <Text style={styles.value}>₹{parseFloat(header.TotalAmount || header.Total || 0).toFixed(2)}</Text>
          </View>
          <View style={styles.cardRowItem}>
            <Text style={styles.label}>Status</Text>
            <Text style={styles.value}>{normalizedStatus}</Text>
            {(header.Status === 'R' || String(header.Status).toLowerCase() === 'rejected') && (header.RejReason || header.Rejreason) ? (
              <View style={styles.rejectionBlock}>
                <Text style={styles.rejectionLabel}>Rejection Reason</Text>
                <Text style={styles.rejectionText}>{header.RejReason || header.Rejreason}</Text>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.cardRow}>
          <View style={styles.cardRowItem}>
            <Text style={styles.label}>Cost Center</Text>
            <Text style={styles.value}>{header.CostCenter || header.Costcenter || '-'}</Text>
          </View>
          <View style={styles.cardRowItem}>
            <Text style={styles.label}>Department</Text>
            <Text style={styles.value}>{header.Department || header.department || '-'}</Text>
          </View>
        </View>
        <View style={styles.cardRow}>
          <View style={styles.cardRowItem}>
            <Text style={styles.label}>Designation</Text>
            <Text style={styles.value}>{header.Designation || header.designation || '-'}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.section}>Line Items</Text>
      {lines.length === 0 && <Text style={styles.empty}>No line items</Text>}
      {lines.map((ln: any, idx: number) => (
        <View key={idx} style={styles.lineRow}>
          <View style={styles.lineRowHeader}>
            <Text style={styles.lineType}>{ln.ExpenseType || ln.ItemType || 'Other'}</Text>
            <Text style={styles.lineAmt}>₹{parseFloat(ln.Amount || ln.Value || 0).toFixed(2)}</Text>
          </View>
          <Text style={styles.lineDesc}>{ln.Description || ln.Description1 || ''}</Text>
          {isRejectedClaim && (ln.RejReason || ln.Rejreason || ln.Rej_Reason) ? (
            <Text style={styles.rejectionText}>{ln.RejReason || ln.Rejreason || ln.Rej_Reason}</Text>
          ) : null}
          {(ln.Filename || ln.Value) ? (
            <TouchableOpacity onPress={() => handleOpenAttachment(ln)}>
              <Text style={styles.attachmentText}>{ln.Filename ? `Attachment: ${ln.Filename}` : 'Attachment available'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}

      {/* Attachments and timeline might be returned via expanded payload */}
      {data.CLAIMNAV && data.CLAIMNAV.length > 0 && <View style={{ height: 8 }} />}

      {/* Workflow Timeline (render only if component exported correctly) */}
      {TimelineComp ? <TimelineComp events={header.workflowHistory || []} /> : null}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  err: { color: '#DC2626' },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  sub: { color: '#64748B', marginTop: 4 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  editBtn: { backgroundColor: '#005A9E', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, flexDirection: 'row', alignItems: 'center' },
  editText: { color: '#FFFFFF', marginLeft: 8, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  label: { fontSize: 12, color: '#64748B', marginTop: 8 },
  value: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  section: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginTop: 8, marginBottom: 6 },
  empty: { color: '#94A3B8' },
  lineRow: { backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 8 },
  lineRowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lineType: { fontWeight: '700', color: '#0F172A' },
  lineDesc: { color: '#475569', marginTop: 8 },
  lineAmt: { fontWeight: '800', color: '#0F172A' },
  attachmentText: { marginTop: 8, color: '#1D4ED8', fontSize: 13 },
  rejectionBlock: { marginTop: 8 },
  rejectionLabel: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  rejectionText: { marginTop: 4, color: '#DC2626', fontSize: 13, fontWeight: '600' },
});
