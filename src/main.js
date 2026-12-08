import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import petchModelUrl from '../petch.glb?url';

// ============================================================================
// DOM Elements
// ============================================================================
const container = document.getElementById('canvas-container');
const btnPerspective = document.getElementById('btn-perspective');
const btnIsometric = document.getElementById('btn-isometric');
const focusButtons = Array.from(document.querySelectorAll('.focus-btn'));
const telemetrySlider = document.getElementById('telemetry-slider');
const telemetryReadout = document.getElementById('telemetry-readout');
const selectedPartNameEl = document.getElementById('selected-part-name');
const selectedPartDescEl = document.getElementById('selected-part-desc');
const colorSwatchesEl = document.getElementById('color-swatches');
const btnResetColors = document.getElementById('btn-reset-colors');
const badgeTurbineEl = document.getElementById('badge-turbine');
const badgeTurbineTextEl = document.getElementById('badge-turbine-text');
const badgePetchEl = document.getElementById('badge-petch');
const badgePetchTextEl = document.getElementById('badge-petch-text');
const loadingBannerEl = document.getElementById('loading-banner');

// ============================================================================
// Renderer, Scene, IBL Environment
// ============================================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x212733);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTexture;
scene.environmentIntensity = 0.72;

// ============================================================================
// Lights & Studio Floor
// ============================================================================
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.55);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
keyLight.position.set(6, 11, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 35;
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 7;
keyLight.shadow.camera.bottom = -7;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const frontFillLight = new THREE.DirectionalLight(0xf8fafc, 0.7);
frontFillLight.position.set(0, 3.2, 8.5);
scene.add(frontFillLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
rimLight.position.set(-7, 5, -6);
scene.add(rimLight);

const floorGeo = new THREE.PlaneGeometry(40, 40);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x212733,
  roughness: 0.92,
  metalness: 0.05,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.receiveShadow = true;
scene.add(floorMesh);

const gridHelper = new THREE.GridHelper(32, 32, 0x3b4556, 0x2d3544);
gridHelper.position.y = 0.002;
scene.add(gridHelper);

// ============================================================================
// Cameras & Controls (Perspective + Isometric)
// ============================================================================
const BASE_ORTHO_HALF_H = 3.2;
const perspCamera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
const orthoCamera = new THREE.OrthographicCamera(
  -BASE_ORTHO_HALF_H,
  BASE_ORTHO_HALF_H,
  BASE_ORTHO_HALF_H,
  -BASE_ORTHO_HALF_H,
  -100,
  200
);

let cameraMode = 'isometric';
let activeCamera = orthoCamera;

// Initial 3/4 Isometric framing matching reference prototype
const initialTarget = new THREE.Vector3(0, 1.35, 0);
const isoDir = new THREE.Vector3(1, 0.85, 1).normalize();
orthoCamera.position.copy(initialTarget).addScaledVector(isoDir, 18);
orthoCamera.zoom = 1.0;

perspCamera.position.copy(initialTarget).addScaledVector(isoDir, 8.8);

const controls = new OrbitControls(activeCamera, renderer.domElement);
controls.target.copy(initialTarget);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 2.0;
controls.maxDistance = 30;
controls.minZoom = 0.4;
controls.maxZoom = 5.0;
controls.update();

function resizeRenderer() {
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const aspect = width / height;

  renderer.setSize(width, height, false);

  perspCamera.aspect = aspect;
  perspCamera.updateProjectionMatrix();

  orthoCamera.left = -BASE_ORTHO_HALF_H * aspect;
  orthoCamera.right = BASE_ORTHO_HALF_H * aspect;
  orthoCamera.top = BASE_ORTHO_HALF_H;
  orthoCamera.bottom = -BASE_ORTHO_HALF_H;
  orthoCamera.updateProjectionMatrix();
}

resizeRenderer();
window.addEventListener('resize', resizeRenderer);

function setCameraMode(mode) {
  if (mode === cameraMode) return;
  const target = controls.target.clone();
  const dir = activeCamera.position.clone().sub(target).normalize();

  if (mode === 'isometric') {
    const dist = perspCamera.position.distanceTo(target);
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
    orthoCamera.zoom = THREE.MathUtils.clamp(BASE_ORTHO_HALF_H / Math.max(halfH, 0.2), 0.4, 5.0);
    orthoCamera.position.copy(target).addScaledVector(dir, 18);
    orthoCamera.updateProjectionMatrix();
    activeCamera = orthoCamera;
  } else {
    const halfH = BASE_ORTHO_HALF_H / Math.max(orthoCamera.zoom, 0.2);
    const dist = halfH / Math.tan(THREE.MathUtils.degToRad(perspCamera.fov / 2));
    perspCamera.position.copy(target).addScaledVector(dir, THREE.MathUtils.clamp(dist, 2.2, 26));
    perspCamera.updateProjectionMatrix();
    activeCamera = perspCamera;
  }

  cameraMode = mode;
  controls.object = activeCamera;
  controls.target.copy(target);
  controls.update();

  btnPerspective.classList.toggle('active', mode === 'perspective');
  btnIsometric.classList.toggle('active', mode === 'isometric');
}

btnPerspective.addEventListener('click', () => setCameraMode('perspective'));
btnIsometric.addEventListener('click', () => setCameraMode('isometric'));

// ============================================================================
// Twin Assembly (Box3-calibrated)
// ============================================================================
const assemblyGroup = new THREE.Group();
assemblyGroup.name = 'TwinAssembly';
scene.add(assemblyGroup);

// 1. Yellow Rectangular 3D Base Skid
const baseSkidGroup = new THREE.Group();
baseSkidGroup.name = 'Base-Skid-01';
assemblyGroup.add(baseSkidGroup);

const BASE_W = 6.6;
const BASE_H = 0.34;
const BASE_D = 3.5;

const baseGeo = new THREE.BoxGeometry(BASE_W, BASE_H, BASE_D);
const baseMat = new THREE.MeshStandardMaterial({
  color: 0xeec842,
  roughness: 0.58,
  metalness: 0.04,
});
const baseMesh = new THREE.Mesh(baseGeo, baseMat);
baseMesh.position.y = BASE_H / 2;
baseMesh.castShadow = true;
baseMesh.receiveShadow = true;
baseMesh.name = 'Base-Skid-01';
baseSkidGroup.add(baseMesh);

const baseTopY = BASE_H;

// 2. Turbine Assembly (Left side of skid)
const turbineGroup = new THREE.Group();
turbineGroup.name = 'Turbine-01';
turbineGroup.position.set(-1.55, baseTopY, 0);
assemblyGroup.add(turbineGroup);

const turbineBodyGeo = new THREE.CylinderGeometry(0.84, 1.06, 1.95, 48);
const turbineBodyMat = new THREE.MeshStandardMaterial({
  color: 0x0a8f7f,
  roughness: 0.36,
  metalness: 0.2,
});
const turbineBody = new THREE.Mesh(turbineBodyGeo, turbineBodyMat);
turbineBody.position.y = 1.95 / 2;
turbineBody.castShadow = true;
turbineBody.receiveShadow = true;
turbineBody.name = 'Turbine-Body';
turbineGroup.add(turbineBody);

const rimGeo = new THREE.TorusGeometry(0.85, 0.085, 20, 48);
const rimMat = new THREE.MeshStandardMaterial({
  color: 0xa7f3d0,
  roughness: 0.28,
  metalness: 0.35,
});
const turbineRim = new THREE.Mesh(rimGeo, rimMat);
turbineRim.rotation.x = Math.PI / 2;
turbineRim.position.y = 1.97;
turbineRim.castShadow = true;
turbineRim.receiveShadow = true;
turbineRim.name = 'Turbine-Rim';
turbineGroup.add(turbineRim);

const innerCoreGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.14, 36);
const innerCoreMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  roughness: 0.6,
  metalness: 0.4,
});
const innerCore = new THREE.Mesh(innerCoreGeo, innerCoreMat);
innerCore.position.y = 1.93;
innerCore.receiveShadow = true;
turbineGroup.add(innerCore);

// Rotor (Spinning Fan Blades)
const rotorGroup = new THREE.Group();
rotorGroup.name = 'Rotor-01';
rotorGroup.position.set(0, 2.15, 0);
turbineGroup.add(rotorGroup);

const bladeMat = new THREE.MeshStandardMaterial({
  color: 0x67b7f7,
  roughness: 0.28,
  metalness: 0.32,
});

const hubGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.2, 24);
const hubMesh = new THREE.Mesh(hubGeo, bladeMat);
hubMesh.castShadow = true;
hubMesh.receiveShadow = true;
rotorGroup.add(hubMesh);

const bladeCount = 8;
const bladeGeo = new THREE.BoxGeometry(0.22, 0.045, 0.92);
for (let i = 0; i < bladeCount; i++) {
  const angle = (i / bladeCount) * Math.PI * 2;
  const bladePivot = new THREE.Group();
  bladePivot.rotation.y = angle;

  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.set(0, 0, 0.56);
  blade.rotation.z = 0.28; // aerodynamic pitch
  blade.castShadow = true;
  blade.receiveShadow = true;
  bladePivot.add(blade);
  rotorGroup.add(bladePivot);
}

// 3. Connecting Pipe Group (Turbine <-> Petch)
const pipeGroup = new THREE.Group();
pipeGroup.name = 'Pipe-01';
assemblyGroup.add(pipeGroup);

const pipeMat = new THREE.MeshStandardMaterial({
  color: 0xcbd5e1,
  roughness: 0.25,
  metalness: 0.78,
});

let pipeSpanMesh = null;
let pipeFlangeL = null;
let pipeFlangeR = null;

function buildPipeConnector(startX, endX, yPos, zPos = 0) {
  while (pipeGroup.children.length > 0) {
    const child = pipeGroup.children.pop();
    child.geometry?.dispose();
  }

  const length = Math.max(endX - startX, 0.25);
  const midX = (startX + endX) / 2;

  const pipeGeo = new THREE.CylinderGeometry(0.11, 0.11, length, 24);
  pipeSpanMesh = new THREE.Mesh(pipeGeo, pipeMat);
  pipeSpanMesh.rotation.z = Math.PI / 2;
  pipeSpanMesh.position.set(midX, yPos, zPos);
  pipeSpanMesh.castShadow = true;
  pipeSpanMesh.receiveShadow = true;
  pipeGroup.add(pipeSpanMesh);

  const flangeGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 24);
  pipeFlangeL = new THREE.Mesh(flangeGeo, pipeMat);
  pipeFlangeL.rotation.z = Math.PI / 2;
  pipeFlangeL.position.set(startX + 0.04, yPos, zPos);
  pipeFlangeL.castShadow = true;
  pipeGroup.add(pipeFlangeL);

  pipeFlangeR = new THREE.Mesh(flangeGeo, pipeMat);
  pipeFlangeR.rotation.z = Math.PI / 2;
  pipeFlangeR.position.set(endX - 0.04, yPos, zPos);
  pipeFlangeR.castShadow = true;
  pipeGroup.add(pipeFlangeR);
}

// Initial placeholder pipe span before FBX finishes loading
buildPipeConnector(-0.68, 0.72, baseTopY + 1.18, 0);

// 4. Petch FBX Model (Right side of skid)
const petchGroup = new THREE.Group();
petchGroup.name = 'Petch-01';
petchGroup.position.set(1.55, baseTopY, 0);
assemblyGroup.add(petchGroup);

// ============================================================================
// Interactive Parts Registry & Color Cycling
// ============================================================================
const COLOR_PALETTE = [
  { label: 'Default', hex: null },
  { label: 'Cyan', hex: 0x38bdf8 },
  { label: 'Amber', hex: 0xf59e0b },
  { label: 'Coral', hex: 0xf43f5e },
  { label: 'Violet', hex: 0xa855f7 },
  { label: 'Emerald', hex: 0x22c55e },
];

const partsRegistry = new Map();
const meshToPartId = new Map();

function registerPart({ id, name, getDesc, rootGroup, defaultColorHex }) {
  const part = {
    id,
    name,
    getDesc,
    rootGroup,
    defaultColorHex,
    colorIndex: 0,
    materials: [],
    originalStates: new Map(),
  };
  partsRegistry.set(id, part);
  refreshPartMeshes(id);
  return part;
}

function refreshPartMeshes(partId) {
  const part = partsRegistry.get(partId);
  if (!part) return;

  part.materials = [];
  part.originalStates.clear();
  const seenMats = new Set();

  part.rootGroup.traverse((child) => {
    if (!child.isMesh) return;
    meshToPartId.set(child, partId);

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const clonedMats = mats.map((mat) => {
      if (!mat) return mat;
      // Clone once so parts don't share material instances accidentally
      if (!mat.userData.__clonedForTwin) {
        const cloned = mat.clone();
        cloned.userData.__clonedForTwin = true;
        return cloned;
      }
      return mat;
    });

    child.material = Array.isArray(child.material) ? clonedMats : clonedMats[0];

    clonedMats.forEach((mat) => {
      if (!mat || seenMats.has(mat)) return;
      seenMats.add(mat);
      part.materials.push(mat);
      part.originalStates.set(mat, {
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
      });
    });
  });
}

let currentTelemetry = { load: 50, tempC: 55, rpm: 1675, vibration: 0.12 };

registerPart({
  id: 'Base-Skid-01',
  name: 'Base-Skid-01',
  getDesc: () => `Structural Steel Frame • Vibration: ${currentTelemetry.vibration.toFixed(2)}\u00A0mm/s`,
  rootGroup: baseSkidGroup,
  defaultColorHex: 0xeec842,
});

registerPart({
  id: 'Turbine-01',
  name: 'Turbine-01',
  getDesc: () => `Primary Turbine Housing • Temp: ${currentTelemetry.tempC}°C`,
  rootGroup: turbineGroup,
  defaultColorHex: 0x0a8f7f,
});

registerPart({
  id: 'Pipe-01',
  name: 'Pipe-01',
  getDesc: () => `Interconnect Manifold • Flow: ${Math.round(currentTelemetry.load * 0.92 + 8)}%`,
  rootGroup: pipeGroup,
  defaultColorHex: 0xcbd5e1,
});

registerPart({
  id: 'Petch-01',
  name: 'Petch-01',
  getDesc: () => `Petch FBX Unit • Coupled Load: ${currentTelemetry.load}%`,
  rootGroup: petchGroup,
  defaultColorHex: 0x94a3b8,
});

// Note: rotorGroup lives inside turbineGroup, so register Rotor-01 AFTER Turbine-01
// so meshToPartId maps rotor meshes specifically to Rotor-01!
registerPart({
  id: 'Rotor-01',
  name: 'Rotor-01',
  getDesc: () => `8-Blade Impeller Rotor • Speed: ${currentTelemetry.rpm.toLocaleString()} RPM`,
  rootGroup: rotorGroup,
  defaultColorHex: 0x67b7f7,
});
// Re-sync Turbine-01 materials excluding Rotor-01's materials
turbineGroup.traverse((child) => {
  if (child.isMesh && !rotorGroup.getObjectById(child.id)) {
    meshToPartId.set(child, 'Turbine-01');
  }
});

let selectedPartId = 'Base-Skid-01';

function applyPartColor(partId, colorIndex) {
  const part = partsRegistry.get(partId);
  if (!part) return;

  part.colorIndex = colorIndex % COLOR_PALETTE.length;
  const chosen = COLOR_PALETTE[part.colorIndex];
  const isSelected = partId === selectedPartId;

  part.materials.forEach((mat) => {
    const orig = part.originalStates.get(mat);
    if (!orig) return;

    if (chosen.hex === null) {
      mat.color.copy(orig.color);
      if (mat.emissive) {
        mat.emissive.copy(orig.emissive);
        if (isSelected) {
          mat.emissive.offsetHSL(0, 0, 0);
          mat.emissive.lerp(new THREE.Color(0x14b8a6), 0.14);
        }
      }
    } else {
      const targetColor = new THREE.Color(chosen.hex);
      // For textured FBX materials, tint color & add subtle emissive so change is unmistakable
      mat.color.copy(targetColor);
      if (mat.emissive) {
        mat.emissive.copy(targetColor).multiplyScalar(isSelected ? 0.28 : 0.18);
      }
    }
    mat.needsUpdate = true;
  });
}

function updateSelectionHighlight() {
  for (const [id, part] of partsRegistry.entries()) {
    applyPartColor(id, part.colorIndex);
  }
}

function renderSelectionUI() {
  const part = partsRegistry.get(selectedPartId);
  if (!part) return;

  selectedPartNameEl.textContent = part.name;
  selectedPartDescEl.textContent = part.getDesc();

  colorSwatchesEl.innerHTML = '';
  COLOR_PALETTE.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch' + (part.colorIndex === idx ? ' active' : '');
    btn.title = item.label;
    const hexStr =
      item.hex === null
        ? `#${part.defaultColorHex.toString(16).padStart(6, '0')}`
        : `#${item.hex.toString(16).padStart(6, '0')}`;
    btn.style.backgroundColor = hexStr;
    btn.addEventListener('click', () => {
      applyPartColor(selectedPartId, idx);
      renderSelectionUI();
    });
    colorSwatchesEl.appendChild(btn);
  });
}

btnResetColors.addEventListener('click', () => {
  for (const id of partsRegistry.keys()) {
    applyPartColor(id, 0);
  }
  renderSelectionUI();
});

renderSelectionUI();

// ============================================================================
// Load petch.glb and Box3-Calibrate Alignment & Pipe Connection
// ============================================================================
const gltfLoader = new GLTFLoader();
gltfLoader.load(
  petchModelUrl,
  (gltf) => {
    const petchModel = gltf.scene;

    // Compute raw Box3
    const rawBox = new THREE.Box3().setFromObject(petchModel);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);

    // Calibrate scale so Petch height matches Turbine visual presence (~2.45 units)
    const targetHeight = 2.45;
    const scaleFactor = rawSize.y > 0 ? targetHeight / rawSize.y : 1;
    petchModel.scale.setScalar(scaleFactor);
    petchModel.updateMatrixWorld(true);

    // Recompute Box3 after scaling and center X/Z + rest flush on y = 0 inside petchGroup
    const scaledBox = new THREE.Box3().setFromObject(petchModel);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    petchModel.position.x -= scaledCenter.x;
    petchModel.position.z -= scaledCenter.z;
    petchModel.position.y -= scaledBox.min.y;

    petchModel.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    petchGroup.add(petchModel);
    petchGroup.updateMatrixWorld(true);

    // Calibrate Pipe-01 endpoints between Turbine-01 right edge & Petch-01 hand/side
    const turbBox = new THREE.Box3().setFromObject(turbineBody);
    const petchBox = new THREE.Box3().setFromObject(petchGroup);
    const pipeStartX = turbBox.max.x - 0.12;
    const pipeEndX = petchBox.min.x + 0.12;
    const pipeY = baseTopY + 1.09;
    buildPipeConnector(pipeStartX, pipeEndX, pipeY, 0);

    refreshPartMeshes('Pipe-01');
    refreshPartMeshes('Petch-01');
    updateSelectionHighlight();
    renderSelectionUI();

    loadingBannerEl.classList.add('hidden');
  },
  (progress) => {
    if (progress.total > 0) {
      const pct = Math.min(100, Math.round((progress.loaded / progress.total) * 100));
      loadingBannerEl.textContent = `Loading Petch 3D Model... ${pct}%`;
    } else if (progress.loaded > 0) {
      const mb = (progress.loaded / (1024 * 1024)).toFixed(2);
      loadingBannerEl.textContent = `Loading Petch 3D Model... ${mb} MB`;
    }
  },
  (err) => {
    console.error('Failed to load petch.glb:', err);
    loadingBannerEl.textContent = 'Error loading Petch 3D model';
  }
);

// ============================================================================
// Drag-Guarded Raycasting (Click to Select & Change Color)
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downPos = null;

function getInteractableMeshes() {
  return Array.from(meshToPartId.keys());
}

function updatePointerNDC(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointermove', (e) => {
  updatePointerNDC(e);
  raycaster.setFromCamera(pointerNDC, activeCamera);
  const hits = raycaster.intersectObjects(getInteractableMeshes(), false);
  renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dx = e.clientX - downPos.x;
  const dy = e.clientY - downPos.y;
  downPos = null;

  // Drag guard: ignore orbit drags >= 5px
  if (Math.hypot(dx, dy) >= 5) return;

  updatePointerNDC(e);
  raycaster.setFromCamera(pointerNDC, activeCamera);
  const hits = raycaster.intersectObjects(getInteractableMeshes(), false);
  if (hits.length === 0) return;

  const hitMesh = hits[0].object;
  const partId = meshToPartId.get(hitMesh);
  if (!partId) return;

  selectedPartId = partId;
  const part = partsRegistry.get(partId);
  if (part) {
    // Cycle to next color on every click
    part.colorIndex = (part.colorIndex + 1) % COLOR_PALETTE.length;
  }

  updateSelectionHighlight();
  renderSelectionUI();
});

// ============================================================================
// Lerp Camera Focus (All / Turbine / Petch -> Front View)
// ============================================================================
const lerpState = {
  active: false,
  targetLookAt: new THREE.Vector3(),
  targetPos: new THREE.Vector3(),
  targetOrthoZoom: 1,
};

controls.addEventListener('start', () => {
  // User manually grabbed orbit -> stop camera lerp
  lerpState.active = false;
});

function focusTargetFront(focusKey) {
  let targetObject = assemblyGroup;
  if (focusKey === 'turbine') targetObject = turbineGroup;
  else if (focusKey === 'petch') targetObject = petchGroup;

  targetObject.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(targetObject);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
  const padding = focusKey === 'all' ? 1.48 : 1.72;
  if (focusKey !== 'all') {
    // Include headroom for floating spatial badge
    center.y += 0.18;
  }
  const halfHNeeded = Math.max((size.y * padding) / 2, (size.x * padding) / (2 * aspect), 0.9);

  // Front view direction (+Z facing straight at front of model)
  const frontDir = new THREE.Vector3(0, 0.04, 1).normalize();

  lerpState.targetLookAt.copy(center);

  if (cameraMode === 'isometric') {
    lerpState.targetOrthoZoom = THREE.MathUtils.clamp(
      BASE_ORTHO_HALF_H / halfHNeeded,
      0.45,
      4.5
    );
    lerpState.targetPos.copy(center).addScaledVector(frontDir, 18);
  } else {
    const fovRad = THREE.MathUtils.degToRad(perspCamera.fov);
    const dist = halfHNeeded / Math.tan(fovRad / 2);
    lerpState.targetPos.copy(center).addScaledVector(frontDir, Math.max(dist, 2.5));
  }

  lerpState.active = true;

  focusButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.focus === focusKey);
  });
}

focusButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    focusTargetFront(btn.dataset.focus);
  });
});

// ============================================================================
// Telemetry Load Slider (Blade Speed RPM & Temperature)
// ============================================================================
function updateTelemetryFromSlider() {
  const load = Number(telemetrySlider.value); // 0..100
  const rpm = Math.round((load / 100) * 3350);
  const tempC = Math.round(28 + (load / 100) * 67); // 28°C at idle -> 55°C at 40% -> 95°C at 100%
  const vibration = +(0.04 + (load / 100) * 0.24).toFixed(2);

  // Calibrate exact match around 50% -> ~55°C & 1,675 RPM
  const calibratedTemp = load === 50 ? 55 : Math.round(28 + (load / 100) * 54);
  currentTelemetry = { load, tempC: calibratedTemp, rpm, vibration };

  telemetrySlider.style.setProperty('--progress', `${load}%`);
  telemetryReadout.textContent = `${calibratedTemp}°C • ${rpm.toLocaleString()} RPM`;
  badgeTurbineTextEl.textContent = `Turbine-01 • ${calibratedTemp}°C`;
  badgePetchTextEl.textContent = `Petch-01 • ${load > 0 ? 'Active' : 'Standby'} (${load}%)`;

  const selectedPart = partsRegistry.get(selectedPartId);
  if (selectedPart) {
    selectedPartDescEl.textContent = selectedPart.getDesc();
  }
}

telemetrySlider.addEventListener('input', updateTelemetryFromSlider);
updateTelemetryFromSlider();

// ============================================================================
// Spatial HUD Projection
// ============================================================================
const tempVec = new THREE.Vector3();

function updateSpatialBadge(badgeEl, worldPos) {
  tempVec.copy(worldPos).project(activeCamera);

  if (
    tempVec.z > 1 ||
    Math.abs(tempVec.x) > 0.96 ||
    Math.abs(tempVec.y) > 0.96
  ) {
    badgeEl.style.opacity = '0';
    return;
  }

  const width = container.clientWidth;
  const height = container.clientHeight;
  const x = (tempVec.x * 0.5 + 0.5) * width;
  const y = (-tempVec.y * 0.5 + 0.5) * height;

  badgeEl.style.opacity = '1';
  badgeEl.style.left = `${x}px`;
  badgeEl.style.top = `${y}px`;
}

// ============================================================================
// Main Animation Loop
// ============================================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  // Rotate turbine blades smoothly based on RPM
  if (currentTelemetry.rpm > 0) {
    // Visual angular speed scaled cleanly from RPM
    const radPerSec = (currentTelemetry.rpm / 60) * 0.35;
    rotorGroup.rotation.y -= radPerSec * dt;
  }

  // Smooth Lerp Camera Focus
  if (lerpState.active) {
    const alpha = 1 - Math.exp(-7.5 * dt);
    controls.target.lerp(lerpState.targetLookAt, alpha);
    activeCamera.position.lerp(lerpState.targetPos, alpha);

    if (cameraMode === 'isometric') {
      orthoCamera.zoom = THREE.MathUtils.lerp(orthoCamera.zoom, lerpState.targetOrthoZoom, alpha);
      orthoCamera.updateProjectionMatrix();
    }

    const posDone = activeCamera.position.distanceTo(lerpState.targetPos) < 0.015;
    const targetDone = controls.target.distanceTo(lerpState.targetLookAt) < 0.01;
    const zoomDone =
      cameraMode !== 'isometric' ||
      Math.abs(orthoCamera.zoom - lerpState.targetOrthoZoom) < 0.005;

    if (posDone && targetDone && zoomDone) {
      controls.target.copy(lerpState.targetLookAt);
      activeCamera.position.copy(lerpState.targetPos);
      if (cameraMode === 'isometric') {
        orthoCamera.zoom = lerpState.targetOrthoZoom;
        orthoCamera.updateProjectionMatrix();
      }
      lerpState.active = false;
    }
  }

  controls.update();

  // Update floating spatial HUD tags above Turbine and Petch
  const turbineAnchor = new THREE.Vector3(turbineGroup.position.x, baseTopY + 2.95, turbineGroup.position.z);
  const petchAnchor = new THREE.Vector3(petchGroup.position.x, baseTopY + 2.8, petchGroup.position.z);
  updateSpatialBadge(badgeTurbineEl, turbineAnchor);
  updateSpatialBadge(badgePetchEl, petchAnchor);

  renderer.render(scene, activeCamera);
}

animate();
