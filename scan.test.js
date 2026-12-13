const test=require('node:test')
const assert=require('node:assert/strict')
const scan=require('./scan')
test('correction de la démo et captures',async()=>{
 const html=require('node:fs').readFileSync('public/demo.txt','utf8')
 const a=await scan(html)
 assert.equal(a.score,75)
 assert.ok(a.errors.every(e=>e.image.length>100))
 const b=await scan(html.replace('<img ','<img alt="Montagne" '))
 assert.equal(b.score,85)
})
test('page simple sans signalement',async()=>{
 assert.equal((await scan('<html lang="fr"><title>Test</title><h1>Test</h1></html>')).score,100)
})
test('cinq contrôles WCAG, cas positifs et négatifs',async t=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 t.after(()=>browser.close())
 const page=await browser.newPage({offline:true,javaScriptEnabled:false})
 const rules=require('./rules')
 const cases=[
  ['1.1.1','image',`<img alt="Sommet"><img alt=""><span id="description">Sommet</span>
   <img aria-labelledby=" description "><img id="missing"><img id="blank" aria-label=" ">`,['missing','blank']],
  ['3.3.2','champ',`<label for="email">Courriel</label><input id="email"><label>Description<textarea></textarea></label>
   <select aria-label="Pays"><option>France</option></select><input id="missing" placeholder="Nom">
   <textarea id="blank" aria-label=" "></textarea>`,['missing','blank']],
  ['4.1.2','bouton',`<button>Valider</button><button aria-label="Fermer">×</button><input type="submit">
   <input type="button" value="Ouvrir"><button id="missing" title=" "></button><input id="blank" type="button">`,['missing','blank']],
  ['2.4.4','lien',`<a href="#intro">Introduction</a><a href="#x"><img alt="Sommet"></a>
   <a id="missing" href="#x"><img alt=" "></a><a id="blank" href="#x" aria-label=" "></a>`,['missing','blank']]
 ]
 for(const [wcag,label,html,expected] of cases){
  await t.test(label,async()=>{
   await page.setContent('<html lang="fr"><title>Test</title>'+html+'</html>')
   const errors=(await page.evaluate(rules)).filter(issue=>issue.wcag===wcag)
   const ids=await page.evaluate(selectors=>selectors.map(css=>document.querySelector(css).id),errors.map(issue=>issue.css))
   assert.deepEqual(ids,expected)
  })
 }
 await t.test('langue principale',async()=>{
  for(const [lang,expected] of [[' lang="fr-FR"',0],['',1],[' lang=" "',1]]){
   await page.setContent('<html'+lang+'><title>Test</title><p>Contenu</p></html>')
   const errors=(await page.evaluate(rules)).filter(issue=>issue.wcag==='3.1.1'&&issue.fix.includes('principale'))
   assert.equal(errors.length,expected)
  }
 })
})

test('signale les vérifications de focus, régions et petites cibles',async()=>{
 const html='<html lang="fr"><title>Contrôles</title><main>Zone 1</main><main>Zone 2</main>'+
  '<button style="width:16px;height:16px;padding:0;outline:none">A</button>'+
  '<button style="width:16px;height:16px;padding:0">B</button></html>'
 const result=await scan(html)
 for(const criterion of ['2.4.7','1.3.1','2.5.8']){
  assert.ok(result.errors.some(issue=>issue.wcag===criterion),criterion)
 }
})

test('contraste hérité, ARIA, titres, cadres, vidéo et contrôles masqués',async t=>{
 const browser=await require('playwright').chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
 t.after(()=>browser.close())
 const page=await browser.newPage({offline:true})
 const run=async html=>{await page.setContent(html);return page.evaluate(require('./rules'))}
 const errors=await run('<html lang="fr"><title> </title><h2></h2><p style="color:#aaa">Texte</p><iframe></iframe><video src="v"></video><div role="checkbox" aria-labelledby="absent"></div><input type="image"><select><option>A</option></select>')
 for(const code of ['2.4.2','2.4.6','1.4.3','1.2.2','1.1.1','3.3.2'])assert.ok(errors.some(e=>e.wcag===code),code)
 assert.equal(errors.filter(e=>e.wcag==='4.1.2').length,3)
 assert.deepEqual(await run('<html lang="fr"><title>Test</title><h2>Titre</h2><p>Texte</p><iframe title="Carte"></iframe><video src="v"><track kind="captions" src="v.vtt"></video><div role="checkbox" aria-checked="true" aria-label="Choix"></div><img hidden><img role="presentation"><select aria-label="Pays"><option>A</option></select>'),[])
})
