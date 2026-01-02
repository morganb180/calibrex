import { Platform } from 'react-native';
import { BleManager, Device, Characteristic, State, BleError } from 'react-native-ble-plx';

export const SENSOR_SERVICE_UUID = '0000AAAA-EAD2-11E7-80C1-9A214CF093AE';
export const CONTROL_CHAR_UUID = '0000BBBB-EAD3-11E7-80C1-9A214CF093AE';
export const DATA_CHAR_UUID = '00006666-EAD3-11E7-80C1-9A214CF093AE';
export const BATTERY_SERVICE_UUID = '180F';
export const BATTERY_CHAR_UUID = '2A19';

const START_STREAMING_CMD = new Uint8Array([0x01]);
const STOP_STREAMING_CMD = new Uint8Array([0x00]);

export interface DiscoveredDevice {
  id: string;
  name: string | null;
  rssi: number | null;
  isConnectable: boolean | null;
}

export interface BLEServiceCallbacks {
  onDeviceDiscovered?: (device: DiscoveredDevice) => void;
  onConnectionStateChange?: (connected: boolean, device?: Device) => void;
  onDataReceived?: (data: Uint8Array) => void;
  onBatteryLevel?: (level: number) => void;
  onError?: (error: string) => void;
  onBluetoothStateChange?: (state: State) => void;
}

let bleManagerInstance: BleManager | null = null;

export function getBleManager(): BleManager {
  if (!bleManagerInstance) {
    bleManagerInstance = new BleManager();
  }
  return bleManagerInstance;
}

export function createBLEService(callbacks: BLEServiceCallbacks) {
  let manager: BleManager | null = null;
  let connectedDevice: Device | null = null;
  let dataCharacteristic: Characteristic | null = null;
  let controlCharacteristic: Characteristic | null = null;
  let batteryCharacteristic: Characteristic | null = null;
  let isScanning = false;
  let dataSubscription: { remove: () => void } | null = null;
  let stateSubscription: { remove: () => void } | null = null;

  function initialize(): boolean {
    if (Platform.OS === 'web') {
      callbacks.onError?.('BLE not available on web - use simulated mode');
      return false;
    }
    
    try {
      manager = getBleManager();
      
      stateSubscription = manager.onStateChange((state) => {
        callbacks.onBluetoothStateChange?.(state);
      }, true);
      
      return true;
    } catch (e) {
      callbacks.onError?.(`Failed to initialize BLE: ${e}`);
      return false;
    }
  }

  async function checkBluetoothState(): Promise<State> {
    if (!manager) {
      return State.Unknown;
    }
    return await manager.state();
  }

  async function requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'android') {
      try {
        const { PermissionsAndroid } = require('react-native');
        const apiLevel = Platform.Version;
        
        if (typeof apiLevel === 'number' && apiLevel >= 31) {
          const result = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
            PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          ]);
          
          const allGranted = Object.values(result).every(
            (status) => status === PermissionsAndroid.RESULTS.GRANTED
          );
          
          if (!allGranted) {
            callbacks.onError?.('Bluetooth permissions not granted');
            return false;
          }
        } else {
          const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
          );
          
          if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
            callbacks.onError?.('Location permission required for BLE scanning');
            return false;
          }
        }
      } catch (e) {
        callbacks.onError?.(`Permission request failed: ${e}`);
        return false;
      }
    }
    return true;
  }

  async function startScan(timeoutMs: number = 10000): Promise<void> {
    if (!manager) {
      callbacks.onError?.('BLE not initialized');
      return;
    }
    
    if (isScanning) {
      return;
    }
    
    const state = await manager.state();
    if (state !== State.PoweredOn) {
      callbacks.onError?.(`Bluetooth not ready: ${state}`);
      return;
    }
    
    const permissionGranted = await requestPermissions();
    if (!permissionGranted) {
      return;
    }
    
    isScanning = true;
    
    manager.startDeviceScan(
      [SENSOR_SERVICE_UUID],
      { allowDuplicates: false },
      (error, device) => {
        if (error) {
          callbacks.onError?.(`Scan error: ${error.message}`);
          isScanning = false;
          return;
        }
        
        if (device) {
          callbacks.onDeviceDiscovered?.({
            id: device.id,
            name: device.name || device.localName,
            rssi: device.rssi,
            isConnectable: device.isConnectable,
          });
        }
      }
    );
    
    setTimeout(() => {
      stopScan();
    }, timeoutMs);
  }

  function stopScan() {
    if (manager && isScanning) {
      manager.stopDeviceScan();
      isScanning = false;
    }
  }

  async function connect(deviceId: string): Promise<boolean> {
    if (!manager) {
      callbacks.onError?.('BLE not initialized');
      return false;
    }
    
    stopScan();
    
    try {
      const device = await manager.connectToDevice(deviceId, {
        requestMTU: 185,
        timeout: 10000,
      });
      
      connectedDevice = await device.discoverAllServicesAndCharacteristics();
      
      const services = await connectedDevice.services();
      
      for (const service of services) {
        const characteristics = await service.characteristics();
        
        for (const char of characteristics) {
          const charUUID = char.uuid.toUpperCase();
          
          if (charUUID === CONTROL_CHAR_UUID.toUpperCase()) {
            controlCharacteristic = char;
          } else if (charUUID === DATA_CHAR_UUID.toUpperCase()) {
            dataCharacteristic = char;
          } else if (charUUID === BATTERY_CHAR_UUID.toUpperCase()) {
            batteryCharacteristic = char;
          }
        }
      }
      
      if (!dataCharacteristic) {
        callbacks.onError?.('Sensor data characteristic not found');
        await disconnect();
        return false;
      }
      
      connectedDevice.onDisconnected((error, disconnectedDevice) => {
        callbacks.onConnectionStateChange?.(false, disconnectedDevice ?? undefined);
        connectedDevice = null;
        dataCharacteristic = null;
        controlCharacteristic = null;
        batteryCharacteristic = null;
      });
      
      callbacks.onConnectionStateChange?.(true, connectedDevice);
      
      await readBatteryLevel();
      
      return true;
    } catch (e) {
      const error = e as BleError;
      callbacks.onError?.(`Connection failed: ${error.message}`);
      return false;
    }
  }

  async function disconnect(): Promise<void> {
    stopDataNotifications();
    
    if (connectedDevice && manager) {
      try {
        await manager.cancelDeviceConnection(connectedDevice.id);
      } catch (e) {
      }
    }
    
    connectedDevice = null;
    dataCharacteristic = null;
    controlCharacteristic = null;
    batteryCharacteristic = null;
  }

  async function startStreaming(): Promise<boolean> {
    if (!connectedDevice || !dataCharacteristic) {
      callbacks.onError?.('Not connected or data characteristic unavailable');
      return false;
    }
    
    try {
      if (controlCharacteristic) {
        const base64Cmd = btoa(String.fromCharCode(...START_STREAMING_CMD));
        await controlCharacteristic.writeWithResponse(base64Cmd);
      }
      
      dataSubscription = dataCharacteristic.monitor((error, characteristic) => {
        if (error) {
          callbacks.onError?.(`Data notification error: ${error.message}`);
          return;
        }
        
        if (characteristic?.value) {
          const binaryString = atob(characteristic.value);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          callbacks.onDataReceived?.(bytes);
        }
      });
      
      return true;
    } catch (e) {
      const error = e as BleError;
      callbacks.onError?.(`Failed to start streaming: ${error.message}`);
      return false;
    }
  }

  async function stopStreaming(): Promise<boolean> {
    try {
      stopDataNotifications();
      
      if (controlCharacteristic && connectedDevice) {
        const base64Cmd = btoa(String.fromCharCode(...STOP_STREAMING_CMD));
        await controlCharacteristic.writeWithResponse(base64Cmd);
      }
      
      return true;
    } catch (e) {
      const error = e as BleError;
      callbacks.onError?.(`Failed to stop streaming: ${error.message}`);
      return false;
    }
  }

  function stopDataNotifications() {
    if (dataSubscription) {
      dataSubscription.remove();
      dataSubscription = null;
    }
  }

  async function readBatteryLevel(): Promise<number | null> {
    if (!batteryCharacteristic) {
      return null;
    }
    
    try {
      const char = await batteryCharacteristic.read();
      if (char.value) {
        const binaryString = atob(char.value);
        const level = binaryString.charCodeAt(0);
        callbacks.onBatteryLevel?.(level);
        return level;
      }
    } catch (e) {
    }
    
    return null;
  }

  function isConnected(): boolean {
    return connectedDevice !== null;
  }

  function getConnectedDevice(): Device | null {
    return connectedDevice;
  }

  function destroy() {
    stopScan();
    stopDataNotifications();
    
    if (stateSubscription) {
      stateSubscription.remove();
      stateSubscription = null;
    }
  }

  return {
    initialize,
    checkBluetoothState,
    requestPermissions,
    startScan,
    stopScan,
    connect,
    disconnect,
    startStreaming,
    stopStreaming,
    readBatteryLevel,
    isConnected,
    getConnectedDevice,
    destroy,
  };
}

export type BLEService = ReturnType<typeof createBLEService>;
