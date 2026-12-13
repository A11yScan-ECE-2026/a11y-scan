// Exécuté dans le contexte de la page par Playwright.
module.exports = function audit(){
 const errors=[]
 const ariaName=e=>e.getAttribute('aria-labelledby')?.trim().split(/\s+/)
  .some(id=>document.getElementById(id)?.textContent.trim())||e.getAttribute('aria-label')?.trim()
 const name=e=>ariaName(e)||e.innerText?.trim()||
  [...e.querySelectorAll('img[alt]')].some(image=>image.alt.trim())||e.querySelector('svg title')?.textContent.trim()||e.getAttribute('title')?.trim()
 const buttonName=e=>name(e)||(e.localName==='input'&&
  (e.value.trim()||(!e.hasAttribute('value')&&['submit','reset'].includes(e.type))))
 function check(selector,test,wcag,fix,weight=5){
  for(const e of document.querySelectorAll(selector)){
   if(e!==document.documentElement && (e.closest('[hidden],[inert]') || getComputedStyle(e).display==='none' || getComputedStyle(e).visibility==='hidden')) continue
   if(!test(e)) continue
   let path=[],p=e
   while(p){
    path.unshift(p.localName+':nth-child('+([...p.parentNode.children].indexOf(p)+1)+')')
    p=p.parentElement
   }
   const level=['2.4.6','1.4.3','2.4.7','2.5.8'].includes(wcag)?'AA':'A'
   errors.push({wcag,level,fix,weight,css:path.join(' > '),html:e.outerHTML.slice(0,160)})
  }
 }
 check('html',()=>!document.title.trim(),'2.4.2','Donner un titre descriptif à la page.')
 check('html',e=>!e.lang.trim(),'3.1.1','Déclarer la langue principale avec lang.')
 check('html,[lang]',e=>{if(!e.lang?.trim())return false;try{new Intl.Locale(e.lang);return false}catch{return true}},'3.1.1','Vérifier le code de langue.')
 check('img',e=>!e.closest('[aria-hidden=true]')&&!['none','presentation'].includes(e.getAttribute('role'))&&!e.hasAttribute('alt')&&!ariaName(e),'1.1.1','Ajouter une alternative adaptée ou alt="" si décoratif.',10)
 check('button,input:is([type=button],[type=submit],[type=reset]),[role=button]',e=>!buttonName(e),'4.1.2','Donner un nom au bouton.',10)
 check('a[href]',e=>!name(e),'2.4.4','Préciser la destination du lien.',10)
 check('input:not([type=hidden],[type=submit],[type=reset],[type=button],[type=image]),textarea,select',e=>!ariaName(e)&&!e.title.trim()&&![...e.labels].some(l=>l.innerText.trim()),'3.3.2','Associer un libellé visible au champ.',10)
 check('h1,h2,h3,h4,h5,h6',e=>!name(e),'2.4.6','Renseigner le titre vide.')
 check('iframe',e=>!name(e),'4.1.2','Nommer le cadre intégré.')
 check('input[type=image]',e=>!e.alt&&!name(e),'1.1.1','Nommer le bouton image.')
 check('[aria-labelledby]',e=>{
  const ids=e.getAttribute('aria-labelledby').trim()
  return !ids||ids.split(/\s+/).some(id=>!document.getElementById(id))
 },'4.1.2','Corriger la référence aria-labelledby.')
 check('[aria-hidden=true]',e=>e.tabIndex>=0,'4.1.2','Vérifier cet élément focusable masqué aux lecteurs d’écran.')
 check('[role=checkbox]',e=>!['true','false','mixed'].includes(e.getAttribute('aria-checked')),'4.1.2','Déclarer l’état aria-checked.')
 check('video[src],video:has(source)',e=>!e.querySelector('track[kind=captions][src]:not([src=""])'),'1.2.2','Vérifier la présence de sous-titres pour la vidéo sonore préenregistrée.')
 check('p,span,h1,h2,h3,label,a,button',e=>{
  const s=getComputedStyle(e)
  if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!s.color.startsWith('rgb(')||e.disabled)return false
  let bg='rgb(255, 255, 255)'
  for(let parent=e;parent;parent=parent.parentElement){
   const style=getComputedStyle(parent)
   if(style.backgroundImage!=='none'||style.opacity!=='1')return false
   if(style.backgroundColor==='rgba(0, 0, 0, 0)')continue
   if(!style.backgroundColor.startsWith('rgb('))return false
   bg=style.backgroundColor
   break
  }
  function lum(c){return c.match(/\d+/g).reduce((a,v,i)=>{v/=255;return a+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0)}
  const a=lum(s.color),b=lum(bg),size=parseFloat(s.fontSize)
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)<(size>=24||size>=18.67&&+s.fontWeight>=700?3:4.5)
 },'1.4.3','Augmenter le contraste du texte.')
 // Contrôles conservateurs sur le focus et les cibles visibles.
 const controls = 'button:not(:disabled),input:not(:disabled):not([type=hidden]),select:not(:disabled),textarea:not(:disabled),[role=button][tabindex]'
 const visible = element => element.getClientRects().length > 0 &&
  getComputedStyle(element).visibility === 'visible' && !element.closest('[inert]')
 check(controls, element => {
  if (!visible(element) || element.tabIndex < 0) return false
  const style = () => {
   const value = getComputedStyle(element)
   return [value.outlineStyle, value.outlineWidth, value.boxShadow, value.borderColor, value.backgroundColor, value.color]
  }
  const before = style()
  element.focus({preventScroll:true})
  const after = style()
  const focused = document.activeElement === element
  if (focused) element.blur()
  return focused && (after[0] === 'none' || after[1] === '0px') &&
   before.slice(2).every((value, index) => value === after[index + 2])
 },'2.4.7','Vérifier que le clavier affiche un indicateur de focus visible.')
 check('main,[role=main]', element => visible(element) &&
  [...document.querySelectorAll('main,[role=main]')].filter(visible).length > 1,
  '1.3.1','Vérifier les régions principales et laisser une seule région principale visible.')
 const targets = [...document.querySelectorAll(controls)].filter(visible)
 check(controls, element => {
  if (!visible(element)) return false
  const box = element.getBoundingClientRect()
  if (box.width >= 24 && box.height >= 24) return false
  const x = box.left + box.width / 2, y = box.top + box.height / 2
  return targets.some(other => {
   if (other === element || other.contains(element) || element.contains(other)) return false
   const rect = other.getBoundingClientRect()
   const small = rect.width < 24 || rect.height < 24
   if (small) return Math.hypot(x - rect.left - rect.width / 2, y - rect.top - rect.height / 2) < 24
   const dx = Math.max(rect.left - x, 0, x - rect.right)
   const dy = Math.max(rect.top - y, 0, y - rect.bottom)
   return Math.hypot(dx, dy) < 12
  })
 },'2.5.8','Agrandir ou espacer cette petite cible. Vérifier les exceptions qui s’appliquent.')
 return errors
}
