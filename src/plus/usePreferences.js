import {useState,useEffect} from 'react'
const defaults=()=>({goals:[],recurring:[],logos:{}})
function read(key){try{return {...defaults(),...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return defaults()}}
export function usePreferences(user){
 const key='kipu.tools.'+(user?.id||'guest');const [prefs,setPrefs]=useState(()=>read(key))
 useEffect(()=>{const refresh=e=>{if(e.key===key)setPrefs(read(key))};window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh)},[key])
 function save(fn){const next=fn(read(key));localStorage.setItem(key,JSON.stringify(next));setPrefs(next)}
 return [prefs,save]
}
export function useTheme(){const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('kipu.theme')==='dark'?'dark':'light'}catch{return 'light'}});useEffect(()=>{document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;try{localStorage.setItem('kipu.theme',theme)}catch{}},[theme]);return [theme,()=>setTheme(t=>t==='dark'?'light':'dark')]}
