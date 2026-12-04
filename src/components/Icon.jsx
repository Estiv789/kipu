import React from 'react'
const paths = {
  logo: <><path d="M7 4v16M7 12l11-8M7 12l11 8" strokeWidth="2.6"/><circle cx="7" cy="12" r="1.3" fill="#FBBF24" stroke="none"/></>,
  camera: <><rect x="3" y="6" width="18" height="15" rx="3"/><path d="m8 6 2-3h4l2 3"/><circle cx="12" cy="13" r="4"/></>,
  chart: <path d="M4 3v17h17M8 15v-4m5 4V6m5 9V9"/>,
  share: <><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 10 6-3M9 14l6 3"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  moon: <path d="M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15Z"/>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></>,
  plus: <path d="M12 5v14M5 12h14"/>, back: <path d="m15 18-6-6 6-6"/>, chevron: <path d="m9 18 6-6-6-6"/>, down: <path d="m6 9 6 6 6-6"/>,
  shop: <><path d="M3 9 5 4h14l2 5v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V9ZM5 14v6h14v-6M10 20v-5h4v5"/></>,
  tool: <path d="M14 6a5 5 0 0 0-6 6L3 17a2.8 2.8 0 0 0 4 4l5-5a5 5 0 0 0 6-6l-3 3-4-4 3-3Z"/>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v1"/></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 10h-6a3 3 0 0 0 0 6h6M15 13h.01M5 5l12-3"/></>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/></>,
  send: <><path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/></>,
  in: <path d="M7 7v10h10M7 17 17 7"/>, out: <path d="M7 7h10v10M17 7 7 17"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="m5 12 4 4L19 6"/>, close: <path d="m6 6 12 12M18 6 6 18"/>,
  edit: <><path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14l-1 6Z"/></>,
  trash: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></>,
  alert: <><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v4m0 3h.01"/></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  list: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  offline: <><path d="m3 3 18 18M2 9a16 16 0 0 1 4-3m4-1a16 16 0 0 1 12 4M5 13a10 10 0 0 1 4-2m5 0a10 10 0 0 1 5 2m-11 4a6 6 0 0 1 6-1m-2 4h.01"/></>
}
export default function Icon({ name, size = 22, className = '' }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
