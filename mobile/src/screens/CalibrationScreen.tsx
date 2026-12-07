import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTracking } from '../state/TrackingContext';
import { FloorPlanView } from '../components/FloorPlanView';

interface CalibrationScreenProps {
  onStartTracking: () => void;
}

export const CalibrationScreen: React.FC<CalibrationScreenProps> = ({ onStartTracking }) => {
  const {
    floor,
    graph,
    isLoading,
    error,
    backendUrl,
    updateBackendUrl,
    loadOfflineFallback,
    retryFetch,
    startPoint,
    setStartPoint,
    startFigure8Calibration,
    finishFigure8Calibration,
    hardIronOffsets,
    sensorStatus,
    startTracking,
  } = useTracking();

  // Figure-8 countdown timer
  const [countdown, setCountdown] = useState<number | null>(null);
  const [calibFinished, setCalibFinished] = useState<boolean>(false);

  // IP Configuration modal
  const [showIpModal, setShowIpModal] = useState<boolean>(false);
  const [customIpInput, setCustomIpInput] = useState<string>(backendUrl ?? '');

  useEffect(() => {
    setCustomIpInput(backendUrl ?? '');
  }, [backendUrl]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (countdown !== null && countdown > 0) {
      interval = setInterval(() => {
        setCountdown((c) => (c !== null ? c - 1 : null));
      }, 1000);
    } else if (countdown === 0) {
      const offsets = finishFigure8Calibration();
      setCalibFinished(true);
      setCountdown(null);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [countdown, finishFigure8Calibration]);

  const handleStartFigure8 = () => {
    setCalibFinished(false);
    startFigure8Calibration();
    setCountdown(5);
  };

  const handleBegin = () => {
    startTracking();
    onStartTracking();
  };

  const handleSaveIp = () => {
    setShowIpModal(false);
    updateBackendUrl(customIpInput);
  };

  const canStart = calibFinished && startPoint !== null;

  // Render IP Configuration Modal
  const renderIpModal = () => (
    <Modal visible={showIpModal} transparent={true} animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>⚙️ Backend IP Configuration</Text>
          <Text style={styles.modalSubtitle}>
            Set your computer's local Wi-Fi IP address (port 4000)
          </Text>

          <Text style={styles.inputLabel}>Backend URL:</Text>
          <TextInput
            style={styles.textInput}
            value={customIpInput}
            onChangeText={setCustomIpInput}
            placeholder="http://<your-laptop-ip>:4000"
            placeholderTextColor="#64748b"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <View style={styles.ipModalBtnRow}>
            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={() => setShowIpModal(false)}
            >
              <Text style={styles.modalCancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalSaveBtn}
              onPress={handleSaveIp}
            >
              <Text style={styles.modalSaveBtnText}>Save & Reconnect</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Loading Screen
  if (isLoading) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        {renderIpModal()}
        <ActivityIndicator size="large" color="#38bdf8" />
        <Text style={styles.loadingTitle}>Connecting to CampusNav Backend</Text>
        <Text style={styles.loadingSub}>{backendUrl ?? 'Resolving backend URL...'}</Text>

        <View style={styles.loadingActionBox}>
          <TouchableOpacity
            style={styles.offlineDemoBtn}
            onPress={loadOfflineFallback}
            activeOpacity={0.8}
          >
            <Text style={styles.offlineDemoBtnText}>⚡ Use Offline Demo Map (Instant)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.changeIpBtn}
            onPress={() => setShowIpModal(true)}
          >
            <Text style={styles.changeIpBtnText}>✏️ Edit Backend IP Address</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Error Screen
  if (error || !floor) {
    return (
      <SafeAreaView style={styles.centerContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
        {renderIpModal()}
        <Text style={styles.errorIcon}>📡</Text>
        <Text style={styles.errorTitle}>Cannot Reach Backend</Text>
        <Text style={styles.errorText}>
          {error || 'Unable to load floor plan data.'}
        </Text>

        <View style={styles.troubleshootBox}>
          <Text style={styles.troubleshootTitle}>Connection Checklist:</Text>
          <Text style={styles.troubleshootItem}>
            • <Text style={styles.boldText}>Wi-Fi Required:</Text> Phone must be on Wi-Fi (not mobile data / LTE)
          </Text>
          <Text style={styles.troubleshootItem}>
            • <Text style={styles.boldText}>Same Network:</Text> Phone and PC must share the same network
          </Text>
          <Text style={styles.troubleshootItem}>
            • <Text style={styles.boldText}>Target URL:</Text> {backendUrl ?? 'Not configured (set EXPO_PUBLIC_API_URL or use Expo Go dev server)'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.primaryOfflineBtn}
          onPress={loadOfflineFallback}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryOfflineBtnText}>🚀 Continue with Offline Demo Map</Text>
          <Text style={styles.primaryOfflineBtnSub}>Full dead-reckoning positioning works without Wi-Fi</Text>
        </TouchableOpacity>

        <View style={styles.errorBtnRow}>
          <TouchableOpacity style={styles.retryBtn} onPress={retryFetch}>
            <Text style={styles.retryBtnText}>🔄 Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.editIpSecondaryBtn}
            onPress={() => setShowIpModal(true)}
          >
            <Text style={styles.editIpSecondaryBtnText}>✏️ Edit IP</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Main Screen
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      {renderIpModal()}

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.appTitle}>CampusNav PDR Demo</Text>
            <TouchableOpacity
              style={styles.ipBadge}
              onPress={() => setShowIpModal(true)}
            >
              <Text style={styles.ipBadgeText}>🌐 IP</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.subTitle}>Indoor Dead-Reckoning Positioning</Text>
        </View>

        {/* Sensor degraded warning if any */}
        {sensorStatus.error && (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>⚠️ {sensorStatus.error}</Text>
          </View>
        )}

        {/* Step 1: Magnetometer Figure-8 Calibration */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, calibFinished && styles.stepBadgeDone]}>
              <Text style={styles.stepBadgeText}>1</Text>
            </View>
            <Text style={styles.stepTitle}>Compass Hard-Iron Calibration</Text>
          </View>
          <Text style={styles.stepDesc}>
            Rotate your phone in a continuous figure-8 motion in the air to calibrate
            the magnetometer against indoor metal interference.
          </Text>

          <View style={styles.calibActionRow}>
            {countdown !== null ? (
              <View style={styles.countdownBox}>
                <Text style={styles.countdownNumber}>{countdown}</Text>
                <Text style={styles.countdownLabel}>Keep waving in figure-8 motion...</Text>
              </View>
            ) : calibFinished ? (
              <View style={styles.calibDoneRow}>
                <Text style={styles.calibDoneBadge}>✓ COMPASS CALIBRATED</Text>
                <TouchableOpacity onPress={handleStartFigure8}>
                  <Text style={styles.reCalibLink}>Recalibrate</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.calibBtn}
                onPress={handleStartFigure8}
                activeOpacity={0.8}
              >
                <Text style={styles.calibBtnText}>♾️ Start 5s Figure-8 Motion</Text>
              </TouchableOpacity>
            )}
          </View>

          {hardIronOffsets.isCalibrated && (
            <Text style={styles.offsetInfo}>
              Offset Bias: X={hardIronOffsets.offsetX.toFixed(1)} μT, Y={hardIronOffsets.offsetY.toFixed(1)} μT
            </Text>
          )}
        </View>

        {/* Step 2: Select Starting Location */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepBadge, startPoint && styles.stepBadgeDone]}>
              <Text style={styles.stepBadgeText}>2</Text>
            </View>
            <Text style={styles.stepTitle}>Select Starting Location</Text>
          </View>
          <Text style={styles.stepDesc}>
            Tap your initial position on the floor plan below. Dead-reckoning tracks movement relative to this ground-truth anchor.
          </Text>

          <FloorPlanView
            floor={floor}
            graph={graph}
            selectedPoint={startPoint}
            onSelectPosition={(pt) => setStartPoint(pt)}
            interactive={true}
          />

          {startPoint && (
            <View style={styles.selectedPointTag}>
              <Text style={styles.selectedPointText}>
                Selected Origin: ({startPoint.x.toFixed(1)}m, {startPoint.y.toFixed(1)}m)
              </Text>
            </View>
          )}
        </View>

        {/* Start Button */}
        <TouchableOpacity
          style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
          disabled={!canStart}
          onPress={handleBegin}
          activeOpacity={0.8}
        >
          <Text style={styles.startBtnText}>
            {!calibFinished
              ? 'Complete Step 1 (Figure-8) to Continue'
              : !startPoint
              ? 'Select Starting Point on Map'
              : '🚀 START LIVE TRACKING'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    marginBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#38bdf8',
    letterSpacing: 0.5,
  },
  subTitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 2,
  },
  ipBadge: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  ipBadgeText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
  },
  loadingTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 16,
  },
  loadingSub: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  loadingActionBox: {
    marginTop: 28,
    width: '100%',
    maxWidth: 320,
    gap: 12,
  },
  offlineDemoBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  offlineDemoBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  changeIpBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  changeIpBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  errorIcon: {
    fontSize: 44,
    marginBottom: 10,
  },
  errorTitle: {
    color: '#f87171',
    fontSize: 20,
    fontWeight: '800',
  },
  errorText: {
    color: '#cbd5e1',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  troubleshootBox: {
    backgroundColor: '#1e293b',
    padding: 14,
    borderRadius: 10,
    marginTop: 14,
    width: '100%',
    borderWidth: 1,
    borderColor: '#334155',
  },
  troubleshootTitle: {
    color: '#e2e8f0',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  troubleshootItem: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 4,
    lineHeight: 18,
  },
  boldText: {
    color: '#f1f5f9',
    fontWeight: '700',
  },
  primaryOfflineBtn: {
    backgroundColor: '#10b981',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginTop: 16,
  },
  primaryOfflineBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  primaryOfflineBtnSub: {
    color: '#d1fae5',
    fontSize: 11,
    marginTop: 2,
  },
  errorBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    width: '100%',
  },
  retryBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  retryBtnText: {
    color: '#f1f5f9',
    fontWeight: '700',
    fontSize: 13,
  },
  editIpSecondaryBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#475569',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  editIpSecondaryBtnText: {
    color: '#38bdf8',
    fontWeight: '700',
    fontSize: 13,
  },
  warningBanner: {
    backgroundColor: '#451a03',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#b45309',
  },
  warningText: {
    color: '#fde68a',
    fontSize: 12,
  },
  stepCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  stepBadgeDone: {
    backgroundColor: '#10b981',
  },
  stepBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  stepTitle: {
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: '800',
  },
  stepDesc: {
    color: '#94a3b8',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  calibActionRow: {
    marginTop: 4,
  },
  calibBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  calibBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  countdownBox: {
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  countdownNumber: {
    color: '#38bdf8',
    fontSize: 32,
    fontWeight: '900',
  },
  countdownLabel: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  calibDoneRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#064e3b',
    padding: 10,
    borderRadius: 8,
  },
  calibDoneBadge: {
    color: '#6ee7b7',
    fontWeight: '800',
    fontSize: 12,
  },
  reCalibLink: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  offsetInfo: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 8,
  },
  selectedPointTag: {
    backgroundColor: '#0f172a',
    padding: 8,
    borderRadius: 6,
    marginTop: 8,
    alignItems: 'center',
  },
  selectedPointText: {
    color: '#f472b6',
    fontWeight: '700',
    fontSize: 12,
  },
  startBtn: {
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  startBtnDisabled: {
    backgroundColor: '#334155',
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  inputLabel: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#f8fafc',
    fontSize: 14,
    marginBottom: 20,
  },
  ipModalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
  },
  modalCancelBtnText: {
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: 13,
  },
  modalSaveBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  modalSaveBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
});
