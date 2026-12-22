import { Scene } from "@babylonjs/core";

export function setupPerf(scene: Scene) {
const engine = scene.getEngine(), base = engine.getHardwareScalingLevel();
scene.skipPointerMovePicking = true; // من غير حسابات لمس مع كل حركة صباع
let t = 0;
scene.onBeforeRenderObservable.add(() => {
const now = performance.now();
if (now - t < 2000) return;
t = now;
// دقة متغيرة: لو الفريمات قلت الدقة تقل شوية، ولو اتحسنت ترجع
const fps = engine.getFps(), cur = engine.getHardwareScalingLevel();
if (fps < 28) engine.setHardwareScalingLevel(Math.min(base * 1.6, cur * 1.15));
else if (fps > 50 && cur > base) engine.setHardwareScalingLevel(Math.max(base, cur / 1.15));
// تجميد مجسمات البلوكات الثابتة (الأبناء المباشرين بس)
for (const node of scene.transformNodes) {
if (!/^[dt]-?\d+,-?\d+$/.test(node.name)) continue;
for (const m of node.getChildMeshes(true)) {
if (m.isWorldMatrixFrozen) continue;
m.computeWorldMatrix(true);
m.freezeWorldMatrix();
m.doNotSyncBoundingInfo = true;
}
}
});
}
