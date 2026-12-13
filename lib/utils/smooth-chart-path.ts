// Cubic interpolation with horizontal tangents at peaks and valleys.
// Keeping each control point inside its segment avoids overshooting the data.
export function smoothChartPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`

  const slopes = points.slice(1).map((point, index) =>
    (point.y - points[index].y) / (point.x - points[index].x))
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0]
    if (index === points.length - 1) return slopes[slopes.length - 1]
    const before = slopes[index - 1]
    const after = slopes[index]
    return before * after <= 0 ? 0 : Math.sign(before) * Math.min(Math.abs(before), Math.abs(after))
  })

  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index]
    const third = (point.x - previous.x) / 3
    return `${path} C ${previous.x + third} ${previous.y + tangents[index] * third} ${point.x - third} ${point.y - tangents[index + 1] * third} ${point.x} ${point.y}`
  }, `M ${points[0].x} ${points[0].y}`)
}
