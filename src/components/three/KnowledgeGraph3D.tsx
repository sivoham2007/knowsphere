import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { GraphEdge, GraphNode } from '../../types';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../lib/webglUtils';

const ENTITY_COLORS: Record<string, string> = {
  Person: '#38bdf8',
  Organization: '#8b5cf6',
  Location: '#10b981',
  Technology: '#f59e0b',
  Date: '#ec4899',
  Metric: '#f97316',
  Concept: '#6366f1',
};

function computeSphericalPositions(nodes: GraphNode[], edges: GraphEdge[]): Map<string, [number, number, number]> {
  const posMap = new Map<string, [number, number, number]>();
  const n = nodes.length;
  if (n === 0) return posMap;

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const sorted = [...nodes].sort((a, b) => b.degree - a.degree || a.id.localeCompare(b.id));

  sorted.forEach((node, i) => {
    if (i === 0 && n > 3) {
      posMap.set(node.id, [0, 0.2, 0]);
      return;
    }
    const y = 1 - (i / Math.max(1, n - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const baseRadius = 3.2 + (i % 3) * 1.15;
    posMap.set(node.id, [
      Math.cos(theta) * radiusAtY * baseRadius,
      y * baseRadius * 0.78,
      Math.sin(theta) * radiusAtY * baseRadius,
    ]);
  });

  for (let iter = 0; iter < 12; iter++) {
    for (const edge of edges) {
      const p1 = posMap.get(edge.source);
      const p2 = posMap.get(edge.target);
      if (!p1 || !p2) continue;
      const dx = p2[0] - p1[0];
      const dy = p2[1] - p1[1];
      const dz = p2[2] - p1[2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const targetDist = 2.6;
      const pull = ((dist - targetDist) / dist) * 0.04;
      p1[0] += dx * pull;
      p1[1] += dy * pull;
      p1[2] += dz * pull;
      p2[0] -= dx * pull;
      p2[1] -= dy * pull;
      p2[2] -= dz * pull;
    }
  }

  return posMap;
}

function AmbientStarDust() {
  const ptsRef = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 160;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 6.5 + ((i * 37) % 100) / 16;
      const theta = i * 2.39996;
      const y = (((i * 23) % 100) / 100 - 0.5) * 9.5;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(theta) * r;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (ptsRef.current) {
      ptsRef.current.rotation.y += delta * 0.035;
    }
  });

  return (
    <points ref={ptsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.045} color="#7dd3fc" transparent opacity={0.55} sizeAttenuation />
    </points>
  );
}

function EntityNodeMesh({
  node,
  position,
  isSelected,
  isHovered,
  isConnectedToSelection,
  showLabels,
  onSelect,
  onHover,
}: {
  node: GraphNode;
  position: [number, number, number];
  isSelected: boolean;
  isHovered: boolean;
  isConnectedToSelection: boolean;
  showLabels: boolean;
  onSelect: (node: GraphNode) => void;
  onHover: (id: string | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const color = ENTITY_COLORS[node.entityType] || ENTITY_COLORS.Concept;
  const radius = Math.min(0.46, 0.22 + node.degree * 0.04);

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * (isSelected ? 1.4 : 0.45);
      ringRef.current.rotation.x += delta * 0.25;
    }
    if (groupRef.current) {
      const targetScale = isSelected ? 1.24 : isHovered ? 1.15 : isConnectedToSelection ? 1.08 : 1.0;
      const s = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 9, delta);
      groupRef.current.scale.setScalar(s);
    }
  });

  const active = isSelected || isHovered || isConnectedToSelection;

  return (
    <group ref={groupRef} position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(node.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = 'default';
        }}
      >
        <icosahedronGeometry args={[radius, 2]} />
        <meshPhysicalMaterial
          color={color}
          metalness={0.4}
          roughness={0.22}
          clearcoat={0.9}
          emissive={color}
          emissiveIntensity={isSelected ? 0.85 : isHovered ? 0.6 : 0.25}
        />
      </mesh>

      <mesh ref={ringRef} rotation={[Math.PI / 3, 0.2, 0]}>
        <torusGeometry args={[radius * 1.45, 0.018, 10, 36]} />
        <meshStandardMaterial
          color={isSelected ? '#ffffff' : color}
          metalness={0.85}
          roughness={0.2}
          emissive={color}
          emissiveIntensity={active ? 0.72 : 0.18}
        />
      </mesh>

      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -radius * 0.8, 0]}>
          <ringGeometry args={[radius * 1.55, radius * 1.82, 32]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}

      <mesh position={[0, radius + 0.07, 0]}>
        <octahedronGeometry args={[0.055, 0]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.18} />
      </mesh>

      {(showLabels || isSelected || isHovered) && (
        <Html position={[0, radius + 0.28, 0]} center distanceFactor={10} style={{ pointerEvents: 'none' }}>
          <div
            className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap border ${
              isSelected
                ? 'bg-blue-600 text-white border-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.55)]'
                : 'bg-[#0b1120]/92 text-slate-200 border-blue-500/35'
            }`}
          >
            {node.label}
          </div>
        </Html>
      )}
    </group>
  );
}

export function KnowledgeGraph3D({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  selectedEdgeId,
  onSelectEdge,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedNodeId: string | null;
  onSelectNode: (node: GraphNode | null) => void;
  selectedEdgeId: number | null;
  onSelectEdge: (edge: GraphEdge | null) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const positions = useMemo(() => computeSphericalPositions(nodes, edges), [nodes, edges]);

  const connectedToSelected = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    for (const e of edges) {
      if (e.source === selectedNodeId) set.add(e.target);
      if (e.target === selectedNodeId) set.add(e.source);
    }
    return set;
  }, [edges, selectedNodeId]);

  const handleResetView = () => {
    controlsRef.current?.reset();
    onSelectNode(null);
    onSelectEdge(null);
  };

  if (!webglReady || contextLost) {
    return (
      <div className="h-[480px] w-full rounded-xl border border-slate-800 bg-[#070B16] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm font-semibold text-slate-200">3D Knowledge Graph Viewport</p>
        <p className="text-xs text-slate-400 mt-1">
          {nodes.length} entities and {edges.length} relationship triples indexed. Use the facts table below to inspect every triple.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[480px] w-full bg-[#060A15] overflow-hidden">
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
        camera={{ position: [0, 2.2, 9.2], fov: 46 }}
        onPointerMissed={() => {
          onSelectNode(null);
          onSelectEdge(null);
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <color attach="background" args={['#060A15']} />
        <fog attach="fog" args={['#060A15', 11, 24]} />
        <Environment preset="city" environmentIntensity={0.42} />
        <hemisphereLight args={['#93c5fd', '#0f172a', 0.72]} />
        <directionalLight position={[6, 8, 6]} intensity={1.65} color="#f8fafc" />
        <pointLight position={[-6, -3, -4]} intensity={1.2} color="#8b5cf6" />

        <AmbientStarDust />
        <gridHelper args={[16, 16, '#1e3a8a', '#0f172a']} position={[0, -4.4, 0]} />

        {edges.map((edge) => {
          const p1 = positions.get(edge.source);
          const p2 = positions.get(edge.target);
          if (!p1 || !p2) return null;
          const highlighted =
            selectedEdgeId === edge.id ||
            selectedNodeId === edge.source ||
            selectedNodeId === edge.target ||
            hoveredId === edge.source ||
            hoveredId === edge.target;
          const mid: [number, number, number] = [
            (p1[0] + p2[0]) / 2,
            (p1[1] + p2[1]) / 2,
            (p1[2] + p2[2]) / 2,
          ];
          return (
            <group key={edge.id}>
              <Line
                points={[p1, p2]}
                color={highlighted ? '#38bdf8' : '#334155'}
                lineWidth={highlighted ? 2.4 : 1}
                transparent
                opacity={highlighted ? 0.95 : 0.48}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge);
                }}
              />
              {highlighted && (
                <Html position={mid} center distanceFactor={11} style={{ pointerEvents: 'none' }}>
                  <div className="px-1.5 py-0.5 rounded bg-[#0a122c]/95 border border-cyan-400/50 text-[10px] font-mono text-cyan-200 whitespace-nowrap">
                    {edge.predicate}
                  </div>
                </Html>
              )}
            </group>
          );
        })}

        {nodes.map((node) => {
          const pos = positions.get(node.id);
          if (!pos) return null;
          return (
            <EntityNodeMesh
              key={node.id}
              node={node}
              position={pos}
              isSelected={selectedNodeId === node.id}
              isHovered={hoveredId === node.id}
              isConnectedToSelection={connectedToSelected.has(node.id)}
              showLabels={showLabels}
              onSelect={(n) => onSelectNode(n)}
              onHover={(id) => setHoveredId(id)}
            />
          );
        })}

        <OrbitControls
          ref={controlsRef}
          enableDamping={!isSoftwareGl}
          dampingFactor={0.07}
          autoRotate={autoRotate && !isSoftwareGl && !selectedNodeId}
          autoRotateSpeed={0.55}
          minDistance={3.5}
          maxDistance={18}
        />
      </Canvas>

      {/* Bottom control dock (solid rgba surface — no backdrop-blur over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-blue-500/30 bg-[#0a122c]/94 text-xs text-slate-300 z-10 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          className={`px-3 py-1 rounded-full transition-colors whitespace-nowrap shrink-0 ${
            autoRotate ? 'bg-blue-600/40 text-cyan-200' : 'hover:bg-slate-800 text-slate-400'
          }`}
        >
          {autoRotate ? 'Pause Orbit' : 'Auto Orbit'}
        </button>
        <span className="text-slate-700">|</span>
        <button
          type="button"
          onClick={() => setShowLabels((v) => !v)}
          className={`px-3 py-1 rounded-full transition-colors whitespace-nowrap shrink-0 ${
            showLabels ? 'bg-violet-600/40 text-violet-200' : 'hover:bg-slate-800 text-slate-400'
          }`}
        >
          {showLabels ? 'Hide Labels' : 'Show Labels'}
        </button>
        <span className="text-slate-700">|</span>
        <button
          type="button"
          onClick={handleResetView}
          className="px-3 py-1 rounded-full hover:bg-slate-800 text-slate-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
        >
          Reset View
        </button>
        <span className="text-slate-700 hidden md:inline">|</span>
        <span className="text-slate-400 hidden md:inline whitespace-nowrap pr-1">Drag to orbit · Click node</span>
      </div>
    </div>
  );
}
