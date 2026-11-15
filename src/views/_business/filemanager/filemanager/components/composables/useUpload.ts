/**
 * useUpload: 上传相关逻辑抽取
 * 20260909-陈伟华：从 index.vue 抽取上传相关逻辑，减少主文件复杂度
 * 职责：文件选择、拖拽上传、上传队列管理、上传控制（暂停/恢复/取消/重试）
 */
import { type Ref, computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { createFolder } from '@/service/api/filemanager';
import { UploadErrorType, type UploadTask, chunkedUploader } from '@/utils/chunkedUpload';
import { $t } from '@/locales';

interface UseUploadOptions {
  currentParentId: Ref<number | null>;
  onUploadComplete?: () => void;
}

export function useUpload(options: UseUploadOptions) {
  const message = useMessage();
  const { currentParentId, onUploadComplete } = options;

  // 上传任务列表
  const uploadTasks = ref<UploadTask[]>([]);

  // 统一附件上传模块标识
  const FILE_MANAGER_UPLOAD_MODULE = 'filemanager';

  // 文件选择器 refs
  const filePickerInput = ref<HTMLInputElement | null>(null);
  const folderPickerInput = ref<HTMLInputElement | null>(null);

  // 拖拽上传状态
  const isDragOver = ref(false);

  // 上传下拉选项
  const uploadOptions = computed(() => [
    { label: $t('filemanager.commandBar.uploadFile'), key: 'file' },
    { label: $t('filemanager.commandBar.uploadFolder'), key: 'folder' }
  ]);

  /**
   * 触发文件选择器
   */
  function triggerFilePicker() {
    if (filePickerInput.value) {
      filePickerInput.value.click();
    } else {
      console.error('filePickerInput ref 为空');
      message.error($t('filemanager.upload.filePickerNotReady'));
    }
  }

  /**
   * 触发文件夹选择器
   */
  function triggerFolderPicker() {
    if (folderPickerInput.value) {
      folderPickerInput.value.click();
    } else {
      console.error('folderPickerInput ref 为空');
      message.error($t('filemanager.upload.folderPickerNotReady'));
    }
  }

  /**
   * 文件大小校验
   */
  function beforeUpload(file: File) {
    const maxSize = 10 * 1024 * 1024 * 1024; // 10GB
    if (file.size > maxSize) {
      message.error($t('filemanager.upload.fileTooLarge'));
      return false;
    }
    return true;
  }

  /**
   * 处理文件选择器 change 事件
   */
  async function onFilePickerChange(event: Event) {
    const target = event.target as HTMLInputElement;
    const files = target.files;

    if (!files || files.length === 0) {
      return;
    }

    const fileArr = Array.from(files);
    // 20261115-chenweihua：P1-13 文件夹上传（webkitdirectory）带 webkitRelativePath，
    // 需按相对路径重建目录结构，否则所有文件被拍平到当前目录。
    const hasFolderPath = fileArr.some(f => (f as any).webkitRelativePath);
    if (hasFolderPath) {
      await uploadFolderStructure(fileArr);
    } else {
      await enqueueFiles(fileArr);
    }

    // 清空 input，允许再次选择同名文件
    setTimeout(() => {
      target.value = '';
    }, 100);
  }

  /* eslint-disable no-await-in-loop, no-continue -- 目录须逐级顺序创建（子级依赖父级返回的 ID），无法并行 */
  /**
   * 20261115-chenweihua：P1-13 文件夹上传保留目录结构。
   * 按 webkitRelativePath 逐级创建文件夹（同路径复用已建 ID），再把各文件入队到其所属目录。
   * 目录创建失败时该目录下的文件回退到基础目录，避免整批中断。
   */
  async function uploadFolderStructure(fileArr: File[]) {
    const baseParentId = currentParentId.value;
    const folderIdByPath = new Map<string, number | null>();
    // 确保某相对目录路径存在，返回其文件夹 ID（逐级创建并缓存）
    async function ensureFolder(dirPath: string): Promise<number | null> {
      if (!dirPath) return baseParentId;
      if (folderIdByPath.has(dirPath)) return folderIdByPath.get(dirPath)!;
      const parts = dirPath.split('/').filter(Boolean);
      let parentId: number | null = baseParentId;
      let acc = '';
      for (const part of parts) {
        acc = acc ? `${acc}/${part}` : part;
        if (folderIdByPath.has(acc)) {
          parentId = folderIdByPath.get(acc)!;
          continue;
        }
        try {
          const res = await createFolder(part, parentId ?? undefined);
          const newId = (res.data as any)?.id ?? res.data;
          parentId = typeof newId === 'number' ? newId : Number(newId);
          folderIdByPath.set(acc, parentId);
        } catch (error) {
          console.error('创建文件夹失败', acc, error);
          folderIdByPath.set(acc, parentId);
          return parentId;
        }
      }
      folderIdByPath.set(dirPath, parentId);
      return parentId;
    }

    // 按目录分组
    const groups = new Map<string, File[]>();
    for (const file of fileArr) {
      const rel = (file as any).webkitRelativePath as string;
      const dir = rel && rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
      if (!groups.has(dir)) groups.set(dir, []);
      groups.get(dir)!.push(file);
    }
    // 逐目录建结构并入队（addTask 按任务快照 parentId，并发安全）
    for (const [dir, files] of groups) {
      const folderId = await ensureFolder(dir);
      await enqueueFiles(files, folderId);
    }
  }
  /* eslint-enable no-await-in-loop, no-continue */

  /**
   * 统一入队入口：系统选择器、拖拽上传都汇聚到这里
   * @param targetParentId 目标目录；默认当前浏览目录。
   *        20261026-陈伟华：把文件拖到某个文件夹上时需要落到该文件夹，而不是当前目录。
   */
  async function enqueueFiles(fileArr: File[], targetParentId: string | number | null = currentParentId.value) {
    // 配置分片上传器
    chunkedUploader.options = {
      chunkSize: 5 * 1024 * 1024, // 5MB分片
      maxRetries: 3, // 最大重试3次
      maxConcurrent: 3, // 最大并发3个
      enableResume: true, // 启用断点续传
      enableDeduplication: true, // 启用秒传
      timeout: 30000, // 30秒超时
      enableRateLimit: true, // 启用限流
      rateLimit: 2 * 1024 * 1024, // 限流2MB/s
      parentId: targetParentId,
      onProgress: task => {
        const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
        if (taskIndex !== -1) {
          // 20261026-陈伟华：必须换成新对象（浅拷贝）再赋值。
          // 上传器内部 Map 持有的是同一个 task 引用，直接赋 task 等于把「原对象」再放回去，
          // Vue 的 ref 数组无法感知对象内部字段变化 —— 这正是进度条不动、状态不更新的原因。
          uploadTasks.value[taskIndex] = { ...task };
        }
      },
      onComplete: task => {
        const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
        if (taskIndex !== -1) {
          uploadTasks.value[taskIndex] = { ...task };
        }
        if (task.isDuplicate) {
          message.success($t('filemanager.upload.instantSuccess', { name: task.file.name }));
        } else {
          message.success($t('filemanager.upload.success', { name: task.file.name }));
        }
        // 延迟刷新列表，确保后端处理完成
        setTimeout(() => {
          onUploadComplete?.();
        }, 1000);
      },
      onError: (task, error) => {
        console.error('=== 上传失败 ===', task, error);
        const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
        if (taskIndex !== -1) {
          uploadTasks.value[taskIndex] = { ...task };
        }
        // 根据错误类型提供更具体的错误提示
        const errorMessages: Record<UploadErrorType, string> = {
          [UploadErrorType.NETWORK_ERROR]: $t('filemanager.upload.error.network'),
          [UploadErrorType.TIMEOUT_ERROR]: $t('filemanager.upload.error.timeout'),
          [UploadErrorType.FILE_TOO_LARGE]: $t('filemanager.upload.error.fileTooLarge'),
          [UploadErrorType.SERVER_ERROR]: $t('filemanager.upload.error.server'),
          [UploadErrorType.HASH_CALC_ERROR]: $t('filemanager.upload.error.hashCalc'),
          [UploadErrorType.PERMISSION_ERROR]: $t('filemanager.upload.error.permission'),
          [UploadErrorType.UNKNOWN_ERROR]: $t('filemanager.upload.error.unknown')
        };
        const errorMsg = task.errorType ? errorMessages[task.errorType] : error.message;
        message.error($t('filemanager.upload.failedWithReason', { name: task.file.name, reason: errorMsg }));
      }
    };

    // 添加文件到上传队列
    for (const file of fileArr) {
      if (!beforeUpload(file)) {
        continue;
      }
      // 20261026-陈伟华：实例字段 + addTask 入参双写，任务自身快照是最终生效值
      chunkedUploader.parentId = targetParentId;
      try {
        const task = await chunkedUploader.addTask(file, FILE_MANAGER_UPLOAD_MODULE, targetParentId);
        uploadTasks.value.push(task);
      } catch (error: any) {
        console.error('添加任务失败', file.name, error);
        message.error(
          $t('filemanager.upload.enqueueFailed', {
            name: file.name,
            reason: error?.message || $t('filemanager.upload.unknownError')
          })
        );
      }
    }
  }

  /**
   * 拖拽上传处理
   */
  function handleDragOver(): void {
    isDragOver.value = true;
  }

  function handleDragLeave(event: DragEvent): void {
    const next = event.relatedTarget as Node | null;
    const container = event.currentTarget as HTMLElement | null;
    if (container && next && container.contains(next)) return;
    isDragOver.value = false;
  }

  function handleDrop(event: DragEvent): void {
    isDragOver.value = false;
    const files = event.dataTransfer && event.dataTransfer.files;
    if (files && files.length > 0) {
      void enqueueFiles(Array.from(files));
    }
  }

  /**
   * 上传控制
   * 20261026-陈伟华：<syncTaskSnapshot 见下> 把上传器内部的任务快照同步回列表。
   * pauseTask / resumeTask 只改上传器 Map 里的对象，并不会回调 onProgress，
   * 而列表里存的是浅拷贝 —— 不同步的话，暂停后状态仍显示「上传中」，
   * 恢复后也回不到「上传中」，用户会以为按钮坏了。
   */
  function syncTaskSnapshot(taskId: string) {
    const latest = chunkedUploader.getTask(taskId);
    if (!latest) return;
    const index = uploadTasks.value.findIndex(t => t.id === taskId);
    if (index !== -1) {
      uploadTasks.value[index] = { ...latest };
    }
  }

  function pauseUpload(taskId: string) {
    chunkedUploader.pauseTask(taskId);
    syncTaskSnapshot(taskId);
  }

  function resumeUpload(taskId: string) {
    chunkedUploader.resumeTask(taskId);
    syncTaskSnapshot(taskId);
  }

  function cancelUpload(taskId: string) {
    chunkedUploader.cancelTask(taskId);
    uploadTasks.value = uploadTasks.value.filter(t => t.id !== taskId);
  }

  function retryUpload(taskId: string) {
    const task = uploadTasks.value.find(t => t.id === taskId);
    if (task) {
      const file = task.file;
      // 20261026-陈伟华：重试沿用该任务原来的目标目录（可能是拖入的文件夹），
      // 用户此时可能已经切到别的目录，不能再用 currentParentId 覆盖。
      const parentId = task.parentId ?? currentParentId.value;
      uploadTasks.value = uploadTasks.value.filter(t => t.id !== taskId);
      chunkedUploader.parentId = parentId;
      chunkedUploader
        .addTask(file, FILE_MANAGER_UPLOAD_MODULE, parentId)
        .then(newTask => {
          uploadTasks.value.push(newTask);
        })
        .catch(error => {
          console.error('重试上传失败', file.name, error);
          message.error(
            $t('filemanager.upload.retryFailed', {
              name: file.name,
              reason: error?.message || $t('filemanager.upload.unknownError')
            })
          );
        });
    }
  }

  function clearCompletedTasks() {
    uploadTasks.value = uploadTasks.value.filter(t => t.status !== 'completed' && t.status !== 'error');
  }

  return {
    uploadTasks,
    filePickerInput,
    folderPickerInput,
    isDragOver,
    uploadOptions,
    triggerFilePicker,
    triggerFolderPicker,
    onFilePickerChange,
    // 20261026-陈伟华：导出给「把文件拖到文件夹上上传」使用
    enqueueFiles,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    retryUpload,
    clearCompletedTasks
  };
}
