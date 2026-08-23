<!-- 20260629-陈伟华-【专业编辑器（Umo Editor）】右侧属性配置面板
|
| 四个扩展点说明：
| 1. 文件上传接入后端 OSS：enableFileUpload 开关 → 填 uploadUrl / allowedMimeTypes / maxFileSize
| 2. 禁止加载特定扩展：disableExtensions 多选框，列出常用可禁止项
| 3. CDN URL 私有化部署：cdnUrl 输入框，填内网 CDN 基础 URL
| 4. 导出进度条：enableExportPdfProgress 开关
|
| 设计原则：
| 1. 只暴露"表单设计器"层面有用的配置，与 tiptap / tyeditor 字段命名保持一致
| 2. 用 resetControlData 初始化 condition 数组（参考 tiptap.vue 已有做法）
| 3. 监听 data.required 自动生成 rule，formatter 拼 "label 必须填写"
-->
<template>
  <div>
    <!-- 占位符 -->
    <el-form-item label="占位符">
      <el-input v-model="data.placeholder" placeholder="请输入编辑器占位符文本" />
    </el-form-item>

    <!-- 编辑器高度模式：auto 自动到底部 / fixed 固定高度 -->
    <el-form-item label="编辑器高度">
      <el-radio-group v-model="data.heightMode">
        <el-radio label="auto">自动到底部</el-radio>
        <el-radio label="fixed">固定高度</el-radio>
      </el-radio-group>
      <el-input-number
        v-if="data.heightMode === 'fixed'"
        v-model="data.height"
        :min="200"
        :max="2000"
        :step="50"
        placeholder="编辑器高度（px）"
        style="width: 100%; margin-top: 10px;"
      />
      <div v-if="data.heightMode === 'auto'" style="color: #909399; font-size: 12px; margin-top: 5px;">
        编辑器将自动填充到页面底部
      </div>
    </el-form-item>

    <!-- 是否只读 -->
    <el-form-item label="是否只读">
      <el-switch v-model="data.readonly" />
    </el-form-item>

    <!-- 是否禁用 -->
    <el-form-item label="是否禁用">
      <el-switch v-model="data.disabled" />
    </el-form-item>

    <!-- 是否可见 -->
    <el-form-item label="是否可见">
      <el-switch v-model="data.display" />
    </el-form-item>

    <!-- 是否必填 -->
    <el-form-item label="是否必填">
      <el-switch v-model="data.required" />
    </el-form-item>

    <!-- ========== 扩展点一：禁止特定扩展 ========== -->
    <el-divider content-position="left">
      <span style="font-size: 13px; color: #606266;">扩展管理</span>
    </el-divider>

    <!-- 20260629-陈伟华-禁止加载特定 Umo 扩展，可减少包体积或屏蔽不想要的功能 -->
    <el-form-item label="禁止加载扩展">
      <div style="color: #909399; font-size: 12px; margin-bottom: 6px;">
        勾选要屏蔽的扩展，编辑器将不再加载对应功能
      </div>
      <el-checkbox-group v-model="disabledExtensionsLocal">
        <el-checkbox
          v-for="ext in availableExtensions"
          :key="ext.value"
          :label="ext.value"
          style="display: block; margin-left: 0; margin-bottom: 4px;"
        >
          {{ ext.label }}
        </el-checkbox>
      </el-checkbox-group>
    </el-form-item>

    <!-- 私有化 CDN URL -->
    <el-form-item label="CDN 地址">
      <el-input
        v-model="data.cdnUrl"
        placeholder="留空使用内置 CDN（例：https://cdn.example.com/umo@9.0.1）"
        clearable
      />
      <div style="color: #909399; font-size: 12px; margin-top: 4px;">
        内网/离线部署时填写私有 CDN 基础 URL
      </div>
    </el-form-item>

    <!-- ========== 扩展点二：文件上传接入后端 OSS ========== -->
    <el-divider content-position="left">
      <span style="font-size: 13px; color: #606266;">文件上传</span>
    </el-divider>

    <!-- 20260629-陈伟华-开启后，Umo 插入图片/视频/文件时走项目 OSS 接口 -->
    <el-form-item label="启用OSS上传">
      <el-switch v-model="data.enableFileUpload" />
      <div style="color: #909399; font-size: 12px; margin-top: 4px;">
        关闭时使用 Umo 内置简单上传（仅适合外网场景）
      </div>
    </el-form-item>

    <template v-if="data.enableFileUpload">
      <!-- 上传接口路径 -->
      <el-form-item label="上传接口">
        <el-input
          v-model="data.fileUploadUrl"
          placeholder="请输入文件上传后端接口路径"
          clearable
        />
        <div style="color: #909399; font-size: 12px; margin-top: 4px;">
          项目 OSS 上传接口（如 /dev-api/admin/oss/upload），返回格式见文档
        </div>
      </el-form-item>

      <!-- 允许的 MIME 类型 -->
      <el-form-item label="允许文件类型">
        <el-select
          v-model="data.allowedMimeTypes"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="默认：图片/视频/音频/文档"
          style="width: 100%;"
        >
          <el-option label="图片（image/*）" value="image/*" />
          <el-option label="视频（video/*）" value="video/*" />
          <el-option label="音频（audio/*）" value="audio/*" />
          <el-option label="PDF（.pdf）" value=".pdf" />
          <el-option label="Word（.doc/.docx）" value=".doc,.docx" />
          <el-option label="Excel（.xls/.xlsx）" value=".xls,.xlsx" />
          <el-option label="全部（*/*）" value="*/*" />
        </el-select>
      </el-form-item>

      <!-- 最大文件大小 -->
      <el-form-item label="最大文件大小">
        <el-input-number
          v-model="maxFileSizeMB"
          :min="1"
          :max="1024"
          :step="10"
          style="width: 100%;"
          placeholder="最大文件大小（MB）"
        />
        <div style="color: #909399; font-size: 12px; margin-top: 4px;">
          默认 10MB，超出限制时 Umo 提示"文件过大"
        </div>
      </el-form-item>
    </template>

    <!-- ========== 扩展点三：导出进度条 ========== -->
    <el-divider content-position="left">
      <span style="font-size: 13px; color: #606266;">导出设置</span>
    </el-divider>

    <!-- 20260629-陈伟华-导出 PDF/Word 是异步流程，界面加进度条避免用户以为卡死 -->
    <el-form-item label="导出进度条">
      <el-switch v-model="data.enableExportPdfProgress" />
      <div style="color: #909399; font-size: 12px; margin-top: 4px;">
        导出 PDF/Word 时在界面显示加载动画，防止大文档导出时用户误操作
      </div>
    </el-form-item>

    <!-- ========== 显隐联动（通用功能）========== -->
    <el-divider content-position="left">
      <span style="font-size: 13px; color: #606266;">高级设置</span>
    </el-divider>

    <el-form-item label="是否动态显示">
      <el-switch v-model="data.isShowCondition" />
    </el-form-item>

    <el-form-item v-if="data.isShowCondition">
      <div>显隐字段</div>
      <div v-for="(item, index) in data.condition" :key="index">
        <el-input
          v-model="item.conditionValue"
          placeholder="条件值"
          style="width: 89%; margin-bottom: 5px"
        />
        <el-select
          v-model="item.controlFields"
          value-key="key"
          multiple
          placeholder="请选择显隐字段"
          style="width: 89%; margin-bottom: 5px"
          @change="(vals) => handleChange(vals)"
        >
          <el-option
            v-for="i in controlElement"
            :key="i.key"
            :label="i.value"
            :value="i"
          />
        </el-select>
        <el-icon
          style="margin-left: 5px; cursor: pointer;"
          theme="twoTone"
          @click="copyCondition()"
        >
          <Plus />
        </el-icon>
        <el-icon
          v-if="data.condition.length > 1"
          style="margin-left: 5px; cursor: pointer;"
          theme="twoTone"
          twoToneColor="red"
          @click="delCondition(index)"
        >
          <Minus />
        </el-icon>
      </div>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { Plus, Minus } from '@element-plus/icons-vue'
import { resetControlData } from '../widget/index'

const props = defineProps<{ data: any }>()
const emit = defineEmits(['changeCondition'])

const validator = ref<any>({
  type: null,
  required: null,
  pattern: null,
  length: null
})
const controlElement = ref<any[]>([])

/** 20260629-陈伟华-允许禁止的扩展列表（完整列表见 Umo 源码）。
 *  部分扩展如 diagram/echarts/ai-assistant 需要商业许可，按需屏蔽。 */
const availableExtensions = [
  { label: 'AI 助手（@tiptap/extension-ai）', value: '@tiptap/extension-ai' },
  { label: '流程图（diagram）', value: 'diagram' },
  { label: 'ECharts 图表（echarts）', value: 'echarts' },
  { label: 'Markdown 解析（markdown）', value: 'markdown' },
  { label: '修订模式（track-changes）', value: 'track-changes' },
  { label: '协作编辑（collaboration）', value: 'collaboration' },
  { label: '水印（watermark）', value: 'watermark' },
  { label: '目录生成（toc）', value: 'toc' },
]

/** 本地副本（因为 el-checkbox-group 绑定数组需要响应式） */
const disabledExtensionsLocal = ref<string[]>([])

/** maxFileSize 存字节，但配置面板展示 MB */
const maxFileSizeMB = ref(10)

const generateRule = () => {
  const rules: any[] = []
  Object.keys(validator.value).forEach((key) => {
    if (validator.value[key]) rules.push(validator.value[key])
  })
  props.data.rules = rules
}

const copyCondition = () => {
  props.data.condition.push({ conditionValue: '', controlFields: [] })
}

const delCondition = (index: number) => {
  props.data.condition.splice(index, 1)
}

const handleChange = (controlFields: any) => {
  emit('changeCondition', controlFields)
}

onMounted(() => {
  // 初始化 condition（参考 tiptap.vue）
  const obj = resetControlData(props.data.condition, { data: props.data })
  controlElement.value = obj.controlElement
  props.data.condition = obj.condition

  // 初始化 heightMode / height
  if (!props.data.heightMode) {
    props.data.heightMode = 'auto'
  }
  if (!props.data.height) {
    props.data.height = 500
  }

  // 20260629-陈伟华-初始化 disableExtensions（从 data.disableExtensions 同步到本地）
  if (!Array.isArray(props.data.disableExtensions)) {
    props.data.disableExtensions = []
  }
  disabledExtensionsLocal.value = [...props.data.disableExtensions]

  // 20260629-陈伟华-初始化 maxFileSize（字节转 MB）
  if (props.data.maxFileSize) {
    maxFileSizeMB.value = Math.round(props.data.maxFileSize / 1048576)
  } else {
    props.data.maxFileSize = 10485760
    maxFileSizeMB.value = 10
  }

  // 20260629-陈伟华-初始化 allowedMimeTypes（确保是数组）
  if (!Array.isArray(props.data.allowedMimeTypes)) {
    props.data.allowedMimeTypes = [
      'image/*',
      'video/*',
      'audio/*',
      '.pdf',
      '.doc',
      '.docx',
      '.xls',
      '.xlsx'
    ]
  }

  // 20260629-陈伟华-初始化 enableExportPdfProgress
  if (props.data.enableExportPdfProgress === undefined) {
    props.data.enableExportPdfProgress = true
  }
})

/** 20260629-陈伟华-监听本地禁用扩展列表变化 → 写回 props.data */
watch(disabledExtensionsLocal, (vals) => {
  props.data.disableExtensions = [...vals]
}, { deep: true })

/** 20260629-陈伟华-监听 MB 值变化 → 写回字节 */
watch(maxFileSizeMB, (mb) => {
  props.data.maxFileSize = mb * 1048576
})

/** 20260629-陈伟华-监听 required 开关 → 生成/删除校验规则 */
watch(
  () => props.data.required,
  (val) => {
    if (val) {
      validator.value.required = { required: true, message: `${props.data.label}必须填写` }
    } else {
      validator.value.required = null
    }
    generateRule()
  }
)
</script>
