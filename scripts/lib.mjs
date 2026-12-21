/**
 * @param {Record<string, any>} obj
 */
export function sortProperties(obj) {
  const entries = Object.entries(obj)
  entries.sort(([a], [b]) => {
    if (a < b) return -1
    if (a > b) return 1
    return 0
  })
  return Object.fromEntries(entries)
}
