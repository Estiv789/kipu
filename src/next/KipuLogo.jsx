import React from 'react'
export default function KipuLogo({size=38,word=false,pro=false}){return <span className="kipu-lockup"><img src={`/icons/kipu-${pro?'pro':'free'}.png`} width={size} height={size} alt={word?'':pro?'Kipu Pro':'Kipu'} />{word&&<span className="brand-word">kipu<span>.</span>{pro&&<small className="brand-pro-label">PRO</small>}</span>}</span>}
