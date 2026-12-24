// Bespoke dual-tone geometric icons for EdgeLab's six workspaces.
export function WorkbenchIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="3" className="glyphFill"/>
    <path d="M9.5 4v16"/>
    <path d="M13 10.2 15.8 12 13 13.8"/>
    <path d="M5.8 8.5h1.2M5.8 12h1.2M5.8 15.5h1.2"/>
  </svg>
}
export function KernelIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" className="glyphFill"/>
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/>
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/>
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" className="glyphFill"/>
    <path d="M10.5 7h3M10.5 17h3M7 10.5v3M17 10.5v3"/>
  </svg>
}
export function LabIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="16" rx="3" className="glyphFill"/>
    <path d="M6.5 14.8 10 11.2l3 2.8 4.5-5.5"/>
    <circle cx="17.5" cy="8.5" r="1.2" fill="currentColor" stroke="none"/>
  </svg>
}
export function PapersIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16.5H7a2.5 2.5 0 0 0-2.5 2V5.5Z" className="glyphFill"/>
    <path d="M18.5 19.5V21H7a2.5 2.5 0 0 1 0-5h11.5"/>
    <path d="M9 7.5h6M9 11h4.5"/>
  </svg>
}
export function InterviewIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V16H6.5A2.5 2.5 0 0 1 4 13.5v-7Z" className="glyphFill"/>
    <path d="M8.5 9h7M8.5 12h4.2"/>
  </svg>
}
export function FilesIcon({size=19}){
  return <svg className="navGlyph" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4.2l1.8 2h7A2 2 0 0 1 20.5 9.5v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z" className="glyphFill"/>
    <path d="m10 12-1.8 1.75L10 15.5m4-3.5 1.8 1.75L14 15.5"/>
  </svg>
}
