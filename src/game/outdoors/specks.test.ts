import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BoxGeometry, Group, Mesh, Scene, Vector3 } from 'three'
import { hideSpecks } from './specks.ts'

/** On a screen 1,000 pixels tall. */
const DETAIL = 1_000

test('leaves out what is smaller than a pixel or so, until you come closer', () => {
  const scene = new Scene()
  const cup = new Mesh(new BoxGeometry(0.1, 0.1, 0.1))
  const house = new Mesh(new BoxGeometry(10, 10, 10))
  const street = new Group().add(cup, house)
  street.position.z = -500
  scene.add(street)
  scene.updateMatrixWorld()
  const isSeen = (mesh: Mesh) => mesh.layers.test(scene.layers)

  hideSpecks(scene, new Vector3(), DETAIL)
  assert.deepEqual([cup, house].map(isSeen), [false, true])
  hideSpecks(scene, new Vector3(0, 0, -450), DETAIL)
  assert.deepEqual([cup, house].map(isSeen), [true, true])
  assert.equal(cup.visible, true)
})
