import { ref } from 'vue';

/**
 * 流程图（PNG）查看 composable
 * @description 与 workflow/start/index.vue 中 handleViewImage / loadModelImageViaXhr
 *              行为保持一致；使用原生 XMLHttpRequest 绕开 axios 拦截器链。
 *
 * @example
 *   const { visible, loading, objectUrl, open, close } = useProcessImage();
 *   open(flow.id, () => message.warning('该流程暂无业务图，请先发布流程'));
 */
export function useProcessImage() {
  const visible = ref(false);
  const loading = ref(false);
  const objectUrl = ref('');

  function safeRevokeObjectUrl(url: string) {
    if (!url) return;
    const u = typeof window !== 'undefined' ? window.URL : (globalThis as any)?.URL;
    if (u && typeof u.revokeObjectURL === 'function') {
      u.revokeObjectURL(url);
    }
  }

  function blurActiveElement() {
    if (typeof document === 'undefined') return;
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }

  function close() {
    blurActiveElement();
    if (objectUrl.value) safeRevokeObjectUrl(objectUrl.value);
    objectUrl.value = '';
    visible.value = false;
  }

  function updateShow(show: boolean) {
    if (!show) blurActiveElement();
  }

  async function loadViaXhr(id: string | number, onEmpty?: () => void) {
    try {
      const apiPrefix = (import.meta.env.VITE_APP_BASE_API as string) || '/dev-api';
      const url =
        `${window.location.origin}${apiPrefix}/workflow/model/image/modelImage?id=${encodeURIComponent(String(id))}`;

      const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        const token = window.localStorage.getItem('access_token') || '';
        const clientId = window.localStorage.getItem('clientid') || '';
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        if (clientId) xhr.setRequestHeader('clientid', clientId);
        xhr.setRequestHeader('Content-Language', 'zh_CN');
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(xhr.response);
          } else {
            reject(new Error(`HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error('网络异常'));
        xhr.send();
      });

      if (!arrayBuffer || arrayBuffer.byteLength === 0) {
        loading.value = false;
        onEmpty?.();
        return;
      }

      const u8 = new Uint8Array(arrayBuffer);
      const isPngMagic =
        u8.length >= 4 &&
        u8[0] === 0x89 &&
        u8[1] === 0x50 &&
        u8[2] === 0x4e &&
        u8[3] === 0x47;

      if (!isPngMagic) {
        const text = new TextDecoder().decode(arrayBuffer);
        loading.value = false;
        try {
          const json = JSON.parse(text);
          // 透传业务 msg
          console.warn('[useProcessImage] non-png response:', json?.msg);
        } catch {
          /* ignore */
        }
        onEmpty?.();
        return;
      }

      const blob = new Blob([arrayBuffer], { type: 'image/png' });
      objectUrl.value = URL.createObjectURL(blob);
      loading.value = false;
    } catch (e) {
      loading.value = false;
      onEmpty?.();
    }
  }

  function open(id: string | number, onEmpty?: () => void) {
    if (objectUrl.value) {
      safeRevokeObjectUrl(objectUrl.value);
      objectUrl.value = '';
    }
    loading.value = true;
    visible.value = true;
    loadViaXhr(id, onEmpty);
  }

  return {
    visible,
    loading,
    objectUrl,
    open,
    close,
    updateShow
  };
}