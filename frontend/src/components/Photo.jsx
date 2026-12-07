/** A photograph filling its frame; the browser picks 1280 or 1920 px */
export default function Photo({ photo, sizes = '100vw', decorative = false, eager = false, ...props }) {
  return <img src={photo.src} srcSet={photo.srcSet} sizes={sizes} alt={decorative ? '' : photo.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" {...props} />
}
