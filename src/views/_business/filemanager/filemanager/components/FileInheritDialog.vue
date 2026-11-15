<!--
  20261115-chenweihua：P1-12 权限继承抽屉。
  为什么这样呈现：后端 inherit 以「父目录」为操作单位（apply/remove 递归作用于整棵子树），
  chain 只返回祖先 ID 链、不含名称与「打断」标志。故名称用 fileDetail 解析，
  「是否打断」按本节点继承权限条数（inheritFlag='1'）判定——全部依据真实返回，不臆造字段。
  注意：FE inherit* 走 fe/file-manager/inherit/*，后端控制器在 fe/file/inherit/*，前缀不一致需主责统一。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NIcon,
  NScrollbar,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import { FolderOpenOutline, GitNetworkOutline, LayersOutline, RefreshOutline } from '@vicons/ionicons5';
import {
  fileAuth,
  fileChildren,
  fileDetail,
  inheritApply,
  inheritBatchApply,
  inheritChain,
  inheritRemove
} from '@/service/api/filemanager';
import { $t } from '@/locales';

const props = defineProps<{
  modelValue: boolean;
  fileId?: number | string | null;
  fileName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'changed'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 20261115-chenweihua：文件夹判定与 index.vue 的 FOLDER_FILE_TYPES 对齐（库里存 folder，旧值 dir 兼容）。
const FOLDER_TYPES = ['dir', 'folder'];

interface ChainNode {
  id: string;
  name: string;
  fileType: string;
}

const loading = ref(false);
const applying = ref(false);
const removing = ref(false);
const batching = ref(false);
const chainNodes = ref<ChainNode[]>([]);
const chainError = ref('');
const currentType = ref('');
const inheritedCount = ref(0);
const directCount = ref(0);
const childFolders = ref<ChainNode[]>([]);
const selectedFolders = ref<Array<string | number>>([]);

const isFolder = computed(() => FOLDER_TYPES.includes(currentType.value));
const hasChain = computed(() => chainNodes.value.length > 0);
const parentNode = computed(() =>
  chainNodes.value.length >= 2 ? chainNodes.value[chainNodes.value.length - 2] : null
);
const inheriting = computed(() => inheritedCount.value > 0);
const busy = computed(() => loading.value || applying.value || removing.value || batching.value);
// 20261115-chenweihua：链节点的角色标签在 computed 里算好，模板只渲染，避免 v-if 双标签把模板撑长。
const taggedNodes = computed(() =>
  chainNodes.value.map((n, i) => {
    const isCurrent = i === chainNodes.value.length - 1;
    const isParent = parentNode.value !== null && n.id === parentNode.value.id;
    let tagLabel = '';
    if (isCurrent) tagLabel = $t('filemanager.inherit.currentTag');
    else if (isParent) tagLabel = $t('filemanager.inherit.parentTag');
    return { ...n, isCurrent, isParent, tagType: isCurrent ? ('primary' as const) : ('success' as const), tagLabel };
  })
);
const statusTitle = computed(() =>
  inheriting.value ? $t('filemanager.inherit.statusOn') : $t('filemanager.inherit.statusOff')
);
const typeLabel = computed(() =>
  isFolder.value ? $t('filemanager.inherit.typeFolder') : $t('filemanager.inherit.typeFile')
);
const statusSub = computed(() =>
  $t('filemanager.inherit.statusSub', { inherited: inheritedCount.value, direct: directCount.value })
);
const batchCountLabel = computed(() => $t('filemanager.inherit.batchCount', { n: childFolders.value.length }));
const batchLabel = computed(() => $t('filemanager.inherit.batchApply', { n: selectedFolders.value.length }));

// 20261115-chenweihua：flatRequest 对业务码错误会 throw、对 HTTP 错误返回 {data,error} 不 throw，
// 统一包成 {data,error}，让任一接口失败只影响自己的面板，不连坐整屏（chain 挂了仍能看到子目录）。
async function safe<T>(p: Promise<{ data: T | null; error: any }>): Promise<{ data: T | null; error: any }> {
  try {
    const r = await p;
    return { data: r.data, error: r.error };
  } catch (e) {
    return { data: null, error: e };
  }
}

function errText(e: any, fallback: string) {
  return e?.response?.data?.msg || e?.message || e?.msg || fallback;
}

async function resolveNodes(ids: Array<number | string>): Promise<ChainNode[]> {
  const results = await Promise.all(ids.map(id => safe(fileDetail(id))));
  return ids.map((id, i) => {
    const d = results[i].data as any;
    return {
      id: String(id),
      name: d?.fileName || $t('filemanager.inherit.unknownNode', { id: String(id) }),
      fileType: d?.fileType || ''
    };
  });
}

async function loadAll() {
  if (!props.fileId) return;
  loading.value = true;
  chainError.value = '';
  try {
    // 20261115-chenweihua：雪花 ID 是字符串，禁止 Number() 转换以免精度丢失；
    // inherit* / fileAuth 入参类型标了 number，这里按原值透传（as any），不改 API 文件。
    const id = props.fileId;
    const [chainR, authR, childR] = await Promise.all([
      safe(inheritChain({ fileId: id } as any)),
      safe(fileAuth(id as any)),
      safe(fileChildren(id, '0', 1, 500))
    ]);

    const ids = (chainR.data ?? []) as Array<number | string>;
    chainError.value = chainR.error ? errText(chainR.error, $t('filemanager.inherit.chainFailed')) : '';
    chainNodes.value = ids.length ? await resolveNodes(ids) : [];
    const cur = chainNodes.value[chainNodes.value.length - 1];
    currentType.value = cur?.fileType || ((await safe(fileDetail(id))).data as any)?.fileType || '';

    // inheritFlag 不在 FileAuthItem 契约里，但后端 /auth 逐行返回（convertToPO 已 set），按原值读。
    const rows = (authR.data ?? []) as any[];
    inheritedCount.value = rows.filter(r => String(r.inheritFlag) === '1').length;
    directCount.value = rows.length - inheritedCount.value;

    const kids = ((childR.data as any)?.list ?? []) as any[];
    childFolders.value = kids
      .filter(k => FOLDER_TYPES.includes(k.fileType))
      .map(k => ({ id: String(k.id), name: k.fileName || String(k.id), fileType: k.fileType }));
    selectedFolders.value = childFolders.value.map(k => k.id);
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  visible => {
    if (visible) {
      chainNodes.value = [];
      childFolders.value = [];
      selectedFolders.value = [];
      inheritedCount.value = 0;
      directCount.value = 0;
      currentType.value = '';
      loadAll();
    }
  }
);

async function doApply() {
  if (!props.fileId || !isFolder.value) return;
  applying.value = true;
  try {
    const res = await inheritApply({ parentId: props.fileId } as any);
    if (res.error) throw res.error;
    message.success($t('filemanager.inherit.applySuccess', { n: res.data ?? 0 }));
    emit('changed');
    await loadAll();
  } catch (e: any) {
    message.error(errText(e, $t('filemanager.inherit.applyFailed')));
  } finally {
    applying.value = false;
  }
}

function doRemove() {
  if (!props.fileId || !isFolder.value) return;
  dialog.warning({
    title: $t('filemanager.inherit.removeTitle'),
    content: $t('filemanager.inherit.removeConfirm', { name: props.fileName || '' }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      removing.value = true;
      try {
        const res = await inheritRemove({ parentId: props.fileId } as any);
        if (res.error) throw res.error;
        message.success($t('filemanager.inherit.removeSuccess', { n: res.data ?? 0 }));
        emit('changed');
        await loadAll();
      } catch (e: any) {
        message.error(errText(e, $t('filemanager.inherit.removeFailed')));
      } finally {
        removing.value = false;
      }
    }
  });
}

async function doBatch() {
  if (!selectedFolders.value.length) return;
  batching.value = true;
  try {
    const res = await inheritBatchApply({ fileIds: selectedFolders.value } as any);
    if (res.error) throw res.error;
    message.success($t('filemanager.inherit.batchSuccess', { n: res.data ?? 0 }));
    emit('changed');
    await loadAll();
  } catch (e: any) {
    message.error(errText(e, $t('filemanager.inherit.batchFailed')));
  } finally {
    batching.value = false;
  }
}

function close() {
  emit('update:modelValue', false);
}
</script>

<template>
  <NDrawer :show="modelValue" :width="468" placement="right" :native-scrollbar="false" @update:show="close">
    <NDrawerContent :title="$t('filemanager.inherit.title', { name: fileName || '' })" closable>
      <NSpin :show="loading">
        <NEmpty v-if="!fileId" class="inh-empty" :description="$t('filemanager.inherit.noFile')" />
        <div v-else class="inh-body">
          <NAlert :type="inheriting ? 'success' : 'warning'" :bordered="false">
            <div class="inh-status__row">
              <span class="inh-status__title">{{ statusTitle }}</span>
              <NTag size="small" round :bordered="false">{{ typeLabel }}</NTag>
            </div>
            <div class="inh-status__sub">{{ statusSub }}</div>
          </NAlert>
          <p v-if="isFolder" class="inh-hint">{{ $t('filemanager.inherit.opsHint') }}</p>

          <section>
            <header class="inh-section__head">
              <NIcon size="16"><GitNetworkOutline /></NIcon>
              <span>{{ $t('filemanager.inherit.chainTitle') }}</span>
              <NTag v-if="parentNode" size="small" type="success" :bordered="false" class="inh-section__tag">
                {{ $t('filemanager.inherit.sourceTag', { name: parentNode.name }) }}
              </NTag>
            </header>
            <NAlert v-if="chainError" type="warning" :bordered="false">{{ chainError }}</NAlert>
            <NEmpty v-else-if="!hasChain" size="small" :description="$t('filemanager.inherit.chainEmpty')" />
            <ol v-else class="inh-chain">
              <li
                v-for="node in taggedNodes"
                :key="node.id"
                class="inh-chain__node"
                :class="{ 'is-current': node.isCurrent, 'is-parent': node.isParent }"
              >
                <span class="inh-chain__dot" />
                <div class="inh-chain__card">
                  <NIcon size="15" class="inh-chain__icon">
                    <FolderOpenOutline v-if="FOLDER_TYPES.includes(node.fileType)" />
                    <LayersOutline v-else />
                  </NIcon>
                  <span class="inh-chain__name">{{ node.name }}</span>
                  <NTag v-if="node.tagLabel" size="tiny" :type="node.tagType" :bordered="false">
                    {{ node.tagLabel }}
                  </NTag>
                </div>
              </li>
            </ol>
          </section>

          <section v-if="isFolder">
            <header class="inh-section__head">
              <NIcon size="16"><FolderOpenOutline /></NIcon>
              <span>{{ $t('filemanager.inherit.batchTitle') }}</span>
              <span class="inh-section__count">{{ batchCountLabel }}</span>
            </header>
            <NEmpty v-if="!childFolders.length" size="small" :description="$t('filemanager.inherit.batchEmpty')" />
            <template v-else>
              <NScrollbar class="inh-folders">
                <NCheckboxGroup :value="selectedFolders" @update:value="selectedFolders = $event">
                  <NCheckbox v-for="f in childFolders" :key="f.id" :value="f.id" class="inh-folder">
                    <NIcon size="14"><FolderOpenOutline /></NIcon>
                    {{ f.name }}
                  </NCheckbox>
                </NCheckboxGroup>
              </NScrollbar>
              <div class="inh-batch-bar">
                <NButton size="tiny" quaternary @click="selectedFolders = childFolders.map(f => f.id)">
                  {{ $t('filemanager.inherit.selectAll') }}
                </NButton>
                <NButton size="tiny" quaternary @click="selectedFolders = []">
                  {{ $t('filemanager.inherit.selectNone') }}
                </NButton>
                <NButton
                  size="small"
                  type="primary"
                  ghost
                  :loading="batching"
                  :disabled="!selectedFolders.length || busy"
                  @click="doBatch"
                >
                  {{ batchLabel }}
                </NButton>
              </div>
              <p class="inh-hint">{{ $t('filemanager.inherit.batchHint') }}</p>
            </template>
          </section>

          <p v-if="!isFolder" class="inh-hint">{{ $t('filemanager.inherit.fileHint') }}</p>
        </div>
      </NSpin>

      <template #footer>
        <div class="inh-footer">
          <NButton size="small" :loading="loading" :disabled="busy" @click="loadAll">
            <template #icon>
              <NIcon><RefreshOutline /></NIcon>
            </template>
            {{ $t('filemanager.inherit.refresh') }}
          </NButton>
          <div class="inh-footer__actions">
            <NButton
              size="small"
              type="error"
              ghost
              :loading="removing"
              :disabled="!isFolder || busy"
              @click="doRemove"
            >
              {{ $t('filemanager.inherit.remove') }}
            </NButton>
            <NButton size="small" type="primary" :loading="applying" :disabled="!isFolder || busy" @click="doApply">
              {{ $t('filemanager.inherit.apply') }}
            </NButton>
          </div>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.inh-empty {
  margin: 48px 0;
}
.inh-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.inh-status__row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.inh-status__title {
  font-weight: 600;
}
.inh-status__sub {
  margin-top: 2px;
  font-size: 12px;
  opacity: 0.85;
}
.inh-section__head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--fm-text-2);
}
.inh-section__tag,
.inh-section__count {
  margin-left: auto;
}
.inh-section__count {
  font-size: 12px;
  font-weight: 400;
  color: var(--fm-text-3);
}
.inh-chain {
  list-style: none;
  margin: 0;
  padding-left: 7px;
  border-left: 2px solid var(--fm-line-2);
}
.inh-chain__node {
  position: relative;
  padding: 0 0 8px 16px;
}
.inh-chain__dot {
  position: absolute;
  left: -7px;
  top: 10px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--fm-panel-bg);
  border: 2px solid var(--fm-text-5);
}
.inh-chain__node.is-parent .inh-chain__dot {
  border-color: var(--fm-success);
}
.inh-chain__node.is-current .inh-chain__dot {
  background: var(--fm-primary);
  border-color: var(--fm-primary);
}
.inh-chain__card {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--fm-hover-bg-soft);
  border: 1px solid var(--fm-line-1);
}
.inh-chain__node.is-parent .inh-chain__card {
  background: var(--fm-bg-success-soft);
  border-color: var(--fm-success);
}
.inh-chain__node.is-current .inh-chain__card {
  background: var(--fm-primary-tint-soft);
  border-color: var(--fm-primary-outline);
}
.inh-chain__icon {
  flex-shrink: 0;
  color: var(--fm-text-3);
}
.inh-chain__name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--fm-text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.inh-folders {
  max-height: 184px;
  padding: 4px 10px;
  border: 1px solid var(--fm-line-1);
  border-radius: 8px;
}
.inh-folder {
  display: flex;
  align-items: center;
  padding: 3px 0;
}
.inh-batch-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
}
.inh-batch-bar > :last-child {
  margin-left: auto;
}
.inh-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--fm-text-3);
}
.inh-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.inh-footer__actions {
  display: flex;
  gap: 8px;
}
</style>
