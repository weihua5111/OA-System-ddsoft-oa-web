<template>
  <div class="mindmap-viewer">
    <!-- 标题栏 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '思维导图' }}</span>
      <el-button
        v-if="builtinMore?.enabled !== false"
        type="primary" link size="small"
        @click="handleBuiltinMore"
      >{{ builtinMore?.text || '更多' }}<i class="el-icon-arrow-right"></i></el-button>
    </div>

    <div class="panel-content">
      <div class="mindmap-svg-wrapper">
        <svg class="mindmap-svg" :viewBox="`0 0 ${svgW} ${svgH}`" preserveAspectRatio="xMidYMid meet">
          <!-- 主骨 -->
          <line :x1="spineStartX" :y1="spineY" :x2="spineEndX" :y2="spineY" class="spine-line" />
          <!-- 箭头 -->
          <polygon :points="arrowPts" class="spine-arrow" />

          <!-- ========== 左侧分支 ========== -->
          <g v-for="(cause, idx) in leftCauses" :key="'L' + idx">
            <line
              :x1="getLX2(idx)" :y1="spineY"
              :x2="getLX1(idx)" :y2="getLY(idx)"
              class="branch-line-left"
            />
            <circle :cx="getLX2(idx)" :cy="spineY" r="3.5" class="dot-left" />
            <rect
              :x="getLX1(idx) - labelW"
              :y="getLY(idx) - labelH / 2"
              :width="labelW" :height="labelH" rx="6"
              class="label-bg-left"
            />
            <text
              :x="getLX1(idx) - labelW / 2"
              :y="getLY(idx) + 4"
              text-anchor="middle"
              class="label-text"
            >{{ cause.name }}</text>

            <!-- 子节点：垂直向远离主骨方向延伸 -->
            <g v-for="(sub, sIdx) in (cause.subCauses || [])" :key="'LS' + sIdx">
              <line
                :x1="getLX1(idx) - labelW / 2"
                :y1="getLSubY(idx)"
                :x2="getLX1(idx) - labelW / 2"
                :y2="getLSubY2(idx, sIdx)"
                class="sub-line"
              />
              <circle
                :cx="getLX1(idx) - labelW / 2"
                :cy="getLSubY2(idx, sIdx)"
                r="2.5" class="sub-dot"
              />
              <rect
                :x="getLX1(idx) - labelW / 2 - subW / 2"
                :y="getLSubRectY(idx, sIdx)"
                :width="subW" :height="subH" rx="4"
                class="sub-bg"
              />
              <text
                :x="getLX1(idx) - labelW / 2"
                :y="getLSubTextY(idx, sIdx)"
                text-anchor="middle"
                class="sub-text"
              >{{ sub }}</text>
            </g>
          </g>

          <!-- ========== 右侧分支 ========== -->
          <g v-for="(cause, idx) in rightCauses" :key="'R' + idx">
            <line
              :x1="getRX1(idx)" :y1="spineY"
              :x2="getRX2(idx)" :y2="getRY(idx)"
              class="branch-line-right"
            />
            <circle :cx="getRX1(idx)" :cy="spineY" r="3.5" class="dot-right" />
            <rect
              :x="getRX2(idx)"
              :y="getRY(idx) - labelH / 2"
              :width="labelW" :height="labelH" rx="6"
              class="label-bg-right"
            />
            <text
              :x="getRX2(idx) + labelW / 2"
              :y="getRY(idx) + 4"
              text-anchor="middle"
              class="label-text"
            >{{ cause.name }}</text>

            <!-- 子节点：垂直向远离主骨方向延伸 -->
            <g v-for="(sub, sIdx) in (cause.subCauses || [])" :key="'RS' + sIdx">
              <line
                :x1="getRSubX(idx)"
                :y1="getRSubY(idx)"
                :x2="getRSubX(idx)"
                :y2="getRSubY2(idx, sIdx)"
                class="sub-line"
              />
              <circle
                :cx="getRSubX(idx)"
                :cy="getRSubY2(idx, sIdx)"
                r="2.5" class="sub-dot"
              />
              <rect
                :x="getRSubX(idx) - subW / 2"
                :y="getRSubRectY(idx, sIdx)"
                :width="subW" :height="subH" rx="4"
                class="sub-bg"
              />
              <text
                :x="getRSubX(idx)"
                :y="getRSubTextY(idx, sIdx)"
                text-anchor="middle"
                class="sub-text"
              >{{ sub }}</text>
            </g>
          </g>
        </svg>
      </div>

      <!-- 编辑工具栏 -->
      <div v-if="editMode" class="edit-toolbar">
        <el-button type="primary" size="small" @click="handleAddLeft">
          <el-icon><Plus /></el-icon> 添加左侧节点
        </el-button>
        <el-button type="primary" size="small" @click="handleAddRight">
          <el-icon><Plus /></el-icon> 添加右侧节点
        </el-button>
        <el-button size="small" @click="handleEditRoot">
          <el-icon><Edit /></el-icon> 编辑中心主题
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Plus, Edit } from '@element-plus/icons-vue'

const { leftCauses, rightCauses } = withDefaults(defineProps<{
  showBuiltinTitle?: boolean
  builtinTitle?: string
  builtinMore?: {
    enabled?: boolean; text?: string; url?: string
    openMode?: 'modal' | 'newWindow'
    modalSize?: { sizeMode?: 'default' | 'custom'; width?: number; height?: number }
  }
  problem?: string
  leftCauses?: Array<{ name: string; subCauses?: string[] }>
  rightCauses?: Array<{ name: string; subCauses?: string[] }>
  editMode?: boolean
}>(), {
  showBuiltinTitle: true,
  builtinMore: () => ({ enabled: true, text: '更多', openMode: 'newWindow' }),
  problem: '思维导图分析',
  leftCauses: () => [
    { name: '人员', subCauses: ['培训不足', '技能欠缺'] },
    { name: '设备', subCauses: ['老化', '维护不当'] },
    { name: '方法', subCauses: ['流程不完善'] }
  ],
  rightCauses: () => [
    { name: '材料', subCauses: ['质量问题', '供应不及时'] },
    { name: '环境', subCauses: ['温度', '湿度'] },
    { name: '测量', subCauses: ['检测方法'] }
  ],
  editMode: false
})

const handleBuiltinMore = () => { console.log('思维导图更多按钮点击') }
const handleAddLeft = () => { console.log('添加左侧节点') }
const handleAddRight = () => { console.log('添加右侧节点') }
const handleEditRoot = () => { console.log('编辑中心主题') }

// ==================== 布局参数 ====================
const svgW = 640
const svgH = 400

const spineStartX = 30
const spineEndX = 610
const spineY = svgH / 2

const arrowSize = 14
const arrowPts = `${spineEndX + arrowSize},${spineY} ${spineEndX},${spineY - arrowSize / 2} ${spineEndX},${spineY + arrowSize / 2}`

const labelW = 54
const labelH = 26
const subW = 60
const subH = 18
const subGap = 28

// ==================== 左侧分支 ====================
const getLX1 = (idx: number) => {
  const n = leftCauses.length
  const startX = 50
  const endX = 180
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return startX + ratio * (endX - startX)
}
const getLX2 = (idx: number) => {
  const n = leftCauses.length
  const startX = spineStartX + 100
  const endX = spineStartX + 200
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return startX + ratio * (endX - startX)
}
const getLY = (idx: number) => {
  const n = leftCauses.length
  const topY = 40
  const bottomY = svgH - 40
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return topY + ratio * (bottomY - topY)
}

const getLSubY = (idx: number) => {
  const base = getLY(idx) + labelH / 2
  const dir = getLY(idx) >= spineY ? 1 : -1
  return base + dir * subGap
}
const getLSubY2 = (idx: number, sIdx: number) => {
  const dir = getLY(idx) >= spineY ? 1 : -1
  return getLY(idx) + labelH / 2 + dir * subGap * (sIdx + 1)
}

const getRSubY = (idx: number) => {
  const base = getRY(idx) - labelH / 2
  const dir = getRY(idx) >= spineY ? -1 : 1
  return base + dir * subGap
}
const getRSubY2 = (idx: number, sIdx: number) => {
  const dir = getRY(idx) >= spineY ? -1 : 1
  return getRY(idx) - labelH / 2 + dir * subGap * (sIdx + 1)
}

const getRSubX = (_idx: number) => getRX2(_idx) + labelW / 2
const getRSubX2 = (_idx: number, _sIdx: number) => getRX2(_idx) + labelW / 2

const getLSubRectY = (idx: number, sIdx: number) => {
  const dir = getLY(idx) >= spineY ? 1 : -1
  return getLY(idx) + labelH / 2 + dir * subGap * (sIdx + 1) + (dir > 0 ? 4 : -subH - 4)
}
const getRSubRectY = (idx: number, sIdx: number) => {
  const dir = getRY(idx) >= spineY ? -1 : 1
  return getRY(idx) - labelH / 2 + dir * subGap * (sIdx + 1) + (dir < 0 ? -subH - 4 : 4)
}

const getLSubTextY = (idx: number, sIdx: number) => {
  const dir = getLY(idx) >= spineY ? 1 : -1
  return getLY(idx) + labelH / 2 + dir * subGap * (sIdx + 1) + (dir > 0 ? 17 : -7)
}
const getRSubTextY = (idx: number, sIdx: number) => {
  const dir = getRY(idx) >= spineY ? -1 : 1
  return getRY(idx) - labelH / 2 + dir * subGap * (sIdx + 1) + (dir > 0 ? 17 : -7)
}

// ==================== 右侧分支 ====================
const getRX1 = (idx: number) => {
  const n = rightCauses.length
  const startX = spineEndX - 200
  const endX = spineEndX - 100
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return startX + ratio * (endX - startX)
}
const getRX2 = (idx: number) => {
  const n = rightCauses.length
  const startX = spineEndX - 180
  const endX = spineEndX - 50
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return startX + ratio * (endX - startX)
}
const getRY = (idx: number) => {
  const n = rightCauses.length
  const topY = 40
  const bottomY = svgH - 40
  const ratio = n > 1 ? idx / (n - 1) : 0.5
  return topY + ratio * (bottomY - topY)
}
</script>

<style scoped>
* { margin: 0; padding: 0; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }

.mindmap-viewer { width: 100%; min-height: 100%; background: #fff; overflow-y: auto; }

.panel-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 16px; border-bottom: 1px solid #eee;
}
.panel-header .title { font-weight: 600; color: #333; font-size: 16px; }

.panel-content { padding: 12px; }

.mindmap-svg-wrapper {
  width: 100%; min-height: 340px;
  display: flex; align-items: center; justify-content: center;
}
.mindmap-svg { width: 100%; max-width: 640px; height: auto; }

/* 主骨 */
.spine-line { stroke: #409eff; stroke-width: 3; stroke-linecap: round; }
.spine-arrow { fill: #409eff; }

/* 分支线 */
.branch-line-left { stroke: #e6a23c; stroke-width: 2; stroke-linecap: round; }
.branch-line-right { stroke: #67c23a; stroke-width: 2; stroke-linecap: round; }

/* 端点 */
.dot-left { fill: #e6a23c; }
.dot-right { fill: #67c23a; }

/* 标签 */
.label-bg-left { fill: #e6a23c; }
.label-bg-right { fill: #67c23a; }
.label-text {
  font-size: 12px; font-weight: 600; fill: #fff;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

/* 子节点 */
.sub-line { stroke: #ccc; stroke-width: 1.5; stroke-linecap: round; }
.sub-dot { fill: #aaa; }
.sub-bg { fill: #f5f5f5; stroke: #d9d9d9; stroke-width: 0.5; }
.sub-text {
  font-size: 10px; fill: #666;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

/* 编辑工具栏 */
.edit-toolbar {
  display: flex; gap: 8px; padding: 12px 0;
  border-top: 1px solid #eee; margin-top: 8px;
}
</style>
