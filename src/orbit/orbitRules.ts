export type OrbitMissionId =
  | 'first_launch'
  | 'atmospheric_flight'
  | 'satellite_deployment'
  | 'space_station_mission'
  | 'deep_space_explorer';

export type OrbitCmdCategory = 'launch' | 'flight' | 'control' | 'emergency';

export interface OrbitCommand {
  word: string;
  category: OrbitCmdCategory;
  hint: string;
}

export interface OrbitSimState {
  mission: OrbitMissionId;
  stage: 1 | 2 | 3 | 4; // 1=Pad, 2=Atmosphere, 3=UpperStage, 4=Orbit
  launched: boolean;
  altitudeKm: number;
  targetAltitudeKm: number;
  velocityKms: number;
  tiltDeg: number; // -25..25
  fuelPct: number;
  hullThermalPct: number;
  gravityMs2: number;
  thrustKn: number;
  dragKn: number;
  netAccelMs2: number;
  turbulenceActive: boolean;
  payloadDeployed: boolean;
  score: number;
  elapsedSec: number;
  cmdIndex: number;
  activeCommand: OrbitCommand;
  nextCommand: OrbitCommand;
  commandOptions: OrbitCommand[];
}

export const ORBIT_CANVAS_W = 960;
export const ORBIT_CANVAS_H = 520;

export const ORBIT_MISSIONS: {
  id: OrbitMissionId;
  title: string;
  targetKm: number;
  desc: string;
}[] = [
  { id: 'first_launch', title: 'First Launch', targetKm: 180, desc: 'Ignite boosters and reach Low Earth Orbit (180 km)' },
  { id: 'atmospheric_flight', title: 'Atmospheric Flight', targetKm: 220, desc: 'Punch through Max-Q turbulence safely' },
  { id: 'satellite_deployment', title: 'Satellite Deployment', targetKm: 280, desc: 'Reach apogee and deploy comms satellite' },
  { id: 'space_station_mission', title: 'Space Station Mission', targetKm: 400, desc: 'Align orbital vector & dock at 400 km' },
  { id: 'deep_space_explorer', title: 'Deep Space Explorer', targetKm: 550, desc: 'Achieve high-energy trans-lunar injection burn' },
];

const LAUNCH_CMDS: OrbitCommand[] = [
  { word: 'START', category: 'launch', hint: 'Initialize flight computer & countdown' },
  { word: 'IGNITION', category: 'launch', hint: 'Ignite main liquid oxygen thrusters' },
  { word: 'LAUNCH', category: 'launch', hint: 'Release launch pad clamps' },
  { word: 'LIFTOFF', category: 'launch', hint: 'Clear the launch tower!' },
  { word: 'STAGING', category: 'launch', hint: 'Separate spent booster stage' },
];

const FLIGHT_CMDS: OrbitCommand[] = [
  { word: 'ASCEND', category: 'flight', hint: 'Climb steeply out of thick atmosphere' },
  { word: 'STEER', category: 'flight', hint: 'Execute gravity turn trajectory' },
  { word: 'ROTATE', category: 'flight', hint: 'Perform pitch-over maneuver' },
  { word: 'STABILISE', category: 'flight', hint: 'Dampen aerodynamic roll' },
  { word: 'ALIGN', category: 'flight', hint: 'Align nose to orbital vector' },
  { word: 'ORBIT', category: 'flight', hint: 'Circularize orbital velocity' },
];

const CONTROL_CMDS: OrbitCommand[] = [
  { word: 'THRUST', category: 'control', hint: 'Push throttle to 100% power' },
  { word: 'BOOST', category: 'control', hint: 'Fire secondary Vernier thrusters' },
  { word: 'REDUCE', category: 'control', hint: 'Throttle down to protect hull during Max-Q' },
  { word: 'BALANCE', category: 'control', hint: 'Equalize twin fuel tanks' },
  { word: 'DEPLOY', category: 'control', hint: 'Open payload fairing / deploy probe' },
  { word: 'ACTIVATE', category: 'control', hint: 'Activate orbital solar arrays' },
];

const EMERGENCY_CMDS: OrbitCommand[] = [
  { word: 'CORRECT', category: 'emergency', hint: 'Counter wind shear drift!' },
  { word: 'RECOVER', category: 'emergency', hint: 'Stabilize rocket pitch angle!' },
  { word: 'ADJUST', category: 'emergency', hint: 'Recalibrate gyroscope!' },
  { word: 'STABILISE', category: 'emergency', hint: 'Zero out trajectory wobble!' },
];

function chooseOrbitCmd(sim: OrbitSimState, idx: number): OrbitCommand {
  if (!sim.launched) {
    return LAUNCH_CMDS[Math.min(3, idx)];
  }
  if (sim.turbulenceActive) {
    return EMERGENCY_CMDS[idx % EMERGENCY_CMDS.length];
  }
  if (sim.stage === 1 && sim.altitudeKm >= 45) {
    return LAUNCH_CMDS[4]; // STAGING
  }
  if (sim.altitudeKm >= sim.targetAltitudeKm * 0.72 && !sim.payloadDeployed && idx % 3 === 0) {
    return CONTROL_CMDS[4]; // DEPLOY
  }
  if (idx % 3 === 1) return FLIGHT_CMDS[idx % FLIGHT_CMDS.length];
  return CONTROL_CMDS[idx % CONTROL_CMDS.length];
}

function buildOrbitOptions(sim: OrbitSimState, idx: number): OrbitCommand[] {
  if (!sim.launched) {
    return [sim.activeCommand];
  }
  const opts: OrbitCommand[] = [];
  if (sim.stage === 1 && sim.altitudeKm >= 45) {
    opts.push(LAUNCH_CMDS[4]); // STAGING
  } else if (sim.altitudeKm >= sim.targetAltitudeKm * 0.72 && !sim.payloadDeployed) {
    opts.push(CONTROL_CMDS[4]); // DEPLOY
  } else if (sim.altitudeKm >= sim.targetAltitudeKm * 0.85) {
    opts.push(FLIGHT_CMDS[5]); // ORBIT
  } else {
    opts.push(FLIGHT_CMDS[idx % (FLIGHT_CMDS.length - 1)]);
  }

  // Throttle / Thrust option
  opts.push(sim.hullThermalPct >= 62 ? CONTROL_CMDS[2] : CONTROL_CMDS[0]); // REDUCE vs THRUST
  // Always keep REDUCE or BALANCE available
  if (sim.fuelPct < 45) {
    opts.push(CONTROL_CMDS[3]); // BALANCE
  } else if (!opts.some((o) => o.word === 'REDUCE')) {
    opts.push(CONTROL_CMDS[2]); // REDUCE
  } else {
    opts.push(CONTROL_CMDS[1]); // BOOST
  }

  if (sim.turbulenceActive) {
    opts.push(EMERGENCY_CMDS[idx % EMERGENCY_CMDS.length]);
  }
  return opts;
}

export function createInitialOrbitState(mission: OrbitMissionId): OrbitSimState {
  const m = ORBIT_MISSIONS.find((x) => x.id === mission) || ORBIT_MISSIONS[0];
  const sim: OrbitSimState = {
    mission,
    stage: 1,
    launched: false,
    altitudeKm: 0,
    targetAltitudeKm: m.targetKm,
    velocityKms: 0,
    tiltDeg: 0,
    fuelPct: 100,
    hullThermalPct: 18,
    gravityMs2: 9.81,
    thrustKn: 0,
    dragKn: 0,
    netAccelMs2: 0,
    turbulenceActive: false,
    payloadDeployed: false,
    score: 0,
    elapsedSec: 0,
    cmdIndex: 0,
    activeCommand: LAUNCH_CMDS[0],
    nextCommand: LAUNCH_CMDS[1],
    commandOptions: [LAUNCH_CMDS[0]],
  };
  return sim;
}

const ALL_ORBIT_CMDS: OrbitCommand[] = [...LAUNCH_CMDS, ...FLIGHT_CMDS, ...CONTROL_CMDS, ...EMERGENCY_CMDS];

export function executeOrbitCommand(
  sim: OrbitSimState,
  chosenWord?: string
): { message: string; stageUp: boolean; missionComplete: boolean } {
  const cmd = (chosenWord && ALL_ORBIT_CMDS.find((c) => c.word === chosenWord)) || sim.activeCommand;
  let stageUp = false;
  let message = '';

  if (cmd.word === 'START') {
    sim.thrustKn = 1800;
    message = 'START: Flight telemetry green — ready for IGNITION!';
  } else if (cmd.word === 'IGNITION') {
    sim.thrustKn = 5200;
    sim.hullThermalPct = 28;
    message = 'IGNITION: Main cryo-engines roaring at 5,200 kN!';
  } else if (cmd.word === 'LAUNCH' || cmd.word === 'LIFTOFF') {
    sim.launched = true;
    sim.thrustKn = 7600;
    sim.velocityKms = Math.max(0.65, sim.velocityKms + 0.55);
    sim.altitudeKm += 12;
    sim.score += 120;
    message = `${cmd.word}: Tower cleared! Rocket ascending cleanly!`;
  } else if (cmd.word === 'STAGING') {
    sim.stage = 2;
    sim.thrustKn = 8400;
    sim.velocityKms += 1.1;
    sim.altitudeKm += 28;
    sim.fuelPct = Math.min(100, sim.fuelPct + 35);
    stageUp = true;
    sim.score += 220;
    message = 'STAGING: Booster separated — Stage 2 Vacuum Engine ignited (+35% Fuel)!';
  } else if (cmd.category === 'emergency') {
    sim.turbulenceActive = false;
    sim.tiltDeg *= 0.2;
    sim.hullThermalPct = Math.max(15, sim.hullThermalPct - 18);
    sim.velocityKms += 0.35;
    sim.altitudeKm += 14;
    sim.score += 160;
    message = `${cmd.word}: Trajectory stabilized! Wind shear corrected.`;
  } else if (cmd.category === 'flight') {
    sim.launched = true;
    sim.tiltDeg = cmd.word === 'ORBIT' || cmd.word === 'ALIGN' ? 2 : Math.min(14, sim.tiltDeg + 2);
    sim.velocityKms += 0.72;
    sim.altitudeKm += 24;
    sim.hullThermalPct = Math.max(12, sim.hullThermalPct - 4);
    sim.score += 135;
    if (cmd.word === 'ORBIT' && sim.stage < 4) {
      sim.stage = 4;
      stageUp = true;
    }
    message = `${cmd.word}: Altitude now ${Math.round(sim.altitudeKm)} km (${sim.velocityKms.toFixed(2)} km/s)!`;
  } else {
    sim.launched = true;
    if (cmd.word === 'REDUCE') {
      sim.thrustKn = 4900;
      sim.hullThermalPct = Math.max(10, sim.hullThermalPct - 26);
      sim.altitudeKm += 10;
      message = 'REDUCE: Throttled down — thermal load cooled (-26% Heat)!';
    } else if (cmd.word === 'BALANCE') {
      sim.fuelPct = Math.min(100, sim.fuelPct + 24);
      sim.tiltDeg *= 0.4;
      sim.altitudeKm += 12;
      message = 'BALANCE: Cryo-tanks cross-fed (+24% Reserve Fuel)!';
    } else if (cmd.word === 'DEPLOY' || cmd.word === 'ACTIVATE') {
      sim.payloadDeployed = true;
      sim.stage = Math.max(sim.stage, 3) as 1 | 2 | 3 | 4;
      sim.altitudeKm += 26;
      sim.velocityKms += 0.65;
      sim.score += 240;
      stageUp = true;
      message = `${cmd.word}: Payload deployed cleanly into orbital track!`;
    } else {
      sim.thrustKn = 8600;
      sim.velocityKms += 0.85;
      sim.altitudeKm += 24;
      sim.fuelPct = Math.max(0, sim.fuelPct - 3.5);
      sim.hullThermalPct = Math.min(100, sim.hullThermalPct + 9);
      message = `${cmd.word}: Max burn engaging (+24 km altitude)!`;
    }
    sim.score += 120;
  }

  sim.cmdIndex += 1;
  sim.activeCommand = sim.launched ? chooseOrbitCmd(sim, sim.cmdIndex) : LAUNCH_CMDS[Math.min(2, sim.cmdIndex)];
  sim.nextCommand = chooseOrbitCmd(sim, sim.cmdIndex + 1);
  sim.commandOptions = buildOrbitOptions(sim, sim.cmdIndex);

  if (sim.altitudeKm >= 100 && sim.stage < 3) {
    sim.stage = 3;
    stageUp = true;
  }
  const missionComplete = sim.altitudeKm >= sim.targetAltitudeKm;
  if (missionComplete) {
    sim.stage = 4;
    sim.score += 500;
  }
  return { message, stageUp, missionComplete };
}

export function stepOrbitPhysics(sim: OrbitSimState, dt: number): void {
  sim.elapsedSec += dt;

  // STEM physics equations: g(h) = 9.81 * (6371 / (6371 + h))^2
  const Re = 6371;
  sim.gravityMs2 = 9.81 * Math.pow(Re / (Re + sim.altitudeKm), 2);
  const atmDensity = Math.exp(-sim.altitudeKm / 34);
  sim.dragKn = sim.launched ? Math.round(atmDensity * Math.pow(sim.velocityKms + 0.5, 2) * 320) : 0;

  if (sim.launched) {
    if (sim.fuelPct <= 0) {
      sim.thrustKn = 0;
    } else if (sim.hullThermalPct >= 95 && sim.thrustKn > 3600) {
      sim.thrustKn = 3600; // thermal protection throttle
    }
    const massTons = sim.stage === 1 ? 320 : 140;
    sim.netAccelMs2 = Math.max(-4, (sim.thrustKn - sim.dragKn) / massTons - sim.gravityMs2);
    sim.altitudeKm = Math.min(sim.targetAltitudeKm + 30, sim.altitudeKm + Math.max(0.4, sim.velocityKms * 2.2 + sim.netAccelMs2 * 0.25) * dt);
    sim.velocityKms = Math.min(11.2, Math.max(0.2, sim.velocityKms + sim.netAccelMs2 * 0.015 * dt));
    sim.fuelPct = Math.max(0, sim.fuelPct - (sim.thrustKn > 0 ? 0.65 : 0.1) * dt);
    if (sim.thrustKn > 6500 && sim.altitudeKm < 120) {
      sim.hullThermalPct = Math.min(100, sim.hullThermalPct + 1.8 * dt);
    } else {
      sim.hullThermalPct = Math.max(16, sim.hullThermalPct - 1.5 * dt);
    }

    const cycle = Math.floor(sim.elapsedSec);
    if (sim.altitudeKm > 20 && sim.altitudeKm < 115 && !sim.turbulenceActive && cycle > 6 && cycle % 16 === 0) {
      sim.turbulenceActive = true;
      sim.tiltDeg = cycle % 32 === 0 ? 14 : -14;
      if (sim.activeCommand.category !== 'emergency') {
        sim.activeCommand = EMERGENCY_CMDS[cycle % EMERGENCY_CMDS.length];
      }
      sim.commandOptions = buildOrbitOptions(sim, sim.cmdIndex);
    }
  }
}
