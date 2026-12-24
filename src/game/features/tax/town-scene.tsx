import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { LETTERBOX_BESIDE_DOOR_M, TAX_OFFICE } from './places'

const GREY = '#5c6266'

/** The Finanzamt. The door is for people who work there. */
export default function TownScene() {
  return (
    <group
      position={[TAX_OFFICE.x, 0, TAX_OFFICE.z]}
      rotation={[0, TAX_OFFICE.turn, 0]}
    >
      <Block
        at={[0, 0.16, 0.5]}
        size={[2.5, 0.32, 1.1]}
        color="#a9a69d"
        scan="stone"
      />
      <Block at={[0, 1.42, 0.1]} size={[2.1, 2.2, 0.16]} color="#3a3f42" />
      {[-0.48, 0.48].map((x) => (
        <Block
          key={x}
          at={[x, 1.4, 0.17]}
          size={[0.88, 1.98, 0.06]}
          color="#76868a"
          rough={0.15}
          metal={0.3}
        />
      ))}
      <Rod
        at={[0.12, 1.35, 0.25]}
        radius={0.018}
        height={0.7}
        color="#c9cecf"
        metal={0.8}
      />
      <Block at={[0, 2.62, 0.45]} size={[2.9, 0.1, 0.9]} color={GREY} />
      <Block at={[0, 3.12, 0.14]} size={[3.1, 0.84, 0.12]} color="#e8e6df" />
      <mesh position={[0, 3.12, 0.205]}>
        <planeGeometry args={[2.9, 0.725]} />
        <meshStandardMaterial
          map={sign('Finanzamt', '#1d2326', '#e8e6df')}
          emissive="#ffffff"
          emissiveMap={sign('Finanzamt', '#1d2326', '#e8e6df')}
          emissiveIntensity={0.3}
          roughness={0.6}
        />
      </mesh>
      {/* When they are open. It is a small sign, on purpose. */}
      <mesh position={[-0.48, 1.62, 0.205]}>
        <planeGeometry args={[0.72, 0.18]} />
        <meshStandardMaterial map={sign('Do 9:00–9:20')} roughness={0.8} />
      </mesh>
      <Letterbox />
    </group>
  )
}

/** One slot until midnight, one after. Nobody has ever been before midnight. */
function Letterbox() {
  return (
    <group position={[LETTERBOX_BESIDE_DOOR_M, 0, 0.24]}>
      <Block
        at={[0, 0.95, 0]}
        size={[0.95, 1.3, 0.44]}
        color="#e0b53a"
        rough={0.45}
        metal={0.15}
        round={0.03}
      />
      {[1.4, 1.06].map((y, index) => (
        <group key={y} position={[0, y, 0.225]}>
          <Block
            at={[0, 0, 0]}
            size={[0.68, 0.07, 0.02]}
            color="#22282a"
            round={0.004}
          />
          <mesh position={[0, -0.12, 0.004]}>
            <planeGeometry args={[0.6, 0.15]} />
            <meshStandardMaterial
              map={sign(index ? 'zu spät' : 'pünktlich', '#22282a', '#e0b53a')}
              roughness={0.6}
            />
          </mesh>
        </group>
      ))}
      <Rod at={[0, 0.16, 0]} radius={0.05} height={0.32} color={GREY} />
    </group>
  )
}
