const {chromium}=require('playwright')
const rules=require('./rules')
async function scan(html){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 try{
  const page=await browser.newPage({javaScriptEnabled:false,offline:true,serviceWorkers:'block',viewport:{width:1080,height:650}})
  await page.route('**/*',r=>r.abort())
  await page.setContent(html,{timeout:8000})
  const errors=await page.evaluate(rules)
  for(const item of errors.slice(0,8)){
   await page.evaluate(css=>{
    document.querySelectorAll('div[data-marker-scan]').forEach(e=>e.remove())
    const el=document.querySelector(css)
    if(!el)return
    el.scrollIntoView({block:'center'})
    const b=el.getBoundingClientRect()
    const mark=document.createElement('div')
    mark.dataset.markerScan='1'
    mark.style.cssText='position:fixed;z-index:2147483647;border:4px solid red;pointer-events:none;left:'+Math.max(0,b.left-4)+'px;top:'+Math.max(0,b.top-4)+'px;width:'+Math.min(1070,b.width)+'px;height:'+Math.min(640,b.height)+'px'
    document.body.append(mark)
   },item.css)
   item.image=(await page.screenshot({type:'jpeg',quality:68,timeout:3000})).toString('base64')
  }
  return {score:Math.max(0,100-errors.reduce((sum,e)=>sum+e.weight,0)),errors}
 }finally{await browser.close()}
}
module.exports=scan
