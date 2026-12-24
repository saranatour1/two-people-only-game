import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoxGeometry, Mesh, PerspectiveCamera, Scene } from 'three'
import { BREATHING_ROOM_S, MOVING_S, paceOf } from './pace.ts'
import { speedometer } from './speed.ts'

function room() {
  const table = new Mesh(new BoxGeometry())
  table.geometry.computeBoundingSphere()
  const scene = new Scene().add(table)
  const camera = new PerspectiveCamera()
  camera.position.z = 8
  const speedOf = speedometer()
  const look = () => {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    return speedOf(scene, camera, 0.1)
  }
  look()
  return { table, camera, look }
}

test('a room where nothing moves gets a few pictures a second', () => {
  const { look } = room()
  assert.equal(look(), 0)
  assert.equal(paceOf(0), BREATHING_ROOM_S)
})

test('breathing is slow, and a step is not', () => {
  const { table, look } = room()
  table.position.x = 0.002
  assert.ok(paceOf(look()) === BREATHING_ROOM_S)
  table.position.x = 0.15
  assert.ok(paceOf(look()) === MOVING_S)
  assert.equal(look(), 0)
})

test('turning, changing shape and looking elsewhere count too', () => {
  const { table, camera, look } = room()
  table.rotation.y = 0.2
  assert.ok(look() > 1)
  table.geometry.attributes.position.needsUpdate = true
  assert.ok(look() > 0.1)
  camera.rotation.y = 0.05
  assert.ok(look() > 1)
})

test('what is far away or hidden counts less', () => {
  const { table, camera, look } = room()
  camera.position.z = 800
  look()
  table.position.x = 0.1
  assert.ok(look() < 0.02)
  table.visible = false
  table.position.x = 90
  assert.equal(look(), 0)
})
