<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 门禁核验端 /reservation/access-verify：扫码/刷证 → /access/verify → 放行绿/拒绝红。
 * 拒绝必须显示后端给的 reason，不能只显示"验证失败"。
 *
 * 依赖：accessVerify / accessCheckout 接口
 * 约束：核验设备端无登录态，接口本身匿名；结果色只用规范内的成功/异常色。
 * UI：NaiveUI（NInput/NText；状态区为远距可视大字大屏，保留整屏色彩反馈不套卡片）
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { type InputInst, NInput } from 'naive-ui';
import { accessCheckout, accessVerify } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

type Result = { allow: boolean; reason: string; orderId?: string } | null;

const token = ref('');
const gateId = ref('');
const verifying = ref(false);
const result = ref<Result>(null);
/** 放行后停留时长（毫秒），之后自动复位等待下一位 */
const holdMs = 5000;
let resetTimer: number | undefined;

function clearInput() {
  token.value = '';
}

/** 核验：token 可以是二维码内容，也可以是证件号（刷证） */
async function verify() {
  const raw = token.value.trim();
  if (!raw || verifying.value) return;
  verifying.value = true;
  result.value = null;
  const isIdNo = /^\d{17}[\dXx]$/.test(raw);
  // 审计修复：gateId 空时不传（传 'default' 后端 Long 反序列化直接 400）；
  // verifyMode 用冻结枚举 idcard（原 id_card 后端不识别）
  let res: { data?: { allow: boolean; reason: string; orderId?: string } | null; error?: unknown };
  try {
    // 20261008-审计修复：biz 500 会被 flatRequest re-throw，补 try/catch 防 Uncaught
    res = await accessVerify({
      token: isIdNo ? undefined : raw,
      idNo: isIdNo ? raw : undefined,
      gateId: gateId.value || undefined,
      verifyMode: isIdNo ? 'idcard' : 'qrcode',
      deviceIp: ''
    });
  } catch (e) {
    res = {
      data: null,
      error: { message: String((e as { message?: string })?.message ?? '核验请求失败') }
    };
  }
  verifying.value = false;
  // 20261007-chenweihua: 拒绝原因优先取后端 reason；请求层错误取 message，绝不出空提示
  const errText =
    typeof res.error === 'object' && res.error && 'message' in res.error
      ? String((res.error as { message?: string }).message)
      : '';
  result.value = res.data ?? { allow: false, reason: errText || '--' };
  clearInput();
  // 放行时自动安排出场核销与复位
  if (result.value?.allow && result.value.orderId) {
    accessCheckout({ orderId: result.value.orderId, gateId: gateId.value || undefined });
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => (result.value = null), holdMs);
  }
}

/** 20261007-chenweihua: 只在回车时核验——扫码枪/读卡器回传固定以回车结尾；
 *  不做超时自动核验（人工输入中途会触发大量错误核验请求） */
function onKeyup(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    verify();
  }
}

const tokenInput = ref<InputInst | null>(null);
onMounted(() => tokenInput.value?.focus());
onUnmounted(() => window.clearTimeout(resetTimer));
</script>

<template>
  <div class="rsv-av" :class="{ 'is-allow': result?.allow, 'is-deny': result && !result.allow }">
    <div class="rsv-av__gate">
      <NText depth="3" size="small">{{ t('nav', 'gate') }}</NText>
      <NInput
        :value="gateId"
        size="tiny"
        placeholder=""
        class="rsv-av__gate-input"
        @update:value="(v: any) => (gateId = v)"
      />
    </div>

    <div class="rsv-av__stage">
      <!-- 待机 / 核验中 / 放行 / 拒绝 四态 -->
      <div v-if="verifying" class="rsv-av__state rsv-av__state--wait">...</div>
      <div v-else-if="result?.allow" class="rsv-av__state rsv-av__state--allow">✓</div>
      <div v-else-if="result" class="rsv-av__state rsv-av__state--deny">
        <span class="rsv-av__mark">&times;</span>
        <!-- 拒绝原因必须展示，来源于后端 reason -->
        <span class="rsv-av__reason">{{ result.reason }}</span>
      </div>
      <div v-else class="rsv-av__state rsv-av__state--idle">--</div>
    </div>

    <!-- 输入区对扫码枪/读卡器透明：自动聚焦、回车即核验 -->
    <NInput
      ref="tokenInput"
      class="rsv-av__input"
      :value="token"
      autofocus
      @keyup="onKeyup"
      @update:value="(v: string) => (token = v)"
    />
  </div>
</template>

<style scoped>
.rsv-av {
  min-height: 100vh;
  background: #0b1220;
  color: #e2e8f0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 32px;
  transition: background 0.3s;
}
/* 放行绿 / 拒绝红：整屏背景反馈，远距离可辨 */
.rsv-av.is-allow {
  background: #064e3b;
}
.rsv-av.is-deny {
  background: #7f1d1d;
}
.rsv-av__gate {
  position: fixed;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  opacity: 0.5;
}
.rsv-av__gate label {
  font-size: 12px;
  color: var(--text-3);
}
.rsv-av__gate input {
  width: 120px;
  background: #111a2c;
  border: 1px solid #1e293b;
  border-radius: 6px;
  color: #e2e8f0;
  padding: 4px 8px;
  font-size: 12px;
}
.rsv-av__stage {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 40vh;
}
.rsv-av__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  font-variant-numeric: tabular-nums;
}
.rsv-av__state--idle,
.rsv-av__state--wait {
  font-size: 48px;
  color: #334155;
}
.rsv-av__state--allow {
  font-size: 120px;
  color: #4ade80;
}
.rsv-av__state--deny {
  font-size: 24px;
  color: #fecaca;
}
.rsv-av__mark {
  font-size: 120px;
  line-height: 1;
  color: #f87171;
}
.rsv-av__reason {
  max-width: 60vw;
  text-align: center;
  font-size: 26px;
  line-height: 1.5;
}
/* 输入区隐藏但保持可聚焦，避免大屏出现多余 UI */
.rsv-av__input {
  position: fixed;
  left: -9999px;
}
</style>
