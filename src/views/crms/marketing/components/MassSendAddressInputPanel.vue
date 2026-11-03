<script setup lang="ts">
/**
 * 「手动输入号码 / 邮箱」与「导入文件群发」两档的面板
 *
 * 20261030-chenweihua：这两档原型长得几乎一样 —— 一段地址清单 + 有效 / 无效两条数，
 * 区别只在地址是手打还是上传 .txt，所以合成一个组件按 mode 切。
 *
 * <p>20261030-chenweihua：有效 / 无效条数是前端按格式真算出来的（手机号 / 邮箱正则），
 * 不是写死的数字；但后端群发任务收不了这一档的地址清单（BP-07），
 * 面板上如实说明「条数是真数、清单发不出去」。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadSettledFileInfo } from 'naive-ui';
import type { MassSendAddressKind } from './massSendCreate';
import { MASS_SEND_COUNT_LABELS, countMassSendAddresses, splitMassSendAddresses } from './massSendCreate';

interface Props {
  /** 档位：manual = 手动输入，import = 导入文件 */
  mode: 'manual' | 'import';
  /** 地址口径：号码 / 邮箱 */
  addressKind: MassSendAddressKind;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 条数变化 */
  change: [payload: { total: number; valid: number; invalid: number }];
}>();

const message = useMessage();

/** 手工录入的原文 */
const manualText = ref('');

/** 导入文件的原文 */
const importedText = ref('');

/** 当前档位的地址清单 */
const addresses = computed(() =>
  props.mode === 'manual' ? splitMassSendAddresses(manualText.value) : splitMassSendAddresses(importedText.value)
);

/** 有效 / 无效条数 */
const counts = computed(() => countMassSendAddresses(addresses.value, props.addressKind));

/** 「• 有效号码数量：」 */
const validCountLabel = computed(() => {
  const labels = MASS_SEND_COUNT_LABELS[props.addressKind];
  return `${labels.valid}${counts.value.valid}`;
});

/** 「• 无效号码数量：」 */
const invalidCountLabel = computed(() => {
  const labels = MASS_SEND_COUNT_LABELS[props.addressKind];
  return `${labels.invalid}${counts.value.invalid}`;
});

/** 手工录入的提示（原型：「• 请以换行间隔每个手机号码 / 手机邮箱」） */
const manualHint = computed(() =>
  props.addressKind === 'phone' ? '• 请以换行间隔每个手机号码' : '• 请以换行间隔每个手机邮箱'
);

/** 导入文件的三条提示（原型原文） */
const importHints = ['• 请选择并上传保存手机号列表的文件', '• 仅支持上传.txt格式', '• 请以换行间隔每个接收对象'];

/** 后端缺口说明 */
const BACKEND_GAP_TEXT =
  '后端群发任务只收 targetType 与 targetIds，收不了这一档的号码 / 邮箱清单（进度总表 BP-07），条数是真数，清单暂时发不出去。';

/** 条数变化时回给外层面板（底部「添加数量」那行要用） */
watch(
  counts,
  value => {
    emit('change', { total: addresses.value.length, valid: value.valid, invalid: value.invalid });
  },
  { immediate: true }
);

function handleUploadChange(info: { file: UploadSettledFileInfo }): void {
  const raw = info.file.file;
  if (!raw) return;
  raw
    .text()
    .then((text: string) => {
      importedText.value = text;
    })
    .catch(() => {
      message.warning('文件读取失败，请确认是 .txt 格式');
    });
}
</script>

<template>
  <div class="mass-send-address-input">
    <template v-if="props.mode === 'manual'">
      <NInput
        :value="manualText"
        type="textarea"
        :rows="6"
        :placeholder="manualHint"
        @update:value="v => (manualText = v)"
      />
    </template>

    <template v-else>
      <div class="mass-send-address-input__hints">
        <div v-for="hint in importHints" :key="hint">{{ hint }}</div>
      </div>
      <NUpload :default-upload="false" :show-file-list="false" :max="1" accept=".txt" @change="handleUploadChange">
        <NButton>上传导入文件</NButton>
      </NUpload>
    </template>

    <div class="mass-send-address-input__stat">{{ validCountLabel }}</div>
    <div class="mass-send-address-input__stat">{{ invalidCountLabel }}</div>

    <NAlert type="warning" :bordered="false" size="small">
      {{ BACKEND_GAP_TEXT }}
    </NAlert>
  </div>
</template>

<style scoped>
.mass-send-address-input {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mass-send-address-input__stat {
  font-size: 12px;
  opacity: 0.85;
}

.mass-send-address-input__hints {
  font-size: 12px;
  line-height: 1.8;
  opacity: 0.75;
}
</style>
