export const themes = ['奶油岛', '星夜航线', '经典工坊']
export const faces = ['橙子猫', '小白兔', '桃桃熊', '青团蛙', '月光狐', '芝麻狸']
export function Face({ i = 0, frame = 0 }: { i?: number; frame?: number }) {
  const fur = ['#ffb451', '#fff7ec', '#fc9f97', '#8cdb97', '#c6acff', '#a9c9d7'][i],
    ink = '#452d34'
  return (
    <svg viewBox="0 0 100 100" aria-label={faces[i]} className={'face frame' + frame}>
      <g stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" fill={fur}>
        {i === 1 ? (
          <path d="M24 45Q9 -8 28 4Q41 8 44 40M55 39Q60 -1 77 4Q90 12 76 46" />
        ) : i === 2 || i === 3 ? (
          <>
            <circle cx="25" cy="33" r="17" />
            <circle cx="75" cy="33" r="17" />
          </>
        ) : (
          <path d="M13 51L14 15Q15 7 37 27L62 27Q87 6 87 15L88 55" />
        )}
        <path d="M12 43Q19 25 50 25T88 43Q106 91 50 91T12 43Z" />
        <path fill="#fff7dc" stroke="none" d="M20 68Q27 49 50 62Q73 49 80 68Q81 86 50 87Q19 86 20 68" />
        {i === 0 && <path d="M42 28l2 9m7-10v10m8-9-2 8" stroke="#cf6a31" />}
        {i === 5 && (
          <path d="M19 53Q34 31 46 53Q31 71 19 53M54 53Q66 31 81 53Q67 71 54 53" fill="#587389" stroke="none" />
        )}
        {[33, 67].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="53" rx="3" ry="5" fill={ink} />
            <ellipse cx={x < 50 ? 23 : 77} cy="63" rx="6" ry="4" fill="#fb8e87" stroke="none" />
            <circle cx={x - 1} cy="51" r="1.4" fill="#fff" stroke="none" />
          </g>
        ))}
        <path d="M42 66q3 6 8 0q5 6 8 0M48 61h4l-2 2Z" fill="none" strokeWidth="3" />
        {frame === 1 && (
          <>
            <path
              d="M15 49Q5 5 51 8Q95 6 87 51L72 29L63 43L49 23L29 42L31 29Z"
              fill={i % 2 ? '#97e9ff' : '#a198ff'}
            />
            <path d="M78 10l3 10 9 2-9 3-3 10-4-10-9-3 9-2Z" fill="#ffef88" strokeWidth="2" />
          </>
        )}
      </g>
    </svg>
  )
}
export function Mark({ kind, theme }: { kind: 'flag' | 'mine'; theme: number }) {
  return (
    <svg className="mark" viewBox="0 0 48 48" aria-hidden="true">
      <g
        strokeLinejoin="round"
        strokeLinecap="round"
        stroke={theme === 1 ? '#d0fdff' : '#452e36'}
        strokeWidth="3.2"
      >
        {kind === 'flag' ? (
          <>
            <path d="M13 42L16 6M6 42h19" />
            <path
              d={
                theme === 0
                  ? 'M16 8q8 -7 14 0t12 0l-2 17q-6 7-12 0t-13 0Z'
                  : theme === 1
                    ? 'M16 6L43 16L15 30L25 17Z'
                    : 'M16 6L43 16L15 27Z'
              }
              fill={['#ff7665', '#b786ff', '#f73c31'][theme]}
            />
            {theme === 0 && (
              <path d="M20 12q5 -4 10 1t8 0" stroke="#fff6cf" strokeDasharray="2 3" strokeWidth="2" fill="none" />
            )}
          </>
        ) : theme === 1 ? (
          <path fill="#b38cff" d="M24 2L42 20L24 46L6 20ZM6 20H42M24 2L17 20L24 46L31 20Z" />
        ) : (
          <>
            <path d="M24 3v42M3 24h42M9 9l30 30M39 9L9 39" />
            <circle cx="24" cy="24" r="15" fill="#383548" />
            <path d="M16 21l5-5" stroke="white" strokeWidth="4" />
            {!theme && <path d="M23 29q2 4 5 0" fill="none" stroke="#ffa7a0" strokeWidth="2" />}
          </>
        )}
      </g>
    </svg>
  )
}
