/**
 * 20260918-chenweihua
 * 画布文件夹动作：建/改名/删夹 + 画布移入移出（文档 17 C9）。
 *
 * 依赖：stores/document、repository、core/message
 * 被依赖：StructureNavigator
 * 约束：删夹时后端与本地都将夹内画布 folderId 置空回根，不级联软删画布。
 */

import { computed, ref } from 'vue';
import type { Ref } from 'vue';
import { toMessage } from '../core/message';
import { studioRepository } from '../repository';
import type { StudioRepository } from '../repository';
import { useDocumentStore } from '../stores';
import type { StudioFolder } from '../types';

export interface UseFolderActionsOptions {
  repository?: Pick<
    StudioRepository,
    'createFolder' | 'getFolder' | 'updateFolder' | 'deleteFolders' | 'assignCanvasFolder'
  >;
}

export interface UseFolderActionsReturn {
  folders: Ref<StudioFolder[]>;
  creating: Ref<boolean>;
  errorText: Ref<string>;
  createFolder: (name?: string) => Promise<string | null>;
  renameFolder: (folderId: string, name: string) => Promise<boolean>;
  deleteFolder: (folderId: string) => Promise<boolean>;
  assignCanvasFolder: (canvasId: string, folderId: string | null) => Promise<boolean>;
}

export function useFolderActions(options: UseFolderActionsOptions = {}): UseFolderActionsReturn {
  const document = useDocumentStore();
  const repository = options.repository ?? studioRepository;
  const creating = ref(false);
  const errorText = ref('');

  const folders = computed(() => document.folderList);

  async function createFolder(name?: string): Promise<string | null> {
    const doc = document.doc;
    if (!doc || creating.value) return null;
    creating.value = true;
    errorText.value = '';
    try {
      const folderName = name?.trim() || `文件夹 ${document.folderList.length + 1}`;
      const id = await repository.createFolder({ projectId: doc.id, folderName });
      const record = await repository.getFolder(id);
      document.addFolder({
        id: record.id,
        name: record.folderName,
        sortOrder: record.sortOrder
      });
      return id;
    } catch (error) {
      errorText.value = toMessage(error, '新建文件夹失败');
      return null;
    } finally {
      creating.value = false;
    }
  }

  async function renameFolder(folderId: string, name: string): Promise<boolean> {
    const next = name.trim();
    if (!next) return false;
    try {
      await repository.updateFolder({ id: folderId, folderName: next });
      document.renameFolder(folderId, next);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '重命名文件夹失败');
      return false;
    }
  }

  async function deleteFolder(folderId: string): Promise<boolean> {
    // 夹内有画布时禁止删。20260922-chenweihua
    const occupied = document.canvasList.some(c => c.folderId === folderId);
    if (occupied) {
      errorText.value = '文件夹下还有画布，无法删除';
      return false;
    }
    try {
      await repository.deleteFolders([folderId]);
      document.removeFolder(folderId);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '删除文件夹失败');
      return false;
    }
  }

  async function assignCanvasFolder(canvasId: string, folderId: string | null): Promise<boolean> {
    try {
      await repository.assignCanvasFolder(canvasId, folderId);
      document.setCanvasFolder(canvasId, folderId);
      return true;
    } catch (error) {
      errorText.value = toMessage(error, '移动画布失败');
      return false;
    }
  }

  return {
    folders,
    creating,
    errorText,
    createFolder,
    renameFolder,
    deleteFolder,
    assignCanvasFolder
  };
}
