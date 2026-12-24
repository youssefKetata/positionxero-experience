import { ExtrudeGeometry, Group, Mesh, ShaderMaterial, Shape, Vector2 } from 'three'
import { xPoints } from '../mark.js'
import fragmentShader from './glass.frag?raw'

const width = 0.4333
const height = 0.3764
const bevel = width * 0.019

function extrude(points) {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, -y)))
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.106 - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: 3,
  })
  geometry.translate(0, 0, bevel - 0.053)
  // Project both halves into the same continuous frost field.
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, position.getX(i) / width + 0.5, position.getY(i) / height + 0.5)
  }
  return geometry
}

export function glassMark(uniforms) {
  const points = xPoints(width, height)
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 eye, face;
      varying vec2 coords;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        eye = -view.xyz;
        face = normalMatrix * normal;
        coords = uv;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader,
  })
  const mark = new Group()
  mark.add(new Mesh(extrude(points.slice(0, 9)), material))
  mark.add(new Mesh(extrude([...points.slice(8), points[0]]), material))
  mark.scale.setScalar(12)
  mark.position.y = -0.15
  return mark
}
