<script setup lang="ts">
/**
 * 20261114-chenweihua：脑图「插入类」动作（关联线 / 公式 / 外框）。
 *
 * <p><b>为什么单独成文件</b>：这三项都是「先要有激活节点，再各自一段参数交互」的功能，
 * 塞进已经 600 多行的工具栏会让那个文件继续变长（规范要求新增 .vue ≤500 行）；
 * 这里自包含，工具栏只挂一个下拉入口，职责边界也清楚。</p>
 *
 * <p><b>依赖</b>：simple-mind-map 的 AssociativeLine / Formula / OuterFrame 三个插件
 * （编辑态走 full.js 已全部注册，插件实例分别挂在 mindMap.associativeLine /
 * mindMap.formula / mindMap.outerFrame 上）。</p>
 *
 * <p><b>约束</b>：公式依赖富文本插件（Formula.insertFormulaToNode 内部先调
 * mindMap.richText.showEditText），所以只有编辑态可用；只读态工具栏不渲染本组件。</p>
 */
import { computed, ref } from 'vue';
import { NButton, NDropdown, NIcon, NInput, NModal } from 'naive-ui';
import { ApartmentOutlined } from '@vicons/antd';

const props = withDefaults(
  defineProps<{
    /** simple-mind-map 实例 */
    mindMap: any;
  }>(),
  {}
);

defineOptions({ name: 'MindMapInsertMenu' });

const mm = computed(() => props.mindMap);

/** 当前激活节点：三个动作都以它为起点，没有就直接提示而不是静默无效 */
function activeNodes(): any[] {
  return mm.value?.renderer?.activeNodeList || [];
}

const insertOptions = [
  { label: '关联线', key: 'associativeLine' },
  { label: '公式', key: 'formula' },
  { label: '外框', key: 'outerFrame' }
];

function onSelect(key: string) {
  // 用表驱动而不是 if 链：三条分支都不返回值，if 链里混 return 会踩 consistent-return
  const handlers: Record<string, () => void> = {
    associativeLine: startAssociativeLine,
    formula: openFormula,
    outerFrame: addOuterFrame
  };
  handlers[key]?.();
}

/**
 * 关联线：从选中节点起笔，之后由用户点击目标节点收笔。
 *
 * <p>不自己画预览线：插件内部已有 creatingLine 的实时跟随逻辑，
 * 外部再补一套会和它的 mousemove 抢事件。</p>
 */
function startAssociativeLine() {
  const list = activeNodes();
  if (list.length === 0) {
    window.$message?.warning('先选中一个节点，关联线从它起笔');
    return;
  }
  const plugin = mm.value?.associativeLine;
  if (!plugin?.createLineFromActiveNode) {
    window.$message?.warning('当前内核未加载关联线插件');
    return;
  }
  plugin.createLineFromActiveNode();
  window.$message?.info('已起笔，再点击目标节点即可连成关联线');
}

/** 公式：输入 LaTeX，插到选中节点的文本末尾 */
const formulaVisible = ref(false);
const formulaText = ref('');

function openFormula() {
  if (activeNodes().length === 0) {
    window.$message?.warning('先选中一个节点，再插入公式');
    return;
  }
  if (!mm.value?.formula || !mm.value?.richText) {
    window.$message?.warning('当前内核未加载公式插件');
    return;
  }
  formulaText.value = '';
  formulaVisible.value = true;
}

function confirmFormula() {
  const latex = formulaText.value.trim();
  if (!latex) return;
  const node = activeNodes()[0];
  try {
    mm.value.formula.insertFormulaToNode(node, latex);
    formulaVisible.value = false;
  } catch (err: any) {
    // 公式语法错误由 katex 抛出，直接透出原文比包装成「插入失败」更有助于用户改
    window.$message?.error(`公式插入失败：${err?.message || '语法无法解析'}`);
  }
}

/**
 * 外框：框住一组相邻的同级节点。
 *
 * <p>内核的 addOuterFrame 是按「某节点的 children 区间」建框的，
 * 至少要选中两个同级节点才成形；只有一个时明确提示，而不是给一个空框让人困惑。</p>
 */
function addOuterFrame() {
  const list = activeNodes();
  if (list.length < 2) {
    window.$message?.warning('至少选中两个同级节点，外框才能把它们圈在一起');
    return;
  }
  const plugin = mm.value?.outerFrame;
  if (!plugin?.addOuterFrame) {
    window.$message?.warning('当前内核未加载外框插件');
    return;
  }
  plugin.addOuterFrame(list);
}
</script>

<template>
  <div class="mm-insert">
    <NDropdown trigger="click" :options="insertOptions" @select="onSelect">
      <button type="button" class="mm-insert__trigger">
        <NIcon :size="20"><ApartmentOutlined /></NIcon>
        <span class="mm-insert__label">插入</span>
      </button>
    </NDropdown>

    <!--
 显式写 :show / @update:show 而不用 v-model:show：本项目的 vue/no-v-model-argument
         规则会拦下带参数的 v-model，新文件不该一出生就带 error 
-->
    <NModal
      :show="formulaVisible"
      preset="card"
      title="插入公式"
      class="mm-insert__formula"
      @update:show="(v: boolean) => (formulaVisible = v)"
    >
      <NInput
        :value="formulaText"
        type="textarea"
        :autosize="{ minRows: 3, maxRows: 6 }"
        placeholder="输入 LaTeX，例如 \frac{a}{b}（不用加 $ 包裹）"
        @update:value="(v: string) => (formulaText = v)"
      />
      <template #footer>
        <div class="mm-insert__footer">
          <NButton size="small" @click="formulaVisible = false">取消</NButton>
          <NButton size="small" type="primary" @click="confirmFormula">插入</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
/* 外观与工具栏按钮一致：图标在上、文字在下，宽高对齐 52px 那格 */
.mm-insert__trigger {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  width: 52px;
  padding: 6px 1px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #4e5969;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  transition:
    background 0.2s,
    color 0.2s;
}

.mm-insert__trigger:hover {
  background: #f2f3f5;
  color: #1d2129;
}

.mm-insert__label {
  font-size: 11px;
  white-space: nowrap;
}

.mm-insert__formula {
  width: 460px;
}

.mm-insert__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
