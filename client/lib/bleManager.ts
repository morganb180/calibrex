import { Platform } from 'react-native';
import { createBLEService, BLEService } from './bleService';

export type BLEState = 
  | "Disconnected"
  | "Connecting"
  | "ConnectedIdle"
  | "Streaming"
  | "Recovering";

export interface BLEDevice {
  id: string;
  name: string;
  rssi?: number;
  isSimulated?: boolean;
}

export interface SensorPacket {
  timestamp: number;
  wallClock: number;
  counter: number;
  accel: { x: number; y: number; z: number };
  gyro: { x: number; y: number; z: number };
  rawHex?: string;
}

export interface BLEManagerConfig {
  serviceUUID: string;
  controlCharUUID: string;
  sensorCharUUID: string;
  startCommand: number;
  stopCommand: number;
  stopCommandFallback: number;
  watchdogTimeoutMs: number;
  reconnectBaseDelayMs: number;
  reconnectMaxDelayMs: number;
  maxReconnectAttempts: number;
}

export interface BLEManagerCallbacks {
  onStateChange: (state: BLEState) => void;
  onPacket: (packet: SensorPacket) => void;
  onBatteryLevel?: (level: number) => void;
  onError?: (error: string) => void;
  onLog?: (entry: SessionLogEntry) => void;
}

export interface SessionLogEntry {
  wallClock: number;
  counter: number;
  accel: { x: number; y: number; z: number };
  gyro: { x: number; y: number; z: number };
  rawHex: string;
  state: BLEState;
}

const DEFAULT_CONFIG: BLEManagerConfig = {
  serviceUUID: "0000AAAA-EAD3-11E7-80C1-9A214CF093AE",
  controlCharUUID: "0000BBBB-EAD3-11E7-80C1-9A214CF093AE",
  sensorCharUUID: "00006666-EAD3-11E7-80C1-9A214CF093AE",
  startCommand: 0x01,
  stopCommand: 0x00,
  stopCommandFallback: 0x02,
  watchdogTimeoutMs: 800,
  reconnectBaseDelayMs: 500,
  reconnectMaxDelayMs: 10000,
  maxReconnectAttempts: 5,
};

export function createBLEManager(
  callbacks: BLEManagerCallbacks,
  config: Partial<BLEManagerConfig> = {}
) {
  const cfg: BLEManagerConfig = { ...DEFAULT_CONFIG, ...config };
  
  let currentState: BLEState = "Disconnected";
  let currentDevice: BLEDevice | null = null;
  let reconnectAttempt = 0;
  let watchdogTimer: NodeJS.Timeout | null = null;
  let reconnectTimer: NodeJS.Timeout | null = null;
  let lastPacketTime = 0;
  let sessionLog: SessionLogEntry[] = [];
  let streamingStartRequested = false;
  let isSimulatedMode = false;
  let simulationInterval: NodeJS.Timeout | null = null;
  let simulationPhase = 0;
  let simulationCounter = 0;
  let bleService: BLEService | null = null;

  function setState(newState: BLEState) {
    if (currentState !== newState) {
      currentState = newState;
      callbacks.onStateChange(newState);
    }
  }

  function parsePacket(data: ArrayBuffer): SensorPacket | null {
    try {
      const view = new DataView(data);
      if (data.byteLength < 16) return null;

      const accelX = view.getInt16(0, true);
      const accelY = view.getInt16(2, true);
      const accelZ = view.getInt16(4, true);
      const gyroX = view.getInt16(6, true);
      const gyroY = view.getInt16(8, true);
      const gyroZ = view.getInt16(10, true);
      const counter = view.getUint32(12, true);

      const rawBytes = new Uint8Array(data);
      const rawHex = Array.from(rawBytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      return {
        timestamp: Date.now(),
        wallClock: Date.now(),
        counter,
        accel: { x: accelX, y: accelY, z: accelZ },
        gyro: { x: gyroX, y: gyroY, z: gyroZ },
        rawHex,
      };
    } catch (e) {
      callbacks.onError?.(`Packet parse error: ${e}`);
      return null;
    }
  }

  function logPacket(packet: SensorPacket) {
    const entry: SessionLogEntry = {
      wallClock: packet.wallClock,
      counter: packet.counter,
      accel: packet.accel,
      gyro: packet.gyro,
      rawHex: packet.rawHex || '',
      state: currentState,
    };
    sessionLog.push(entry);
    callbacks.onLog?.(entry);
  }

  function handlePacketReceived(packet: SensorPacket) {
    lastPacketTime = Date.now();
    logPacket(packet);
    callbacks.onPacket(packet);
    resetWatchdog();

    if (currentState === "ConnectedIdle" || currentState === "Recovering") {
      setState("Streaming");
    }
  }

  function resetWatchdog() {
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
    }
    if (currentState === "Streaming" || currentState === "ConnectedIdle") {
      watchdogTimer = setTimeout(onWatchdogTimeout, cfg.watchdogTimeoutMs);
    }
  }

  function onWatchdogTimeout() {
    if (currentState === "Streaming") {
      callbacks.onError?.("Stream watchdog timeout - no packets received");
      setState("Recovering");
      attemptRecovery();
    }
  }

  function attemptRecovery() {
    setState("Recovering");
    if (isSimulatedMode) {
      setTimeout(() => {
        startSimulatedStreaming();
      }, 500);
      return;
    }
    startStreamingInternal();
  }

  function calculateReconnectDelay(): number {
    const delay = Math.min(
      cfg.reconnectBaseDelayMs * Math.pow(2, reconnectAttempt),
      cfg.reconnectMaxDelayMs
    );
    return delay + Math.random() * 200;
  }

  function scheduleReconnect() {
    if (reconnectAttempt >= cfg.maxReconnectAttempts) {
      callbacks.onError?.(`Max reconnect attempts (${cfg.maxReconnectAttempts}) reached`);
      disconnect();
      return;
    }

    const delay = calculateReconnectDelay();
    reconnectAttempt++;
    
    reconnectTimer = setTimeout(() => {
      if (currentDevice) {
        connect(currentDevice);
      }
    }, delay);
  }

  function onDisconnect() {
    stopWatchdog();
    stopSimulation();
    
    if (streamingStartRequested && currentDevice) {
      setState("Recovering");
      scheduleReconnect();
    } else {
      setState("Disconnected");
    }
  }

  function stopWatchdog() {
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  }

  function stopReconnectTimer() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function startSimulatedStreaming() {
    stopSimulation();
    
    simulationPhase = 0;
    simulationCounter = 0;
    
    setState("Streaming");
    resetWatchdog();
    
    simulationInterval = setInterval(() => {
      simulationPhase += 0.15;
      simulationCounter++;
      
      const accelBase = Math.sin(simulationPhase * 0.8) * 4000;
      const gyroBase = Math.sin(simulationPhase * 1.2) * 250;
      
      const noise = () => (Math.random() - 0.5) * 100;
      
      const packet: SensorPacket = {
        timestamp: Date.now(),
        wallClock: Date.now(),
        counter: simulationCounter,
        accel: {
          x: Math.round(accelBase + noise()),
          y: Math.round(accelBase * 0.3 + noise()),
          z: Math.round(16384 + accelBase * 0.2 + noise()),
        },
        gyro: {
          x: Math.round(gyroBase + noise() * 0.5),
          y: Math.round(gyroBase * 0.7 + noise() * 0.5),
          z: Math.round(gyroBase * 1.2 + noise() * 0.5),
        },
        rawHex: 'simulated',
      };
      
      handlePacketReceived(packet);
    }, 50);
  }

  function stopSimulation() {
    if (simulationInterval) {
      clearInterval(simulationInterval);
      simulationInterval = null;
    }
  }

  async function startStreamingInternal(): Promise<boolean> {
    if (isSimulatedMode) {
      startSimulatedStreaming();
      return true;
    }
    
    if (!bleService) {
      callbacks.onError?.('BLE service not initialized');
      return false;
    }
    
    const success = await bleService.startStreaming();
    if (success) {
      setState("Streaming");
      resetWatchdog();
    }
    return success;
  }

  async function connect(device: BLEDevice): Promise<boolean> {
    stopReconnectTimer();
    currentDevice = device;
    isSimulatedMode = device.isSimulated || false;
    sessionLog = [];
    reconnectAttempt = 0;
    
    setState("Connecting");
    
    if (isSimulatedMode) {
      await new Promise(resolve => setTimeout(resolve, 800));
      setState("ConnectedIdle");
      callbacks.onBatteryLevel?.(87);
      return true;
    }
    
    if (Platform.OS === 'web') {
      callbacks.onError?.('Real BLE not available on web - use simulated mode');
      setState("Disconnected");
      return false;
    }
    
    bleService = createBLEService({
      onConnectionStateChange: (connected) => {
        if (!connected && currentState !== "Disconnected") {
          onDisconnect();
        }
      },
      onDataReceived: (data) => {
        const packet = parsePacket(data.buffer as ArrayBuffer);
        if (packet) {
          handlePacketReceived(packet);
        }
      },
      onBatteryLevel: (level) => {
        callbacks.onBatteryLevel?.(level);
      },
      onError: (error) => {
        callbacks.onError?.(error);
      },
    });
    
    if (!bleService.initialize()) {
      setState("Disconnected");
      return false;
    }
    
    const connected = await bleService.connect(device.id);
    if (!connected) {
      setState("Disconnected");
      bleService = null;
      return false;
    }
    
    setState("ConnectedIdle");
    return true;
  }

  async function startStreaming(): Promise<boolean> {
    if (currentState !== "ConnectedIdle" && currentState !== "Streaming") {
      callbacks.onError?.(`Cannot start streaming in state: ${currentState}`);
      return false;
    }
    
    streamingStartRequested = true;
    
    if (currentState === "Streaming") {
      return true;
    }
    
    const success = await startStreamingInternal();
    return success;
  }

  async function stopStreaming(): Promise<boolean> {
    streamingStartRequested = false;
    stopWatchdog();
    stopSimulation();
    
    if (bleService && !isSimulatedMode) {
      await bleService.stopStreaming();
    }
    
    if (currentState === "Streaming") {
      setState("ConnectedIdle");
    }
    
    return true;
  }

  async function disconnect() {
    streamingStartRequested = false;
    stopWatchdog();
    stopReconnectTimer();
    stopSimulation();
    
    if (bleService) {
      await bleService.disconnect();
      bleService.destroy();
      bleService = null;
    }
    
    currentDevice = null;
    setState("Disconnected");
  }

  function getState(): BLEState {
    return currentState;
  }

  function getDevice(): BLEDevice | null {
    return currentDevice;
  }

  function getSessionLog(): SessionLogEntry[] {
    return [...sessionLog];
  }

  function exportSessionLogJSONL(): string {
    return sessionLog.map(entry => JSON.stringify(entry)).join('\n');
  }

  function clearSessionLog() {
    sessionLog = [];
  }

  function isConnected(): boolean {
    return currentState !== "Disconnected" && currentState !== "Connecting";
  }

  function isStreaming(): boolean {
    return currentState === "Streaming";
  }

  return {
    connect,
    disconnect,
    startStreaming,
    stopStreaming,
    getState,
    getDevice,
    getSessionLog,
    exportSessionLogJSONL,
    clearSessionLog,
    isConnected,
    isStreaming,
  };
}

export type BLEManager = ReturnType<typeof createBLEManager>;
