export function ballot({prompt,results}){
  const good=results.filter(r=>r.text)
  if(good.length!==2)return null
  return {models:good.map(r=>r.model),cases:[{prompt,answers:good.map(r=>r.text)}]}
}
export function sample(ru){
  const answers=ru?[
    'Первый поезд опоздал на 18 минут. Второй отправился на 12 минут раньше, поэтому на пересадку останется 15 минут.',
    'Останется 15 минут.\n\nИз 45 минут вычитаем 18 минут опоздания и ещё 12 минут из-за раннего отправления. Уточните, далеко ли до нужного пути.',
    '45 − 18 − 12 = 15 минут.'
  ]:[
    'The first train is 18 minutes late and the second leaves 12 minutes early. That leaves 15 minutes to change trains.',
    'You have 15 minutes left.\n\nSubtract the 18-minute delay and another 12 minutes for the earlier departure from your original 45. Check how far you need to walk between platforms.',
    '45 − 18 − 12 = 15 minutes.'
  ]
  return {demo:true,prompt:ru?'На пересадку было 45 минут. Мой поезд опаздывает на 18 минут, а следующий отправится на 12 минут раньше. Сколько времени у меня останется?':'I had 45 minutes to change trains. My first train is 18 minutes late and the next leaves 12 minutes early. How much time do I have?',
    results:answers.map((text,i)=>({text,model:['demo-coral','demo-tide','demo-dune'][i]}))}
}
