export function partIcon(key){
  function fan(x,y,r){
    return '<g transform="translate('+x+' '+y+') scale('+r/10+')"><circle r="10"/><circle r="2"/>'+
      Array.from({length:6},(_,i)=>'<path transform="rotate('+60*i+')" d="M1 -2 Q7 -4 5 -8"/>').join('')+'</g>'
  }
  const shapes={
    cpu:'<rect x="7" y="7" width="22" height="22" rx="3"/><rect x="11" y="11" width="14" height="14" rx="2"/>'+
      [0,90,180,270].map(a=>'<path transform="rotate('+a+' 18 18)" d="M10 4v3m4 -3v3m4 -3v3m4 -3v3m4 -3v3"/>').join(''),
    cooler:'<rect x="4" y="4" width="28" height="28" rx="4"/>'+fan(18,18,11)+'<path d="M8 8h.2M28 8h.2M8 28h.2M28 28h.2"/>',
    liquid:'<rect x="2" y="3" width="17" height="30" rx="2"/>'+fan(10.5,11,6)+fan(10.5,25,6)+'<path d="M19 6h5q5 0 5 5v4M19 10h4q2 0 2 3v3"/><circle cx="27" cy="22" r="7"/><path d="M27 18q-5 7 0 7t0-7Z"/>',
    case:'<rect x="7" y="2" width="22" height="32" rx="3"/><path d="M11 6h9m5 0h.1"/>'+fan(18,14,5.6)+fan(18,26,5.6),
    board:'<rect x="5" y="3" width="26" height="30" rx="2"/><path d="M9 7h10v10H9zM23 7v12m4 -12v12M9 22h10M9 26h10M9 29h5m8 -6h5v6h-5z"/>',
    ram:'<g transform="rotate(-40 18 18)"><rect x="2" y="11" width="32" height="14" rx="1"/><path d="M6 14h5v5H6zM15 14h5v5h-5zM24 14h5v5h-5zM3 22h30M8 22v3m4 -3v3m7 -3v3m4 -3v3m4 -3v3"/></g>',
    gpu:'<path d="M2 6h3v24m0 -21h27q2 0 2 2v13q0 2 -2 2H5m5 0v3h13v-3"/>'+fan(13,17.5,6.1)+fan(26.5,17.5,6.1),
    ssd:'<rect x="7" y="3" width="22" height="30" rx="3"/><path d="M11 8h14v11H11zM11 23h7m-6 10v-5h12v5m-9 -5v4m3 -4v4m3 -4v4"/><circle cx="24" cy="23" r=".8"/>',
    psu:'<rect x="3" y="5" width="30" height="26" rx="2"/>'+fan(15,18,10)+'<path d="M28 10v6m0 4v1m0 3v1"/>'
  }
  return '<svg aria-hidden="true" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+shapes[key]+'</svg>'
}
