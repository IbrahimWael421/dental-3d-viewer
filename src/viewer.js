import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeStructureRecord, formatSide } from './dentalData.js';
import { ToothHighlight } from './ToothHighlight.js';

const MODEL_URL = `${import.meta.env.BASE_URL}models/teeth.glb`;
const EXCLUDED_STRUCTURE_IDS = new Set(['left-maxilla', 'right-maxilla', 'mandible']);
const $ = (selector) => document.querySelector(selector);

export async function createDentalViewer(ui) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#f7f9fa');
  const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', 'Interactive three-dimensional dental model');
  ui.host.append(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xf8fbff, 0x8a8080, 2.05));
  const key = new THREE.DirectionalLight(0xfff4df, 3.2);
  key.position.set(-4, 7, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdceaff, 1.8); fill.position.set(5, 2, 4); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe6dd, 1.5); rim.position.set(0, 3, -6); scene.add(rim);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.075;
  controls.enablePan = true; controls.minDistance = 0.3; controls.maxDistance = 16;
  controls.target.set(0, 0, 0);
  const raycaster = new THREE.Raycaster(); raycaster.params.Mesh.threshold = 0.001;
  const pointer = new THREE.Vector2();
  const highlight = new ToothHighlight();
  const root = new THREE.Group(); root.name = 'Centered dental model'; scene.add(root);
  const registry = new Map();
  let initialCamera;
  let viewMode = 'full';
  let selected = null;
  let down = null;

  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => loader.load(MODEL_URL, resolve,
    (event) => {
      const percent = event.total ? `${Math.round((event.loaded / event.total) * 100)}%` : `${(event.loaded / 1024 / 1024).toFixed(1)} MB`;
      ui.loadingDetail.textContent = `Downloading anatomical model · ${percent}`;
    }, reject));
  const model = gltf.scene;
  const excludedMeshes = [];
  model.traverse((object) => {
    if (object.isMesh && EXCLUDED_STRUCTURE_IDS.has(object.userData.structureId)) excludedMeshes.push(object);
  });
  excludedMeshes.forEach((object) => object.removeFromParent());
  model.updateMatrixWorld(true);
  const originalBounds = new THREE.Box3().setFromObject(model);
  if (originalBounds.isEmpty()) throw new Error('The GLB loaded but contains no visible geometry.');
  const center = originalBounds.getCenter(new THREE.Vector3());
  model.position.sub(center);
  root.add(model);
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const size = bounds.getSize(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(maxDimension) || maxDimension <= 0) throw new Error('The model has invalid dimensions.');

  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true; object.receiveShadow = true;
    const record = makeStructureRecord(object);
    registry.set(record.id, record);
    object.userData.dentalRecord = record;
  });
  if (registry.size === 0) throw new Error('No selectable model structures were found.');
  const hostBounds = ui.host.getBoundingClientRect();
  camera.aspect = hostBounds.width && hostBounds.height ? hostBounds.width / hostBounds.height : 1;
  camera.updateProjectionMatrix();
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const fitExtent = Math.max(size.y, size.x / camera.aspect, size.z * 0.65);
  const fitDistance = (fitExtent / 2) / Math.tan(fov / 2) * 1.32;
  camera.position.set(0, maxDimension * 0.13, fitDistance);
  camera.near = Math.max(maxDimension / 1000, 0.001);
  camera.far = fitDistance * 20; camera.updateProjectionMatrix();
  controls.target.set(0, 0, 0); controls.minDistance = maxDimension * 0.48; controls.maxDistance = fitDistance * 3.5;
  controls.update();
  initialCamera = { position: camera.position.clone(), target: controls.target.clone() };
  installInspector(model, registry);

  function selectRecord(record) {
    highlight.clear(); selected = record;
    if (record) highlight.select(record.mesh);
    renderDetails(record);
  }

  function setView(mode) {
    viewMode = mode;
    for (const record of registry.values()) {
      const id = record.id;
      record.mesh.visible = mode === 'full' || (mode === 'upper'
        ? id.startsWith('upper-') || id.includes('maxilla')
        : id.startsWith('lower-') || id === 'mandible');
    }
    if (selected && !selected.mesh.visible) selectRecord(null);
    document.querySelectorAll('[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === mode));
    $('#viewer-stage').dataset.view = mode;
  }

  function resetCamera() {
    camera.position.copy(initialCamera.position); controls.target.copy(initialCamera.target); controls.update();
  }

  document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));
  $('#reset-camera').addEventListener('click', resetCamera);
  $('#reset-all').addEventListener('click', () => { setView('full'); selectRecord(null); resetCamera(); });
  $('#clear-selection').addEventListener('click', () => selectRecord(null));
  $('#isolate-structure').addEventListener('click', () => {
    if (!selected) return;
    const activeId = selected.id;
    for (const record of registry.values()) record.mesh.visible = record.id === activeId;
    document.querySelectorAll('[data-view]').forEach((button) => button.classList.remove('active'));
    $('#viewer-stage').dataset.view = 'isolated';
  });
  $('#zoom-in').addEventListener('click', () => { camera.position.multiplyScalar(0.86); controls.update(); });
  $('#zoom-out').addEventListener('click', () => { camera.position.multiplyScalar(1.16); controls.update(); });

  renderer.domElement.addEventListener('pointerdown', (event) => { down = { x: event.clientX, y: event.clientY }; });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) { down = null; return; }
    down = null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...registry.values()].filter((item) => item.mesh.visible).map((item) => item.mesh), true)[0];
    if (!hit) { selectRecord(null); return; }
    let current = hit.object;
    while (current && !current.userData.dentalRecord) current = current.parent;
    selectRecord(current?.userData.dentalRecord ?? null);
  });

  const resizeObserver = new ResizeObserver(() => {
    const { width, height } = ui.host.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false);
  });
  resizeObserver.observe(ui.host);
  const animate = () => { controls.update(); renderer.render(scene, camera); requestAnimationFrame(animate); };
  animate();
  ui.overlay.hidden = true; ui.status.textContent = `${registry.size} structures loaded`;
  ui.status.parentElement.classList.add('is-ready');
  return { scene, camera, renderer, controls, registry, setView, resetCamera };
}

function renderDetails(record) {
  const empty = $('#empty-state'); const details = $('#structure-details');
  $('#clear-selection').disabled = !record;
  if (!record) { empty.hidden = false; details.hidden = true; return; }
  empty.hidden = true; details.hidden = false;
  $('#structure-type').textContent = record.kind.toUpperCase();
  $('#structure-name').textContent = record.name;
  $('#structure-subtitle').textContent = [record.jaw === '—' ? '' : `${record.jaw} jaw`, formatSide(record.side)].filter(Boolean).join(' · ') || 'Anatomical structure';
  $('#selection-icon').textContent = record.kind === 'Tooth' ? 'T' : record.kind === 'Gingiva' ? 'G' : 'J';
  $('#fdi-chip').hidden = !record.toothNumber;
  $('#tooth-number').textContent = record.toothNumber ?? '';
  $('#detail-jaw').textContent = record.jaw;
  $('#detail-mesh').textContent = record.mesh.name;
  $('#detail-id').textContent = record.id;
  $('#detail-fma').textContent = record.fma ?? '—';
}

function installInspector(model, registry) {
  console.groupCollapsed(`Dental model inspection · ${registry.size} selectable structures`);
  model.traverse((object) => {
    if (!object.isMesh) return;
    const box = new THREE.Box3().setFromObject(object);
    const record = registry.get(object.userData.structureId || object.name);
    console.info({ name: object.name, type: object.type, uuid: object.uuid, parent: object.parent?.name || '(scene)',
      material: Array.isArray(object.material) ? object.material.map((item) => item.name) : object.material?.name,
      boundingBox: box.toJSON(), selectable: Boolean(record), structureId: record?.id });
  });
  console.groupEnd();
}
