import { useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { findPetLook } from '../../../../convex/lib/petLooks'
import { SUPERMARKET_NAME } from '../../outdoors/places'
import { Baked } from '../../world/baked'
import { ClosedBox } from '../../world/items'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { Cone } from './cone'
import { PoliceSign } from './officer'
import {
  CONES_LEFT,
  SPECIAL_OFFERS,
  POWER_BOX,
  ROADWORKS,
  STATION,
} from './places'

/** The station, and the things in town that ask for trouble. */
export default function TownScene({
  painted,
  cones,
}: {
  /** The look of the pet on the power box, if it is there. */
  painted: string | null
  /** How many still stand around the hole. */
  cones: number
}) {
  return (
    <group>
      <Station />
      <Roadworks cones={cones} />
      <PowerBox painted={painted} />
      <Offers />
    </group>
  )
}

function Station() {
  return (
    <group position={[STATION.x, 0, STATION.z]} rotation={[0, STATION.turn, 0]}>
      <Baked>
        <Block
          at={[0, 2.95, 0.16]}
          size={[2.5, 0.62, 0.14]}
          color="#14438f"
          rough={0.4}
        />
        <PoliceSign at={[0, 2.95, 0.235]} size={[2.3, 0.575]} />
        {/* A blue lamp on an arm beside the door. */}
        <Rod
          at={[1, 2.35, 0.24]}
          radius={0.02}
          height={0.42}
          rotation={[Math.PI / 2, 0, 0]}
          color="#26292a"
          metal={0.6}
        />
        <Rod
          at={[1, 2.22, 0.42]}
          radius={0.1}
          height={0.24}
          color="#2f6bff"
          glow={1.4}
        />
        <Rod at={[1, 2.36, 0.42]} radius={0.13} height={0.03} color="#26292a" />
        <mesh position={[-1, 1.62, 0.13]}>
          <planeGeometry args={[0.72, 0.18]} />
          <meshStandardMaterial map={sign('Bitte klingeln')} />
        </mesh>
      </Baked>
    </group>
  )
}

function Roadworks({ cones }: { cones: number }) {
  return (
    <group position={[ROADWORKS.x, 0, ROADWORKS.z]}>
      <Baked>
        <Block
          at={[0, 0.02, 0]}
          size={[1.7, 0.03, 0.9]}
          color="#3a3026"
          rough={1}
          round={0.01}
        />
        <Block
          at={[0.35, 0.12, -0.05]}
          size={[0.7, 0.26, 0.6]}
          color="#5a4a38"
          rough={1}
          round={0.12}
        />
        {/* A red and white barrier behind it. */}
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * 0.95, 0.5, -0.55]}
            size={[0.06, 1, 0.3]}
            color="#8f9493"
            metal={0.4}
          />
        ))}
        {Array.from({ length: 9 }, (_, index) => (
          <Block
            key={index}
            at={[-0.96 + index * 0.24, 0.88, -0.55]}
            size={[0.24, 0.24, 0.04]}
            color={index % 2 ? '#efece4' : '#c0231d'}
            round={0.002}
          />
        ))}
      </Baked>
      {CONES_LEFT.slice(0, cones).map(({ x, z }) => (
        <group key={x} position={[x, 0, z]}>
          <Cone />
        </group>
      ))}
    </group>
  )
}

function PowerBox({ painted }: { painted: string | null }) {
  return (
    <group
      position={[POWER_BOX.x, 0, POWER_BOX.z]}
      rotation={[0, POWER_BOX.turn, 0]}
    >
      <Block at={[0, 0.06, 0]} size={[1.16, 0.12, 0.42]} color="#77787a" />
      <Block
        at={[0, 0.72, 0]}
        size={[1.1, 1.22, 0.38]}
        color="#a3aaa4"
        rough={0.6}
        round={0.012}
      />
      <Block
        at={[0, 1.36, 0]}
        size={[1.18, 0.07, 0.46]}
        color="#8f9691"
        round={0.012}
      />
      <Block
        at={[0, 0.72, 0.191]}
        size={[0.008, 1.14, 0.006]}
        color="#5f6562"
        round={0.001}
      />
      {painted && <Painting look={painted} />}
    </group>
  )
}

function Painting({ look }: { look: string }) {
  const { species } = findPetLook(look)
  const picture = useMemo(() => paintPet(species === 'dog'), [species])
  return (
    <mesh position={[0, 0.74, 0.198]}>
      <planeGeometry args={[1.02, 1.02]} />
      <meshStandardMaterial map={picture} transparent roughness={0.6} />
    </mesh>
  )
}

/** Sprayed in a hurry: a round face, ears, whiskers and an opinion. */
function paintPet(dog: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const pen = canvas.getContext('2d')!
  pen.lineCap = pen.lineJoin = 'round'
  const stroke = (color: string, width: number, path: () => void) => {
    pen.beginPath()
    path()
    pen.strokeStyle = color
    pen.lineWidth = width
    pen.shadowColor = color
    pen.shadowBlur = 14
    pen.stroke()
  }
  const outline = () => {
    if (dog) {
      pen.ellipse(256, 280, 130, 140, 0, 0, Math.PI * 2)
      pen.moveTo(150, 190)
      pen.quadraticCurveTo(40, 170, 80, 340)
      pen.quadraticCurveTo(120, 350, 140, 250)
      pen.moveTo(362, 190)
      pen.quadraticCurveTo(472, 170, 432, 340)
      pen.quadraticCurveTo(392, 350, 372, 250)
      return
    }
    pen.moveTo(140, 200)
    pen.lineTo(130, 70)
    pen.lineTo(220, 145)
    pen.quadraticCurveTo(256, 135, 292, 145)
    pen.lineTo(382, 70)
    pen.lineTo(372, 200)
    pen.quadraticCurveTo(430, 330, 330, 400)
    pen.quadraticCurveTo(256, 440, 182, 400)
    pen.quadraticCurveTo(82, 330, 140, 200)
  }
  pen.beginPath()
  outline()
  pen.fillStyle = '#f08a24'
  pen.fill()
  stroke('#1d1a22', 16, outline)
  for (const side of [-1, 1]) {
    stroke('#1d1a22', 14, () => {
      pen.moveTo(256 + side * 85, 240)
      pen.lineTo(256 + side * 35, 252)
    })
    pen.beginPath()
    pen.arc(256 + side * 60, 272, 15, 0, Math.PI * 2)
    pen.fillStyle = '#1d1a22'
    pen.fill()
    if (!dog)
      for (const tilt of [-12, 12])
        stroke('#1d1a22', 7, () => {
          pen.moveTo(256 + side * 70, 325 + tilt * 0.4)
          pen.lineTo(256 + side * 185, 320 + tilt * 2)
        })
  }
  stroke('#1d1a22', 14, () => pen.arc(256, 318, dog ? 22 : 10, 0, Math.PI * 2))
  stroke('#1d1a22', 10, () => {
    pen.moveTo(215, 372)
    pen.quadraticCurveTo(256, 345, 297, 372)
  })
  // What ran down before it was dry.
  stroke('#f08a24', 9, () => {
    pen.moveTo(195, 405)
    pen.lineTo(195, 470)
    pen.moveTo(310, 410)
    pen.lineTo(310, 450)
  })
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** A table of special offers that nobody watches. */
function Offers() {
  return (
    <group
      position={[SPECIAL_OFFERS.x, 0, SPECIAL_OFFERS.z]}
      rotation={[0, SPECIAL_OFFERS.turn, 0]}
    >
      <Baked>
        <Block
          at={[0, 0.4, 0]}
          size={[1.6, 0.8, 0.7]}
          color="#a77f52"
          rough={0.8}
        />
        {[-0.52, 0, 0.52].map((x, index) => (
          <group key={x} position={[x, 0.8, 0]} rotation={[0, index * 0.4, 0]}>
            <ClosedBox size={0.36} />
          </group>
        ))}
        {Array.from({ length: 6 }, (_, index) => (
          <Rod
            key={index}
            at={[-0.62 + index * 0.25, 0.86, 0.27]}
            radius={0.045}
            height={0.11}
            color={['#2f6f96', '#c0231d', '#d9b23a'][index % 3]}
            metal={0.3}
            rough={0.35}
          />
        ))}
        <mesh position={[0, 0.45, 0.352]}>
          <planeGeometry args={[1.3, 0.325]} />
          <meshStandardMaterial
            map={sign(`${SUPERMARKET_NAME} Angebot`, '#ffffff', '#cc1820')}
          />
        </mesh>
      </Baked>
    </group>
  )
}
