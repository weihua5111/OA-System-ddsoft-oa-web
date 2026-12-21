<script setup lang="ts">
// DCIM 机房 3D 视图包装：动态 import 场景类使 three 单独成片；业务逻辑下沉到 use-dcim-room3d。
// 依赖：room3d/use-dcim-room3d（逻辑）、room3d/ui/*（浮层）、demo/dcim-types。
// 约束：颜色全部取自 CSS 变量；数据来自台账，实时指标与热力温度为前端模拟，界面已显式标注。
import './room3d/dcim-room3d.css';
import './room3d/dcim-pro.css';
import './room3d/dcim-assistant.css';
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { AlertEvent, IdcDevice, RackDetail } from '../demo/dcim-types';
import type { DeviceTelemetry } from './room3d/device-telemetry';
import type { DevicePickInfo } from './room3d/DcimRoomScene3D';
import type { DcimLevel } from './room3d/pro-types';
import { useDcimRoom3D } from './room3d/use-dcim-room3d';
import { useDcimAssistant } from './use-dcim-assistant';
import { useDcimVoice } from './use-dcim-voice';
import DcimDrillBar from './room3d/ui/DcimDrillBar.vue';
import DcimHeatPanel from './room3d/ui/DcimHeatPanel.vue';
import DcimLevelView from './room3d/ui/DcimLevelView.vue';
import DcimPatrolBar from './room3d/ui/DcimPatrolBar.vue';

const props = defineProps<{
  rackDetails: RackDetail[];
  devices: IdcDevice[];
  // props 由集成方传入供场景告警效果使用；此处仅透传给场景，模板不直接消费。
  // eslint-disable-next-line vue/no-unused-properties
  alerts?: AlertEvent[];
  /** 动环监测点：生成 3D 传感器实体与告警定位 */
  // eslint-disable-next-line vue/no-unused-properties
  monitorPoints?: Array<{
    id: string;
    pointName: string;
    type: string;
    status: string;
    value: string;
  }>;
  /** 图纸同步的扩展物件 */
  // eslint-disable-next-line vue/no-unused-properties
  extras?: Array<{
    id: string;
    symbolId: string;
    label: string;
    status: '正常' | '告警' | '离线' | '维护';
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    sourceItemId: string;
  }>;
}>();
const emit = defineEmits<{
  (e: 'select-rack', rackId: string): void;
  (e: 'select-device', info: DevicePickInfo): void;
  (e: 'select-extra', sourceItemId: string): void;
  (e: 'telemetry', snapshot: Map<string, DeviceTelemetry>): void;
  (e: 'drill-change', level: DcimLevel, id: string): void;
  (e: 'patrol-step', id: string): void;
  (e: 'ready'): void;
}>();
defineOptions({ name: 'DcimRoom3D' });

const s = useDcimRoom3D(props, emit);
const {
  host,
  ready,
  unsupported,
  motion,
  activeRackId,
  slots,
  hud,
  activeRack,
  clockText,
  activeAlerts,
  doorsOpen,
  drillLevel,
  drillId,
  drillTrail,
  heatMode,
  hotspots,
  patrolPlaying,
  patrolStep,
  patrolSpeed,
  simResult,
  sensorAnchors,
  selectedSensor,
  clearSelectedSensor,
  bindSensorLabel,
  levelNodes,
  portDevice,
  showLevelView,
  bindLabel,
  focusRack,
  toggleMotion,
  toggleDoors,
  setHeatmap,
  drillInto,
  goBackTo,
  togglePatrol,
  stopPatrol,
  setPatrolSpeed,
  simulate,
  clearSimulate,
  setOrbitView,
  zoomIn,
  zoomOut,
  resetView
} = s;

// 智能巡检助手：文字指令 → 3D 聚焦/开门/热力/巡航/推演；写操作走真实接口并受演示态拦截。
const message = useMessage();
const assistantShow = ref(false);
const assistant = useDcimAssistant({
  racks: () => props.rackDetails,
  devices: () => props.devices,
  alerts: () => props.alerts ?? [],
  focusRack: id => s.focusRack(id),
  focusDevice: id => s.focusDevice(id),
  toggleDoor: id => s.toggleDoor(id),
  setHeatmap: mode => s.setHeatmap(mode as any),
  startPatrol: () => s.startPatrol(),
  stopPatrol: () => s.stopPatrol(),
  simulate: type => s.simulate(type as any),
  setOrbitView: () => s.setOrbitView(),
  notify: (type, text) => (message as any)[type](text)
});
const { messages: assistantMessages, input: assistantInput, busy: assistantBusy, send: sendAssistant } = assistant;

// 浏览器语音：中文语音识别转指令 + TTS 播报回复；无外部模型，不支持时降级为文字。
const voice = useDcimVoice();
const voiceOn = ref(false);
async function sendWithVoice(text?: string): Promise<void> {
  const reply = await sendAssistant(text);
  if (voiceOn.value && reply) voice.speak(reply);
}
function toggleMic(): void {
  if (voice.listening.value) {
    voice.stop();
    return;
  }
  const ok = voice.start(text => {
    sendWithVoice(text).catch(() => {
      // 播报失败不影响指令执行
    });
  });
  if (!ok) message.warning(voice.error.value);
}
function toggleVoiceOn(): void {
  voiceOn.value = !voiceOn.value;
  if (!voiceOn.value) voice.stopSpeak();
  message.info(voiceOn.value ? '语音播报已开启' : '语音播报已关闭');
}

// Spec §5.1 契约：前三组为原有方法，后八组为专业级能力；方法始终存在，未就绪时内部缓存/降级。
defineExpose({
  focusRack: s.focusRack,
  focusDevice: s.focusDevice,
  highlightDevice: s.highlightDevice,
  clearDeviceHighlight: s.clearDeviceHighlight,
  getTelemetry: s.getTelemetry,
  drillInto: s.drillInto,
  setHeatmap: s.setHeatmap,
  startPatrol: s.startPatrol,
  stopPatrol: s.stopPatrol,
  simulate: s.simulate,
  highlightImpact: s.highlightImpact,
  clearImpact: s.clearImpact,
  toggleDoor: s.toggleDoor
});
</script>

<template>
  <div ref="host" class="dcim3d">
    <div v-if="unsupported" class="dcim3d-fallback">当前环境不支持 WebGL，3D 机房视图不可用。</div>
    <div v-else-if="!ready" class="dcim3d-loading">正在生成 3D 机房…</div>
    <template v-else>
      <button
        v-for="slot in slots"
        :key="slot.rackId"
        :ref="el => bindLabel(slot.rackId, el)"
        class="dcim3d-label"
        type="button"
        @click="focusRack(slot.rackId)"
      >
        {{ slot.code }}
      </button>

      <div
        v-for="anchor in sensorAnchors"
        :key="anchor.id"
        :ref="el => bindSensorLabel(anchor.id, el)"
        class="dcim3d-sensor-alarm"
      >
        {{ anchor.label }}
      </div>

      <div class="dcim3d-live">
        <span class="live-dot" />
        <b class="live-word">LIVE</b>
        <span class="live-clock">{{ clockText }}</span>
        <span class="live-item">
          在线设备
          <b>{{ hud.online }}/{{ hud.total }}</b>
        </span>
        <span class="live-item">
          平均温度
          <b>{{ hud.avgTemp }}℃</b>
        </span>
        <span class="live-item">
          总功率
          <b>{{ hud.totalPower }} W</b>
        </span>
        <span class="live-item" :class="{ 'has-alert': hud.alertCount > 0 }">
          告警
          <b>{{ hud.alertCount }}</b>
        </span>
        <span class="live-demo">演示模拟数据</span>
      </div>

      <div class="dcim3d-stat">
        <span class="dcim3d-stat-item">
          机柜
          <b>{{ rackDetails.length }}</b>
        </span>
        <span class="dcim3d-stat-item">
          设备
          <b>{{ devices.length }}</b>
        </span>
        <span class="dcim3d-stat-item" :class="{ 'has-alert': activeAlerts > 0 }">
          未关闭告警
          <b>{{ activeAlerts }}</b>
        </span>
      </div>

      <DcimDrillBar :level="drillLevel" :trail="drillTrail" @drill="drillInto($event)" @back="goBackTo" />
      <DcimLevelView
        v-if="showLevelView"
        :level="drillLevel"
        :nodes="levelNodes"
        :selected-id="drillId"
        :port-device="portDevice"
        @pick="drillInto(drillLevel, $event)"
      />
      <DcimHeatPanel :mode="heatMode" :samples="hotspots" @change="setHeatmap" />
      <DcimPatrolBar
        :playing="patrolPlaying"
        :speed="patrolSpeed"
        :step="patrolStep"
        :sim-result="simResult"
        @toggle="togglePatrol"
        @stop="stopPatrol"
        @speed="setPatrolSpeed"
        @simulate="simulate"
        @clear="clearSimulate"
      />

      <div class="dcim3d-tools">
        <button type="button" @click="setOrbitView">鸟瞰全景</button>
        <button type="button" @click="zoomOut">缩小</button>
        <button type="button" @click="zoomIn">放大</button>
        <button type="button" @click="resetView">复位</button>
        <button type="button" :class="{ active: doorsOpen }" @click="toggleDoors">
          {{ doorsOpen ? '关闭所有柜门' : '打开所有柜门' }}
        </button>
        <button type="button" class="motion-toggle" :class="{ off: !motion }" @click="toggleMotion">
          {{ motion ? '暂停动效' : '播放动效' }}
        </button>
      </div>

      <button type="button" class="dcim3d-assistant-btn" @click="assistantShow = !assistantShow">
        {{ assistantShow ? '收起助手' : '智能巡检助手' }}
      </button>

      <div v-if="assistantShow" class="dcim3d-assistant">
        <div class="dcim3d-assistant-head">
          <b>智能巡检助手 · 文字指令</b>
          <button type="button" aria-label="关闭助手" @click="assistantShow = false">×</button>
        </div>
        <div class="dcim3d-assistant-msgs">
          <div
            v-for="msg in assistantMessages"
            :key="msg.id"
            class="dcim3d-assistant-msg"
            :class="{ 'is-user': msg.role === 'user' }"
          >
            <time>{{ msg.time }} · {{ msg.role === 'user' ? '我' : '助手' }}</time>
            {{ msg.text }}
          </div>
        </div>
        <div class="dcim3d-assistant-quick">
          <button
            v-for="cmd in ['巡检 A-02', '当前告警', '电力数据', '温度热力', '生成工单', '帮助']"
            :key="cmd"
            type="button"
            @click="sendWithVoice(cmd)"
          >
            {{ cmd }}
          </button>
        </div>
        <div class="dcim3d-assistant-input">
          <button
            type="button"
            class="dcim3d-mic"
            :class="{ listening: voice.listening.value }"
            :title="voice.supported ? (voice.listening.value ? '停止录音' : '语音输入') : '当前浏览器不支持语音识别'"
            :disabled="!voice.supported || assistantBusy"
            @click="toggleMic"
          >
            {{ voice.listening.value ? '停止' : '语音' }}
          </button>
          <input
            v-model="assistantInput"
            type="text"
            placeholder="输入或说出指令，例如：巡检 A-02"
            @keydown.enter="sendWithVoice()"
          />
          <button type="button" :disabled="assistantBusy" @click="sendWithVoice()">发送</button>
        </div>
        <div class="dcim3d-assistant-voice">
          <label>
            <input type="checkbox" :checked="voiceOn" @change="toggleVoiceOn" />
            语音播报回复
          </label>
          <span v-if="voice.listening.value" class="voice-listening">
            正在聆听：{{ voice.transcript.value || '请说话…' }}
          </span>
          <span v-else-if="voice.error.value" class="voice-error">{{ voice.error.value }}</span>
        </div>
        <div class="dcim3d-assistant-note">
          本地规则解析 + 浏览器语音，不调用外部模型；工单与告警闭环走真实接口，演示态会被拦截。
        </div>
      </div>

      <div v-if="activeRack" class="dcim3d-info">
        <div class="dcim3d-info-head">
          <b>{{ activeRack.rackCode }}</b>
          <button type="button" aria-label="关闭" @click="activeRackId = ''">×</button>
        </div>
        <div class="dcim3d-info-row">
          <span>U 位</span>
          <b>{{ activeRack.uUsed }} / {{ activeRack.uTotal }} U</b>
        </div>
        <div class="dcim3d-info-row">
          <span>负载率</span>
          <b>{{ Math.round((activeRack.uUsed / activeRack.uTotal) * 100) }}%</b>
        </div>
        <div class="dcim3d-info-row">
          <span>功率</span>
          <b>{{ activeRack.powerUsedKw }} / {{ activeRack.powerBudgetKw }} kW</b>
        </div>
        <div class="dcim3d-info-row">
          <span>承重</span>
          <b>{{ activeRack.weightUsedKg }} / {{ activeRack.weightLimitKg }} kg</b>
        </div>
      </div>

      <div v-if="selectedSensor" class="dcim3d-info dcim3d-sensor-info">
        <div class="dcim3d-info-head">
          <b>动环 · {{ selectedSensor.name }}</b>
          <button type="button" aria-label="关闭" @click="clearSelectedSensor()">×</button>
        </div>
        <div class="dcim3d-info-row">
          <span>类型</span>
          <b>{{ selectedSensor.kind }}</b>
        </div>
        <div class="dcim3d-info-row">
          <span>登记值</span>
          <b>{{ selectedSensor.value || '未采集' }}</b>
        </div>
        <div class="dcim3d-info-row">
          <span>状态</span>
          <b>{{ selectedSensor.status }}</b>
        </div>
        <div class="dcim3d-note">登记/演示数据，非实时采集；接入动环网关后由采集器写入。</div>
      </div>

      <div class="dcim3d-legend">
        <div class="dcim3d-legend-row">
          <span class="dcim3d-dot heat-low" />
          低负载
          <span class="dcim3d-dot heat-mid" />
          中负载
          <span class="dcim3d-dot heat-high" />
          高负载
        </div>
        <div class="dcim3d-legend-row">
          <span class="dcim3d-dot st-run" />
          在架运行
          <span class="dcim3d-dot st-fix" />
          维修中
          <span class="dcim3d-dot st-idle" />
          闲置 / 预留
        </div>
        <div class="dcim3d-note">
          机柜/告警来自台账；LED、下送风、扫光、链路光点、巡检人员为演示动效；HUD 指标为前端模拟，非真实采集
        </div>
      </div>

      <div class="dcim3d-hint">拖动环绕 · 点击柜门开合 · 开门后点设备看状态 · 点击机柜编辑 · 滚轮缩放</div>
    </template>
  </div>
</template>
