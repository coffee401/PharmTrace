// Inline linework keeps the phospholipid diagram sharp at different screen densities.
const paths = {
  search: "M21 21l-5-5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  star: "M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z",
  arrow: "M6 18 18 6M6 6h12v12",
  chevron: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  filter: "M3 6h5m4 0h9M3 18h10m4 0h4M3 12h12m4 0h2M8 4v4m9 2v4m-3 2v4",
  sort: "M3 6h12M3 11h8M3 16h4m11-6v11m-4-4 4 4 4-4",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
  refresh: "M20 5v5h-5M4 19v-5h5M5 9a8 8 0 0 1 15 1M4 14a8 8 0 0 0 15 1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  check: "m4 12 5 5 11-11",
  read: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0m-15 0 3 3 7-7",
  open: "M6 10h12v11H6zM9 10V6a4 4 0 0 1 8 0m-5 9v2",
  book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01",
  quote: "M10 5c-5 1-7 5-7 10v3h7v-7H6q.5-2 4-3zM21 5c-5 1-7 5-7 10v3h7v-7h-4q.5-2 4-3z",
  copy: "M8 8h12v13H8zM4 16V3h12",
  pencil: "m4 16 13-13 4 4-13 13-5 1zM14 6l4 4",
  bell: "M18 9a6 6 0 1 0-12 0q0 6-3 8h18q-3-2-3-8M10 20q2 3 4 0M12 2v1",
  trash: "M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  list: "M3 5h2m3 0h13M3 12h2m3 0h13M3 19h2m3 0h13",
  expanded: "M3 4h18M3 9h13M3 15h18M3 20h13",
  next: "m9 5 7 7-7 7",
  prev: "m15 5-7 7 7 7",
};
export function Icon({ name, size = 17, fill = false }: { name: keyof typeof paths; size?: number; fill?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={fill ? "currentColor" : "none"}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function ring(radius: number, count: number, inward: boolean) {
  const tail = inward ? 1 : -1;
  return Array.from({ length: count }, (_, i) => (
    <g key={i} transform={`rotate(${(i * 360) / count}) translate(0 ${-radius})`}>
      <circle r={inward ? 2.4 : 2.1} fill={i % 6 === 1 ? "#fbfffc" : "#c1dbd2"} />
      <path
        transform={`scale(1 ${tail})`}
        d="M-1 2l.4 3-1 2 .7 2-.7 2 .6 2m2-11 .4 3-1 2 .7 2-.7 2 .6 2"
        strokeWidth=".8"
      />
    </g>
  ));
}
export function Vesicle() {
  return (
    <svg className="pt-art" viewBox="0 0 450 180" fill="none" stroke="#39786f" aria-hidden="true">
      <defs>
        <radialGradient id="lipid-core" cx=".34" cy=".32" r=".68">
          <stop stopColor="#fff" stopOpacity=".1" />
          <stop offset="1" stopColor="#accebf" stopOpacity=".7" />
        </radialGradient>
        <pattern id="grid-pt" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle stroke="none" fill="#69958c" cx="1" cy="1" r=".72" />
        </pattern>
      </defs>
      <path fill="url(#grid-pt)" opacity=".34" stroke="none" d="M38 40h350v110H38z" />
      <g strokeWidth=".8" opacity=".55">
        <ellipse cx="242" cy="89" rx="189" ry="43" transform="rotate(-13 242 89)" strokeDasharray="3 4" />
        <path d="M93 107 127 76l23 4 23-21m150 36 29-17 25 10 26-24M102 133l60-16m149 15 25 8 23-10" />
        <path d="m82 35 16-9 16 9v19l-16 9-16-9zM86 37v14m12 7 12-7M99 31l11 6m4 17 18 10 17-9m-67-1-17 10-16-10m301 51 15-8 15 9v17l-15 9-15-9zM380 106l16-8 15 9v17l-16 9-15-10m30-16 18-10m-61 31 9-6m-21-15v14" />
        <path d="M171 67 145 19H96M302 118l25 39h70" />
      </g>
      {[
        [96, 19],
        [49, 54],
        [127, 76],
        [352, 78],
        [428, 97],
        [397, 157],
        [103, 133],
        [403, 64],
        [148, 55],
        [77, 144],
        [349, 105],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 3.5 : 2.4} fill={i % 3 === 0 ? "#6e9d90" : "#fff"} />
      ))}
      <g transform="translate(241 90)">
        <circle r="84" strokeDasharray="1 4" opacity=".65" />
        <circle r="73" fill="#f5faf6" />
        <circle r="44" fill="url(#lipid-core)" />
        {ring(74, 76, true)}
        {ring(46, 53, false)}
        <g opacity=".9">
          <path d="M-28-14-12-5-12 12 3 20 18 11 18-6 3-15-12-5M3-15v-15M18 11l12 7M3 20v11M-9-3v13m12 6 12-7m0-13L3-11" />
          {[
            [3, -30],
            [-28, -14],
            [18, 11],
            [30, 18],
            [3, 31],
            [-12, -5],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={i % 2 ? 3 : 4} fill={i % 2 ? "#fff" : "#4f887d"} />
          ))}
        </g>
      </g>
    </svg>
  );
}
