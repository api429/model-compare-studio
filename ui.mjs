import {sample,ballot} from './formats.mjs'
const $=id=>document.getElementById(id)
const labels=[...document.querySelectorAll('[data-ru]')].map(el=>[el,el.textContent])
const fields=[...document.querySelectorAll('.fields input')]
let ru=false,live=false,report,reveal=true
const t=(en,rus)=>ru?rus:en
function draw(){
  document.documentElement.lang=ru?'ru':'en'
  for(const [el,en] of labels)el.textContent=t(en,el.dataset.ru)
  $('lang').textContent=t('RU','EN')
  $('mode').textContent=live?t('LIVE · PAID','API · ПЛАТНО'):t('OFFLINE DEMO','ДЕМО')
  $('hint').textContent=live?t('Choose two or three chat models. The catalog can include incompatible models. Never enter secrets.','Укажите две или три чат-модели. В каталоге могут быть и другие модели. Не вводите секретные данные.'):t('Illustrative answers written for this demo. Start with --live to ask your own question.','Ответы для примера написаны вручную. Запустите с --live, чтобы задать свой вопрос.')
  fields[2].placeholder=t('Model ID C (optional)','ID модели C (необязательно)')
  $('live').hidden=!live
  if(!live)report=sample(ru)
  $('report').hidden=!report
  if(!report)return
  $('prompt').textContent=report.prompt
  $('reveal').textContent=reveal?t('Hide names','Скрыть имена'):t('Show names','Показать имена')
  $('cards').replaceChildren(...report.results.map((r,i)=>{
    const card=document.createElement('article'),head=document.createElement('b'),body=document.createElement('div'),meta=document.createElement('small')
    head.textContent=reveal?r.model:t('Answer ','Ответ ')+'ABC'[i]
    body.textContent=r.text||t('No answer · ','Нет ответа · ')+(r.error||'')
    meta.textContent=report.demo?t('Sample','Пример'):!r.text?'':r.ms+t(' ms',' мс')+(r.tokens==null?'':' · '+r.tokens+t(' tokens',' токенов'))+' · '+r.finish
    card.append(head,body,meta)
    return card
  }))
  $('vote').hidden=!ballot(report)
  $('note').textContent=t('Exports include model names and prompt. Voting export needs two valid answers.','В файлах есть названия моделей и вопрос. Для голосования нужны ровно два ответа.')
}
function save(data,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=name+'.local.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
async function post(path,body={}){
  $('go').disabled=$('catalog').disabled=true
  $('error').textContent=t('Working…','Запрос отправлен…')
  try{
    const response=await fetch(path,{method:'POST',headers:{'X-Studio':'1','Content-Type':'application/json'},body:JSON.stringify(body)})
    if(!response.ok)throw Error(String(response.status))
    $('error').textContent=''
    return await response.json()
  }catch(e){
    $('error').textContent=t('Request failed. Check IDs and server. ','Ошибка запроса. Проверьте ID и сервер. ')+e.message
  }finally{$('go').disabled=$('catalog').disabled=false}
}
$('lang').onclick=()=>{ru=!ru;draw()}
$('reveal').onclick=()=>{reveal=!reveal;draw()}
$('vote').onclick=()=>save(ballot(report),'ballot')
$('save').onclick=()=>save(report,'comparison')
$('catalog').onclick=async()=>{
  const ids=await post('/models')
  if(ids){
    $('models').replaceChildren(...ids.map(id=>new Option(id,id)))
    $('error').textContent=t('Model IDs loaded — ','Загружено моделей — ')+ids.length
  }
}
for(const el of [...fields,$('question')])el.oninput=()=>{$('confirm').checked=false}
$('go').onclick=async()=>{
  const models=fields.map(x=>x.value.trim()).filter(Boolean),prompt=$('question').value
  if(!$('confirm').checked||!prompt.trim()||models.length<2||new Set(models).size!==models.length){
    $('error').textContent=t('Use distinct model IDs, enter a prompt and confirm the charges.','Выберите разные модели, введите вопрос и подтвердите оплату.')
    return
  }
  $('confirm').checked=false
  report=null
  draw()
  report=await post('/compare',{models,prompt,confirmed:true})
  reveal=true
  draw()
}
try{
  const data=await (await fetch('/mode')).json()
  live=data.live
  draw()
}catch{$('error').textContent='Start the local server with node server.mjs'}
