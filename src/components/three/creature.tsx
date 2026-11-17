"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

type Spec = {
  body: [number, number, number];
  bodyY: number;
  head: number;
  headPos: [number, number, number];
  neck?: [number, number, number];
  legs: { count: number; height: number; radius: number; spread: [number, number] } | null;
  tail?: { length: number; radius: number; angle: number };
  ears?: number;
  fins?: boolean;
  wings?: boolean;
  shell?: number;
};

/**
 * A procedural stand-in built from primitives, shaped by the species archetype.
 * Shown when a dex entry has no approved GLB yet, so the 3D tab is never empty.
 */
const SPECS: Record<string, Spec> = {
  bigcat: { body: [1.1, 0.52, 0.5], bodyY: 0.85, head: 0.34, headPos: [1.24, 1.14, 0], legs: { count: 4, height: 0.85, radius: 0.1, spread: [0.78, 0.26] }, tail: { length: 1.0, radius: 0.055, angle: 0.5 }, ears: 0.1 },
  canine: { body: [1.0, 0.44, 0.44], bodyY: 0.82, head: 0.3, headPos: [1.16, 1.1, 0], legs: { count: 4, height: 0.8, radius: 0.085, spread: [0.7, 0.24] }, tail: { length: 0.8, radius: 0.07, angle: 0.9 }, ears: 0.13 },
  bear: { body: [1.05, 0.7, 0.66], bodyY: 0.9, head: 0.42, headPos: [1.15, 1.42, 0], legs: { count: 4, height: 0.6, radius: 0.16, spread: [0.62, 0.34] }, ears: 0.17 },
  elephant: { body: [1.4, 0.95, 0.9], bodyY: 1.35, head: 0.58, headPos: [1.62, 1.78, 0], legs: { count: 4, height: 1.1, radius: 0.24, spread: [0.85, 0.46] }, tail: { length: 0.55, radius: 0.05, angle: 1.2 }, ears: 0.42 },
  primate: { body: [0.62, 0.78, 0.55], bodyY: 1.1, head: 0.36, headPos: [0.18, 1.95, 0], legs: { count: 4, height: 0.75, radius: 0.13, spread: [0.38, 0.3] }, ears: 0.1 },
  longneck: { body: [1.1, 0.68, 0.66], bodyY: 1.55, head: 0.3, headPos: [1.35, 3.0, 0], neck: [0.17, 1.5, 0.9], legs: { count: 4, height: 1.5, radius: 0.12, spread: [0.72, 0.36] }, tail: { length: 0.8, radius: 0.05, angle: 1.3 }, ears: 0.11 },
  bulky: { body: [0.78, 0.82, 0.6], bodyY: 1.05, head: 0.33, headPos: [0.5, 1.8, 0], legs: { count: 2, height: 0.75, radius: 0.16, spread: [0.1, 0.28] }, tail: { length: 1.2, radius: 0.12, angle: 1.5 }, ears: 0.16 },
  birdPerch: { body: [0.52, 0.62, 0.46], bodyY: 1.05, head: 0.26, headPos: [0.3, 1.72, 0], legs: { count: 2, height: 0.6, radius: 0.055, spread: [0.05, 0.18] }, tail: { length: 0.7, radius: 0.08, angle: 2.4 }, wings: true },
  birdWade: { body: [0.48, 0.42, 0.4], bodyY: 1.75, head: 0.2, headPos: [0.5, 2.8, 0], neck: [0.09, 0.95, 0.75], legs: { count: 2, height: 1.7, radius: 0.045, spread: [0.04, 0.16] }, wings: true },
  penguin: { body: [0.46, 0.78, 0.42], bodyY: 1.0, head: 0.3, headPos: [0.08, 1.85, 0], legs: { count: 2, height: 0.28, radius: 0.07, spread: [0.02, 0.2] }, wings: true },
  fish: { body: [1.25, 0.55, 0.38], bodyY: 1.2, head: 0.3, headPos: [1.15, 1.22, 0], legs: null, tail: { length: 0.7, radius: 0.28, angle: 0 }, fins: true },
  whale: { body: [1.85, 0.72, 0.68], bodyY: 1.2, head: 0.5, headPos: [1.7, 1.2, 0], legs: null, tail: { length: 0.9, radius: 0.36, angle: 0 }, fins: true },
  croc: { body: [1.5, 0.3, 0.6], bodyY: 0.42, head: 0.28, headPos: [1.62, 0.48, 0], legs: { count: 4, height: 0.3, radius: 0.1, spread: [0.95, 0.46] }, tail: { length: 1.4, radius: 0.16, angle: 0.1 } },
  snake: { body: [1.3, 0.22, 0.22], bodyY: 0.3, head: 0.21, headPos: [1.35, 0.42, 0], legs: null, tail: { length: 1.3, radius: 0.1, angle: 0.15 } },
  turtle: { body: [0.95, 0.34, 0.85], bodyY: 0.55, head: 0.22, headPos: [1.0, 0.6, 0], legs: { count: 4, height: 0.3, radius: 0.1, spread: [0.6, 0.6] }, shell: 0.95 },
  frog: { body: [0.6, 0.42, 0.56], bodyY: 0.52, head: 0.3, headPos: [0.42, 0.72, 0], legs: { count: 4, height: 0.34, radius: 0.09, spread: [0.4, 0.42] } },
  butterfly: { body: [0.46, 0.09, 0.09], bodyY: 1.3, head: 0.1, headPos: [0.5, 1.3, 0], legs: null, wings: true },
  octopus: { body: [0.55, 0.62, 0.55], bodyY: 1.25, head: 0.0, headPos: [0, 0, 0], legs: { count: 8, height: 1.0, radius: 0.09, spread: [0.42, 0.42] } },
};

export function ProceduralCreature({
  archetype,
  color,
  spin = true,
}: {
  archetype: string;
  color: string;
  spin?: boolean;
}) {
  const ref = useRef<Group>(null);
  const spec = SPECS[archetype] ?? SPECS.bigcat;

  useFrame((_, delta) => {
    if (spin && ref.current) ref.current.rotation.y += delta * 0.32;
  });

  const legs: [number, number][] = [];
  if (spec.legs) {
    const { count, spread } = spec.legs;
    if (count === 2) {
      legs.push([spread[0], spread[1]], [spread[0], -spread[1]]);
    } else if (count === 4) {
      legs.push([spread[0], spread[1]], [spread[0], -spread[1]], [-spread[0], spread[1]], [-spread[0], -spread[1]]);
    } else {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        legs.push([Math.cos(a) * spread[0], Math.sin(a) * spread[1]]);
      }
    }
  }

  return (
    <group ref={ref} position={[0, -0.9, 0]}>
      {/* body */}
      <mesh position={[0, spec.bodyY, 0]} scale={spec.body} castShadow>
        <sphereGeometry args={[1, 28, 20]} />
        <meshStandardMaterial color={color} roughness={0.62} metalness={0.06} />
      </mesh>

      {spec.shell && (
        <mesh position={[0, spec.bodyY + 0.12, 0]} scale={[spec.shell, spec.shell * 0.5, spec.shell * 0.92]} castShadow>
          <sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#2f3d2b" roughness={0.45} metalness={0.1} />
        </mesh>
      )}

      {spec.neck && (
        <mesh
          position={[spec.headPos[0] * 0.6, (spec.bodyY + spec.headPos[1]) / 2, 0]}
          rotation={[0, 0, -spec.neck[2]]}
          castShadow
        >
          <cylinderGeometry args={[spec.neck[0], spec.neck[0] * 1.3, spec.neck[1], 14]} />
          <meshStandardMaterial color={color} roughness={0.62} />
        </mesh>
      )}

      {spec.head > 0 && (
        <group position={spec.headPos}>
          <mesh castShadow>
            <sphereGeometry args={[spec.head, 22, 16]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          {/* snout */}
          <mesh position={[spec.head * 0.85, -spec.head * 0.2, 0]} castShadow>
            <sphereGeometry args={[spec.head * 0.52, 16, 12]} />
            <meshStandardMaterial color={color} roughness={0.58} />
          </mesh>
          {/* eyes */}
          {[1, -1].map((s) => (
            <mesh key={s} position={[spec.head * 0.62, spec.head * 0.26, s * spec.head * 0.46]}>
              <sphereGeometry args={[spec.head * 0.15, 10, 8]} />
              <meshStandardMaterial color="#0b0f16" roughness={0.25} />
            </mesh>
          ))}
          {spec.ears &&
            [1, -1].map((s) => (
              <mesh key={s} position={[-spec.head * 0.1, spec.head * 0.82, s * spec.head * 0.6]} castShadow>
                <sphereGeometry args={[spec.ears, 12, 10]} />
                <meshStandardMaterial color={color} roughness={0.7} />
              </mesh>
            ))}
        </group>
      )}

      {legs.map(([x, z], i) => (
        <mesh key={i} position={[x, spec.legs!.height / 2, z]} castShadow>
          <cylinderGeometry args={[spec.legs!.radius * 0.82, spec.legs!.radius, spec.legs!.height, 12]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
      ))}

      {spec.tail && (
        <mesh
          position={[
            -(spec.body[0] * 0.92 + spec.tail.length * 0.42),
            spec.bodyY + spec.body[1] * 0.25,
            0,
          ]}
          rotation={[0, 0, Math.PI / 2 + spec.tail.angle * 0.3]}
          castShadow
        >
          <coneGeometry args={[spec.tail.radius, spec.tail.length, 12]} />
          <meshStandardMaterial color={color} roughness={0.68} />
        </mesh>
      )}

      {spec.fins && (
        <>
          <mesh position={[0, spec.bodyY + spec.body[1] + 0.18, 0]} rotation={[0, 0, 0]} castShadow>
            <coneGeometry args={[0.26, 0.7, 4]} />
            <meshStandardMaterial color={color} roughness={0.6} />
          </mesh>
          {[1, -1].map((s) => (
            <mesh key={s} position={[0.2, spec.bodyY - 0.2, s * (spec.body[2] + 0.18)]} rotation={[s * 0.5, 0, Math.PI / 2]} castShadow>
              <coneGeometry args={[0.18, 0.6, 4]} />
              <meshStandardMaterial color={color} roughness={0.6} />
            </mesh>
          ))}
        </>
      )}

      {spec.wings &&
        [1, -1].map((s) => (
          <mesh
            key={s}
            position={[0, spec.bodyY + 0.1, s * (spec.body[2] + 0.3)]}
            rotation={[s * 0.35, 0, 0]}
            castShadow
          >
            <boxGeometry args={[spec.body[0] * 1.4, 0.06, spec.body[2] * 1.8]} />
            <meshStandardMaterial color={color} roughness={0.66} />
          </mesh>
        ))}
    </group>
  );
}
