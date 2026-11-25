import { StyleSheet } from 'react-native';

export const evidenceStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F9F7',
  },
  container: {
    padding: 18,
    paddingBottom: 36,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1D3442',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#4A5D68',
    lineHeight: 20,
  },
  topTabRow: {
    flexDirection: 'row',
    backgroundColor: '#E7ECE9',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
    gap: 6,
  },
  topTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  topTabBtnActive: {
    backgroundColor: '#1D3442',
  },
  topTabText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1D3442',
  },
  topTabTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E7ECE9',
    marginBottom: 20,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1D3442',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeIdle: {
    backgroundColor: '#E7ECE9',
  },
  badgeRecording: {
    backgroundColor: '#B33A45',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D3442',
  },
  badgeTextRecording: {
    color: '#FFFFFF',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5D0',
    alignItems: 'center',
    backgroundColor: '#F7F9F7',
  },
  toggleBtnActive: {
    backgroundColor: '#1D3442',
    borderColor: '#1D3442',
  },
  toggleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1D3442',
  },
  toggleBtnTextActive: {
    color: '#FFFFFF',
  },
  disabledOpacity: {
    opacity: 0.45,
  },
  permissionRow: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: '#F7F9F7',
    borderRadius: 6,
    marginBottom: 14,
  },
  permissionLabel: {
    fontSize: 13,
    color: '#1D3442',
  },
  permissionGrantedText: {
    fontWeight: '700',
    color: '#267D78',
  },
  permissionDeniedText: {
    fontWeight: '700',
    color: '#B33A45',
  },
  cameraContainer: {
    height: 220,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#1D3442',
    marginBottom: 14,
  },
  cameraPreview: {
    flex: 1,
  },
  cameraOverlayTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(29, 52, 66, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cameraOverlayText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  timerBox: {
    alignItems: 'center',
    paddingVertical: 16,
    backgroundColor: '#F7F9F7',
    borderRadius: 10,
    marginBottom: 14,
  },
  timerMain: {
    fontSize: 38,
    fontWeight: '700',
    color: '#1D3442',
    fontVariant: ['tabular-nums'],
  },
  timerSub: {
    fontSize: 13,
    color: '#4A5D68',
    marginTop: 4,
  },
  foregroundNotice: {
    fontSize: 12,
    color: '#267D78',
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  startButton: {
    backgroundColor: '#267D78',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  activeControls: {
    gap: 10,
  },
  stopButton: {
    backgroundColor: '#B33A45',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  stopButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  simButton: {
    backgroundColor: '#BC8734',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  simButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  vaultHeader: {
    marginBottom: 12,
  },
  vaultHint: {
    fontSize: 13,
    color: '#4A5D68',
    marginTop: 2,
  },
  emptyVaultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E7ECE9',
    alignItems: 'center',
  },
  emptyVaultText: {
    fontSize: 14,
    color: '#4A5D68',
    textAlign: 'center',
  },
  evidenceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7ECE9',
    marginBottom: 10,
  },
  evidenceTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  evidenceId: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1D3442',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
  },
  statusDraft: {
    backgroundColor: '#E7ECE9',
  },
  statusLocked: {
    backgroundColor: '#1D3442',
  },
  statusPillTextDraft: {
    fontSize: 11,
    fontWeight: '700',
    color: '#267D78',
  },
  statusPillTextLocked: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  evidenceMeta: {
    fontSize: 13,
    color: '#4A5D68',
    marginBottom: 4,
  },
  evidenceHash: {
    fontSize: 12,
    color: '#6C7D86',
  },
  adminSyncTag: {
    fontSize: 12,
    fontWeight: '600',
    color: '#267D78',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(29, 52, 66, 0.55)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '88%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1D3442',
    marginBottom: 12,
  },
  videoPlaybackBox: {
    height: 200,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#000000',
    marginBottom: 12,
  },
  videoPlaybackPlayer: {
    flex: 1,
  },
  audioPlaybackBox: {
    backgroundColor: '#F7F9F7',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E7ECE9',
    marginBottom: 14,
  },
  audioProgressTrack: {
    height: 24,
    justifyContent: 'center',
    marginBottom: 6,
  },
  audioProgressRail: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5D0',
    overflow: 'visible',
  },
  audioProgressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#267D78',
  },
  audioProgressThumb: {
    position: 'absolute',
    top: -5,
    marginLeft: -8,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#1D3442',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  audioTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  audioTimeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A5D68',
    fontVariant: ['tabular-nums'],
  },
  detailRow: {
    fontSize: 14,
    color: '#1D3442',
    marginBottom: 8,
  },
  detailLabel: {
    fontWeight: '700',
  },
  modalActions: {
    marginTop: 14,
    gap: 10,
  },
  playBtn: {
    backgroundColor: '#267D78',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  playBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  deleteBtn: {
    backgroundColor: '#B33A45',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  lockedBanner: {
    backgroundColor: '#E7ECE9',
    padding: 10,
    borderRadius: 8,
  },
  lockedBannerText: {
    color: '#1D3442',
    fontSize: 13,
    fontWeight: '600',
  },
  closeModalBtn: {
    backgroundColor: '#1D3442',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeModalBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});