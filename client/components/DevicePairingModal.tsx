import React, { useState, useEffect } from "react";
import { View, StyleSheet, Modal, Pressable, FlatList, ActivityIndicator, Platform } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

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

const SIMULATED_DEVICES: DiscoveredDevice[] = [
  { id: "sim-calibrex-1", name: "Calibrex Sensor (Simulated)", rssi: -45, isSimulated: true },
];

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

  useEffect(() => {
    if (visible) {
      startScan();
    } else {
      setDevices([]);
      setSelectedDeviceId(null);
    }
  }, [visible]);

  const startScan = async () => {
    setIsScanning(true);
    setDevices([]);

    await new Promise((resolve) => setTimeout(resolve, 1500));
    
    setDevices(SIMULATED_DEVICES);
    setIsScanning(false);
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
            backgroundColor: isSelected ? theme.backgroundSecondary : theme.backgroundDefault,
            borderColor: isSelected ? theme.primary : theme.border,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <View style={styles.deviceInfo}>
          <View style={styles.deviceHeader}>
            <Feather
              name={item.isSimulated ? "cpu" : "bluetooth"}
              size={20}
              color={isSelected ? theme.primary : theme.text}
            />
            <ThemedText type="body" style={[styles.deviceName, isSelected && { color: theme.primary }]}>
              {item.name}
            </ThemedText>
          </View>
          {item.isSimulated ? (
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Demo mode - no hardware required
            </ThemedText>
          ) : null}
        </View>
        <View style={styles.signalContainer}>
          <View style={styles.signalBars}>
            <View
              style={[
                styles.signalBar,
                styles.signalBar1,
                { backgroundColor: strength !== "weak" ? theme.success : theme.border },
              ]}
            />
            <View
              style={[
                styles.signalBar,
                styles.signalBar2,
                { backgroundColor: strength === "strong" || strength === "medium" ? theme.success : theme.border },
              ]}
            />
            <View
              style={[
                styles.signalBar,
                styles.signalBar3,
                { backgroundColor: strength === "strong" ? theme.success : theme.border },
              ]}
            />
          </View>
          {isSelected ? (
            <Feather name="check-circle" size={20} color={theme.primary} />
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={[styles.overlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
        <ThemedView
          style={[
            styles.modalContent,
            { paddingBottom: insets.bottom + Spacing.lg },
          ]}
        >
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <Feather name="bluetooth" size={24} color={theme.primary} />
              <ThemedText type="h3">Connect to Sensor</ThemedText>
            </View>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Feather name="x" size={24} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ThemedText type="body" style={[styles.instructions, { color: theme.textSecondary }]}>
            Select your Calibrex sensor from the list below. Make sure your sensor is powered on and nearby.
          </ThemedText>

          {isScanning ? (
            <View style={styles.scanningContainer}>
              <ActivityIndicator size="large" color={theme.primary} />
              <ThemedText type="body" style={{ color: theme.textSecondary, marginTop: Spacing.md }}>
                Scanning for devices...
              </ThemedText>
            </View>
          ) : devices.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Feather name="alert-circle" size={48} color={theme.textSecondary} />
              <ThemedText type="body" style={{ color: theme.textSecondary, marginTop: Spacing.md, textAlign: "center" }}>
                No devices found. Make sure your sensor is powered on.
              </ThemedText>
              <Button onPress={startScan} variant="secondary" style={{ marginTop: Spacing.lg }}>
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

              <View style={styles.bleNote}>
                <Feather name="info" size={16} color={theme.textSecondary} />
                <ThemedText type="small" style={{ color: theme.textSecondary, flex: 1 }}>
                  Real Bluetooth sensors require a development build. Use simulated mode to test the app.
                </ThemedText>
              </View>

              <View style={styles.actions}>
                <Button
                  onPress={startScan}
                  variant="secondary"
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
        </ThemedView>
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
    paddingTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    maxHeight: "80%",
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
    gap: Spacing.sm,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  instructions: {
    marginBottom: Spacing.lg,
  },
  scanningContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.xl * 2,
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.xl * 2,
  },
  deviceList: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  deviceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 2,
  },
  deviceInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  deviceHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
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
    gap: 2,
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
  bleNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
    padding: Spacing.md,
    marginVertical: Spacing.md,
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
