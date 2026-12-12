import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../lib/webglUtils';

function HologramGlobeMesh() {
  const rootRef = useRef<THREE.Group>(null);
  const globeRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.position.y = 0.08 + Math.sin(t * 1.6) * 0.04;
    }
    if (globeRef.current) {
      globeRef.current.rotation.y += delta * 0.48;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.58;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.38;
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.08, 0]}>
      <group ref={globeRef}>
        <mesh>
          <sphereGeometry args={[0.72, 24, 24]} />
          <meshStandardMaterial
            color="#0b254a"
            emissive="#1d4ed8"
            emissiveIntensity={0.7}
            roughness={0.3}
            metalness={0.5}
            transparent
            opacity={0.82}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.76, 18, 14]} />
          <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.58} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.77, 0.015, 8, 48]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.85} />
        </mesh>
      </group>

      {/* Tilted orbital ring 1 + satellite beacon */}
      <group ref={ring1Ref} rotation={[Math.PI / 2.6, 0.4, 0]}>
        <mesh>
          <torusGeometry args={[1.05, 0.014, 10, 64]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} />
        </mesh>
        <mesh position={[1.05, 0, 0]}>
          <sphereGeometry args={[0.045, 10, 10]} />
          <meshBasicMaterial color="#7dd3fc" />
        </mesh>
      </group>

      {/* Tilted orbital ring 2 + satellite beacon */}
      <group ref={ring2Ref} rotation={[Math.PI / 2.2, -0.45, 0]}>
        <mesh>
          <torusGeometry args={[1.18, 0.01, 10, 64]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.62} />
        </mesh>
        <mesh position={[-1.18, 0, 0]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshBasicMaterial color="#c084fc" />
        </mesh>
      </group>

      {/* Glowing pedestal disc */}
      <mesh position={[0, -0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.92, 48]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.42} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.95, 0]}>
        <cylinderGeometry args={[0.85, 0.95, 0.08, 36]} />
        <meshStandardMaterial
          color="#0f172a"
          emissive="#3b82f6"
          emissiveIntensity={0.45}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

export function SidebarHologramGlobe3D() {
  const [contextLost, setContextLost] = useState(false);
  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  if (!webglReady || contextLost) {
    return (
      <div className="h-32 w-full flex items-center justify-center">
        <div className="w-20 h-20 rounded-full border border-cyan-400/50 bg-gradient-to-br from-blue-500/30 to-violet-600/30 shadow-[0_0_24px_rgba(56,189,248,0.35)]" />
      </div>
    );
  }

  return (
    <div className="h-32 w-full relative">
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.5]}
        gl={{ antialias: !isSoftwareGl, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0.35, 3.1], fov: 40 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <ambientLight intensity={0.75} />
        <pointLight position={[2, 3, 2]} intensity={1.5} color="#38bdf8" />
        <pointLight position={[-2, -1, 2]} intensity={1.2} color="#a855f7" />
        <HologramGlobeMesh />
      </Canvas>
    </div>
  );
}
