import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { TrackingProvider } from './src/state/TrackingContext';
import { CalibrationScreen } from './src/screens/CalibrationScreen';
import { TrackingScreen } from './src/screens/TrackingScreen';

function MainApp() {
  const [currentScreen, setCurrentScreen] = useState<'calibration' | 'tracking'>('calibration');

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      {currentScreen === 'calibration' ? (
        <CalibrationScreen onStartTracking={() => setCurrentScreen('tracking')} />
      ) : (
        <TrackingScreen onBackToCalibration={() => setCurrentScreen('calibration')} />
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <TrackingProvider>
        <MainApp />
      </TrackingProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
