export const TAX_OFFICE = { x: -214.7, z: 77.3, turn: Math.PI }
export const LETTERBOX_BESIDE_DOOR_M = 3.7

export const SHOEBOX = { x: -2.32, z: -4.6 }

export const QUAST = { x: -3, z: -0.45, turn: 0.75 }

export const ARRIVE = {
  x: TAX_OFFICE.x - LETTERBOX_BESIDE_DOOR_M + 0.4,
  z: TAX_OFFICE.z - 2.6,
  turn: 0,
}

export const ENVELOPE = 'tax-envelope'
