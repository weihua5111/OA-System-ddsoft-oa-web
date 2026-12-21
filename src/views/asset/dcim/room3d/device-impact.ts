// DCIM 告警影响范围高亮：把一批设备（跨 U 位面板）统一染成警示色描边，清空时精确复原原自发光。
// 依赖：three（仅类型）。被依赖：scene-pro-features。
// 与 device-highlight 的区别：后者单选主色、清空直接归零；本类支持多选、恢复设备原本的微弱自发光。
import type { Mesh, MeshStandardMaterial } from 'three';

interface SavedGlow {
  hex: number;
  intensity: number;
}

export class ImpactHighlighter {
  private readonly panels = new Map<string, Mesh[]>();
  private readonly saved = new Map<Mesh, SavedGlow>();
  private readonly active = new Set<string>();

  constructor(private readonly color: number) {}

  register(mesh: Mesh): void {
    const id = mesh.userData.deviceId as string;
    if (!id) return;
    const list = this.panels.get(id) ?? [];
    list.push(mesh);
    this.panels.set(id, list);
  }

  /** 高亮整组设备：先复原上一批，再保存当前自发光并染成警示色。 */
  highlight(deviceIds: string[]): void {
    this.clear();
    for (const id of deviceIds) {
      if (id && !this.active.has(id)) {
        this.active.add(id);
        for (const mesh of this.panels.get(id) ?? []) {
          const m = mesh.material as MeshStandardMaterial;
          if (m && m.emissive) {
            this.saved.set(mesh, { hex: m.emissive.getHex(), intensity: m.emissiveIntensity });
            m.emissive.setHex(this.color);
            m.emissiveIntensity = 0.75;
          }
        }
      }
    }
  }

  clear(): void {
    for (const [mesh, glow] of this.saved) {
      const m = mesh.material as MeshStandardMaterial;
      if (m && m.emissive) {
        m.emissive.setHex(glow.hex);
        m.emissiveIntensity = glow.intensity;
      }
    }
    this.saved.clear();
    this.active.clear();
  }
}
