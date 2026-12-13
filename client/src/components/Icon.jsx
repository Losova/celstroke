const paths = {
  play: 'M7 4 20 12 7 20Z',
  pause: 'M8 5v14M16 5v14',
  prev: 'M5 5v14 M19 5 9 12l10 7Z',
  next: 'M19 5v14 M5 5l10 7-10 7Z',
  pen: 'M4 20l4-1 13-13-3-3L5 16zM14 7l3 3',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  arrow: 'M4 20 20 4M7 4h13v13',
  none: 'M5 3l14 10-7 1-4 7Z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload: 'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
  plus: 'M12 4v16M4 12h16',
  send: 'M12 20V4M5 11l7-7 7 7',
  reset: 'M4 5v6h6M4 11a8 8 0 1 1 1 6',
  link: 'M9 15l6-6M10 7l2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2',
  expand: 'M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6',
  sound: 'M4 9h4l5-4v14l-5-4H4ZM17 8q4 4 0 8',
  mute: 'M4 9h4l5-4v14l-5-4H4ZM17 10l5 5m0-5-5 5',
  note: 'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M19 5 5 19',
  undo: 'M9 5 3 11l6 6M4 11h10q7 0 7 8',
  film: 'M3 4h18v16H3ZM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4'
};
export default function Icon({ name, size = 17 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'play' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 4 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
