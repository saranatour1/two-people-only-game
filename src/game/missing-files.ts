/**
 * While a new version goes online, Cloudflare's servers switch to it one after
 * the other. For a moment, a page from one of them can ask another for files it
 * does not have. They are there soon, so the page waits and starts over.
 */
const WAITS_MS = [2_000, 5_000, 10_000, 20_000, 30_000, 30_000]
/** After this long, a missing file is a new problem and not the same one. */
const FORGET_AFTER_MS = 5 * 60_000
const MISSING_FILE_EVENT = 'missing-file'

/**
 * Runs in the page itself, because the game's own code can be what is missing.
 * It gives up after the last wait, or when it cannot write down how often it
 * tried, or it could go on forever. What somebody is typing is never lost.
 */
export const WAIT_FOR_FILES = `{
let waiting=false
const again=()=>{
  if(waiting)return true
  try{
    const now=Date.now(),was=JSON.parse(sessionStorage.getItem('${MISSING_FILE_EVENT}')),tries=was&&now-was.at<${FORGET_AFTER_MS}?was.tries:0,wait=${JSON.stringify(WAITS_MS)}[tries]
    if(!wait)return false
    sessionStorage.setItem('${MISSING_FILE_EVENT}',JSON.stringify({at:now,tries:tries+1}))
    const go=()=>{
      if([...document.querySelectorAll('input')].some(i=>/text|password/.test(i.type)&&i.value))setTimeout(go,1000)
      else if(!navigator.onLine)addEventListener('online',go,{once:true})
      else location.reload()
    }
    setTimeout(go,wait)
    return waiting=true
  }catch{return false}
}
addEventListener('${MISSING_FILE_EVENT}',e=>{if(again())e.preventDefault()})
addEventListener('error',({target:t})=>{
  if((t.tagName==='SCRIPT'||t.rel==='stylesheet')&&(t.src||t.href).startsWith(location.origin+'/assets/'))again()
},true)
for(const l of document.querySelectorAll('link[rel=stylesheet]'))if(!l.sheet)again()
}`

/** What browsers and three.js say about code, styles, models and pictures. */
export const isMissingFile = (error: unknown) =>
  error instanceof Error &&
  /dynamically imported module|Importing a module script failed|Unable to preload CSS|Could not load /.test(
    error.message,
  )

/** Starts the page over in a moment. False if it is no use to try again. */
export const startOver = (error: unknown) =>
  isMissingFile(error) &&
  !window.dispatchEvent(new Event(MISSING_FILE_EVENT, { cancelable: true }))
