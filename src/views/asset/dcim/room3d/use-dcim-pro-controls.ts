// DCIM 专业级能力 UI 状态与控制：分层下钻、热力、巡检、推演、影响高亮，全部经场景接口转发。
// 依赖：vue、pro-types、scene-heatmap(类型)、use-dcim-room3d(类型)。被依赖：use-dcim-room3d。
// 约束：scene 未就绪时静默降级；温度取模拟器、其余取台账；推演只做本地预览，不改台账。
import { computed, ref } from 'vue';
import type { Ref, ShallowRef } from 'vue';
import type { DcimRoomScene3D } from './DcimRoomScene3D';
import type { DeviceTelemetry } from './device-telemetry';
import type { RackMetric } from './scene-heatmap';
import type { DcimLevel, DrillChange, HeatmapMode, HeatmapSample, PatrolStep, SimResult, SimType } from './pro-types';
import { LEVEL_NODES } from './pro-types';
import type { Room3DEmits, Room3DProps } from './use-dcim-room3d';

export interface ProControlsCtx {
  props: Room3DProps;
  emit: Room3DEmits;
  telemetry: ShallowRef<Map<string, DeviceTelemetry>>;
  activeRackId: Ref<string>;
  getScene: () => DcimRoomScene3D | null;
}

export function useDcimProControls(ctx: ProControlsCtx) {
  const { props, emit, telemetry, activeRackId, getScene } = ctx;
  const drillLevel = ref<DcimLevel>('room');
  const drillId = ref('');
  const drillTrail = ref<DrillChange[]>([{ level: 'room', id: '' }]);
  const heatMode = ref<HeatmapMode>('none');
  const hotspots = ref<HeatmapSample[]>([]);
  const patrolPlaying = ref(false);
  const patrolStep = ref<PatrolStep | null>(null);
  const patrolSpeed = ref(1);
  const simResult = ref<SimResult | null>(null);

  const levelNodes = computed(() => {
    const level = drillLevel.value;
    if (level === 'park' || level === 'building' || level === 'floor' || level === 'zone') {
      return LEVEL_NODES[level];
    }
    return [];
  });
  const portDevice = computed(() => props.devices.find(d => d.id === drillId.value) ?? null);
  const showLevelView = computed(() => levelNodes.value.length > 0 || drillLevel.value === 'port');

  function buildMetrics(): Map<string, RackMetric> {
    const metrics = new Map<string, RackMetric>();
    const counts = new Map<string, number>();
    for (const rack of props.rackDetails) metrics.set(rack.id, { tempC: 0, powerW: 0 });
    for (const device of props.devices) {
      const sample = telemetry.value.get(device.id);
      const metric = sample ? metrics.get(device.rackId) : undefined;
      if (sample && metric) {
        metric.tempC += sample.tempC;
        metric.powerW += sample.powerW;
        counts.set(device.rackId, (counts.get(device.rackId) ?? 0) + 1);
      }
    }
    for (const [rackId, count] of counts) {
      const metric = metrics.get(rackId);
      if (metric && count > 0) metric.tempC /= count;
    }
    return metrics;
  }

  function setHeatmap(mode: HeatmapMode): void {
    heatMode.value = mode;
    hotspots.value = getScene()?.setHeatmap(mode, buildMetrics()) ?? [];
  }

  function applyDrill(level: DcimLevel, id: string): void {
    const scene = getScene();
    if (level === 'room') {
      scene?.setZone('');
      scene?.reset();
    } else if (level === 'zone') {
      scene?.setZone(id || 'A');
      scene?.reset();
    } else if (level === 'rack') {
      scene?.setZone('');
      activeRackId.value = id;
      scene?.clearDeviceHighlight();
      scene?.goTo(id);
    }
  }

  function drillInto(level: DcimLevel, id = ''): void {
    let targetId = id;
    if (level === 'port' && !targetId) {
      targetId = props.devices.find(d => d.rackId === activeRackId.value)?.id ?? props.devices[0]?.id ?? '';
    }
    drillLevel.value = level;
    drillId.value = targetId;
    drillTrail.value = [...drillTrail.value, { level, id: targetId }];
    emit('drill-change', level, targetId);
    applyDrill(level, targetId);
  }

  function goBackTo(index: number): void {
    const item = drillTrail.value[index];
    if (!item) return;
    drillTrail.value = drillTrail.value.slice(0, index + 1);
    drillLevel.value = item.level;
    drillId.value = item.id;
    emit('drill-change', item.level, item.id);
    applyDrill(item.level, item.id);
  }

  function startPatrol(routeId?: string): void {
    const scene = getScene();
    if (!scene) return;
    scene.startPatrol(routeId);
    patrolPlaying.value = true;
  }

  function togglePatrol(): void {
    const scene = getScene();
    if (!scene) return;
    if (patrolPlaying.value) {
      scene.pausePatrol();
      patrolPlaying.value = false;
    } else {
      scene.resumePatrol();
      patrolPlaying.value = true;
    }
  }

  function stopPatrol(): void {
    getScene()?.stopPatrol();
    patrolPlaying.value = false;
    patrolStep.value = null;
  }

  function setPatrolSpeed(multiplier: number): void {
    patrolSpeed.value = multiplier;
    getScene()?.setPatrolSpeed(multiplier);
  }

  function onPatrolStep(step: PatrolStep): void {
    patrolStep.value = step;
    emit('patrol-step', step.pointId);
  }

  function simulate(type: SimType, params?: unknown): void {
    const scene = getScene();
    if (scene) simResult.value = scene.simulate(type, params);
  }

  function clearSimulate(): void {
    getScene()?.clearSimulate();
    simResult.value = null;
  }

  function highlightImpact(ids: string[]): void {
    getScene()?.highlightImpact(ids);
  }

  function clearImpact(): void {
    getScene()?.clearImpact();
  }

  return {
    drillLevel,
    drillId,
    drillTrail,
    heatMode,
    hotspots,
    patrolPlaying,
    patrolStep,
    patrolSpeed,
    simResult,
    levelNodes,
    portDevice,
    showLevelView,
    buildMetrics,
    setHeatmap,
    drillInto,
    goBackTo,
    startPatrol,
    togglePatrol,
    stopPatrol,
    setPatrolSpeed,
    onPatrolStep,
    simulate,
    clearSimulate,
    highlightImpact,
    clearImpact
  };
}
