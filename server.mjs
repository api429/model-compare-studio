import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const base='https://gateway.api429.com/v1'
const files=new Map(['index.html','ui.mjs','style.css','formats.mjs'].map(file=>[
  file==='index.html'?'/':'/'+file,
  [file.endsWith('html')?'text/html':file.endsWith('css')?'text/css':'text/javascript',
   readFileSync(new URL(file,import.meta.url))]
]))
const validID=id=>typeof id==='string' && /^[A-Za-z0-9][A-Za-z0-9:._+/-]{0,79}$/.test(id)
export function valid(job) {
  return job?.confirmed===true && typeof job.prompt==='string' && !!job.prompt.trim() &&
    job.prompt.length<=10000 && Array.isArray(job.models) && [2,3].includes(job.models.length) &&
    job.models.every(validID) && new Set(job.models).size===job.models.length
}
async function read(stream,max) {
  let length=0
  const parts=[]
  for await (const chunk of stream) {
    length+=chunk.length
    if(length>max)throw Error('Size limit')
    parts.push(chunk)
  }
  return JSON.parse(Buffer.concat(parts).toString())
}

export function studio({key='',request=fetch}={}) {
  let busy=false
  async function gateway(path,body) {
    const headers={Authorization:'Bearer '+key}
    const options={redirect:'error',signal:AbortSignal.timeout(60000),headers}
    if(body){
      headers['Content-Type']='application/json'
      Object.assign(options,{method:'POST',body:JSON.stringify(body)})
    }
    const response=await request(base+path,options)
    if(!response.ok){await response.body?.cancel(); return {error:'HTTP '+response.status}}
    return {data:await read(response.body,2*1024*1024)}
  }
  async function answer(model,prompt) {
    const start=performance.now()
    try {
      const {data,error}=await gateway('/chat/completions',{
        model,messages:[{role:'user',content:prompt}],max_tokens:768,stream:false
      })
      if(error)return {model,error}
      const choice=data?.choices?.[0],text=choice?.message?.content
      if(typeof text!=='string'||!text.trim()||text.length>30000)return {model,error:'invalid'}
      const tokens=data.usage?.total_tokens
      return {model,text,ms:Math.round(performance.now()-start),
        tokens:Number.isSafeInteger(tokens)&&tokens>=0?tokens:null,
        finish:['length','stop','content_filter'].includes(choice.finish_reason)?choice.finish_reason:'unknown'}
    }catch(e){return {model,error:e.name==='TimeoutError'?'timeout':'failed'}}
  }
  const server=createServer(async(req,res)=>{
    const origin='http://127.0.0.1:'+server.address().port
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    function send(code,value,type='application/json'){
      res.writeHead(code,{'Content-Type':type+'; charset=utf-8'})
      res.end(type==='application/json'?JSON.stringify(value):value)
    }
    if('http://'+req.headers.host!==origin)return send(403,{})
    if(req.method==='GET'){
      if(req.url==='/mode')return send(200,{live:!!key})
      const file=files.get(req.url)
      return file?send(200,file[1],file[0]):send(404,{})
    }
    if(!key||req.method!=='POST'||req.headers.origin!==origin||
       req.headers['x-studio']!=='1'||req.headers['content-type']!=='application/json')return send(403,{})
    if(!['/compare','/models'].includes(req.url))return send(404,{})
    let job
    try{job=await read(req,65536)}catch{return send(400,{})}
    if(busy)return send(409,{})
    busy=true
    try {
      if(req.url==='/models'){
        const {data}=await gateway('/models')
        if(!Array.isArray(data?.data))return send(502,{})
        return send(200,[...new Set(data.data.map(m=>m?.id).filter(validID))].sort())
      }
      if(!valid(job))return send(400,{})
      const results=await Promise.all(job.models.map(id=>answer(id,job.prompt)))
      send(200,{prompt:job.prompt,results,demo:false})
    }catch{send(502,{})}finally{busy=false}
  })
  return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const live=process.argv[2]==='--live'
  const key=live?process.env.API429_API_KEY?.trim():''
  if(live&&!key)throw Error('Set API429_API_KEY first')
  const server=studio({key})
  server.listen(0,'127.0.0.1',()=>console.log(live?'LIVE · paid requests enabled':'OFFLINE · sample only','http://127.0.0.1:'+server.address().port))
}
