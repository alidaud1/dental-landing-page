import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { ToothMode } from "../components/ui/ToothVisual";

/** Locally authored, stylised enamel model. No remote model or texture requests. */
export function createToothScene(host: HTMLElement, onLost: () => void) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
  } catch {
    return null;
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.2, 8.6);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  host.append(renderer.domElement);
  const shape = new THREE.Shape();
  shape.moveTo(0, 1.06);
  shape.bezierCurveTo(-0.28, 1.25, -0.87, 1.35, -1.02, 0.89);
  shape.bezierCurveTo(-1.18, 0.38, -0.79, -0.02, -0.71, -0.43);
  shape.bezierCurveTo(-0.64, -0.8, -0.7, -1.65, -0.42, -1.7);
  shape.bezierCurveTo(-0.12, -1.74, -0.29, -0.47, 0, -0.38);
  shape.bezierCurveTo(0.29, -0.47, 0.12, -1.74, 0.42, -1.7);
  shape.bezierCurveTo(0.7, -1.65, 0.64, -0.8, 0.71, -0.43);
  shape.bezierCurveTo(0.79, -0.02, 1.18, 0.38, 1.02, 0.89);
  shape.bezierCurveTo(0.87, 1.35, 0.28, 1.25, 0, 1.06);
  const rawGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.45,
    bevelEnabled: true,
    bevelSegments: 12,
    steps: 1,
    bevelSize: 0.18,
    bevelThickness: 0.3,
    curveSegments: 32,
  });
  rawGeometry.deleteAttribute("normal");
  rawGeometry.deleteAttribute("uv");
  const geometry = mergeVertices(rawGeometry);
  geometry.computeVertexNormals();
  geometry.center();
  rawGeometry.dispose();
  const enamel = new THREE.MeshPhongMaterial({
    color: 0xf2fcf4,
    specular: 0xe4f5ed,
    shininess: 85,
  });
  const group = new THREE.Group();
  const tooth = new THREE.Mesh(geometry, enamel);
  group.add(tooth);
  const repairMaterial = new THREE.MeshPhongMaterial({
    color: 0xd4b87d,
    specular: 0xffefcf,
    shininess: 65,
  });
  const repair = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 24, 16),
    repairMaterial,
  );
  repair.position.set(0.17, 0.88, 0.41);
  repair.scale.set(1.5, 0.55, 0.6);
  repair.visible = false;
  group.add(repair);
  const crownMaterial = new THREE.MeshPhongMaterial({
    color: 0xdcc89b,
    specular: 0xffefcf,
    shininess: 65,
  });
  const crown = new THREE.Mesh(
    new THREE.TorusGeometry(0.77, 0.055, 12, 64),
    crownMaterial,
  );
  crown.rotation.x = Math.PI / 2;
  crown.scale.set(1.1, 0.65, 1);
  crown.position.y = 0.52;
  crown.visible = false;
  group.add(crown);
  group.rotation.set(-0.08, -0.37, -0.13);
  scene.add(group);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7cae9d, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 1.7);
  key.position.set(-3, 5, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa6e5d4, 1.1);
  rim.position.set(3, 1, -2);
  scene.add(rim);
  let frame = 0,
    visible = true,
    dead = false;
  let targetX = -0.08,
    targetY = -0.37;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const draw = () => {
    frame = 0;
    if (dead || !visible || document.hidden) return;
    group.rotation.x += (targetX - group.rotation.x) * 0.12;
    group.rotation.y += (targetY - group.rotation.y) * 0.12;
    renderer.render(scene, camera);
    if (
      Math.abs(targetX - group.rotation.x) +
        Math.abs(targetY - group.rotation.y) >
      0.002
    )
      frame = requestAnimationFrame(draw);
  };
  const invalidate = () => {
    if (!frame && !dead) frame = requestAnimationFrame(draw);
  };
  const resize = new ResizeObserver(() => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  });
  resize.observe(host);
  const view = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) invalidate();
  });
  view.observe(host);
  const move = (event: PointerEvent) => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const box = host.getBoundingClientRect();
    targetY = -0.37 + ((event.clientX - box.left) / box.width - 0.5) * 0.7;
    targetX = -0.08 + ((event.clientY - box.top) / box.height - 0.5) * 0.3;
    invalidate();
  };
  const reset = () => {
    targetX = -0.08;
    targetY = -0.37;
    invalidate();
  };
  const loss = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerleave", reset);
  renderer.domElement.addEventListener("webglcontextlost", loss);
  document.addEventListener("visibilitychange", invalidate);
  reduced.addEventListener("change", reset);
  invalidate();
  return {
    reset,
    setMode(mode: ToothMode) {
      repair.visible = mode === "filling";
      crown.visible = mode === "crown";
      enamel.color.set(mode === "cleaning" ? 0xe0fff5 : 0xf5fff8);
      invalidate();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", invalidate);
      reduced.removeEventListener("change", reset);
      renderer.domElement.removeEventListener("webglcontextlost", loss);
      geometry.dispose();
      enamel.dispose();
      repair.geometry.dispose();
      repairMaterial.dispose();
      crown.geometry.dispose();
      crownMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
