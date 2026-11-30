const icons = {
  select: 'M5 3l13 9-6 1-3 6z', rect: 'M4 5h16v14H4z', ellipse: 'M20 12c0 4-3.6 7-8 7s-8-3-8-7 3.6-7 8-7 8 3 8 7z',
  line: 'M5 19L19 5', arrow: 'M5 19L19 5m-7 0h7v7', freehand: 'M3 17c4 1 5-11 9-11 3 0-1 11 3 11 2 0 3-4 6-4',
  text: 'M5 7V5h14v2M12 5v14m-4 0h8', hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1c-2 0-3.5-1-5-3l-4-5c-1-2 1-3 2-2z',
  plus: 'M12 5v14M5 12h14', open: 'M3 18V6h7l2 2h8v3M3 18l3-7h16l-4 7z', save: 'M5 4h12l3 3v13H4V4zM8 4v6h8V4M8 20v-6h8v6',
  undo: 'M9 7l-5 5 5 5M4 12h10c4 0 5 3 5 6', redo: 'M15 7l5 5-5 5m5-5H10c-4 0-5 3-5 6',
  copy: 'M9 9h11v11H9zM15 6V4H4v11h2', paste: 'M8 5H5v16h14V5h-3m-8-2h8v5H8z', trash: 'M5 7h14m-12 0 1 13h8l1-13m-7 0V4h4v3',
  grid: 'M4 4h16v16H4zM9 4v16m6-16v16M4 9h16M4 15h16', export: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
  eyeOff: 'M3 3l18 18M10 6a10 10 0 0 1 2 0c6 0 10 6 10 6a17 17 0 0 1-4 4M6 8c-2 2-4 4-4 4s4 6 10 6c1 0 2-.2 3-.5',
  lock: 'M5 10h14v10H5zm3 0V7a4 4 0 0 1 8 0v3m-4 5v1', unlock: 'M5 10h14v10H5zm3 0V7a4 4 0 0 1 7-3m-3 10v2',
  up: 'M12 20V4m-5 5 5-5 5 5', down: 'M12 4v16m-5-5 5 5 5-5', snap: 'M5 5v9a7 7 0 0 0 14 0V5h-4v9a3 3 0 0 1-6 0V5zm0 4h4m6 0h4',
  layers: 'M12 3l9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5', brand: 'M5 5h6v6H5zM13 13h6v6h-6zM11 8h6v5M7 11v6h6',
  page: 'M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6', more: 'M5 12h.01m7 0h.01m7 0h.01',
  share: 'M12 16V3m-4 4 4-4 4 4M6 11H4v10h16V11h-2', dock: 'M3 5h18v14H3zm12 0v14m2.5-10h1m-1 3h1m-1 3h1',
  target: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m5-4h8m-4-4v8', search: 'M15.5 15.5 21 21m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',
  sliders: 'M5 3v8m0 4v6m7-18v4m0 4v10m7-18v10m0 4v4M3 11h4v4H3zm7-4h4v4h-4zm7 6h4v4h-4z',
  swatch: 'M5 4h14v6H5zm0 6v4h7v7h3v-7a3 3 0 0 0-3-3H5', expand: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
  diamond: 'M12 3l9 9-9 9-9-9z', parallelogram: 'M8 6h13l-5 12H3z', terminator: 'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6z', swimlane: 'M3 4h18v16H3zm0 5h18',
  connector: 'M3 14h5v5H3zm13-9h5v5h-5zM8 16h4a3 3 0 0 0 3-3V9',
  pen: 'M5 18l2-5L17 3l4 4L11 17l-6 2zm2-5 4 4m3-11 4 4', nodes: 'M4 17c4 0 9-10 16-10M3 16h3v3H3zm15-10h3v3h-3z',
  path: 'M4 16c3 0 5-10 10-10 4 0 4 7 6 7', image: 'M3 4h18v16H3zM4 17l6-6 4 4 3-3 3 3',
  group: 'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m4-9h6v6H7zm6 6h4v4h-4z',
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}
