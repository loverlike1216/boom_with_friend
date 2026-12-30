import { Face, Mark } from './art'
export function Hero({ theme }: { theme: number }) {
  return (
    <div className="hero">
      <svg className="scenery" viewBox="0 0 500 355" aria-hidden="true">
        <defs>
          <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="2" fill="#fff" opacity=".38" />
          </pattern>
        </defs>
        <ellipse cx="245" cy="184" rx="192" ry="145" fill="var(--gold)" transform="rotate(-11 245 184)" />
        <ellipse cx="245" cy="184" rx="192" ry="145" fill="url(#dots)" transform="rotate(-11 245 184)" />
        <g stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round">
          {theme === 1 ? (
            <g fill="none" stroke="#b7b1ff">
              <ellipse cx="250" cy="170" rx="240" ry="79" transform="rotate(-22 250 170)" />
              <ellipse cx="250" cy="170" rx="246" ry="100" transform="rotate(31 250 170)" />
            </g>
          ) : (
            <path
              fill="var(--paper)"
              d="M60 223q-45-50 9-53q13-36 45-9l117 85 135-68q23-53 52-15q52-5 27 45l-62 57H103Z"
            />
          )}
          <path fill="#fff7d6" d="M58 69l9 19 21 2-16 15 5 20-19-10-19 10 5-20-16-15 21-2Z" />
          <path fill="var(--accent)" d="M437 42l9 24 23 9-23 7-9 25-8-25-23-7 23-9Z" />
          <path fill="#ff9271" d="M138 39l-5-20m-12 29-19-12m268 99 14-18m-4 31 19-6" strokeLinecap="round" />
        </g>
      </svg>
      <div className="mascot">
        <Face i={theme === 1 ? 4 : 0} frame={theme} />
      </div>
      <div className="heroMine">
        <Mark theme={theme} kind="mine" />
      </div>
      <div className="heroFlag">
        <Mark theme={theme} kind="flag" />
      </div>
      <h1 data-title="爆弹小队" aria-label="爆弹小队">
        爆弹<span>小队</span>
      </h1>
      <strong>BOOM WITH FRIEND</strong>
      <div className="tagline">2～8 人联机 · 无限雷区 · 轮流开格</div>
    </div>
  )
}
