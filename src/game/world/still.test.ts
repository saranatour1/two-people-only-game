import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoxGeometry, Group, Mesh, Scene } from 'three'
import { sorter } from './still.ts'

const thing = () => {
  const mesh = new Mesh(new BoxGeometry())
  mesh.castShadow = true
  return mesh
}

test('what moves counts as moving until it has stood still for a while', () => {
  const [table, door] = [thing(), thing()]
  const scene = new Scene().add(table, door)
  const sort = sorter()
  const look = (now: number) => {
    scene.updateMatrixWorld()
    return sort(scene, now)
  }
  assert.deepEqual(look(0).still, [table, door])
  assert.equal(look(0.1).changed, false)

  door.rotation.y = 1
  const opened = look(0.2)
  assert.deepEqual([opened.moving, opened.still], [[door], [table]])
  assert.equal(opened.changed, true)
  door.rotation.y = 2
  assert.equal(look(0.3).changed, false)

  const shut = look(2)
  assert.deepEqual(shut.still, [table, door])
  assert.equal(shut.changed, true)
})

test('somebody and what they carry always counts as moving', () => {
  const parcel = thing()
  const person = new Group().add(parcel)
  person.userData = { walks: true }
  const scene = new Scene().add(person)
  assert.deepEqual(sorter()(scene, 0).moving, [parcel])
})

test('a new thing, a hidden one and other corners are noticed', () => {
  const [table, chair] = [thing(), thing()]
  const scene = new Scene().add(table)
  const sort = sorter()
  sort(scene, 0)
  scene.add(chair)
  assert.equal(sort(scene, 0.1).changed, true)
  chair.visible = false
  assert.equal(sort(scene, 0.2).changed, true)
  assert.equal(sort(scene, 0.3).changed, false)
  table.geometry.attributes.position.needsUpdate = true
  assert.deepEqual(sort(scene, 0.4).moving, [table])
})
