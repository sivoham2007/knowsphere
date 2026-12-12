import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { detectSoftwareWebGL, isWebGLAvailable } from '../../lib/webglUtils';

function createDocumentTexture(label: string, badgeColor: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 340);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.55, '#172554');
  grad.addColorStop(1, '#0b1124');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 340);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 332);

  ctx.fillStyle = 'rgba(148, 197, 255, 0.42)';
  ctx.fillRect(28, 34, 140, 12);
  ctx.fillRect(28, 58, 190, 8);
  ctx.fillRect(28, 76, 165, 8);

  ctx.fillStyle = badgeColor;
  ctx.beginPath();
  ctx.roundRect(28, 120, 200, 74, 14);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 159);

  ctx.fillStyle = 'rgba(186, 230, 253, 0.48)';
  ctx.fillRect(28, 224, 195, 10);
  ctx.fillRect(28, 248, 160, 10);
  ctx.fillRect(28, 272, 180, 10);
  ctx.fillRect(28, 296, 125, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function HeroDocumentSlab({
  label,
  badgeColor,
  accentHex,
  position,
  rotation,
  scale = 1,
  phase = 0,
}: {
  label: string;
  badgeColor: string;
  accentHex: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  phase?: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const frontTex = useMemo(() => createDocumentTexture(label, badgeColor, accentHex), [label, badgeColor, accentHex]);

  useEffect(() => {
    return () => {
      frontTex.dispose();
    };
  }, [frontTex]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.position.y = position[1] + Math.sin(t * 1.15 + phase) * 0.11;
    groupRef.current.rotation.y = rotation[1] + Math.sin(t * 0.6 + phase) * 0.09;
    const targetScale = hovered ? scale * 1.08 : scale;
    const nextScale = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 8, delta);
    groupRef.current.scale.setScalar(nextScale);
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'default';
      }}
    >
      <mesh>
        <boxGeometry args={[1.28, 1.72, 0.08]} />
        <meshPhysicalMaterial
          color="#0f1e45"
          metalness={0.38}
          roughness={0.2}
          clearcoat={0.9}
          emissive={accentHex}
          emissiveIntensity={hovered ? 0.35 : 0.18}
        />
      </mesh>
      <mesh position={[0, 0, 0.043]}>
        <planeGeometry args={[1.24, 1.68]} />
        <meshStandardMaterial
          map={frontTex}
          roughness={0.22}
          metalness={0.1}
          emissive="#ffffff"
          emissiveMap={frontTex}
          emissiveIntensity={hovered ? 0.4 : 0.28}
        />
      </mesh>
      <mesh position={[0, 0, -0.043]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.24, 1.68]} />
        <meshStandardMaterial color="#0b1533" roughness={0.3} metalness={0.4} />
      </mesh>
      <mesh position={[-0.65, 0, 0]}>
        <boxGeometry args={[0.045, 1.74, 0.1]} />
        <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={hovered ? 1.05 : 0.78} metalness={0.7} roughness={0.2} />
      </mesh>
    </group>
  );
}

function DocumentConnectionLines() {
  const pulseRef = useRef<THREE.Mesh>(null);
  const pulse2Ref = useRef<THREE.Mesh>(null);

  const leftCurve: [number, number, number][] = useMemo(
    () => [
      [-1.48, -0.55, 0.12],
      [-0.85, -0.98, 0.18],
      [0, -1.24, 0.05],
    ],
    []
  );
  const centerCurve: [number, number, number][] = useMemo(
    () => [
      [0, -0.45, 0.25],
      [0, -0.88, 0.12],
      [0, -1.24, 0.05],
    ],
    []
  );
  const rightCurve: [number, number, number][] = useMemo(
    () => [
      [1.48, -0.62, 0.1],
      [0.85, -1.0, 0.14],
      [0, -1.24, 0.05],
    ],
    []
  );
  const crossBridge: [number, number, number][] = useMemo(
    () => [
      [-1.15, 0.15, 0.15],
      [-0.35, 0.38, 0.26],
      [0.35, 0.34, 0.24],
      [1.15, 0.08, 0.12],
    ],
    []
  );

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (pulseRef.current) {
      const p = (t * 0.55) % 1;
      pulseRef.current.position.set(
        THREE.MathUtils.lerp(-1.48, 0, p),
        THREE.MathUtils.lerp(-0.55, -1.24, p),
        THREE.MathUtils.lerp(0.12, 0.05, p)
      );
    }
    if (pulse2Ref.current) {
      const p = ((t * 0.55) + 0.5) % 1;
      pulse2Ref.current.position.set(
        THREE.MathUtils.lerp(1.48, 0, p),
        THREE.MathUtils.lerp(-0.62, -1.24, p),
        THREE.MathUtils.lerp(0.1, 0.05, p)
      );
    }
  });

  return (
    <group>
      <Line points={leftCurve} color="#fb7185" lineWidth={1.6} transparent opacity={0.65} />
      <Line points={centerCurve} color="#38bdf8" lineWidth={1.8} transparent opacity={0.75} />
      <Line points={rightCurve} color="#a855f7" lineWidth={1.6} transparent opacity={0.65} />
      <Line points={crossBridge} color="#7dd3fc" lineWidth={1.2} transparent opacity={0.45} dashed dashSize={0.14} gapSize={0.08} />

      {/* Travelling data packet orbs */}
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.048, 12, 12]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <mesh ref={pulse2Ref}>
        <sphereGeometry args={[0.048, 12, 12]} />
        <meshBasicMaterial color="#c084fc" />
      </mesh>
    </group>
  );
}

function HolographicPedestal() {
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (ringOuterRef.current) ringOuterRef.current.rotation.z += delta * 0.35;
    if (ringInnerRef.current) ringInnerRef.current.rotation.z -= delta * 0.5;
  });

  return (
    <group position={[0, -1.32, 0]}>
      <mesh position={[0, -0.1, 0]}>
        <cylinderGeometry args={[1.55, 1.82, 0.18, 48]} />
        <meshStandardMaterial color="#0b132b" metalness={0.85} roughness={0.22} emissive="#1e3a8a" emissiveIntensity={0.28} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[1.28, 1.42, 0.09, 48]} />
        <meshStandardMaterial color="#172554" metalness={0.85} roughness={0.18} emissive="#38bdf8" emissiveIntensity={0.5} />
      </mesh>
      <mesh ref={ringOuterRef} position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.75, 0.018, 10, 72]} />
        <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.95} />
      </mesh>
      <mesh ref={ringInnerRef} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.26, 0.022, 10, 64]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.92, 1.18, 1.35, 36, 1, true]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

function FloatingWireCube({ position, color, phase }: { position: [number, number, number]; color: string; phase: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.x += delta * 0.4;
    ref.current.rotation.y += delta * 0.55;
    ref.current.position.y = position[1] + Math.sin(state.clock.getElapsedTime() * 1.1 + phase) * 0.14;
  });
  return (
    <mesh ref={ref} position={position}>
      <boxGeometry args={[0.26, 0.26, 0.26]} />
      <meshBasicMaterial color={color} wireframe transparent opacity={0.75} />
    </mesh>
  );
}

function OrbitalDataArcsAndParticles() {
  const arc1Ref = useRef<THREE.Mesh>(null);
  const arc2Ref = useRef<THREE.Mesh>(null);
  const ptsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 130;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.85 + ((i * 29) % 100) / 42;
      const theta = i * 2.39996;
      const y = (((i * 17) % 100) / 100 - 0.5) * 3.1;
      arr[i * 3] = Math.cos(theta) * r;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = Math.sin(theta) * r;
    }
    return arr;
  }, []);

  useFrame((_, delta) => {
    if (arc1Ref.current) arc1Ref.current.rotation.z += delta * 0.25;
    if (arc2Ref.current) arc2Ref.current.rotation.z -= delta * 0.2;
    if (ptsRef.current) ptsRef.current.rotation.y += delta * 0.08;
  });

  return (
    <>
      <mesh ref={arc1Ref} rotation={[Math.PI / 2.25, 0.22, 0]} position={[0, -0.1, 0]}>
        <torusGeometry args={[2.35, 0.012, 10, 84]} />
        <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} transparent opacity={0.7} />
      </mesh>
      <mesh ref={arc2Ref} rotation={[Math.PI / 2.6, -0.28, 0]} position={[0, -0.25, 0]}>
        <torusGeometry args={[2.65, 0.01, 10, 84]} />
        <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.8} transparent opacity={0.62} />
      </mesh>
      <points ref={ptsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.05} color="#7dd3fc" transparent opacity={0.85} sizeAttenuation />
      </points>
    </>
  );
}

export function FloatingDocuments3D({ heightClass = 'h-72' }: { heightClass?: string }) {
  const [contextLost, setContextLost] = useState(false);
  const webglReady = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  if (!webglReady || contextLost) {
    return (
      <div className={`${heightClass} w-full flex items-center justify-center p-6`}>
        <div className="text-center space-y-1.5">
          <div className="text-sm font-semibold text-sky-200">3D Document Intelligence Core</div>
          <div className="text-xs text-slate-400">PDF · DOCX · TXT Knowledge Extraction Platform</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full relative overflow-hidden`}>
      <Canvas
        dpr={isSoftwareGl ? 1 : [1, 1.75]}
        gl={{ antialias: !isSoftwareGl, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0.35, 5.55], fov: 42 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        <Environment preset="city" environmentIntensity={0.45} />
        <hemisphereLight args={['#93c5fd', '#0f172a', 0.82]} />
        <directionalLight position={[4, 6, 5]} intensity={1.75} color="#f8fafc" />
        <pointLight position={[-3.5, 1.5, 3]} intensity={1.65} color="#38bdf8" />
        <pointLight position={[3.5, 0.5, 2.5]} intensity={1.65} color="#a855f7" />

        <Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.2}>
          <HeroDocumentSlab
            label="PDF"
            badgeColor="#ef4444"
            accentHex="#fb7185"
            position={[-1.48, 0.16, 0.12]}
            rotation={[0.04, 0.32, 0.12]}
            scale={0.82}
            phase={0}
          />
          <HeroDocumentSlab
            label="DOCX"
            badgeColor="#2563eb"
            accentHex="#38bdf8"
            position={[0, 0.44, 0.25]}
            rotation={[0.02, 0, 0]}
            scale={1.06}
            phase={1.6}
          />
          <HeroDocumentSlab
            label="TXT"
            badgeColor="#7c3aed"
            accentHex="#a855f7"
            position={[1.48, 0.08, 0.1]}
            rotation={[0.04, -0.32, -0.12]}
            scale={0.82}
            phase={3.1}
          />
        </Float>

        <DocumentConnectionLines />

        <FloatingWireCube position={[-2.45, -0.55, -0.2]} color="#38bdf8" phase={0.5} />
        <FloatingWireCube position={[2.25, 1.15, -0.3]} color="#818cf8" phase={1.9} />
        <FloatingWireCube position={[2.45, -0.45, 0.1]} color="#a855f7" phase={3.3} />

        <HolographicPedestal />
        <OrbitalDataArcsAndParticles />

        <OrbitControls enableZoom={false} enablePan={false} autoRotate={!isSoftwareGl} autoRotateSpeed={0.35} />
      </Canvas>
    </div>
  );
}
