/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw, Layers, Box, Eye } from 'lucide-react';
import { LabWorkbench, ApparatusItem } from '../../lab/LabWorkbench';
import { useApp } from '../../../context/AppContext';

interface OrganelleInfo {
  id: string;
  name: string;
  shortName: string;
  category: string;
  color: string;
  functionSummary: string;
  biochemistry: string;
  agriculturalContext: string;
  position: [number, number, number];
}

const ORGANELLES: OrganelleInfo[] = [
  {
    id: 'nucleus',
    name: 'Nucleus & Nucleolus',
    shortName: 'Nucleus',
    category: 'Genetic Storage',
    color: '#8b5cf6',
    functionSummary: 'Encloses genomic DNA chromatin and coordinates RNA transcription and ribosome synthesis.',
    biochemistry: 'Double-layered nuclear envelope perforated with nuclear pores regulating macromolecular traffic.',
    agriculturalContext: 'Key genetic site for breeding high-yield, drought-resistant cassava and bean cultivars.',
    position: [0.8, 0.4, 0.5]
  },
  {
    id: 'chloroplast',
    name: 'Chloroplasts (Plastids)',
    shortName: 'Chloroplasts',
    category: 'Photosynthesis',
    color: '#10b981',
    functionSummary: 'Transforms photon light energy, CO₂, and water into glucose sugars via photosynthesis.',
    biochemistry: 'Double outer membranes enclosing stroma fluid and stacked thylakoid discs (grana).',
    agriculturalContext: 'Directly dictates solar conversion efficiency and biomass accumulation in staple crops.',
    position: [-1.2, 0.6, -0.6]
  },
  {
    id: 'vacuole',
    name: 'Large Central Vacuole',
    shortName: 'Central Vacuole',
    category: 'Turgor Pressure',
    color: '#06b6d4',
    functionSummary: 'Maintains hydrostatic turgor pressure against the cell wall and stores mineral ions.',
    biochemistry: 'Bounded by a selectively permeable tonoplast membrane holding organic acids and water.',
    agriculturalContext: 'Critical for drought tolerance; vacuolar water loss leads to visible wilting (plasmolysis).',
    position: [-0.3, -0.2, 0.4]
  },
  {
    id: 'cell_wall',
    name: 'Cellulose Cell Wall',
    shortName: 'Cell Wall',
    category: 'Structural Support',
    color: '#84cc16',
    functionSummary: 'Rigid outer layer preventing osmotic lysis and providing tensile strength to stems and leaves.',
    biochemistry: 'Crystalline cellulose microfibrils woven with hemicellulose and calcium pectate.',
    agriculturalContext: 'Resists insect pests and fungal pathogens while forming dietary fiber in maize and sorghum.',
    position: [0, 0, 0]
  },
  {
    id: 'mitochondria',
    name: 'Mitochondria',
    shortName: 'Mitochondria',
    category: 'Cellular Respiration',
    color: '#f97316',
    functionSummary: 'Generates ATP energy currency through the citric acid cycle and oxidative phosphorylation.',
    biochemistry: 'Deeply folded inner cristae membranes maximize electron transport surface area.',
    agriculturalContext: 'Fuels active nutrient uptake from volcanic soils in highland agriculture.',
    position: [1.2, -0.6, -0.7]
  },
  {
    id: 'golgi',
    name: 'Golgi Apparatus',
    shortName: 'Golgi Apparatus',
    category: 'Packaging & Secretion',
    color: '#ec4899',
    functionSummary: 'Modifies, sorts, and packages synthesized glycoproteins and cell wall polysaccharides.',
    biochemistry: 'Stacked flattened cisternae with distinct cis (entry) and trans (exit) maturation faces.',
    agriculturalContext: 'Synthesizes pectin and cellulose precursors required for rapid seedling elongation.',
    position: [0.3, 1.1, -0.4]
  }
];

export const PlantCell3D: React.FC = () => {
  const { accessibility } = useApp();
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedOrganelle, setSelectedOrganelle] = useState<OrganelleInfo>(ORGANELLES[0]);
  const [isExploded, setIsExploded] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<string>('details');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [useAccessible2D, setUseAccessible2D] = useState<boolean>(() => accessibility.lowBandwidth);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cellRootRef = useRef<THREE.Group | null>(null);
  const organelleMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const targetCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 2.2, 5.2));
  const reducedMotionRef = useRef<boolean>(accessibility.reducedMotion);
  reducedMotionRef.current = accessibility.reducedMotion;

  useEffect(() => {
    if (accessibility.lowBandwidth) setUseAccessible2D(true);
  }, [accessibility.lowBandwidth]);

  useEffect(() => {
    if (useAccessible2D) return;
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1324');
    scene.fog = new THREE.FogExp2('#0b1324', 0.065);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 2.2, 5.2);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance'
      });
    } catch {
      setWebglError('3D WebGL rendering is unavailable in this browser or device.');
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.15);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.7);
    keyLight.position.set(5, 8, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#2dd4bf', 0.7);
    fillLight.position.set(-6, -2, -4);
    scene.add(fillLight);

    const shadowGeo = new THREE.PlaneGeometry(8, 8);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x030712,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -1.85;
    scene.add(shadowMesh);

    const cellRoot = new THREE.Group();
    cellRootRef.current = cellRoot;
    scene.add(cellRoot);

    const wallGroup = new THREE.Group();
    const wallGeo = new THREE.BoxGeometry(4.2, 2.8, 3.2, 2, 2, 2);
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#4d7c0f',
      roughness: 0.55,
      metalness: 0.1,
      transparent: true,
      opacity: 0.28
    });
    wallGroup.add(new THREE.Mesh(wallGeo, wallMat));
    wallGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo), new THREE.LineBasicMaterial({ color: '#84cc16' })));
    wallGroup.userData.basePosition = wallGroup.position.clone();
    cellRoot.add(wallGroup);
    organelleMeshesRef.current.set('cell_wall', wallGroup);

    const vacuoleGroup = new THREE.Group();
    vacuoleGroup.position.set(-0.3, -0.2, 0.4);
    const vacGeo = new THREE.SphereGeometry(1.15, 32, 24);
    vacGeo.scale(1.2, 0.9, 1.0);
    const vacMat = new THREE.MeshPhysicalMaterial({
      color: '#06b6d4',
      roughness: 0.12,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.78,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.72,
      ior: 1.33
    });
    vacuoleGroup.add(new THREE.Mesh(vacGeo, vacMat));
    vacuoleGroup.userData.basePosition = vacuoleGroup.position.clone();
    cellRoot.add(vacuoleGroup);
    organelleMeshesRef.current.set('vacuole', vacuoleGroup);

    const nucGroup = new THREE.Group();
    nucGroup.position.set(0.8, 0.4, 0.5);
    nucGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.65, 32, 24), new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.4, metalness: 0.2 })));
    const innerNuc = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.3 }));
    innerNuc.position.set(0.1, 0.1, 0.1);
    nucGroup.add(innerNuc);
    nucGroup.userData.basePosition = nucGroup.position.clone();
    cellRoot.add(nucGroup);
    organelleMeshesRef.current.set('nucleus', nucGroup);

    const chloroGroup = new THREE.Group();
    const chloroCoords: [number, number, number, number][] = [
      [-1.2, 0.6, -0.6, 0.4],
      [-1.3, -0.7, -0.5, -0.3],
      [1.1, 0.8, -0.5, 0.7],
      [-0.4, 0.9, 0.8, -0.5]
    ];
    chloroCoords.forEach(([cx, cy, cz, rot]) => {
      const singleCp = new THREE.Group();
      singleCp.position.set(cx, cy, cz);
      singleCp.rotation.z = rot;
      singleCp.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 12, 16), new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.35, metalness: 0.1 })));
      for (let d = -0.15; d <= 0.15; d += 0.1) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12), new THREE.MeshStandardMaterial({ color: '#15803d' }));
        disc.position.y = d;
        singleCp.add(disc);
      }
      chloroGroup.add(singleCp);
    });
    chloroGroup.userData.basePosition = chloroGroup.position.clone();
    cellRoot.add(chloroGroup);
    organelleMeshesRef.current.set('chloroplast', chloroGroup);

    const mitoGroup = new THREE.Group();
    const mitoCoords: [number, number, number][] = [[1.2, -0.6, -0.7], [0.2, -0.9, -0.8]];
    mitoCoords.forEach(([mx, my, mz]) => {
      const singleMito = new THREE.Group();
      singleMito.position.set(mx, my, mz);
      singleMito.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.35, 12, 16), new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.4 })));
      mitoGroup.add(singleMito);
    });
    mitoGroup.userData.basePosition = mitoGroup.position.clone();
    cellRoot.add(mitoGroup);
    organelleMeshesRef.current.set('mitochondria', mitoGroup);

    const golgiGroup = new THREE.Group();
    golgiGroup.position.set(0.3, 1.0, -0.4);
    for (let g = 0; g < 4; g++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.35 + g * 0.08, 0.04, 8, 18, Math.PI * 0.7),
        new THREE.MeshStandardMaterial({ color: '#db2777', roughness: 0.3 })
      );
      arc.rotation.x = Math.PI / 2 + g * 0.08;
      arc.position.y = g * 0.08;
      golgiGroup.add(arc);
    }
    golgiGroup.userData.basePosition = golgiGroup.position.clone();
    cellRoot.add(golgiGroup);
    organelleMeshesRef.current.set('golgi', golgiGroup);

    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      cellRoot.rotation.y += (e.clientX - prevMouseX) * 0.008;
      cellRoot.rotation.x += (e.clientY - prevMouseY) * 0.008;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    let frameId = 0;
    const clock = new THREE.Clock();
    const prefersMediaReduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const delta = clock.getDelta();
      if (!isDragging && !reducedMotionRef.current && !prefersMediaReduce) {
        cellRoot.rotation.y += delta * 0.14;
      }
      camera.position.lerp(
        targetCamPosRef.current,
        reducedMotionRef.current || prefersMediaReduce ? 1 : 0.06
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      organelleMeshesRef.current.clear();
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      cellRootRef.current = null;
      if (domElement.parentElement) domElement.parentElement.removeChild(domElement);
    };
  }, [useAccessible2D]);

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const root = cellRootRef.current;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (root) root.rotation.y -= 0.2;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (root) root.rotation.y += 0.2;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (root) root.rotation.x -= 0.15;
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (root) root.rotation.x += 0.15;
    }
  };

  const handleSelectOrganelle = (org: OrganelleInfo) => {
    setSelectedOrganelle(org);
    setInspectorTab('details');
    if (org.id === 'nucleus') targetCamPosRef.current.set(1.5, 1.2, 2.8);
    else if (org.id === 'chloroplast') targetCamPosRef.current.set(-2.2, 1.4, 2.4);
    else if (org.id === 'vacuole') targetCamPosRef.current.set(-0.6, 0.2, 3.4);
    else if (org.id === 'mitochondria') targetCamPosRef.current.set(2.2, -0.6, 2.3);
    else targetCamPosRef.current.set(0, 2.2, 5.2);
  };

  const handleToggleExplode = () => {
    const nextExplode = !isExploded;
    setIsExploded(nextExplode);
    organelleMeshesRef.current.forEach((group, id) => {
      const base = (group.userData.basePosition as THREE.Vector3 | undefined) ?? new THREE.Vector3();
      if (id === 'cell_wall') {
        const s = nextExplode ? 1.38 : 1;
        group.scale.set(s, s, s);
      } else if (id === 'chloroplast') group.position.x = base.x + (nextExplode ? -1.35 : 0);
      else if (id === 'nucleus') group.position.x = base.x + (nextExplode ? 1.05 : 0);
      else if (id === 'mitochondria') group.position.z = base.z + (nextExplode ? -1.35 : 0);
      else if (id === 'golgi') group.position.y = base.y + (nextExplode ? 0.85 : 0);
    });
  };

  const handleResetCamera = () => {
    targetCamPosRef.current.set(0, 2.2, 5.2);
  };

  const shelfContent = (
    <>
      <div className="text-[10px] font-semibold text-slate-400 px-1 pt-0.5">Cell Organelles</div>
      {ORGANELLES.map(org => (
        <ApparatusItem
          key={org.id}
          icon={
            <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: org.color }} />
          }
          name={org.shortName}
          spec={org.category}
          active={selectedOrganelle.id === org.id}
          onClick={() => handleSelectOrganelle(org)}
        />
      ))}
    </>
  );

  const inspectorContent = inspectorTab === 'details' ? (
    <div className="space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: selectedOrganelle.color }} />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">{selectedOrganelle.name}</h4>
        </div>
        <p className="mt-1 text-xs text-slate-500">{selectedOrganelle.category}</p>
      </div>

      <div className="space-y-3 text-xs leading-relaxed">
        <div>
          <div className="font-semibold text-teal-700 dark:text-teal-400 mb-1">Primary Function</div>
          <p className="text-slate-600 dark:text-slate-300">{selectedOrganelle.functionSummary}</p>
        </div>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Biochemical Ultrastructure</div>
          <p className="text-slate-600 dark:text-slate-300">{selectedOrganelle.biochemistry}</p>
        </div>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Agricultural Context</div>
          <p className="text-slate-600 dark:text-slate-300">{selectedOrganelle.agriculturalContext}</p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
        <button
          type="button"
          onClick={handleToggleExplode}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            isExploded
              ? 'bg-teal-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isExploded ? 'Assemble Cell' : 'Explode View'}</span>
        </button>
        <button
          type="button"
          onClick={handleResetCamera}
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          title="Reset camera"
          aria-label="Reset 3D camera"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  ) : (
    <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
      <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
        <Box className="w-4 h-4 text-teal-600" />
        <span>3D Specimen Controls</span>
      </div>
      <ul className="space-y-1.5 list-disc pl-4 text-[11px]">
        <li>Drag across the viewport to orbit around the cell in 360°.</li>
        <li>Select any organelle in the left cabinet to smoothly focus the camera on it.</li>
        <li>Toggle <strong>Explode View</strong> to separate the cell wall and internal organelles for layered inspection.</li>
      </ul>
    </div>
  );

  return (
    <LabWorkbench
      stageTitle="3D Eukaryotic Plant Cell"
      stageSubtitle="Drag to orbit"
      stageSurface="dark"
      defaultShowGrid={false}
      disableCanvasZoom
      statusLabel={isExploded ? 'Exploded layer view' : selectedOrganelle.shortName}
      statusTone="nominal"
      shelfTitle="Organelle Layers"
      shelfContent={shelfContent}
      inspectorTabs={[
        { id: 'details', label: 'Inspector' },
        { id: 'help', label: 'Controls' }
      ]}
      activeInspectorTab={inspectorTab}
      onInspectorTabChange={setInspectorTab}
      inspectorContent={inspectorContent}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={() => setUseAccessible2D(v => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              useAccessible2D ? 'bg-amber-600 text-white' : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{useAccessible2D ? '3D View' : '2D Accessible View'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleExplode}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              isExploded ? 'bg-teal-600 text-white' : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isExploded ? 'Assemble' : 'Explode'}</span>
          </button>
          <button
            type="button"
            onClick={handleResetCamera}
            className="p-1.5 rounded-lg text-slate-200 hover:bg-slate-800"
            title="Reset 3D camera"
            aria-label="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </>
      }
    >
      {() => (
        <div
          className="relative w-full h-full min-h-[380px] -m-2 sm:-m-4 outline-none"
          tabIndex={0}
          role="region"
          aria-label={`Interactive Plant Cell view. Currently inspecting ${selectedOrganelle.name}: ${selectedOrganelle.functionSummary}. Use arrow keys to rotate the 3D cell or switch to 2D Accessible View.`}
          onKeyDown={handleStageKeyDown}
        >
          {!useAccessible2D && !webglError ? (
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
          ) : (
            <div className="w-full h-full p-6 flex flex-col items-center justify-center gap-4 text-slate-200 overflow-y-auto">
              <div className="text-xs font-semibold text-teal-300">
                2D Accessible &amp; Low-Bandwidth Schematic ({selectedOrganelle.name})
              </div>
              <svg
                viewBox="0 0 420 260"
                className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900"
                role="img"
                aria-label={`Labeled 2D cross-section of a eukaryotic plant cell highlighting ${selectedOrganelle.name}`}
              >
                <rect x="20" y="20" width="380" height="220" rx="20" fill="#1e293b" stroke="#84cc16" strokeWidth="6" />
                <rect x="34" y="34" width="352" height="192" rx="14" fill="#0f172a" stroke="#22c55e" strokeWidth="2" strokeDasharray="4 3" />
                <ellipse
                  cx="175"
                  cy="145"
                  rx="82"
                  ry="55"
                  fill="#06b6d4"
                  fillOpacity={selectedOrganelle.id === 'vacuole' ? '0.65' : '0.3'}
                  stroke="#06b6d4"
                  strokeWidth={selectedOrganelle.id === 'vacuole' ? '3' : '1.5'}
                />
                <circle
                  cx="290"
                  cy="110"
                  r="34"
                  fill="#8b5cf6"
                  fillOpacity={selectedOrganelle.id === 'nucleus' ? '0.75' : '0.45'}
                  stroke="#c4b5fd"
                  strokeWidth="2"
                />
                <ellipse
                  cx="90"
                  cy="80"
                  rx="24"
                  ry="14"
                  fill="#10b981"
                  stroke={selectedOrganelle.id === 'chloroplast' ? '#ffffff' : '#34d399'}
                  strokeWidth="2"
                />
                <ellipse
                  cx="320"
                  cy="180"
                  rx="22"
                  ry="12"
                  fill="#f97316"
                  stroke={selectedOrganelle.id === 'mitochondria' ? '#ffffff' : '#fb923c'}
                  strokeWidth="2"
                />
                <path
                  d="M210 64 Q230 56 250 64 M212 72 Q230 64 248 72"
                  stroke="#ec4899"
                  strokeWidth="4"
                  fill="none"
                />
                <text x="175" y="149" textAnchor="middle" fill="#e2e8f0" fontSize="11">Vacuole</text>
                <text x="290" y="114" textAnchor="middle" fill="#f8fafc" fontSize="11">Nucleus</text>
                <text x="90" y="84" textAnchor="middle" fill="#ecfdf5" fontSize="9">Chloroplast</text>
                <text x="320" y="184" textAnchor="middle" fill="#fff7ed" fontSize="8">Mitochondrion</text>
              </svg>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl w-full text-xs">
                {ORGANELLES.map(org => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => handleSelectOrganelle(org)}
                    className={`p-2.5 rounded-lg border text-left ${
                      selectedOrganelle.id === org.id
                        ? 'border-teal-400 bg-teal-950/60 text-white'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300'
                    }`}
                  >
                    <div className="font-semibold">{org.name} ({org.category})</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{org.functionSummary}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </LabWorkbench>
  );
};
