import { Platform } from 'react-native';
import { State } from 'react-native-ble-plx';
import { createBLEService, DiscoveredDevice, SENSOR_SERVICE_UUID } from './bleService';

export interface ScannerCallbacks {
  onDeviceFound: (device: DiscoveredDevice) => void;
  onScanStart?: () => void;
  onScanStop?: () => void;
  onError?: (error: string) => void;
  onBluetoothState?: (state: State) => void;
}

export function createBLEScanner(callbacks: ScannerCallbacks) {
  let service = createBLEService({
    onDeviceDiscovered: (device) => {
      callbacks.onDeviceFound(device);
    },
    onError: (error) => {
      callbacks.onError?.(error);
    },
    onBluetoothStateChange: (state) => {
      callbacks.onBluetoothState?.(state);
    },
  });
  
  let isInitialized = false;
  let isScanning = false;

  function initialize(): boolean {
    if (Platform.OS === 'web') {
      callbacks.onError?.('BLE scanning not available on web');
      return false;
    }
    
    isInitialized = service.initialize();
    return isInitialized;
  }

  async function startScan(timeoutMs: number = 10000): Promise<boolean> {
    if (!isInitialized) {
      const success = initialize();
      if (!success) return false;
    }
    
    callbacks.onScanStart?.();
    isScanning = true;
    
    await service.startScan(timeoutMs);
    
    setTimeout(() => {
      if (isScanning) {
        stopScan();
      }
    }, timeoutMs);
    
    return true;
  }

  function stopScan() {
    service.stopScan();
    isScanning = false;
    callbacks.onScanStop?.();
  }

  function getIsScanning(): boolean {
    return isScanning;
  }

  async function checkBluetoothState(): Promise<State> {
    return await service.checkBluetoothState();
  }

  function destroy() {
    stopScan();
    service.destroy();
  }

  return {
    initialize,
    startScan,
    stopScan,
    getIsScanning,
    checkBluetoothState,
    destroy,
  };
}

export type BLEScanner = ReturnType<typeof createBLEScanner>;
