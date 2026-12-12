import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Line } from '@react-three/drei';
import * as THREE from 'three';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../lib/webglUtils';

interface OrbitSatellite {
  pos: [number, number, number];
  color: string;
  size: number;
}

function HeroKnowledgeSphereGroup({
  pointerTarget,
  isSoftwareGl,
}: {
  pointerTarget: React.MutableRefObject<{ x: number; y: number }>;
  isSoftwareGl: boolean;
}) {
  const outerRigRef = useRef<THREE.Group>(null);
  const innerCoreRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const ring3Ref = useRef<THREE.Group>(null);
  const constellationRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.Points>(null);

  const { satellites, connections, dustPositions } = useMemo(() => {
    const satCount = 16;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const palette = ['#38bdf8', '#60a5fa', '#818cf8', '#a855f7', '#22d3ee'];
    const sats: OrbitSatellite[] = [];

    for (let i = 0; i < satCount; i++) {
      const y = 1 - (i / (satCount - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const shellR = 2.02 + (i % 3) * 0.24;
      sats.push({
        pos: [
          Math.cos(theta) * radiusAtY * shellR,
          y * shellR * 0.92,
          Math.sin(theta) * radiusAtY * shellR,
        ],
        color: palette[i % palette.length],
        size: i % 4 === 0 ? 0.095 : 0.068,
      });
    }

    const conns: Array<{ from: [number, number, number]; to: [number, number, number]; color: string }> = [];
    for (let i = 0; i < sats.length; i++) {
      const next = (i + 3) % sats.length;
      const cross = (i + 7) % sats.length;
      conns.push({
        from: sats[i].pos,
        to: sats[next].pos,
        color: i % 2 === 0 ? '#38bdf8' : '#8b5cf6',
      });
      if (i % 2 === 0) {
        conns.push({
          from: sats[i].pos,
          to: [sats[cross].pos[0] * 0.56, sats[cross].pos[1] * 0.56, sats[cross].pos[2] * 0.56],
          color: '#60a5fa',
        });
      }
    }

    const dustCount = 180;
    const dust = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 2.8 + ((i * 29) % 100) / 38;
      const theta = i * 2.39996;
      const y = (((i * 41) % 100) / 100 - 0.5) * 4.8;
      dust[i * 3] = Math.cos(theta) * r;
      dust[i * 3 + 1] = y;
      dust[i * 3 + 2] = Math.sin(theta) * r;
    }

    return { satellites: sats, connections: conns, dustPositions: dust };
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    if (outerRigRef.current) {
      const targetRotY = pointerTarget.current.x * 0.35;
      const targetRotX = -pointerTarget.current.y * 0.22;
      outerRigRef.current.rotation.y = THREE.MathUtils.damp(
        outerRigRef.current.rotation.y,
        targetRotY,
        4.5,
        delta
      );
      outerRigRef.current.rotation.x = THREE.MathUtils.damp(
        outerRigRef.current.rotation.x,
        targetRotX,
        4.5,
        delta
      );
    }

    if (innerCoreRef.current) {
      innerCoreRef.current.rotation.y += delta * 0.24;
      innerCoreRef.current.rotation.z = Math.sin(t * 0.5) * 0.08;
    }

    if (constellationRef.current) {
      constellationRef.current.rotation.y -= delta * 0.14;
      constellationRef.current.rotation.x = Math.sin(t * 0.35) * 0.07;
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += delta * 0.34;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= delta * 0.28;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.z += delta * 0.19;
    }
    if (dustRef.current) {
      dustRef.current.rotation.y += delta * 0.04;
    }
  });

  return (
    <group ref={outerRigRef}>
      <Float speed={isSoftwareGl ? 0 : 1.5} rotationIntensity={0.08} floatIntensity={0.2}>
        {/* Inner Knowledge Core Assembly */}
        <group ref={innerCoreRef}>
          {/* Luminous Nucleus */}
          <mesh>
            <icosahedronGeometry args={[0.78, 3]} />
            <meshPhysicalMaterial
              color="#1e40af"
              emissive="#38bdf8"
              emissiveIntensity={0.55}
              roughness={0.18}
              metalness={0.35}
              clearcoat={1}
              clearcoatRoughness={0.12}
              transparent
              opacity={0.86}
            />
          </mesh>

          {/* Outer Geodesic Wireframe Lattice */}
          <mesh>
            <icosahedronGeometry args={[1.18, 2]} />
            <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.36} />
          </mesh>

          {/* Secondary Structural Shell */}
          <mesh rotation={[0.4, 0.7, 0]}>
            <dodecahedronGeometry args={[1.42, 0]} />
            <meshBasicMaterial color="#8b5cf6" wireframe transparent opacity={0.22} />
          </mesh>

          {/* Precision Collar */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.2, 0.014, 12, 72]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#38bdf8"
              emissiveIntensity={0.8}
              metalness={0.85}
              roughness={0.15}
            />
          </mesh>
        </group>

        {/* Orbital Telemetry Ring 1 (Cyan) */}
        <group ref={ring1Ref} rotation={[Math.PI / 2.7, 0.42, 0.18]}>
          <mesh>
            <torusGeometry args={[1.82, 0.015, 12, 88]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={0.65}
              metalness={0.8}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[1.82, 0, 0]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshStandardMaterial color="#e0f2fe" emissive="#38bdf8" emissiveIntensity={1} />
          </mesh>
          <mesh position={[-1.82, 0, 0]}>
            <sphereGeometry args={[0.065, 14, 14]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.9} />
          </mesh>
        </group>

        {/* Orbital Telemetry Ring 2 (Electric Violet) */}
        <group ref={ring2Ref} rotation={[Math.PI / 1.9, -0.52, -0.22]}>
          <mesh>
            <torusGeometry args={[2.12, 0.013, 12, 96]} />
            <meshStandardMaterial
              color="#a855f7"
              emissive="#8b5cf6"
              emissiveIntensity={0.62}
              metalness={0.82}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 2.12, 0]}>
            <octahedronGeometry args={[0.085, 0]} />
            <meshStandardMaterial color="#f3e8ff" emissive="#a855f7" emissiveIntensity={1} />
          </mesh>
          <mesh position={[0, -2.12, 0]}>
            <sphereGeometry args={[0.06, 14, 14]} />
            <meshStandardMaterial color="#c084fc" emissive="#9333ea" emissiveIntensity={0.85} />
          </mesh>
        </group>

        {/* Orbital Telemetry Ring 3 (Deep Cobalt) */}
        <group ref={ring3Ref} rotation={[0.45, 0.35, Math.PI / 3]}>
          <mesh>
            <torusGeometry args={[2.46, 0.009, 10, 96]} />
            <meshBasicMaterial color="#60a5fa" transparent opacity={0.45} />
          </mesh>
        </group>

        {/* Outer SPO Node Constellation & Graph Edges */}
        <group ref={constellationRef}>
          {connections.map((conn, idx) => (
            <Line
              key={`arc-${idx}`}
              points={[conn.from, conn.to]}
              color={conn.color}
              lineWidth={1.1}
              transparent
              opacity={0.34}
            />
          ))}

          {satellites.map((sat, idx) => (
            <group key={`sat-${idx}`} position={sat.pos}>
              <mesh>
                <icosahedronGeometry args={[sat.size, 1]} />
                <meshPhysicalMaterial
                  color={sat.color}
                  emissive={sat.color}
                  emissiveIntensity={0.72}
                  metalness={0.45}
                  roughness={0.2}
                  clearcoat={0.85}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2.4, 0.3, 0]}>
                <torusGeometry args={[sat.size * 1.55, 0.009, 8, 28]} />
                <meshBasicMaterial color={sat.color} transparent opacity={0.55} />
              </mesh>
            </group>
          ))}
        </group>
      </Float>

      {/* Atmospheric Starfield Dust */}
      <points ref={dustRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.036} color="#bae6fd" transparent opacity={0.55} sizeAttenuation />
      </points>
    </group>
  );
}

export function HeroKnowledgeSphere3D() {
  const [contextLost, setContextLost] = useState(false);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    pointerTarget.current = { x: nx, y: ny };
  };

  const handlePointerLeave = () => {
    pointerTarget.current = { x: 0, y: 0 };
  };

  if (!webglReady || contextLost) {
    return (
      <div className="relative h-[420px] sm:h-[490px] w-full flex items-center justify-center">
        <div className="relative w-64 h-64 sm:w-76 sm:h-76 rounded-full border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-violet-600/25 shadow-[0_0_90px_rgba(56,189,248,0.28)] flex items-center justify-center">
          <div className="w-44 h-44 rounded-full border border-violet-400/40 animate-spin [animation-duration:18s] flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-cyan-400/40 to-violet-500/40 border border-cyan-300/50" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-[420px] sm:h-[500px] lg:h-[540px] w-full select-none"
      aria-label="Interactive 3D Knowledge Sphere visualization"
    >
      {/* Subtle atmospheric aura behind canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-10 rounded-full blur-3xl opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.26) 0%, rgba(99,102,241,0.22) 45%, rgba(139,92,246,0.08) 72%, transparent 100%)',
        }}
      />

      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        gl={{ antialias: !isSoftwareGl, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0.25, 6.2], fov: 44 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <Environment preset="city" environmentIntensity={0.45} />
        <hemisphereLight args={['#bae6fd', '#090d24', 0.85]} />
        <directionalLight position={[5, 6, 5]} intensity={1.6} color="#f8fafc" />
        <pointLight position={[-4, 2, 3]} intensity={1.8} color="#38bdf8" />
        <pointLight position={[4, -3, -2]} intensity={1.5} color="#a855f7" />

        <HeroKnowledgeSphereGroup pointerTarget={pointerTarget} isSoftwareGl={isSoftwareGl} />
      </Canvas>
    </div>
  );
}
