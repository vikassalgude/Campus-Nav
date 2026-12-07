import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Modal,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTracking } from '../state/TrackingContext';
import { FloorPlanView } from '../components/FloorPlanView';
import { DebugPanel } from '../components/DebugPanel';

interface TrackingScreenProps {
  onBackToCalibration: () => void;
}

export const TrackingScreen: React.FC<TrackingScreenProps> = ({ onBackToCalibration }) => {
  const {
    floor,
    graph,
    positionState,
    weinbergK,
    useFixedStep,
    updateWeinbergK,
    toggleFixedStep,
    sensorStatus,
    recalibrate,
    stopTracking,
  } = useTracking();

  const [isRecalibratingMode, setIsRecalibratingMode] = useState<boolean>(false);
  const [showSummaryModal, setShowSummaryModal] = useState<boolean>(false);
  const [recalibrationCount, setRecalibrationCount] = useState<number>(0);

  const handleRecalibrateTap = (pt: { x: number; y: number }) => {
    recalibrate(pt);
    setRecalibrationCount((c) => c + 1);
    setIsRecalibratingMode(false);
  };

  const handleStop = () => {
    stopTracking();
    setShowSummaryModal(true);
  };

  const handleCloseSummary = () => {
    setShowSummaryModal(false);
    onBackToCalibration();
  };

  if (!floor) return null;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Screen Header */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.topBarTitle}>CampusNav Live Tracking</Text>
          <Text style={styles.topBarSub}>
            Floor 0 • {floor.widthMeters}m × {floor.heightMeters}m
          </Text>
        </View>

        <TouchableOpacity
          style={styles.stopBtn}
          onPress={handleStop}
          activeOpacity={0.8}
        >
          <Text style={styles.stopBtnText}>⏹ STOP</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Recalibrate Notice Banner */}
        {isRecalibratingMode ? (
          <View style={styles.recalibBanner}>
            <Text style={styles.recalibBannerText}>
              📍 RECALIBRATION MODE: Tap your exact current landmark on the floor plan
            </Text>
            <TouchableOpacity
              style={styles.cancelRecalibBtn}
              onPress={() => setIsRecalibratingMode(false)}
            >
              <Text style={styles.cancelRecalibText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.driftNotice}>
            <Text style={styles.driftNoticeText}>
              ℹ️ Dead-reckoning drifts over time. The expanding dashed ring reflects uncertainty.
            </Text>
          </View>
        )}

        {/* 2D SVG Floor Plan with Live Moving Dot */}
        <FloorPlanView
          floor={floor}
          graph={graph}
          currentPosition={positionState}
          onSelectPosition={isRecalibratingMode ? handleRecalibrateTap : undefined}
          interactive={isRecalibratingMode}
        />

        {/* Controls Bar */}
        <View style={styles.actionBar}>
          <TouchableOpacity
            style={[
              styles.recalibActionBtn,
              isRecalibratingMode && styles.recalibActionBtnActive,
            ]}
            onPress={() => setIsRecalibratingMode((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Text style={styles.recalibActionBtnText}>
              {isRecalibratingMode ? '✕ Cancel Tap' : '🎯 Tap Map to Recalibrate'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Live Debug Readout Panel */}
        <DebugPanel
          positionState={positionState}
          weinbergK={weinbergK}
          useFixedStep={useFixedStep}
          onUpdateK={updateWeinbergK}
          onToggleFixedStep={toggleFixedStep}
          sensorStatus={sensorStatus}
        />
      </ScrollView>

      {/* Session Summary Modal */}
      <Modal
        visible={showSummaryModal}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>🏁 Tracking Session Ended</Text>
            <Text style={styles.modalSubtitle}>Dead-Reckoning Summary</Text>

            <View style={styles.summaryGrid}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total Steps</Text>
                <Text style={styles.summaryValue}>{positionState.totalSteps}</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Distance Walked</Text>
                <Text style={styles.summaryValue}>
                  {positionState.totalDistanceMeters.toFixed(2)} m
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Final Position</Text>
                <Text style={styles.summaryValue}>
                  ({positionState.x.toFixed(1)}, {positionState.y.toFixed(1)})
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Recalibrations</Text>
                <Text style={styles.summaryValue}>{recalibrationCount}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={handleCloseSummary}
              activeOpacity={0.8}
            >
              <Text style={styles.modalCloseBtnText}>Return to Start Screen</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  topBarTitle: {
    color: '#38bdf8',
    fontSize: 18,
    fontWeight: '900',
  },
  topBarSub: {
    color: '#64748b',
    fontSize: 12,
  },
  stopBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  stopBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 12,
  },
  content: {
    padding: 14,
    paddingBottom: 30,
  },
  recalibBanner: {
    backgroundColor: '#ec4899',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recalibBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  cancelRecalibBtn: {
    marginLeft: 8,
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  cancelRecalibText: {
    color: '#db2777',
    fontSize: 11,
    fontWeight: '800',
  },
  driftNotice: {
    backgroundColor: '#1e293b',
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#38bdf8',
  },
  driftNoticeText: {
    color: '#94a3b8',
    fontSize: 11,
  },
  actionBar: {
    marginVertical: 8,
  },
  recalibActionBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  recalibActionBtnActive: {
    backgroundColor: '#db2777',
  },
  recalibActionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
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
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  modalSubtitle: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  summaryItem: {
    width: '48%',
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 8,
  },
  summaryLabel: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
  },
  summaryValue: {
    color: '#38bdf8',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  modalCloseBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
});
