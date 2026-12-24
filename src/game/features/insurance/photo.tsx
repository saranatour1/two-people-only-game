import { useEffect, useState } from 'react'
import {
  AnimationMixer,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { AnimationClip, Object3D } from 'three'
import type { ShotId } from '../../../../convex/lib/insurance'
import type { Look } from '../../../../convex/lib/look'
import type { Mood } from '../../world/blob/faces'
import { makeFigure } from '../../world/blob/figure'
import { faceHeight, scaleOf } from '../../world/person'
import { useModel } from '../../world/real'

/** Portrait format, like on the card. */
const [WIDTH, HEIGHT] = [330, 420]
const WALL = '#e4e6e3'

type Setup = {
  mood?: Mood
  /** An animation from `moves`, and how far into it, in seconds. */
  move?: [clip: string, at: number]
  turn?: number
  /** Metres from the lens to them. */
  away?: number
  /** How much higher than their eyes the camera looks, in metres. */
  aim?: number
  /** To the side, for whoever does not know where the middle is. */
  side?: number
  roll?: number
}
const SETUPS: Record<ShotId, Setup> = {
  good: {},
  blink: { mood: 'shut', turn: 0.08 },
  laugh: { mood: 'glad', move: ['Laugh', 0.9] },
  sulk: { mood: 'sad', move: ['Sulk', 1.2], away: 1.85 },
  cheer: { mood: 'glad', move: ['Cheer', 1.1], away: 2.5, aim: 0.02 },
  close: { away: 0.66, aim: 0.02, side: 0.1 },
  top: { aim: 0.42 },
  tilt: { roll: 0.55, turn: -0.2, side: 0.06 },
  back: { turn: Math.PI - 0.15 },
  blur: { turn: 0.5, move: ['Jump', 0.35], away: 1.9 },
  flash: { mood: 'plain' },
}

let renderer: WebGLRenderer | undefined

/** Takes a photo of somebody, with a flash and without mercy. */
function snap(
  rig: Object3D,
  clips: ReadonlyArray<AnimationClip>,
  idle: AnimationClip,
  look: Look,
  shot: ShotId,
): string {
  const setup = SETUPS[shot]
  const blob = makeFigure(rig, look)
  blob.paint(look)
  blob.wear(setup.mood ?? 'plain')
  const { figure } = blob
  const mixer = new AnimationMixer(figure)
  const [name, at] = setup.move ?? ['', 0]
  mixer.clipAction(clips.find((clip) => clip.name === name) ?? idle).play()
  mixer.setTime(at)
  const { wide, tall } = scaleOf(look)
  figure.scale.set(wide, tall, wide)

  const scene = new Scene()
  scene.background = new Color(WALL)
  const person = new Group()
  person.rotation.y = setup.turn ?? 0
  person.add(figure)
  scene.add(person)
  // The gap between the doors of the wardrobe, which the Kasse has approved.
  const gap = new Mesh(
    new PlaneGeometry(0.008, 4),
    new MeshBasicMaterial({ color: '#b4b8b4' }),
  )
  gap.position.set(0.21, 1, -0.45)
  scene.add(gap, new HemisphereLight('#ffffff', '#cbbfae', 2.4))
  const light = new DirectionalLight('#fff6e8', 2)
  light.position.set(-0.6, 2, 2.5)
  scene.add(light)

  const eyes = faceHeight(look)
  const { away = 1.75, aim = -0.02, side = 0, roll = 0 } = setup
  const camera = new PerspectiveCamera(27, WIDTH / HEIGHT, 0.05, 10)
  camera.position.set(side, eyes + aim + 0.03, away)
  camera.lookAt(new Vector3(side, eyes + aim, 0))
  camera.rotateZ(roll)

  renderer ??= new WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(WIDTH, HEIGHT, false)
  renderer.outputColorSpace = SRGBColorSpace

  const paper = document.createElement('canvas')
  paper.width = WIDTH
  paper.height = HEIGHT
  const pen = paper.getContext('2d')!
  const times = shot === 'blur' ? 7 : 1
  for (let i = 0; i < times; i++) {
    camera.position.x = side + (i - (times - 1) / 2) * 0.028
    renderer.render(scene, camera)
    // Every one covers its share, so that all of them count the same.
    pen.globalAlpha = 1 / (i + 1)
    pen.drawImage(renderer.domElement, 0, 0)
  }
  pen.globalAlpha = 1
  if (shot === 'flash') {
    const glare = pen.createRadialGradient(
      WIDTH / 2,
      HEIGHT * 0.45,
      20,
      WIDTH / 2,
      HEIGHT * 0.45,
      HEIGHT * 0.75,
    )
    glare.addColorStop(0, 'rgba(255,255,255,0.86)')
    glare.addColorStop(0.5, 'rgba(255,255,255,0.8)')
    glare.addColorStop(1, 'rgba(255,255,255,0.35)')
    pen.fillStyle = glare
    pen.fillRect(0, 0, WIDTH, HEIGHT)
  }
  blob.dispose()
  gap.geometry.dispose()
  gap.material.dispose()
  return paper.toDataURL('image/jpeg', 0.9)
}

/** The picture for a card. The same person looks the same on every copy. */
const taken = new Map<string, string>()

export default function Photo({ look, shot }: { look: Look; shot: ShotId }) {
  const rig = useModel('rig')
  const { animations: clips } = useModel('moves')
  const key = `${shot} ${JSON.stringify(look)}`
  const [, setDone] = useState('')
  useEffect(() => {
    if (taken.has(key)) return
    const idle = rig.animations.find((clip) => clip.name === 'Idle')!
    taken.set(key, snap(rig.scene, clips, idle, look, shot))
    setDone(key)
    // `key` stands for the look and the shot.
  }, [key, rig, clips])
  const src = taken.get(key)
  return src ? (
    <img src={src} alt="" className="size-full object-cover" />
  ) : null
}
