// DCIM 设备实时指标模拟器：纯前端演示数据，非 SNMP / 采集器 / BMC / IPMI / Redfish 采集。
// 依赖：无。被依赖：DcimRoom3D.vue（LIVE HUD 与设备详情抽屉）。
// 约束：同一 deviceId 的基线由哈希种子决定（稳定可复现）；每 1s 平滑更新，数值有界；
//       所有消费方必须在界面标注「演示模拟数据」，不得冒充真实采集值。
// 项目 eslint 禁位运算与嵌套三元，因此哈希/混淆全部用乘法取模与正弦哈希实现。

export type DeviceHealth = '正常' | '注意' | '告警';

/** 单次采样快照。history 是最近若干采样点（时间正序），供抽屉内联 SVG 波形直接绘制。 */
export interface DeviceTelemetry {
  deviceId: string;
  cpu: number;
  mem: number;
  tempC: number;
  powerW: number;
  netInMbps: number;
  netOutMbps: number;
  health: DeviceHealth;
  updatedAt: number;
  history: {
    cpu: number[];
    mem: number[];
    tempC: number[];
    powerW: number[];
    netInMbps: number[];
  };
}

export interface TelemetrySimulator {
  snapshot: () => Map<string, DeviceTelemetry>;
  start: (cb: (snapshot: Map<string, DeviceTelemetry>) => void) => void;
  stop: () => void;
}

interface Baseline {
  cpu: number;
  mem: number;
  temp: number;
  power: number;
  netIn: number;
  netOut: number;
  w1: number;
  w2: number;
  p1: number;
  p2: number;
}

interface SampleCtx {
  id: string;
  b: Baseline;
  t: number;
  prev?: DeviceTelemetry;
}

const TICK_MS = 1000;
const HISTORY_LEN = 40;
const UINT32 = 4294967296;

/** djb2 变体：同一 id 得到稳定种子；不同 id 散列足够分散，避免整排设备同相位跳动。 */
function hashSeed(id: string): number {
  let h = 5381;
  for (let i = 0; i < id.length; i += 1) h = (h * 33 + id.charCodeAt(i)) % UINT32;
  return h;
}

/** 稳定伪随机：正弦哈希取小数部分，无位运算、无全局随机状态。 */
function seeded(seed: number, salt: number): number {
  const x = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function baselineFor(id: string): Baseline {
  const seed = hashSeed(id);
  const r = (salt: number) => seeded(seed, salt);
  return {
    cpu: 10 + r(1) * 55,
    mem: 30 + r(2) * 40,
    temp: 24 + r(3) * 14,
    power: 90 + r(4) * 260,
    netIn: 20 + r(5) * 480,
    netOut: 10 + r(6) * 310,
    w1: 0.32 + r(7) * 0.46,
    w2: 1.1 + r(8) * 1.9,
    p1: r(9) * Math.PI * 2,
    p2: r(10) * Math.PI * 2
  };
}

/** 平滑噪声：两个正弦叠加 + 缓慢漂移，返回约 -1~1。逐秒采样不会像随机数那样突跳。 */
function wave(t: number, b: Baseline, phase: number): number {
  return (
    Math.sin(t * b.w1 + b.p1 + phase) * 0.6 +
    Math.sin(t * b.w2 + b.p2 + phase * 1.7) * 0.25 +
    Math.sin(t * 0.045 + b.p1 * 0.5 + phase) * 0.15
  );
}

function pushHistory(list: number[], v: number): number[] {
  const next = [...list, v];
  return next.length > HISTORY_LEN ? next.slice(next.length - HISTORY_LEN) : next;
}

function sample(ctx: SampleCtx): DeviceTelemetry {
  const { id, b, t, prev } = ctx;
  const jitter = (amp: number, phase: number) => wave(t, b, phase) * amp;
  const cpu = clamp(b.cpu + jitter(14, 0), 10, 85);
  const mem = clamp(b.mem + jitter(7, 0.4), 30, 80);
  // 温度与 CPU 正相关（演示用简化模型），功率随负载上升；网络吞吐独立波动。
  const tempC = clamp(b.temp + cpu * 0.09 + jitter(2.2, 1.1), 22, 48);
  const powerW = clamp(b.power + cpu * 1.6 + jitter(22, 2.2), 80, 450);
  const netInMbps = clamp(b.netIn + jitter(160, 3.1), 0, 900);
  const netOutMbps = clamp(b.netOut + jitter(110, 4.2), 0, 900);
  let health: DeviceHealth = '正常';
  if (tempC >= 44 || cpu >= 80) health = '告警';
  else if (tempC >= 39 || cpu >= 70) health = '注意';
  const h = prev?.history;
  return {
    deviceId: id,
    cpu: round1(cpu),
    mem: round1(mem),
    tempC: round1(tempC),
    powerW: Math.round(powerW),
    netInMbps: Math.round(netInMbps),
    netOutMbps: Math.round(netOutMbps),
    health,
    updatedAt: Date.now(),
    history: {
      cpu: pushHistory(h?.cpu ?? [], cpu),
      mem: pushHistory(h?.mem ?? [], mem),
      tempC: pushHistory(h?.tempC ?? [], tempC),
      powerW: pushHistory(h?.powerW ?? [], powerW),
      netInMbps: pushHistory(h?.netInMbps ?? [], netInMbps)
    }
  };
}

/** 为一组设备建立模拟器。devices 只需提供稳定 id，兼容台账设备与 U 位资产 ID。 */
export function createTelemetrySimulator(devices: ReadonlyArray<{ id: string }>): TelemetrySimulator {
  const baselines = new Map<string, Baseline>();
  let data = new Map<string, DeviceTelemetry>();
  for (const d of devices) {
    if (d?.id) {
      const b = baselineFor(d.id);
      baselines.set(d.id, b);
      data.set(d.id, sample({ id: d.id, b, t: 0 }));
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  let cb: ((snapshot: Map<string, DeviceTelemetry>) => void) | null = null;
  let step = 0;

  const emit = (): void => {
    step += 1;
    // 每次构造新 Map，消费方用 shallowRef 也能触发更新。
    const next = new Map<string, DeviceTelemetry>();
    for (const [id, b] of baselines) next.set(id, sample({ id, b, t: step, prev: data.get(id) }));
    data = next;
    cb?.(data);
  };

  return {
    snapshot: () => data,
    start: next => {
      if (timer) return;
      cb = next;
      cb?.(data);
      timer = setInterval(emit, TICK_MS);
    },
    stop: () => {
      if (timer) clearInterval(timer);
      timer = null;
      cb = null;
    }
  };
}
