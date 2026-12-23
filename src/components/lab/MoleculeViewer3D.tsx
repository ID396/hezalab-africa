/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '../../context/AppContext';

export type MoleculeId = 'h2o' | 'co2' | 'ch4' | 'no2' | 'n2o4' | 'hcl' | 'nacl';

interface AtomSpec {
  element: string;
  color: string;
  radius: number;
  pos: [number, number, number];
}

interface BondSpec {
  from: number;
  to: number;
  order?: 1 | 2;
}

export interface MoleculeSpec {
  id: MoleculeId;
  name: string;
  formula: string;
  geometry: string;
  bondAngle: string;
  atoms: AtomSpec[];
  bonds: BondSpec[];
}

export const MOLECULES: Record<MoleculeId, MoleculeSpec> = {
  h2o: {
    id: 'h2o',
    name: 'Water',
    formula: 'H₂O',
    geometry: 'Bent (Angular)',
    bondAngle: '104.5°',
    atoms: [
      { element: 'O', color: '#ef4444', radius: 0.56, pos: [0, 0.15, 0] },
      { element: 'H', color: '#f8fafc', radius: 0.34, pos: [-0.95, -0.58, 0] },
      { element: 'H', color: '#f8fafc', radius: 0.34, pos: [0.95, -0.58, 0] }
    ],
    bonds: [{ from: 0, to: 1 }, { from: 0, to: 2 }]
  },
  co2: {
    id: 'co2',
    name: 'Carbon Dioxide',
    formula: 'CO₂',
    geometry: 'Linear',
    bondAngle: '180°',
    atoms: [
      { element: 'C', color: '#334155', radius: 0.52, pos: [0, 0, 0] },
      { element: 'O', color: '#ef4444', radius: 0.48, pos: [-1.45, 0, 0] },
      { element: 'O', color: '#ef4444', radius: 0.48, pos: [1.45, 0, 0] }
    ],
    bonds: [{ from: 0, to: 1, order: 2 }, { from: 0, to: 2, order: 2 }]
  },
  ch4: {
    id: 'ch4',
    name: 'Methane',
    formula: 'CH₄',
    geometry: 'Tetrahedral',
    bondAngle: '109.5°',
    atoms: [
      { element: 'C', color: '#334155', radius: 0.54, pos: [0, 0, 0] },
      { element: 'H', color: '#f8fafc', radius: 0.32, pos: [0.88, 0.88, 0.88] },
      { element: 'H', color: '#f8fafc', radius: 0.32, pos: [-0.88, -0.88, 0.88] },
      { element: 'H', color: '#f8fafc', radius: 0.32, pos: [-0.88, 0.88, -0.88] },
      { element: 'H', color: '#f8fafc', radius: 0.32, pos: [0.88, -0.88, -0.88] }
    ],
    bonds: [{ from: 0, to: 1 }, { from: 0, to: 2 }, { from: 0, to: 3 }, { from: 0, to: 4 }]
  },
  no2: {
    id: 'no2',
    name: 'Nitrogen Dioxide',
    formula: 'NO₂',
    geometry: 'Bent (Paramagnetic)',
    bondAngle: '134°',
    atoms: [
      { element: 'N', color: '#2563eb', radius: 0.52, pos: [0, 0.25, 0] },
      { element: 'O', color: '#dc2626', radius: 0.48, pos: [-1.25, -0.25, 0] },
      { element: 'O', color: '#dc2626', radius: 0.48, pos: [1.25, -0.25, 0] }
    ],
    bonds: [{ from: 0, to: 1, order: 2 }, { from: 0, to: 2 }]
  },
  n2o4: {
    id: 'n2o4',
    name: 'Dinitrogen Tetroxide',
    formula: 'N₂O₄',
    geometry: 'Planar Dimer',
    bondAngle: '135°',
    atoms: [
      { element: 'N', color: '#2563eb', radius: 0.48, pos: [-0.75, 0, 0] },
      { element: 'N', color: '#2563eb', radius: 0.48, pos: [0.75, 0, 0] },
      { element: 'O', color: '#dc2626', radius: 0.44, pos: [-1.45, 0.95, 0] },
      { element: 'O', color: '#dc2626', radius: 0.44, pos: [-1.45, -0.95, 0] },
      { element: 'O', color: '#dc2626', radius: 0.44, pos: [1.45, 0.95, 0] },
      { element: 'O', color: '#dc2626', radius: 0.44, pos: [1.45, -0.95, 0] }
    ],
    bonds: [
      { from: 0, to: 1 },
      { from: 0, to: 2, order: 2 },
      { from: 0, to: 3 },
      { from: 1, to: 4, order: 2 },
      { from: 1, to: 5 }
    ]
  },
  hcl: {
    id: 'hcl',
    name: 'Hydrogen Chloride',
    formula: 'HCl',
    geometry: 'Linear Polar',
    bondAngle: '180°',
    atoms: [
      { element: 'Cl', color: '#16a34a', radius: 0.68, pos: [-0.55, 0, 0] },
      { element: 'H', color: '#f8fafc', radius: 0.34, pos: [0.95, 0, 0] }
    ],
    bonds: [{ from: 0, to: 1 }]
  },
  nacl: {
    id: 'nacl',
    name: 'Sodium Chloride Unit',
    formula: 'NaCl',
    geometry: 'Ionic Cubic Cluster',
    bondAngle: '90°',
    atoms: [
      { element: 'Na⁺', color: '#7c3aed', radius: 0.46, pos: [-0.75, -0.75, 0] },
      { element: 'Cl⁻', color: '#16a34a', radius: 0.56, pos: [0.75, -0.75, 0] },
      { element: 'Cl⁻', color: '#16a34a', radius: 0.56, pos: [-0.75, 0.75, 0] },
      { element: 'Na⁺', color: '#7c3aed', radius: 0.46, pos: [0.75, 0.75, 0] }
    ],
    bonds: [
      { from: 0, to: 1 },
      { from: 0, to: 2 },
      { from: 1, to: 3 },
      { from: 2, to: 3 }
    ]
  }
};

interface MoleculeViewer3DProps {
  moleculeId: MoleculeId;
  temperatureC: number;
}

export const MoleculeViewer3D: React.FC<MoleculeViewer3DProps> = ({ moleculeId, temperatureC }) => {
  const { accessibility } = useApp();
  const mountRef = useRef<HTMLDivElement>(null);
  const tempRef = useRef<number>(temperatureC);
  tempRef.current = temperatureC;
  const reducedMotionRef = useRef<boolean>(accessibility.reducedMotion);
  reducedMotionRef.current = accessibility.reducedMotion;
  const rootRef = useRef<THREE.Group | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [useTextFallback, setUseTextFallback] = useState<boolean>(() => accessibility.lowBandwidth);

  useEffect(() => {
    if (accessibility.lowBandwidth) setUseTextFallback(true);
  }, [accessibility.lowBandwidth]);

  useEffect(() => {
    if (useTextFallback) return;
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

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 340);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1324');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.7, 5.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    } catch {
      setWebglError('3D WebGL is unavailable on this browser.');
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight('#e0f2fe', '#0f172a', 1.1));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.8);
    keyLight.position.set(5, 6, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#2dd4bf', 0.85);
    rimLight.position.set(-5, -3, -4);
    scene.add(rimLight);

    const spec = MOLECULES[moleculeId];
    const root = new THREE.Group();
    rootRef.current = root;
    scene.add(root);

    const atomMeshes: { mesh: THREE.Mesh; base: THREE.Vector3; phase: number }[] = [];
    spec.atoms.forEach((atom, idx) => {
      const geo = new THREE.SphereGeometry(atom.radius, 32, 24);
      const mat = new THREE.MeshStandardMaterial({
        color: atom.color,
        roughness: 0.24,
        metalness: 0.15
      });
      const mesh = new THREE.Mesh(geo, mat);
      const base = new THREE.Vector3(...atom.pos);
      mesh.position.copy(base);
      root.add(mesh);
      atomMeshes.push({ mesh, base, phase: idx * 1.4 });
    });

    const addBondCylinder = (start: THREE.Vector3, end: THREE.Vector3, offsetVec: THREE.Vector3) => {
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = dir.length();
      const geo = new THREE.CylinderGeometry(0.085, 0.085, len, 16);
      const mat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.35, metalness: 0.55 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(start).add(end).multiplyScalar(0.5).add(offsetVec);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      root.add(mesh);
    };

    spec.bonds.forEach(bond => {
      const a = new THREE.Vector3(...spec.atoms[bond.from].pos);
      const b = new THREE.Vector3(...spec.atoms[bond.to].pos);
      if (bond.order === 2) {
        addBondCylinder(a, b, new THREE.Vector3(0, 0.13, 0));
        addBondCylinder(a, b, new THREE.Vector3(0, -0.13, 0));
      } else {
        addBondCylinder(a, b, new THREE.Vector3(0, 0, 0));
      }
    });

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    const onDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      root.rotation.y += (e.clientX - prevX) * 0.01;
      root.rotation.x += (e.clientY - prevY) * 0.01;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onUp = () => {
      isDragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let frameId = 0;
    const clock = new THREE.Clock();
    const prefersMediaReduce =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const dt = clock.getDelta();
      const t = clock.elapsedTime;
      const freezeMotion = reducedMotionRef.current || prefersMediaReduce;
      if (!isDragging && !freezeMotion) root.rotation.y += dt * 0.35;
      if (!freezeMotion) {
        // Subtle thermal molecular vibration scaled by temperature
        const amp = Math.min(0.08, Math.max(0.005, (tempRef.current + 20) / 1400));
        const freq = 6 + Math.max(0, tempRef.current) * 0.15;
        for (const item of atomMeshes) {
          item.mesh.position.set(
            item.base.x + Math.sin(t * freq + item.phase) * amp,
            item.base.y + Math.cos(t * freq * 1.1 + item.phase) * amp,
            item.base.z + Math.sin(t * freq * 0.8 + item.phase) * amp
          );
        }
      }
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    const observer = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    observer.observe(container);

    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      rootRef.current = null;
      if (renderer.domElement.parentElement) {
        renderer.domElement.parentElement.removeChild(renderer.domElement);
      }
    };
  }, [moleculeId, useTextFallback]);

  const spec = MOLECULES[moleculeId];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (!root) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      root.rotation.y -= 0.25;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      root.rotation.y += 0.25;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      root.rotation.x -= 0.2;
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      root.rotation.x += 0.2;
    }
  };

  return (
    <div
      className="relative w-full h-full min-h-[380px] -m-2 sm:-m-4 outline-none"
      tabIndex={0}
      role="region"
      aria-label={`3D structure of ${spec.name} (${spec.formula}), ${spec.geometry}, bond angle ${spec.bondAngle}. Press arrow keys to rotate or toggle 2D/Text Structure.`}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        onClick={() => setUseTextFallback(v => !v)}
        className="absolute top-3 right-3 z-10 rounded-lg border border-slate-600 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-800"
      >
        {useTextFallback ? 'Show 3D WebGL' : '2D / Text Alternative'}
      </button>

      {!useTextFallback && !webglError ? (
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
      ) : (
        <div className="w-full h-full p-6 flex flex-col items-center justify-center gap-4 text-slate-200">
          <div className="text-center space-y-1">
            <div className="text-lg font-bold text-white">{spec.name} ({spec.formula})</div>
            <div className="text-xs font-mono text-teal-300">
              Geometry: {spec.geometry} · Bond Angle: {spec.bondAngle} · T = {temperatureC} °C
            </div>
          </div>
          <div className="max-w-md w-full rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs space-y-2">
            <div className="font-semibold text-slate-300">Atomic Composition &amp; Connectivity</div>
            <ul className="space-y-1 font-mono text-slate-300">
              {spec.atoms.map((a, idx) => (
                <li key={idx}>
                  Atom {idx + 1}: {a.element} at ({a.pos.join(', ')})
                </li>
              ))}
            </ul>
            <div className="text-[11px] text-slate-400 pt-1">
              Bonds: {spec.bonds.map(b => `${spec.atoms[b.from].element}–${spec.atoms[b.to].element}${b.order === 2 ? ' (double)' : ''}`).join(', ')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
