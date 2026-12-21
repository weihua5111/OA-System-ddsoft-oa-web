<script setup lang="ts">
// DCIM 设备详情抽屉：点开 3D 设备面板后的状态视图 + 演示操作面板。
// 依赖：naive-ui NDrawer/NTag/NButton/NAlert、全局 SvgIcon、room3d/device-detail-types、device-telemetry。
// 约束（诚实边界）：指标来自前端模拟器，操作只产生本地反馈，绝不声称已下发到真实设备。
// 颜色走 CSS 变量；波形用内联 SVG polyline，不引图表库。
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NDrawer, NTag } from 'naive-ui';
import type { AlertEvent } from '../demo/dcim-types';
import type { DeviceDetail } from './room3d/device-detail-types';
import type { DeviceHealth, DeviceTelemetry } from './room3d/device-telemetry';
import './room3d/dcim-device-drawer.css';

type MetricKey = 'cpu' | 'mem' | 'tempC' | 'powerW' | 'netInMbps';
type Tone = 'normal' | 'warn' | 'error';
interface Metric {
  key: MetricKey;
  label: string;
  value: string;
  unit: string;
  tone: Tone;
}

const props = defineProps<{
  show: boolean;
  device: DeviceDetail | null;
  telemetry: DeviceTelemetry | null;
  alerts: AlertEvent[];
}>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'locate'): void;
  (e: 'operate', payload: { deviceId: string; action: 'start' | 'stop' | 'restart' }): void;
}>();
defineOptions({ name: 'DcimDeviceDrawer' });
const SPARK_W = 132;
const SPARK_H = 34;
const HEALTH_TAG: Record<DeviceHealth, 'success' | 'warning' | 'error'> = {
  正常: 'success',
  注意: 'warning',
  告警: 'error'
};
const ACTION_LABEL: Record<'start' | 'stop' | 'restart', string> = {
  start: '开机',
  stop: '关机',
  restart: '重启'
};

const showValue = computed({
  get: () => props.show,
  set: v => emit('update:show', v)
});

function toneOf(v: number, warn: number, error: number): Tone {
  if (v >= error) return 'error';
  if (v >= warn) return 'warn';
  return 'normal';
}

const metrics = computed<Metric[]>(() => {
  const t = props.telemetry;
  if (!t) return [];
  return [
    { key: 'cpu', label: 'CPU', value: String(t.cpu), unit: '%', tone: toneOf(t.cpu, 70, 80) },
    { key: 'mem', label: '内存', value: String(t.mem), unit: '%', tone: toneOf(t.mem, 70, 80) },
    { key: 'tempC', label: '温度', value: String(t.tempC), unit: '℃', tone: toneOf(t.tempC, 39, 44) },
    { key: 'powerW', label: '功率', value: String(t.powerW), unit: 'W', tone: 'normal' },
    { key: 'netInMbps', label: '网络 IO', value: `${t.netInMbps}/${t.netOutMbps}`, unit: 'Mbps', tone: 'normal' }
  ];
});

const updatedText = computed(() => {
  const t = props.telemetry;
  return t ? new Date(t.updatedAt).toLocaleTimeString('zh-CN', { hour12: false }) : '等待数据';
});
const recentAlerts = computed(() => props.alerts.slice(0, 5));
const health = computed<DeviceHealth>(() => props.telemetry?.health ?? '正常');

/** 按极值归一化画折线；序列不足 2 点不画，不补造历史。 */
function sparkPoints(key: MetricKey): string {
  const list = props.telemetry?.history[key] ?? [];
  if (list.length < 2) return '';
  const min = Math.min(...list);
  const max = Math.max(...list);
  const span = max - min || 1;
  const step = SPARK_W / (list.length - 1);
  return list
    .map((v, i) => `${(i * step).toFixed(1)},${(SPARK_H - 3 - ((v - min) / span) * (SPARK_H - 6)).toFixed(1)}`)
    .join(' ');
}

const feedback = ref('');

function onLocate(): void {
  emit('locate');
}

function onOperate(action: 'start' | 'stop' | 'restart'): void {
  const id = props.device?.deviceId;
  if (!id) return;
  emit('operate', { deviceId: id, action });
  feedback.value = `已提交${ACTION_LABEL[action]}指令（演示）：未下发到真实设备`;
}

function onAcknowledge(): void {
  feedback.value = '已记录告警确认（演示）：未写入告警中心';
}

watch(
  () => props.device?.deviceId,
  () => {
    feedback.value = '';
  }
);
watch(showValue, v => {
  if (!v) feedback.value = '';
});
</script>

<template>
  <NDrawer v-model:show="showValue" :width="430" placement="right" :native-scrollbar="false">
    <div v-if="device" class="dev-drawer">
      <header class="dev-head">
        <div class="dev-head-main">
          <div class="dev-name">{{ device.deviceName }}</div>
          <div class="dev-sub">资产 {{ device.assetId }} · {{ device.category }} {{ device.model }}</div>
        </div>
        <NTag size="small" :type="HEALTH_TAG[health]">{{ health }}</NTag>
      </header>

      <NAlert class="dev-demo" type="warning" :bordered="false">
        演示模拟数据：指标由前端生成，操作不会下发到真实设备。真实带外控制需接入 BMC / IPMI / Redfish。
      </NAlert>

      <section class="dev-section">
        <h4 class="dev-h4">台账信息</h4>
        <div class="dev-meta">
          <div>
            <span>所属机柜</span>
            <b>{{ device.rackCode }}</b>
          </div>
          <div>
            <span>U 位区间</span>
            <b>{{ device.uRange }}</b>
          </div>
          <div>
            <span>台账状态</span>
            <b>{{ device.status }}</b>
          </div>
          <div>
            <span>健康度</span>
            <b>{{ health }}</b>
          </div>
        </div>
      </section>

      <section class="dev-section">
        <h4 class="dev-h4">
          实时指标
          <small class="dev-updated">更新于 {{ updatedText }}</small>
        </h4>
        <div class="metric-grid">
          <div v-for="m in metrics" :key="m.key" class="metric" :class="m.tone">
            <div class="metric-label">{{ m.label }}</div>
            <div class="metric-value">
              {{ m.value }}
              <small>{{ m.unit }}</small>
            </div>
            <svg class="metric-spark" :viewBox="`0 0 ${SPARK_W} ${SPARK_H}`" aria-hidden="true">
              <polyline :points="sparkPoints(m.key)" />
            </svg>
          </div>
        </div>
      </section>

      <section class="dev-section">
        <h4 class="dev-h4">最近事件</h4>
        <ul v-if="recentAlerts.length" class="event-list">
          <li v-for="a in recentAlerts" :key="a.id">
            <span class="event-level" :class="a.level === '严重' ? 'critical' : 'minor'">{{ a.level }}</span>
            <div class="event-body">
              <div>{{ a.message }}</div>
              <small>{{ a.triggerTime }} · {{ a.status }}</small>
            </div>
          </li>
        </ul>
        <div v-else class="dev-empty">暂无该设备相关事件</div>
      </section>

      <section class="dev-section">
        <h4 class="dev-h4">设备操作（演示）</h4>
        <div class="op-row">
          <NButton size="small" secondary @click="onLocate">
            <SvgIcon icon="mdi:crosshairs-gps" class="op-icon" />
            定位设备
          </NButton>
          <NButton size="small" @click="onOperate('start')">开机</NButton>
          <NButton size="small" @click="onOperate('stop')">关机</NButton>
          <NButton size="small" type="warning" @click="onOperate('restart')">重启</NButton>
        </div>
        <NButton size="small" secondary class="ack-btn" @click="onAcknowledge">告警确认</NButton>
        <div v-if="feedback" class="dev-feedback">{{ feedback }}</div>
      </section>
    </div>
  </NDrawer>
</template>
