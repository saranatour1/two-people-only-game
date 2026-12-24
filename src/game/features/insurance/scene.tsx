import { CAMERA, PHOTO_MARK } from '../../../../convex/lib/insurance'
import { Block, Rod } from '../../world/parts'

const TAPE = '#e8c53a'

/** A cross of tape in front of the wardrobe, and a phone on three legs. */
export default function PhotoCorner() {
  return (
    <>
      <group position={[PHOTO_MARK.x, 0.012, PHOTO_MARK.z]}>
        {[0.785, -0.785].map((turn) => (
          <Block
            key={turn}
            at={[0, 0, 0]}
            size={[0.42, 0.006, 0.06]}
            turn={turn}
            color={TAPE}
            round={0.001}
          />
        ))}
      </group>
      <group position={[CAMERA.x, 0, CAMERA.z]}>
        {[0, 2.094, 4.189].map((turn) => (
          <group key={turn} rotation={[0, turn, 0]}>
            <Rod
              at={[0, 0.4, 0.12]}
              radius={0.012}
              height={0.82}
              rotation={[-0.28, 0, 0]}
              color="#26292a"
              metal={0.4}
              sides={10}
            />
          </group>
        ))}
        <Rod at={[0, 0.8, 0]} radius={0.025} height={0.08} color="#26292a" />
        <Block
          at={[0, 0.94, 0]}
          size={[0.02, 0.22, 0.12]}
          color="#1c1e20"
          rough={0.3}
        />
        {/* The lens looks at the wardrobe. */}
        <Rod
          at={[-0.013, 1, 0.03]}
          radius={0.016}
          height={0.008}
          rotation={[0, 0, Math.PI / 2]}
          color="#7fa9c9"
          rough={0.1}
          metal={0.5}
        />
        <mesh position={[0.0115, 0.94, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.1, 0.195]} />
          <meshBasicMaterial color="#b9d4dc" toneMapped={false} />
        </mesh>
      </group>
    </>
  )
}
