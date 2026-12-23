import type { Texture } from 'three'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { TIMETABLE, WORK_DOOR } from './places'

/** A sign with a lamp behind it, readable in the shade. */
const Lit = ({ map }: { map: Texture }) => (
  <meshStandardMaterial
    map={map}
    emissive="#ffffff"
    emissiveMap={map}
    emissiveIntensity={0.45}
    roughness={0.5}
  />
)

/** The door of the Agentur für Arbeit, and the timetable at the station. */
export default function OfficesInTown() {
  return (
    <>
      <group
        position={[WORK_DOOR.x, 0, WORK_DOOR.z]}
        rotation={[0, WORK_DOOR.turn, 0]}
      >
        <Baked>
          <Block at={[0, 1.25, 0.1]} size={[2.6, 2.5, 0.16]} color="#3a3f42" />
          {[-0.6, 0.6].map((x) => (
            <Block
              key={x}
              at={[x, 1.2, 0.17]}
              size={[1.08, 2.2, 0.06]}
              color="#7f9aa1"
              rough={0.12}
              metal={0.3}
            />
          ))}
          {[-0.12, 0.12].map((x) => (
            <Rod
              key={x}
              at={[x, 1.15, 0.25]}
              radius={0.018}
              height={0.7}
              color="#c9cecf"
              metal={0.8}
            />
          ))}
          <Block at={[0, 2.62, 0.4]} size={[3.4, 0.1, 0.8]} color="#3a3f42" />
          <Block
            at={[0, 3.12, 0.16]}
            size={[3.7, 0.94, 0.14]}
            color="#b3261e"
          />
          <mesh position={[0, 3.12, 0.24]}>
            <planeGeometry args={[3.5, 0.875]} />
            <Lit map={sign('Agentur für Arbeit', '#ffffff', '#b3261e')} />
          </mesh>
        </Baked>
      </group>
      <group
        position={[TIMETABLE.x, 0, TIMETABLE.z]}
        rotation={[0, TIMETABLE.turn, 0]}
      >
        <Baked>
          {[-0.95, 0.95].map((x) => (
            <Rod
              key={x}
              at={[x, 1.1, 0]}
              radius={0.035}
              height={2.2}
              color="#5d6667"
              metal={0.6}
            />
          ))}
          <Block at={[0, 1.55, 0]} size={[1.9, 1.2, 0.07]} color="#1c2f6b" />
          <mesh position={[0, 1.93, 0.04]}>
            <planeGeometry args={[1.7, 0.425]} />
            <Lit map={sign('Bad Fallingbostel', '#ffffff', '#1c2f6b')} />
          </mesh>
          <mesh position={[0, 1.35, 0.04]}>
            <planeGeometry args={[1.7, 0.425]} />
            <Lit map={sign('Ausländerbehörde', '#1c2f6b')} />
          </mesh>
        </Baked>
      </group>
    </>
  )
}
