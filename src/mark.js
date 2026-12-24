// Clockwise in canvas coordinates. The opposite corners also define the
// diagonal seam between the two pieces of glass.
export function xPoints(width, height) {
  const x = width / 2
  const y = height / 2
  const arm = width * 0.34
  const leg = height * 0.34
  return [
    [-x, -y], [arm - x, -y], [0, -leg], [x - arm, -y], [x, -y],
    [x, leg - y], [arm, 0], [x, y - leg], [x, y],
    [x - arm, y], [0, leg], [arm - x, y], [-x, y],
    [-x, y - leg], [-arm, 0], [-x, leg - y],
  ]
}
