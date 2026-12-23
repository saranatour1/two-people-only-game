import { surname } from '../surname'
import type { Landing } from '../types'
import { ClosedBox } from './items'
import { MAILBOX, doorX } from './levels'
import { Block, Floor, Rod } from './parts'
import { sign } from './textures'

const FLATS = [0, 1, 2, 3]

export function Stairwell({
  landing,
  petName,
  post,
}: {
  landing: Landing
  petName: string
  /** Whether something is in your mailbox. */
  post: boolean
}) {
  return (
    <group>
      <Floor
        at={[-0.41, 0, -0.01]}
        size={[9.02, 4.42]}
        scan="stone"
        color="#c4beb2"
      />
      <Floor at={[5, 0, 1.15]} size={[1.8, 2.1]} scan="stone" color="#c4beb2" />
      <Block at={[-0.4, -0.215, 0]} size={[9, 0.24, 4.4]} color="#8d897f" />
      <Block at={[5, -0.215, 1.15]} size={[1.8, 0.24, 2.1]} color="#8d897f" />
      {/* The walls go on down along the stairs. */}
      <Block
        at={[4.99, -0.8, -2.28]}
        size={[1.82, 1.62, 0.16]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[4.06, -0.95, -1.05]}
        size={[0.08, 1.24, 2.3]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />

      {/* Washable green to shoulder height, white above. */}
      <Block
        at={[0.4, 0.65, -2.28]}
        size={[11, 1.3, 0.16]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[0.4, 2, -2.28]}
        size={[11, 1.4, 0.16]}
        color="#f1ebdf"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-4.98, 0.65, 0]}
        size={[0.16, 1.3, 4.56]}
        color="#b9c4a6"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[-4.98, 2, 0]}
        size={[0.16, 1.4, 4.56]}
        color="#f1ebdf"
        scan="plaster"
        round={0.004}
      />
      <Block
        at={[0.4, 1.31, -2.19]}
        size={[11, 0.03, 0.02]}
        color="#4d6259"
        round={0.004}
      />
      <Block
        at={[-4.89, 1.31, 0]}
        size={[0.02, 0.03, 4.56]}
        color="#4d6259"
        round={0.004}
      />

      {FLATS.map((flat) => {
        const home = landing.flats.find((one) => one.flat === flat)
        const mine = flat === landing.myFlat
        return (
          <Door
            key={flat}
            x={doorX(flat)}
            plate={
              !home ? null : mine ? petName : surname(landing.building, flat)
            }
            mine={mine}
            lit={home?.lit ?? false}
            box={home?.boxOnMat ?? false}
            post={mine && post}
          />
        )
      })}

      {/* Stairs down to the street. */}
      {Array.from({ length: 8 }, (_, index) => (
        <Block
          key={index}
          at={[5, -0.09 - index * 0.17, 0 - index * 0.28]}
          size={[1.7, 0.17, 0.3]}
          color="#c4beb2"
          scan="stone"
          round={0.012}
        />
      ))}
      <Rod
        at={[4.12, 0.95, -1.1]}
        radius={0.03}
        height={2.3}
        rotation={[Math.PI / 2, 0, 0]}
        color="#d8b88c"
        scan="oak"
      />
      {Array.from({ length: 15 }, (_, index) => (
        <Rod
          key={index}
          at={[4.12, 0.47, 0 - index * 0.155]}
          radius={0.009}
          height={0.94}
          color="#26292a"
          sides={8}
        />
      ))}
      <mesh position={[5, 2.05, -2.18]}>
        <planeGeometry args={[0.9, 0.225]} />
        <meshStandardMaterial map={sign('Ausgang', '#ffffff', '#3d7a52')} />
      </mesh>
      <mesh position={[-4.88, 1.75, 0.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.8, 0.2]} />
        <meshStandardMaterial map={sign('Bitte leise')} />
      </mesh>
      <Rod
        at={[0.2, 2.45, -1.6]}
        radius={0.2}
        top={0.24}
        height={0.1}
        color="#fff3dc"
        glow={0.7}
      />
      <pointLight
        position={[0.2, 2.2, -0.6]}
        color="#ffd9a0"
        intensity={9}
        distance={9}
      />
      {/* A bicycle would not survive the rules, but an umbrella does. */}
      <Rod
        at={[-4.6, 0.28, -1.9]}
        radius={0.13}
        height={0.55}
        color="#4d6259"
        metal={0.3}
      />
      <Rod
        at={[-4.58, 0.6, -1.88]}
        radius={0.03}
        height={0.7}
        color="#7a3b2e"
      />
    </group>
  )
}

function Door({
  x,
  plate,
  mine,
  lit,
  box,
  post,
}: {
  x: number
  plate: string | null
  mine: boolean
  lit: boolean
  box: boolean
  post: boolean
}) {
  return (
    <group position={[x, 0, -2.18]}>
      <Block
        at={[0, 1.02, 0]}
        size={[0.92, 2.04, 0.06]}
        color={mine ? '#1b6268' : plate ? '#efede6' : '#c9c6bd'}
        rough={0.45}
        round={0.008}
      />
      {[-0.5, 0.5].map((edge) => (
        <Block
          key={edge}
          at={[edge, 1.05, 0.02]}
          size={[0.09, 2.12, 0.12]}
          color="#f1efe8"
          rough={0.45}
        />
      ))}
      <Block
        at={[0, 2.12, 0.02]}
        size={[1.09, 0.09, 0.12]}
        color="#f1efe8"
        rough={0.45}
      />
      <Rod
        at={[0.36, 1.05, 0.05]}
        radius={0.03}
        height={0.05}
        rotation={[Math.PI / 2, 0, 0]}
        color="#b9bdbd"
        metal={0.8}
        rough={0.3}
      />
      <Rod
        at={[0, 1.5, 0.035]}
        radius={0.014}
        height={0.02}
        rotation={[Math.PI / 2, 0, 0]}
        color="#333333"
      />
      {/* Light under the door: someone is in. */}
      <mesh position={[0, 0.012, 0.18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.86, 0.26]} />
        <meshBasicMaterial
          color="#ffd48a"
          transparent
          opacity={lit ? 0.85 : 0}
          toneMapped={false}
        />
      </mesh>
      <group position={[0.76, 1.4, 0]}>
        <Block
          at={[0, 0, 0]}
          size={[0.1, 0.16, 0.03]}
          color="#b9bdbd"
          metal={0.7}
          rough={0.35}
        />
        <Rod
          at={[0, -0.02, 0.02]}
          radius={0.022}
          height={0.02}
          rotation={[Math.PI / 2, 0, 0]}
          color="#f4f1ea"
        />
      </group>
      <Mailbox color={mine ? '#1b6268' : '#c9c6bd'} post={post} />
      {plate && (
        <mesh position={[0, 1.72, 0.034]}>
          <planeGeometry args={[0.8, 0.2]} />
          <meshStandardMaterial map={sign(plate)} />
        </mesh>
      )}
      <Block
        at={[0, 0.012, 0.62]}
        size={[0.78, 0.02, 0.46]}
        color={plate ? '#8a6b48' : '#9b978e'}
        scan="teddy"
        round={0.006}
      />
      {box && (
        <group position={[0, 0.02, 0.62]} rotation={[0, 0.3, 0]}>
          <ClosedBox size={0.38} />
        </group>
      )}
    </group>
  )
}

function Mailbox({ color, post }: { color: string; post: boolean }) {
  return (
    <group position={[MAILBOX, 1.05, 0]}>
      <Block
        at={[0, 0, 0.05]}
        size={[0.36, 0.28, 0.12]}
        color={color}
        metal={0.25}
        rough={0.4}
        round={0.015}
      />
      <Block
        at={[0, 0.08, 0.112]}
        size={[0.27, 0.035, 0.012]}
        color="#1d2021"
        round={0.004}
      />
      <Rod
        at={[0.1, -0.07, 0.112]}
        radius={0.014}
        height={0.012}
        rotation={[Math.PI / 2, 0, 0]}
        color="#d8dada"
        metal={0.8}
      />
      {/* Halfway in, so that it can be seen from the stairs. */}
      {post && (
        <group position={[0.01, 0.12, 0.16]} rotation={[-0.5, 0, 0.06]}>
          <Block
            at={[0, 0.03, 0]}
            size={[0.25, 0.19, 0.01]}
            color="#fbf8ef"
            round={0.003}
          />
          <Block
            at={[0.085, 0.09, 0.007]}
            size={[0.045, 0.05, 0.004]}
            color="#9a5fb0"
            round={0.001}
          />
        </group>
      )}
    </group>
  )
}
