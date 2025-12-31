type SensorCallback = (gyroX: number, gyroY: number, gyroZ: number) => void;

let intervalId: ReturnType<typeof setInterval> | null = null;
let simulationPhase = 0;
let isSimulating = false;

export function startSensorSimulation(onData: SensorCallback) {
  if (isSimulating) return;
  isSimulating = true;
  simulationPhase = 0;

  intervalId = setInterval(() => {
    simulationPhase += 0.15;
    
    const baseX = Math.sin(simulationPhase * 0.8) * 200;
    const baseY = Math.sin(simulationPhase * 1.2 + Math.PI / 3) * 180;
    const baseZ = Math.sin(simulationPhase * 1.0 + Math.PI / 6) * 220;
    
    const noiseX = (Math.random() - 0.5) * 40;
    const noiseY = (Math.random() - 0.5) * 40;
    const noiseZ = (Math.random() - 0.5) * 40;

    onData(
      Math.round(baseX + noiseX),
      Math.round(baseY + noiseY),
      Math.round(baseZ + noiseZ)
    );
  }, 42);
}

export function stopSensorSimulation() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
  isSimulating = false;
}

export function isSensorSimulating() {
  return isSimulating;
}
