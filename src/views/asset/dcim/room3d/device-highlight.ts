// DCIM 设备面板高亮：把「选中设备 → 多个 U 位面板自发光」收敛为独立小对象。
// 依赖：three（仅类型）。被依赖：DcimRoomScene3D。
// 同一设备可能跨多个 U 位，注册时按 deviceId 聚合，清空时整组复原。
import type { Mesh, MeshStandardMaterial } from 'three';

export class DeviceHighlighter {
  private readonly panels = new Map<string, Mesh[]>();
  private activeId = '';

  constructor(private readonly color: number) {}

  register(mesh: Mesh): void {
    const id = mesh.userData.deviceId as string;
    if (!id) return;
    const list = this.panels.get(id) ?? [];
    list.push(mesh);
    this.panels.set(id, list);
  }

  highlight(deviceId: string): void {
    this.clear();
    if (!deviceId) return;
    this.activeId = deviceId;
    for (const mesh of this.panels.get(deviceId) ?? []) {
      const m = mesh.material as MeshStandardMaterial;
      m.emissive.setHex(this.color);
      m.emissiveIntensity = 0.55;
    }
  }

  clear(): void {
    if (!this.activeId) return;
    for (const mesh of this.panels.get(this.activeId) ?? []) {
      const m = mesh.material as MeshStandardMaterial;
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
    this.activeId = '';
  }
}
