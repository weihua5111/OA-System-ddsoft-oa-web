<script setup lang="ts">
// 动环采集网关：南向四协议适配器契约 + 北向 HTTP-JSON 上报入口。
// 依赖：dcimGatewayAdapters/Report、use-dcim-data、AsPanel。
// 约束：设备未接入前适配器状态为「待接入」，不伪造采集；上报是真实写库，演示态拦截。
import { onMounted, ref } from 'vue';
import { NAlert, NButton, NInput, NSelect, NSpace, useMessage } from 'naive-ui';
import { dcimGatewayAdapters, dcimGatewayReport } from '@/service/api/asset';
import type { DcimGatewayAdapterVO } from '@/types/api/asset';
import AsPanel from '../components/AsPanel.vue';
import { blockDcimDemoWrite, isDemoMode, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimGateway' });
const message = useMessage();

const adapters = ref<DcimGatewayAdapterVO[]>([]);
const loading = ref(false);

/** 后端未就绪时的静态契约兜底，明确标注待接入，不冒充真实适配器状态 */
const FALLBACK: DcimGatewayAdapterVO[] = [
  {
    code: 'MODBUS_TCP',
    name: 'Modbus TCP',
    device: 'PLC / 电表 / UPS 网口',
    mode: '寄存器轮询 03/04 功能码',
    state: '待接入'
  },
  {
    code: 'MODBUS_RTU',
    name: 'Modbus RTU',
    device: '串口传感器 / 旧型动环',
    mode: 'RS485 串口，9600~115200 波特率',
    state: '待接入'
  },
  { code: 'SNMP_V2C', name: 'SNMP v2c', device: 'UPS / 空调 / 交换机', mode: 'GetBulk 批量读取 OID', state: '待接入' },
  { code: 'MQTT', name: 'MQTT', device: '边缘网关 / 无线传感器', mode: '订阅主题，JSON 载荷上报', state: '待接入' },
  { code: 'HTTP_JSON', name: 'HTTP-JSON', device: '第三方平台 / 自研采集器', mode: '北向 POST 上报', state: '待接入' }
];

async function loadAdapters(): Promise<void> {
  loading.value = true;
  try {
    const list = await dcimGatewayAdapters();
    adapters.value = Array.isArray(list) && list.length ? list : FALLBACK;
  } catch {
    adapters.value = FALLBACK;
  } finally {
    loading.value = false;
  }
}

const reportForm = ref({ source: '', pointName: '', type: '温湿度', value: '', threshold: '', status: '正常' });
const typeOptions = ['温湿度', '漏水', '烟感', 'UPS', '精密空调', '配电柜', '电池', '其他'].map(v => ({
  label: v,
  value: v
}));
const statusOptions = ['正常', '告警', '离线'].map(v => ({ label: v, value: v }));
const reporting = ref(false);

async function submitReport(): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  if (!reportForm.value.source.trim() || !reportForm.value.pointName.trim()) {
    message.warning('请填写采集器来源与点位名称');
    return;
  }
  reporting.value = true;
  try {
    const res = await dcimGatewayReport({ ...reportForm.value });
    message.success(`上报成功：${res.result} · ${res.pointName}`);
    await reloadScope('monitor');
  } catch {
    // 请求层已提示
  } finally {
    reporting.value = false;
  }
}

onMounted(loadAdapters);
</script>

<template>
  <div class="dcim-domain">
    <NAlert type="info" :bordered="false">
      动环网关采用「南向适配 + 北向 API」架构。四种南向协议在真实设备接入前均为「待接入」； HTTP-JSON
      北向接口已就绪，外部采集器可将测点数据写入台账（真实写库，来源标注为采集器名）。
    </NAlert>

    <AsPanel title="南向协议适配器" extra="接入现场设备后按契约实现读取器">
      <div class="gw-adapters">
        <div v-for="a in adapters" :key="a.code" class="gw-adapter">
          <div class="gw-adapter-head">
            <b>{{ a.name }}</b>
            <span class="gw-state" :class="a.state === '已就绪' ? 'ready' : 'pending'">{{ a.state }}</span>
          </div>
          <div class="gw-adapter-code">{{ a.code }}</div>
          <div class="gw-adapter-device">适用：{{ a.device }}</div>
          <div class="gw-adapter-mode">方式：{{ a.mode }}</div>
        </div>
      </div>
    </AsPanel>

    <AsPanel title="北向 HTTP-JSON 上报" extra="POST /asset/dcim/gateway/report">
      <NAlert v-if="isDemoMode" type="warning" :bordered="false" class="gw-demo-tip">
        当前为演示模式：上报是真实写库操作，已被拦截。关闭顶部「演示数据」并接入真实采集器后方可上报。
      </NAlert>
      <div class="gw-form">
        <div class="gw-field">
          <label>采集器来源</label>
          <NInput v-model:value="reportForm.source" size="small" placeholder="如：动环网关-01" />
        </div>
        <div class="gw-field">
          <label>点位名称</label>
          <NInput v-model:value="reportForm.pointName" size="small" placeholder="如：A 区温度" />
        </div>
        <div class="gw-field">
          <label>类型</label>
          <NSelect v-model:value="reportForm.type" size="small" :options="typeOptions" />
        </div>
        <div class="gw-field">
          <label>登记值</label>
          <NInput v-model:value="reportForm.value" size="small" placeholder="如：24.6 ℃" />
        </div>
        <div class="gw-field">
          <label>阈值</label>
          <NInput v-model:value="reportForm.threshold" size="small" placeholder="如：18~27 ℃" />
        </div>
        <div class="gw-field">
          <label>状态</label>
          <NSelect v-model:value="reportForm.status" size="small" :options="statusOptions" />
        </div>
      </div>
      <NSpace class="gw-actions">
        <NButton size="small" type="primary" :loading="reporting" @click="submitReport">上报测点</NButton>
        <NButton size="small" @click="loadAdapters">刷新适配器状态</NButton>
      </NSpace>
    </AsPanel>

    <AsPanel title="接入说明" extra="诚实边界">
      <div class="gw-notes">
        <p>
          1. 南向协议（Modbus TCP/RTU、SNMP
          v2c、MQTT）需要现场设备与协议库，当前未接入，状态明确标注「待接入」，不生成模拟采集值。
        </p>
        <p>
          2. 北向 HTTP-JSON 接口已可用：外部采集器以
          <code>source + pointName</code>
          幂等上报，网关 upsert 到动环点位台账，
          <code>isDemo=false</code>
          ，来源标注为采集器名。
        </p>
        <p>3. 所有上报走真实接口并写数据库；演示态下写操作被拦截，不会伪造成功。</p>
      </div>
    </AsPanel>
  </div>
</template>

<style scoped>
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.gw-adapters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}
.gw-adapter {
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--surface-bg-color);
}
.gw-adapter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-1);
}
.gw-state {
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
}
.gw-state.ready {
  color: rgb(var(--success-color));
  background: color-mix(in srgb, rgb(var(--success-color)) 12%, transparent);
}
.gw-state.pending {
  color: var(--text-3);
  background: var(--fill-1);
}
.gw-adapter-code {
  margin: 6px 0;
  font-size: 11px;
  color: rgb(var(--primary-color));
}
.gw-adapter-device,
.gw-adapter-mode {
  margin-top: 3px;
  font-size: 11px;
  color: var(--text-3);
}
.gw-demo-tip {
  margin-bottom: 12px;
}
.gw-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.gw-field label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--text-2);
}
.gw-actions {
  margin-top: 14px;
}
.gw-notes p {
  margin: 6px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
.gw-notes code {
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--fill-1);
  color: rgb(var(--primary-color));
}
@media (max-width: 900px) {
  .gw-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
