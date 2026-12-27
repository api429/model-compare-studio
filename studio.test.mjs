import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {studio,valid} from './server.mjs'
import {sample,ballot} from './formats.mjs'
const job={models:['one','two'],prompt:'Hello',confirmed:true}
const reply=(text='Hi')=>Response.json({choices:[{message:{content:text},finish_reason:'stop'}],usage:{total_tokens:9}})
async function local(t,request=async()=>reply(),key='test-only'){
  const app=studio({request,key})
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  t.after(()=>app.close())
  const origin='http://127.0.0.1:'+app.address().port
  return {get:(path)=>fetch(origin+path),post:(body=job,headers={},path='/compare')=>fetch(origin+path,{
    method:'POST',headers:{origin,'content-type':'application/json','x-studio':'1',...headers},body:JSON.stringify(body)
  })}
}
for(const [k,v] of Object.entries({missing:{models:['x']},duplicate:{models:['x','x']},many:{models:['x','y','z','w']},empty:{prompt:'  '},long:{prompt:'x'.repeat(10001)},bad:{models:['x','?token']},consent:{confirmed:'false'}})){
  test('reject '+k,()=>assert.equal(valid({...job,...v}),false))
}
test('demo is offline even on POST',async t=>{
  let sent=0
  const {get,post}=await local(t,async()=>{sent++},'')
  assert.deepEqual(await (await get('/mode')).json(),{live:false})
  assert.equal((await post()).status,403)
  assert.equal((await get('/server.mjs')).status,404)
  assert.equal((await get('/')).status,200)
  assert.equal(sent,0)
})
test('only same-origin explicit JSON',async t=>{
  const {post}=await local(t)
  for(const headers of [{origin:'https://example.org'},{'x-studio':'0'},{'content-type':'text/plain'}]){
    assert.equal((await post(job,headers)).status,403)
  }
  assert.equal((await post({})).status,400)
})
test('catalog filters and deduplicates',async t=>{
  const {post}=await local(t,async()=>Response.json({data:[{id:'a'},{id:'b'},{id:'a'},{id:'&'}]}))
  assert.deepEqual(await (await post({}, {},'/models')).json(),['a','b'])
})
test('send exactly once per model with identical input and export compatible ballot',async t=>{
  const calls=[]
  const {post}=await local(t,async(url,opts)=>{
    calls.push({url,opts})
    return reply(JSON.parse(opts.body).model+' response')
  })
  const data=await (await post()).json()
  assert.deepEqual(ballot(data),{models:job.models,cases:[{prompt:'Hello',answers:['one response','two response']}]})
  assert.equal(calls.length,2)
  for(const {url,opts} of calls){
    assert.equal(url,'https://gateway.api429.com/v1/chat/completions')
    assert.equal(opts.redirect,'error')
    assert.equal(opts.headers.Authorization,'Bearer test-only')
    assert.deepEqual(JSON.parse(opts.body).messages,[{role:'user',content:'Hello'}])
  }
  assert.equal(data.results[0].tokens,9)
  assert.ok(!JSON.stringify(data).includes('test-only'))
})
test('isolate failure and hide upstream error',async t=>{
  const {post}=await local(t,async(_,o)=>JSON.parse(o.body).model==='one'?new Response('sensitive',{status:429}):reply())
  const data=await (await post()).json()
  assert.equal(data.results[1].text,'Hi')
  assert.equal(data.results[0].error,'HTTP 429')
  assert.ok(!JSON.stringify(data).includes('sensitive'))
  assert.equal(ballot(data),null)
})
test('malformed and empty answers',async t=>{
  const {post}=await local(t,async(_,o)=>JSON.parse(o.body).model==='one'?new Response('{'):reply(''))
  assert.deepEqual((await (await post()).json()).results.map(x=>x.error),['failed','invalid'])
})
test('prevent concurrent batches',async t=>{
  const wait=Promise.withResolvers(),sent=Promise.withResolvers()
  const {post}=await local(t,async()=>{sent.resolve();await wait.promise;return reply()})
  const first=post()
  await sent.promise
  try{assert.equal((await post()).status,409)}finally{wait.resolve()}
  assert.equal((await first).status,200)
})
test('three successful demo answers require selection before voting',()=>{
  assert.equal(ballot(sample(true)),null)
  assert.notEqual(sample(true).prompt,sample(false).prompt)
})
