// Pictures go small enough for a slow connection. Drawing them anew also leaves
// out what the camera wrote in the file, such as the place.
export const LARGEST = 270000 // characters
export const isPicture = s => typeof s === 'string' && s.length <= LARGEST && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s)
export async function picture(file) {
  const map = await createImageBitmap(file)
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')
  try {
    for (const [side, quality] of [[1600, .75], [1280, .7], [1024, .6], [800, .5], [500, .4]]) {
      const k = Math.min(1, side / Math.max(map.width, map.height))
      canvas.width = Math.max(1, Math.round(map.width * k))
      canvas.height = Math.max(1, Math.round(map.height * k))
      g.fillStyle = '#fff'
      g.fillRect(0, 0, canvas.width, canvas.height)
      g.drawImage(map, 0, 0, canvas.width, canvas.height)
      const url = canvas.toDataURL('image/jpeg', quality)
      if (isPicture(url)) return url
    }
  } finally { map.close() }
  throw Error('too large')
}
