import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { PositionState } from '../pdr/positionTracker';
import { formatHeadingLabel } from '../pdr/headingDisplay';

interface DebugPanelProps {
  positionState: PositionState;
  weinbergK: number;
  useFixedStep: boolean;
  onUpdateK?: (newK: number) => void;
  onToggleFixedStep?: (useFixed: boolean) => void;
  sensorStatus?: {
    accelerometer: boolean;
    gyroscope: boolean;
    magnetometer: boolean;
  };
}

export const DebugPanel: React.FC<DebugPanelProps> = ({
  positionState,
  weinbergK,
  useFixedStep,
  onUpdateK,
  onToggleFixedStep,
  sensorStatus,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <TouchableOpacity
        style={styles.collapsedBadge}
        onPress={() => setCollapsed(false)}
        activeOpacity={0.8}
      >
        <Text style={styles.collapsedBadgeText}>📊 SHOW DEBUG READOUT</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>LIVE PDR SENSOR READOUT</Text>
          <View style={styles.liveTag}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>STREAMING</Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => setCollapsed(true)}
          style={styles.collapseBtn}
        >
          <Text style={styles.collapseBtnText}>HIDE</Text>
        </TouchableOpacity>
      </View>

      {/* Grid of live stats */}
      <View style={styles.grid}>
        {/* Step Count */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>STEPS</Text>
          <Text style={[styles.cellValue, { color: '#38bdf8' }]}>
            {positionState.totalSteps}
          </Text>
        </View>

        {/* Heading */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>HEADING</Text>
          <Text style={[styles.cellValue, { color: '#facc15' }]}>
            {formatHeadingLabel(positionState.headingDeg)}
          </Text>
        </View>

        {/* Position (x, y) */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>POSITION (X, Y)</Text>
          <Text style={[styles.cellValue, { color: '#4ade80' }]}>
            {positionState.x.toFixed(2)}m, {positionState.y.toFixed(2)}m
          </Text>
        </View>

        {/* Total Distance */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>DISTANCE</Text>
          <Text style={styles.cellValue}>
            {positionState.totalDistanceMeters.toFixed(2)} m
          </Text>
        </View>

        {/* Confidence % */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>CONFIDENCE</Text>
          <Text
            style={[
              styles.cellValue,
              {
                color:
                  positionState.confidencePercent > 70
                    ? '#4ade80'
                    : positionState.confidencePercent > 40
                    ? '#facc15'
                    : '#f87171',
              },
            ]}
          >
            {Math.round(positionState.confidencePercent)}%
          </Text>
        </View>

        {/* Uncertainty Radius */}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>UNCERTAINTY</Text>
          <Text style={styles.cellValue}>
            ±{positionState.uncertaintyRadiusMeters.toFixed(2)} m
          </Text>
        </View>
      </View>

      {/* Calibration Constant K Live Tuner */}
      <View style={styles.tunerRow}>
        <View>
          <Text style={styles.tunerTitle}>Weinberg Constant K: {weinbergK.toFixed(2)}</Text>
          <Text style={styles.tunerSub}>Tune against 10m calibration walk</Text>
        </View>
        {onUpdateK && (
          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.tunerBtn}
              onPress={() => onUpdateK(Math.max(0.2, parseFloat((weinbergK - 0.05).toFixed(2))))}
            >
              <Text style={styles.tunerBtnText}>-0.05</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.tunerBtn}
              onPress={() => onUpdateK(Math.min(1.0, parseFloat((weinbergK + 0.05).toFixed(2))))}
            >
              <Text style={styles.tunerBtnText}>+0.05</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Sensor Availability Footer */}
      {sensorStatus && (
        <View style={styles.sensorRow}>
          <Text style={styles.sensorLabel}>Sensors: </Text>
          <Text style={[styles.sensorItem, { color: sensorStatus.accelerometer ? '#4ade80' : '#f87171' }]}>
            Acc {sensorStatus.accelerometer ? '✓' : '✗'}
          </Text>
          <Text style={[styles.sensorItem, { color: sensorStatus.gyroscope ? '#4ade80' : '#f87171' }]}>
            Gyro {sensorStatus.gyroscope ? '✓' : '✗'}
          </Text>
          <Text style={[styles.sensorItem, { color: sensorStatus.magnetometer ? '#4ade80' : '#f87171' }]}>
            Mag {sensorStatus.magnetometer ? '✓' : '✗'}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    marginVertical: 6,
    width: '100%',
    borderWidth: 1,
    borderColor: '#334155',
  },
  collapsedBadge: {
    backgroundColor: '#1e293b',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignSelf: 'center',
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#475569',
  },
  collapsedBadgeText: {
    color: '#38bdf8',
    fontWeight: '700',
    fontSize: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064e3b',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    marginRight: 4,
  },
  liveText: {
    color: '#6ee7b7',
    fontSize: 9,
    fontWeight: '800',
  },
  collapseBtn: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  collapseBtnText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cell: {
    width: '31%',
    backgroundColor: '#0f172a',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cellLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '700',
  },
  cellValue: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 2,
  },
  tunerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  tunerTitle: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
  },
  tunerSub: {
    color: '#64748b',
    fontSize: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tunerBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tunerBtnText: {
    color: '#f1f5f9',
    fontSize: 11,
    fontWeight: '700',
  },
  sensorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  sensorLabel: {
    color: '#64748b',
    fontSize: 10,
    fontWeight: '700',
  },
  sensorItem: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 8,
  },
});
