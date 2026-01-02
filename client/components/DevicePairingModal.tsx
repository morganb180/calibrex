import React, { useState, useEffect, useRef } from "react";
import { View, StyleSheet, Modal, Pressable, FlatList, ActivityIndicator, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { createBLEScanner, BLEScanner } from "@/lib/bleScanner";

export interface DiscoveredDevice {
  id: string;
  name: string;
  rssi?: number;
  isSimulated?: boolean;
}

interface DevicePairingModalProps {
  visible: boolean;
  onClose: () => void;
  onDeviceSelected: (device: DiscoveredDevice) => void;
  isConnecting: boolean;
}

const SIMULATED_DEVICE: DiscoveredDevice = { 
  id: "sim-calibrex-1", 
  name: "Calibrex Sensor (Simulated)", 
  rssi: -45, 
  isSimulated: true 
};

export function DevicePairingModal({
  visible,
  onClose,
  onDeviceSelected,
  isConnecting,
}: DevicePairingModalProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [isScanning, setIsScanning] = useState(false);
  const [devices, setDevices] = useState<DiscoveredDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const scannerRef = useRef<BLEScanner | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      scannerRef.current = createBLEScanner({
        onDeviceFound: (device) => {
          const newDevice: DiscoveredDevice = {
            id: device.id,
            name: device.name || 'Unknown Sensor',
            rssi: device.rssi ?? undefined,
            isSimulated: false,
          };
          setDevices(prev => {
            const exists = prev.find(d => d.id === device.id);
            if (exists) {
              return prev.map(d => d.id === device.id ? { ...d, rssi: newDevice.rssi } : d);
            }
            return [...prev, newDevice];
          });
        },
        onScanStart: () => {
          setIsScanning(true);
          setScanError(null);
        },
        onScanStop: () => {
          setIsScanning(false);
        },
        onError: (error) => {
          setScanError(error);
          setIsScanning(false);
        },
      });
    }

    return () => {
      scannerRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      startScan();
    } else {
      scannerRef.current?.stopScan();
      setDevices([]);
      setSelectedDeviceId(null);
      setScanError(null);
    }
  }, [visible]);

  const startScan = async () => {
    setIsScanning(true);
    setDevices([SIMULATED_DEVICE]);
    setScanError(null);

    if (Platform.OS === 'web') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setIsScanning(false);
      return;
    }

    if (scannerRef.current) {
      try {
        await scannerRef.current.startScan(10000);
      } catch (e) {
        setScanError('Failed to start scanning');
        setIsScanning(false);
      }
    } else {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setIsScanning(false);
    }
  };

  const handleDevicePress = (device: DiscoveredDevice) => {
    setSelectedDeviceId(device.id);
    if (Platform.OS !== "web") {
      Haptics.selectionAsync();
    }
  };

  const handleConnect = () => {
    const selectedDevice = devices.find((d) => d.id === selectedDeviceId);
    if (selectedDevice) {
      onDeviceSelected(selectedDevice);
    }
  };

  const getRssiStrength = (rssi?: number): "strong" | "medium" | "weak" => {
    if (!rssi) return "weak";
    if (rssi >= -50) return "strong";
    if (rssi >= -70) return "medium";
    return "weak";
  };

  const renderDevice = ({ item }: { item: DiscoveredDevice }) => {
    const isSelected = item.id === selectedDeviceId;
    const strength = getRssiStrength(item.rssi);

    return (
      <Pressable
        onPress={() => handleDevicePress(item)}
        style={({ pressed }) => [
          styles.deviceItem,
          {
            backgroundColor: isSelected ? theme.primaryMuted : theme.backgroundSecondary,
            borderColor: isSelected ? theme.primary : theme.borderSubtle,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <View style={styles.deviceInfo}>
          <View style={styles.deviceHeader}>
            <View style={[styles.deviceIcon, { backgroundColor: isSelected ? theme.primary : theme.backgroundTertiary }]}>
              <Feather
                name={item.isSimulated ? "cpu" : "bluetooth"}
                size={16}
                color={isSelected ? "#000000" : theme.textSecondary}
              />
            </View>
            <View style={styles.deviceText}>
              <ThemedText type="body" style={[styles.deviceName, isSelected && { color: theme.primary }]}>
                {item.name}
              </ThemedText>
              {item.isSimulated ? (
                <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                  Demo mode - no hardware required
                </ThemedText>
              ) : null}
            </View>
          </View>
        </View>
        <View style={styles.signalContainer}>
          <View style={styles.signalBars}>
            <View
              style={[
                styles.signalBar,
                styles.signalBar1,
                { backgroundColor: strength !== "weak" ? theme.success : theme.backgroundTertiary },
              ]}
            />
            <View
              style={[
                styles.signalBar,
                styles.signalBar2,
                { backgroundColor: strength === "strong" || strength === "medium" ? theme.success : theme.backgroundTertiary },
              ]}
            />
            <View
              style={[
                styles.signalBar,
                styles.signalBar3,
                { backgroundColor: strength === "strong" ? theme.success : theme.backgroundTertiary },
              ]}
            />
          </View>
          {isSelected ? (
            <View style={[styles.checkContainer, { backgroundColor: theme.primary }]}>
              <Feather name="check" size={14} color="#000000" />
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.8)" }]}>
        <View
          style={[
            styles.modalContent,
            { 
              backgroundColor: theme.backgroundDefault,
              paddingBottom: insets.bottom + Spacing.lg 
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: theme.backgroundTertiary }]} />
          
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <View style={[styles.headerIcon, { backgroundColor: theme.primaryMuted }]}>
                <Feather name="bluetooth" size={20} color={theme.primary} />
              </View>
              <ThemedText type="h2">Connect Sensor</ThemedText>
            </View>
            <Pressable onPress={onClose} style={[styles.closeButton, { backgroundColor: theme.backgroundSecondary }]}>
              <Feather name="x" size={20} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ThemedText type="body" style={[styles.instructions, { color: theme.textSecondary }]}>
            Select your Calibrex sensor from the list below
          </ThemedText>

          {isScanning ? (
            <View style={styles.scanningContainer}>
              <ActivityIndicator size="large" color={theme.primary} />
              <ThemedText type="body" style={{ color: theme.textSecondary, marginTop: Spacing.lg }}>
                Scanning for devices...
              </ThemedText>
            </View>
          ) : devices.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={[styles.emptyIcon, { backgroundColor: theme.backgroundSecondary }]}>
                <Feather name="wifi-off" size={32} color={theme.textTertiary} />
              </View>
              <ThemedText type="h4" style={{ marginTop: Spacing.lg }}>
                No Devices Found
              </ThemedText>
              <ThemedText type="body" style={{ color: theme.textSecondary, marginTop: Spacing.sm, textAlign: "center" }}>
                Make sure your sensor is powered on and nearby
              </ThemedText>
              <Button onPress={startScan} variant="secondary" style={{ marginTop: Spacing.xl }}>
                Scan Again
              </Button>
            </View>
          ) : (
            <>
              <FlatList
                data={devices}
                renderItem={renderDevice}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.deviceList}
                showsVerticalScrollIndicator={false}
              />

              <View style={[styles.bleNote, { backgroundColor: theme.backgroundSecondary }]}>
                <Feather name="info" size={14} color={theme.textTertiary} />
                <ThemedText type="caption" style={{ color: theme.textTertiary, flex: 1 }}>
                  Real Bluetooth sensors require a development build. Use simulated mode to test the app.
                </ThemedText>
              </View>

              <View style={styles.actions}>
                <Button
                  onPress={startScan}
                  variant="ghost"
                  style={styles.scanButton}
                  disabled={isConnecting}
                >
                  Rescan
                </Button>
                <Button
                  onPress={handleConnect}
                  variant="primary"
                  style={styles.connectButton}
                  disabled={!selectedDeviceId || isConnecting}
                  loading={isConnecting}
                >
                  Connect
                </Button>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    maxHeight: "85%",
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  headerTitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  instructions: {
    marginBottom: Spacing.xl,
  },
  scanningContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.xxxl,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.xxl,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  deviceList: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  deviceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  deviceIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  deviceText: {
    flex: 1,
    gap: Spacing.xs,
  },
  deviceName: {
    fontWeight: "600",
  },
  signalContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  signalBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
  },
  signalBar: {
    width: 4,
    borderRadius: 2,
  },
  signalBar1: {
    height: 6,
  },
  signalBar2: {
    height: 10,
  },
  signalBar3: {
    height: 14,
  },
  checkContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bleNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    marginVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  scanButton: {
    flex: 1,
  },
  connectButton: {
    flex: 2,
  },
});
