// mitte matt, am rand wird die seite dahinter gestaucht. alles in px
export function GlassLens() {
  return <svg className="glass-lens-defs" width="0" height="0" aria-hidden="true">
    <filter id="luft-glass-lens" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feFlood floodColor="#fff" result="pane" />
      <feGaussianBlur in="pane" stdDeviation="10" result="depth" />
      <feOffset in="depth" dx="7" result="left" />
      <feOffset in="depth" dx="-7" result="right" />
      <feOffset in="depth" dy="7" result="top" />
      <feOffset in="depth" dy="-7" result="bottom" />
      <feComposite in="right" in2="left" operator="arithmetic" k2="1" k3="-1" k4=".5" />
      <feColorMatrix values="0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1" result="slopeX" />
      <feComposite in="bottom" in2="top" operator="arithmetic" k2="1" k3="-1" k4=".5" />
      <feColorMatrix values="0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 1" result="slopeY" />
      <feComposite in="slopeX" in2="slopeY" operator="arithmetic" k2="1" k3="1" result="slope" />
      <feGaussianBlur in="SourceGraphic" stdDeviation=".9" result="clear" />
      <feDisplacementMap in="clear" in2="slope" scale="24" xChannelSelector="R" yChannelSelector="G" result="bent" />
      <feGaussianBlur in="SourceGraphic" stdDeviation="16" result="frost" />
      <feColorMatrix in="depth" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 8.33 -6.67" result="middle" />
      <feComposite in="frost" in2="middle" operator="in" result="core" />
      <feComposite in="bent" in2="middle" operator="out" result="rim" />
      <feComposite in="core" in2="rim" operator="arithmetic" k2="1" k3="1" />
    </filter>
  </svg>;
}
