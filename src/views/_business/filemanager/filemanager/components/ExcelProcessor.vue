<template>
  <div class="excel-processor">
    <!-- 工具栏 -->
    <div class="toolbar">
      <n-button type="primary" @click="handleFileSelect">选择Excel文件</n-button>
      <n-button @click="handleExport" :disabled="!hasData">导出数据</n-button>
      <n-button @click="handleSaveSelector" :disabled="!hasData">保存数据选择器</n-button>
      <n-button @click="loadSelectorList">加载选择器</n-button>
    </div>

    <!-- 文件信息 -->
    <div v-if="fileInfo" class="file-info">
      <n-descriptions :column="3" bordered>
        <n-descriptions-item label="文件名">{{ fileInfo.fileName }}</n-descriptions-item>
        <n-descriptions-item label="工作表数">{{ fileInfo.sheetCount }}</n-descriptions-item>
        <n-descriptions-item label="当前工作表">{{ currentSheet }}</n-descriptions-item>
      </n-descriptions>
    </div>

    <!-- 工作表选择 -->
    <div v-if="sheetNames.length > 0" class="sheet-selector">
      <span>工作表：</span>
      <n-select v-model:value="currentSheet" @update:value="handleSheetChange" :options="sheetOptions" style="width: 200px" />
      <span class="data-range">数据范围：第{{ startRow + 1 }}行 ~ 第{{ endRow }}行</span>
    </div>

    <!-- 数据预览 -->
    <div class="data-preview">
      <n-data-table
        v-if="tableData.length > 0"
        :columns="tableColumns"
        :data="tableData"
        :bordered="true"
        :max-height="400"
        style="width: 100%"
      />
      <div v-else class="empty-data">
        <n-empty description="请选择Excel文件" />
      </div>
    </div>

    <!-- 已选列 -->
    <div class="column-selector">
      <span>已选列：</span>
      <n-checkbox-group v-model:value="selectedColumns">
        <n-checkbox v-for="(header, index) in headers" :key="index" :value="index">
          {{ header }}
        </n-checkbox>
      </n-checkbox-group>
    </div>

    <!-- 数据选择器列表 -->
    <n-modal
      v-model:show="selectorDialogVisible"
      preset="dialog"
      title="数据选择器"
      style="width: 600px"
    >
      <n-data-table
        :columns="selectorColumns"
        :data="selectorList"
        :bordered="true"
      />
    </n-modal>

    <!-- 隐藏的文件输入 -->
    <input
      ref="fileInput"
      type="file"
      accept=".xls,.xlsx"
      style="display: none"
      @change="handleFileChange"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useMessage } from 'naive-ui';

import * as excelApi from "@/service/api/filemanager";

const message = useMessage();
const emit = defineEmits(["data-loaded", "export-ready"]);

const fileInput = ref<HTMLInputElement>();
const fileInfo = ref<any>(null);
const sheetNames = ref<string[]>([]);
const currentSheet = ref("");
const headers = ref<string[]>([]);
const tableData = ref<any[]>([]);
const selectedColumns = ref<number[]>([]);
const startRow = ref(0);
const endRow = ref(0);

const selectorDialogVisible = ref(false);
const selectorList = ref<any[]>([]);

const hasData = computed(() => tableData.value.length > 0);

const sheetOptions = computed(() => {
  return sheetNames.value.map((name) => ({
    label: name,
    value: name,
  }));
});

const tableColumns = computed(() => {
  return headers.value.map((header, index) => ({
    title: header,
    key: "col" + index,
    width: 120,
    ellipsis: { tooltip: true },
  }));
});

const selectorColumns = [
  { title: "选择器名称", key: "selectorName" },
  { title: "文件路径", key: "filePath", ellipsis: { tooltip: true } },
  {
    title: "操作",
    key: "actions",
    width: 150,
    render(row: any) {
      return h("div", { style: { display: "flex", gap: "8px" } }, [
        h(
          "button",
          {
            class: "n-button n-button--small-type n-button--primary-type",
            onClick: () => loadSelector(row),
          },
          "加载"
        ),
        h(
          "button",
          {
            class: "n-button n-button--small-type n-button--error-type",
            onClick: () => deleteSelector(row),
          },
          "删除"
        ),
      ]);
    },
  },
];

const handleFileSelect = () => {
  fileInput.value?.click();
};

const handleFileChange = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await excelApi.fileUpload(formData as any);
    if (res.code === 200) {
      const filePath = res.data.url || res.data.path;
      fileInfo.value = {
        fileName: file.name,
        filePath: filePath,
        sheetCount: 0,
      };

      // 获取工作表列表
      const sheetsRes = await excelApi.excelGetSheets({ filePath });
      if (sheetsRes.code === 200) {
        sheetNames.value = sheetsRes.data || [];
        fileInfo.value.sheetCount = sheetNames.value.length;
        if (sheetNames.value.length > 0) {
          currentSheet.value = sheetNames.value[0];
          await loadSheetData();
        }
      }
      message.success("文件上传成功");
    } else {
      message.error(res.msg || "上传失败");
    }
  } catch (error: any) {
    message.error("上传失败: " + error.message);
  }

  target.value = "";
};

const handleSheetChange = async () => {
  await loadSheetData();
};

const loadSheetData = async () => {
  if (!fileInfo.value?.filePath || !currentSheet.value) return;

  try {
    const res = await excelApi.excelReadSubtable({
      filePath: fileInfo.value.filePath,
      sheetName: currentSheet.value,
    });
    if (res.code === 200) {
      const data = res.data;
      headers.value = data.headers || [];
      tableData.value = (data.rows || []).map((row: any[], index: number) => {
        const obj: any = { _index: index };
        row.forEach((cell, i) => {
          obj["col" + i] = cell;
        });
        return obj;
      });
      endRow.value = tableData.value.length;
      selectedColumns.value = headers.value.map((_, i) => i);
      emit("data-loaded", { headers: headers.value, data: tableData.value });
    } else {
      message.error(res.msg || "读取失败");
    }
  } catch (error: any) {
    message.error("读取失败: " + error.message);
  }
};

const handleExport = async () => {
  if (!hasData.value) {
    message.warning("没有可导出的数据");
    return;
  }

  try {
    const exportData = tableData.value.map((row) => {
      return selectedColumns.value.map((colIndex) => row["col" + colIndex]);
    });
    const exportHeaders = selectedColumns.value.map((i) => headers.value[i]);

    const res = await excelApi.excelExport({
      data: exportData,
      headers: exportHeaders,
      fileName: "export_" + new Date().getTime(),
    });
    if (res.code === 200) {
      const fileName = res.data.fileName;
      // 下载文件
      const link = document.createElement("a");
      link.href = "/api/fe/file/excel/download/" + encodeURIComponent(fileName);
      link.download = fileName;
      link.click();
      message.success("导出成功");
      emit("export-ready", { path: res.data.path, fileName });
    } else {
      message.error(res.msg || "导出失败");
    }
  } catch (error: any) {
    message.error("导出失败: " + error.message);
  }
};

const handleSaveSelector = async () => {
  if (!fileInfo.value?.filePath || selectedColumns.value.length === 0) {
    message.warning("请先选择数据和列");
    return;
  }

  const selectorName = await promptSelectorName();
  if (!selectorName) return;

  try {
    const res = await excelApi.excelSaveSelector({
      selectorName,
      filePath: fileInfo.value.filePath,
      sheetIndex: sheetNames.value.indexOf(currentSheet.value),
      selectedColumns: selectedColumns.value.map((i) => headers.value[i]),
    });
    if (res.code === 200) {
      message.success("保存成功");
    } else {
      message.error(res.msg || "保存失败");
    }
  } catch (error: any) {
    message.error("保存失败: " + error.message);
  }
};

const promptSelectorName = (): Promise<string | null> => {
  return new Promise((resolve) => {
    const input = window.prompt("请输入选择器名称：");
    resolve(input || null);
  });
};

const loadSelectorList = async () => {
  try {
    const res = await excelApi.excelGetSelectorList();
    if (res.code === 200) {
      selectorList.value = res.data || [];
      selectorDialogVisible.value = true;
    } else {
      message.error(res.msg || "获取列表失败");
    }
  } catch (error: any) {
    message.error("获取列表失败: " + error.message);
  }
};

const loadSelector = async (selector: any) => {
  fileInfo.value = {
    filePath: selector.filePath,
    fileName: selector.filePath.split("/").pop(),
  };
  currentSheet.value = sheetNames.value[selector.sheetIndex] || sheetNames.value[0];
  selectedColumns.value = selector.selectedColumns.map((col: string) =>
    headers.value.indexOf(col)
  ).filter((i: number) => i >= 0);
  await loadSheetData();
  selectorDialogVisible.value = false;
  message.success("加载成功");
};

const deleteSelector = async (selector: any) => {
  message.info("删除功能待实现");
};

onMounted(() => {});
</script>

<style scoped>
.excel-processor {
  padding: 20px;
}

.toolbar {
  margin-bottom: 20px;
}

.toolbar .n-button {
  margin-right: 10px;
}

.file-info {
  margin-bottom: 20px;
}

.sheet-selector {
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 15px;
}

.data-range {
  color: #909399;
  font-size: 14px;
}

.data-preview {
  margin-bottom: 20px;
}

.empty-data {
  height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}

.column-selector {
  margin-bottom: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.column-selector .n-checkbox {
  margin-right: 15px;
}
</style>
