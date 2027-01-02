import { faces } from '@/lib/faces'

// The icon a member chose, or the first letter of their name
export default function Avatar({ icon, name, size = 36, className = '' }: { icon?: string; name: string; size?: number; className?: string }) {
  const face = icon ? faces[icon] : undefined
  const look = { width: size, height: size, borderRadius: size * 0.32, background: face?.back ?? '#35d46a', color: face?.ink ?? '#04260f' }
  return (
    <span aria-hidden="true" className={`grid flex-none place-items-center ${className}`} style={look}>
      {face ? <Shape shape={face.shape} size={size * 0.6} /> : <b style={{ fontSize: size * 0.48, lineHeight: 1 }}>{name.trim()[0]?.toUpperCase() ?? 'Z'}</b>}
    </span>
  )
}

// The shapes are our own fixed list in lib/faces.ts, never anything a person typed
export const Shape = ({ shape, size }: { shape: string; size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: shape }} />
)
