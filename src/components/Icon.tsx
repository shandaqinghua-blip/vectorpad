const icons = {
  select: 'M5 3l13 9-6 1-3 6z', rect: 'M4 5h16v14H4z', ellipse: 'M20 12c0 4-3.6 7-8 7s-8-3-8-7 3.6-7 8-7 8 3 8 7z',
  line: 'M5 19L19 5', arrow: 'M5 19L19 5m-7 0h7v7', freehand: 'M3 17c4 1 5-11 9-11 3 0-1 11 3 11 2 0 3-4 6-4',
  text: 'M5 7V5h14v2M12 5v14m-4 0h8', hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1c-2 0-3.5-1-5-3l-4-5c-1-2 1-3 2-2z',
  plus: 'M12 5v14M5 12h14', open: 'M3 18V6h7l2 2h8v3M3 18l3-7h16l-4 7z', save: 'M5 4h12l3 3v13H4V4zM8 4v6h8V4M8 20v-6h8v6',
  undo: 'M9 7l-5 5 5 5M4 12h10c4 0 5 3 5 6', redo: 'M15 7l5 5-5 5m5-5H10c-4 0-5 3-5 6',
  copy: 'M9 9h11v11H9zM15 6V4H4v11h2', paste: 'M8 5H5v16h14V5h-3m-8-2h8v5H8z', trash: 'M5 7h14m-12 0 1 13h8l1-13m-7 0V4h4v3',
  grid: 'M4 4h16v16H4zM9 4v16m6-16v16M4 9h16M4 15h16', export: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
  layers: 'M12 3l9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5', brand: 'M5 5h6v6H5zM13 13h6v6h-6zM11 8h6v5M7 11v6h6',
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>;
}
