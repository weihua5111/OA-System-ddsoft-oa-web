/**
 * useUpload: 上传相关逻辑抽取
 * 20260909-陈伟华：从 index.vue 抽取上传相关逻辑，减少主文件复杂度
 * 职责：文件选择、拖拽上传、上传队列管理、上传控制（暂停/恢复/取消/重试）
 */
import { type Ref, computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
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

    await enqueueFiles(Array.from(files));

    // 清空 input，允许再次选择同名文件
    setTimeout(() => {
      target.value = '';
    }, 100);
  }

  /**
   * 统一入队入口：系统选择器、拖拽上传都汇聚到这里
   */
  async function enqueueFiles(fileArr: File[]) {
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
      parentId: currentParentId.value,
      onProgress: task => {
        const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
        if (taskIndex !== -1) {
          uploadTasks.value[taskIndex] = task;
        }
      },
      onComplete: task => {
        const taskIndex = uploadTasks.value.findIndex(t => t.id === task.id);
        if (taskIndex !== -1) {
          uploadTasks.value[taskIndex] = task;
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
          uploadTasks.value[taskIndex] = task;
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
      chunkedUploader.parentId = currentParentId.value;
      try {
        const task = await chunkedUploader.addTask(file, FILE_MANAGER_UPLOAD_MODULE);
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
   */
  function pauseUpload(taskId: string) {
    chunkedUploader.pauseTask(taskId);
  }

  function resumeUpload(taskId: string) {
    chunkedUploader.resumeTask(taskId);
  }

  function cancelUpload(taskId: string) {
    chunkedUploader.cancelTask(taskId);
    uploadTasks.value = uploadTasks.value.filter(t => t.id !== taskId);
  }

  function retryUpload(taskId: string) {
    const task = uploadTasks.value.find(t => t.id === taskId);
    if (task) {
      const file = task.file;
      uploadTasks.value = uploadTasks.value.filter(t => t.id !== taskId);
      chunkedUploader.parentId = currentParentId.value;
      chunkedUploader
        .addTask(file, FILE_MANAGER_UPLOAD_MODULE)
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
