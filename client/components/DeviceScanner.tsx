import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator, Platform } from 'react-native';
import { ThemedText } from './ThemedText';
import { ThemedView } from './ThemedView';
import { Feather } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/useTheme';
import { createBLEScanner, BLEScanner } from '@/lib/bleScanner';
import { DiscoveredDevice } from '@/lib/bleService';

interface DeviceScannerProps {
  onDeviceSelect: (device: DiscoveredDevice) => void;
  onCancel: () => void;
}

export function DeviceScanner({ onDeviceSelect, onCancel }: DeviceScannerProps) {
  const { theme } = useTheme();
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<BLEScanner | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      setError('BLE scanning requires a native app. Use "Simulated Sensor" for testing on web.');
      return;
    }

    scannerRef.current = createBLEScanner({
      onDeviceFound: (device) => {
        setDevices(prev => {
          const exists = prev.find(d => d.id === device.id);
          if (exists) {
            return prev.map(d => d.id === device.id ? device : d);
          }
          return [...prev, device];
        });
      },
      onScanStart: () => {
        setIsScanning(true);
        setDevices([]);
        setError(null);
      },
      onScanStop: () => {
        setIsScanning(false);
      },
      onError: (err) => {
        setError(err);
        setIsScanning(false);
      },
    });

    return () => {
      scannerRef.current?.destroy();
    };
  }, []);

  const startScan = useCallback(async () => {
    if (!scannerRef.current) return;
    await scannerRef.current.startScan(15000);
  }, []);

  const stopScan = useCallback(() => {
    scannerRef.current?.stopScan();
  }, []);

  const renderDevice = ({ item }: { item: DiscoveredDevice }) => (
    <Pressable
      style={[styles.deviceItem, { backgroundColor: theme.backgroundElevated }]}
      onPress={() => onDeviceSelect(item)}
    >
      <View style={styles.deviceInfo}>
        <View style={styles.deviceIcon}>
          <Feather name="bluetooth" size={24} color={theme.accent} />
        </View>
        <View style={styles.deviceText}>
          <ThemedText style={styles.deviceName}>
            {item.name || 'Unknown Device'}
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.textSecondary, marginTop: 2 }}>
            {item.id}
          </ThemedText>
        </View>
      </View>
      <View style={styles.rssiContainer}>
        <ThemedText type="small" style={{ color: theme.textSecondary }}>
          {item.rssi ? `${item.rssi} dBm` : '--'}
        </ThemedText>
        <Feather name="chevron-right" size={20} color={theme.textSecondary} />
      </View>
    </Pressable>
  );

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onCancel} style={styles.cancelButton}>
          <ThemedText style={{ color: theme.primary }}>Cancel</ThemedText>
        </Pressable>
        <ThemedText type="h4">Connect Sensor</ThemedText>
        <View style={styles.placeholder} />
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Feather name="alert-circle" size={48} color={theme.destructive} />
          <ThemedText style={[styles.errorText, { color: theme.destructive }]}>{error}</ThemedText>
          {Platform.OS !== 'web' && (
            <Pressable
              style={[styles.retryButton, { backgroundColor: theme.primary }]}
              onPress={startScan}
            >
              <ThemedText style={styles.retryText}>Try Again</ThemedText>
            </Pressable>
          )}
        </View>
      ) : (
        <>
          <View style={styles.scanControls}>
            {isScanning ? (
              <Pressable
                style={[styles.scanButton, { backgroundColor: theme.backgroundElevated }]}
                onPress={stopScan}
              >
                <ActivityIndicator size="small" color={theme.primary} />
                <ThemedText style={styles.scanButtonText}>Scanning...</ThemedText>
              </Pressable>
            ) : (
              <Pressable
                style={[styles.scanButton, { backgroundColor: theme.primary }]}
                onPress={startScan}
              >
                <Feather name="search" size={20} color="#FFF" />
                <ThemedText style={[styles.scanButtonText, { color: '#FFF' }]}>
                  Scan for Devices
                </ThemedText>
              </Pressable>
            )}
          </View>

          <FlatList
            data={devices}
            keyExtractor={(item) => item.id}
            renderItem={renderDevice}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Feather name="bluetooth" size={48} color={theme.textSecondary} />
                <ThemedText type="small" style={[styles.emptyText, { color: theme.textSecondary }]}>
                  {isScanning 
                    ? 'Looking for Calibrex sensors...'
                    : 'Tap "Scan for Devices" to find nearby sensors'}
                </ThemedText>
              </View>
            }
          />
        </>
      )}

      <View style={[styles.simulatedSection, { borderTopColor: theme.border }]}>
        <ThemedText type="small" style={{ color: theme.textSecondary, marginBottom: Spacing.sm }}>
          For testing without hardware:
        </ThemedText>
        <Pressable
          style={[styles.simulatedButton, { backgroundColor: theme.backgroundElevated }]}
          onPress={() => onDeviceSelect({
            id: 'simulated',
            name: 'Simulated Sensor',
            rssi: -50,
            isConnectable: true,
          })}
        >
          <Feather name="cpu" size={20} color={theme.accent} />
          <ThemedText>Use Simulated Sensor</ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  cancelButton: {
    padding: Spacing.sm,
  },
  placeholder: {
    width: 60,
  },
  scanControls: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  scanButtonText: {
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  deviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  deviceInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  deviceIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(34, 211, 238, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  deviceText: {
    flex: 1,
  },
  deviceName: {
    fontWeight: '500',
  },
  rssiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.md,
  },
  emptyText: {
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  errorText: {
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    marginTop: Spacing.md,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '600',
  },
  simulatedSection: {
    padding: Spacing.lg,
    borderTopWidth: 1,
  },
  simulatedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
});
