import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {ACADEMY_MARKETPLACE_VISIBLE,MARKETPLACE_ROUTES} from '../src/academy/visibility.js'
import {ACADEMY_PAGES,HOME_PAGE,type PublicLocale} from '../src/lib/publicPages.js'
const origin='https://lingo3.com'
const locales=['en','fa','sv','de']
const names:Record<string,Record<string,string>>={en:{home:'Lingo3 Academy',posts:'Learning articles',courses:'Language courses',teachers:'Language teachers',about:'About Lingo3 Academy',path:'Find your learning path',pricing:'Pricing',resources:'Learning resources',contact:'Contact'},fa:{home:'آکادمی لینگو۳',posts:'مطالب آموزشی',courses:'دوره‌های زبان',teachers:'استادهای زبان',about:'دربارهٔ آکادمی لینگو۳',path:'مسیر یادگیری',pricing:'هزینهٔ دوره‌ها',resources:'منابع آموزشی',contact:'تماس'},sv:{home:'Lingo3 Academy',posts:'Lärartiklar',courses:'Språkkurser',teachers:'Språklärare',about:'Om Lingo3 Academy',path:'Hitta din studieplan',pricing:'Priser',resources:'Lärresurser',contact:'Kontakt'},de:{home:'Lingo3 Academy',posts:'Lernartikel',courses:'Sprachkurse',teachers:'Sprachlehrkräfte',about:'Über Lingo3 Academy',path:'Lernweg finden',pricing:'Preise',resources:'Lernmaterial',contact:'Kontakt'}}
const defaultDescriptions:Record<string,Record<string,string>>={
 en:{home:'Online language courses with real teachers, private and small-group lessons, homework and progress tracking in Lingo3 Academy.',courses:'Explore online Swedish and other language courses at different levels, with teacher-led lessons and practical exercises.',teachers:'Meet Lingo3 Academy language teachers, explore their specialties and find the right course for your goals.',posts:'Free learning articles covering grammar, vocabulary, speaking and exam preparation in Lingo3 Academy.',about:'Learn how Lingo3 Academy connects online lessons, homework and independent language practice.',path:'Find language courses that fit your current level and learning goals.',pricing:'Explore language course prices and teaching formats at Lingo3 Academy.',resources:'Explore language learning resources, homework and classroom materials.',contact:'Contact Lingo3 Academy for questions about courses, teachers and online lessons.'},
 fa:{home:'آموزش آنلاین زبان با استاد، کلاس خصوصی و گروهی، تمرین، تکلیف و پیگیری پیشرفت در آکادمی لینگو۳.',courses:'دوره‌های آموزش آنلاین زبان سوئدی و سایر زبان‌ها را در سطوح مختلف با کلاس و تمرین کاربردی پیدا کنید.',teachers:'با استادهای زبان آکادمی لینگو۳، تخصص‌ها و دوره‌های آن‌ها آشنا شوید و استاد مناسب خود را انتخاب کنید.',posts:'مقاله‌های رایگان آموزش زبان درباره گرامر، واژگان، مکالمه و آمادگی آزمون.',about:'با روش کار آکادمی لینگو۳ و ارتباط کلاس آنلاین، تکلیف و تمرین مستقل آشنا شوید.',path:'بر اساس سطح فعلی و هدف یادگیری خود دوره زبان مناسب پیدا کنید.',pricing:'هزینه‌ها و شیوه‌های برگزاری کلاس‌های آموزش زبان در آکادمی لینگو۳ را ببینید.',resources:'منابع آموزشی زبان، تکلیف‌ها و مطالب مرتبط با کلاس‌ها را ببینید.',contact:'برای پرسش درباره دوره‌ها، استادها و کلاس‌های آنلاین با آکادمی لینگو۳ تماس بگیرید.'},
 sv:{home:'Lär dig språk online med lärare, privatlektioner, små grupper, läxor och uppföljning av framsteg hos Lingo3 Academy.',courses:'Utforska onlinekurser i svenska och andra språk på olika nivåer med lärare och praktiska övningar.',teachers:'Lär känna språklärare hos Lingo3 Academy och hitta en kurs som passar dina mål.',posts:'Kostnadsfria språkartiklar om grammatik, ordförråd, samtal och provförberedelser.',about:'Se hur Lingo3 Academy kombinerar lektioner, läxor och självständig språkträning.',path:'Hitta språkkurser efter din nivå och dina mål.',pricing:'Se priser och undervisningsformer hos Lingo3 Academy.',resources:'Upptäck språkmaterial och övningar för dina kurser.',contact:'Kontakta Lingo3 Academy om kurser, lärare och onlinelektioner.'},
 de:{home:'Sprachen online mit Lehrkräften lernen: Einzelunterricht, Kleingruppen, Hausaufgaben und Lernfortschritt bei Lingo3 Academy.',courses:'Entdecken Sie Onlinekurse für Schwedisch und weitere Sprachen mit Lehrkräften und praktischen Übungen.',teachers:'Lernen Sie die Sprachlehrkräfte der Lingo3 Academy kennen und finden Sie passende Kurse.',posts:'Kostenlose Lernartikel zu Grammatik, Wortschatz, Konversation und Prüfungsvorbereitung.',about:'Erfahren Sie, wie Lingo3 Academy Unterricht, Hausaufgaben und Sprachübungen verbindet.',path:'Finden Sie einen Sprachkurs passend zu Ihrem Niveau und Ihren Lernzielen.',pricing:'Sehen Sie Kurspreise und Unterrichtsformate der Lingo3 Academy.',resources:'Entdecken Sie Sprachlernmaterial und Aufgaben für Ihre Kurse.',contact:'Kontaktieren Sie Lingo3 Academy für Fragen zu Kursen und Lehrkräften.'}
}
export const escapeHtml=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
const jsonLd=(x:unknown)=>JSON.stringify(x).replace(/</g,'\\u003c')
const organization={'@type':'Organization','@id':origin+'/#organization',name:'Lingo3',url:origin+'/',logo:origin+'/icon-512.png'}
const website={'@type':'WebSite','@id':origin+'/#website',name:'Lingo3',alternateName:'Lingo3 Academy',url:origin+'/',inLanguage:locales,publisher:{'@id':origin+'/#organization'}}
const ogLocales:Record<string,string>={en:'en_GB',fa:'fa_IR',sv:'sv_SE',de:'de_DE'}
/** Shorter articles are test notes or stubs: readable by link, but kept out of search until they have real text. */
export const MIN_INDEXED_ARTICLE_LENGTH=200
const indexableArticle=(x:{body?:string|null})=>(x.body??'').trim().length>=MIN_INDEXED_ARTICLE_LENGTH
/** "/" is the English front page; the other languages live at /?lang=…. */
const languageNames:Record<string,string>={en:'English',fa:'فارسی',sv:'Svenska',de:'Deutsch'}
const homeUrl=(l:string)=>l==='en'?origin+'/':`${origin}/?lang=${l}`
/** Only advertise languages containing authored content; a fallback is not a translation. */
export function authoredLocales(kind:'courses'|'teachers',entry:{title_i18n?:Record<string,string>;description_i18n?:Record<string,string>;intro_i18n?:Record<string,string>}):string[]{
 const content=kind==='courses'?entry.description_i18n:entry.intro_i18n
 return locales.filter(l=>Boolean((kind==='courses'?entry.title_i18n?.[l]:true) && content?.[l]?.trim()))
}
async function rows(table:string,query:string){
 const base=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY
 if(!base||!key)throw Error('Public database configuration missing')
 const r=await fetch(`${base}/rest/v1/${table}?${query}`,{headers:{apikey:key,authorization:`Bearer ${key}`},signal:AbortSignal.timeout(4000)});if(!r.ok)throw Error('Public content unavailable');return r.json() as Promise<any[]>
}
export function renderPage(shell:string,data:{title:string;description:string;locale:string;url:string;content:string;alternates:{locale:string;url:string}[];schema?:unknown;noindex?:boolean;image?:string;heading?:string;parent?:{name:string;url:string}}){
 let html=shell.replace(/<title>[\s\S]*?<\/title>/i,'').replace(/<meta\s+(?:name|property)="(?:description|robots|og:[^"]+|twitter:[^"]+)"[\s\S]*?>/gi,'').replace(/<link\s+rel="(?:canonical|alternate)"[^>]*>/gi,'')
 const heading=data.heading||data.title,isHome=!data.url.includes('/academy'),title=escapeHtml(data.title),description=escapeHtml(data.description),url=escapeHtml(data.url)
 const structure=data.noindex?undefined:{'@context':'https://schema.org','@graph':[organization,website,...(isHome?[]:[{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Lingo3',item:origin+'/'},{'@type':'ListItem',position:2,name:'Academy',item:`${origin}/academy?lang=${data.locale}`},...(data.parent?[{'@type':'ListItem',position:3,name:data.parent.name,item:data.parent.url}]:[]),...(data.url.includes('/academy/')?[{'@type':'ListItem',position:data.parent?4:3,name:heading,item:data.url}]:[])]}]),...(data.schema?[data.schema]:[])]}
 // The crawlable text sits inside #root until the app mounts. Show a loading indicator instead of that unstyled page
 // (it looked like a broken, frozen refresh on slow phones); visitors without JavaScript still get the text.
 // Only until then: the app's own front door is a <main> in #root too, and an unscoped rule left it invisible.
 const loadingStyle=`<style>#root:not([data-lingo-mounted])>main{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}#root:not([data-lingo-mounted])::before{content:"Lingo3 …";display:block;padding:38vh 0 0;text-align:center;font:600 20px system-ui,sans-serif;color:#6b6f8a}</style><noscript><style>#root:not([data-lingo-mounted])>main{position:static;width:auto;height:auto;overflow:visible;clip:auto;white-space:normal}#root:not([data-lingo-mounted])::before{display:none!important}</style></noscript>`
 const head=loadingStyle+`<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}"><meta name="robots" content="${data.noindex?'noindex, nofollow':'index, follow, max-image-preview:large'}"><meta property="og:site_name" content="Lingo3"><meta property="og:locale" content="${ogLocales[data.locale]||'en_GB'}"><meta property="og:type" content="${(data.schema as Record<string,unknown>|undefined)?.['@type']==='Article'?'article':'website'}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}"><meta property="og:image" content="${escapeHtml(data.image||origin+'/og-image.png')}">${data.image?'':'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${description}">${data.alternates.map(a=>`<link rel="alternate" hreflang="${a.locale}" href="${escapeHtml(a.url)}">`).join('')}${structure?`<script type="application/ld+json">${jsonLd(structure)}</script>`:''}`
 return html.replace('<html lang="en">',`<html lang="${data.locale}" dir="${data.locale==='fa'?'rtl':'ltr'}">`).replace('</head>',head+'</head>').replace('<div id="root"></div>',`<div id="root"><main style="max-width:850px;margin:auto;padding:24px;font-family:system-ui;line-height:1.8"><nav><a href="${data.locale==='en'?'/':'/?lang='+data.locale}">Lingo3</a> · <a href="/academy?lang=${data.locale}">${escapeHtml(names[data.locale].home)}</a> · <a href="/academy/posts?lang=${data.locale}">${escapeHtml(names[data.locale].posts)}</a></nav><h1>${escapeHtml(heading)}</h1>${data.content}</main></div>`)
}
export default async function handler(req:{method?:string;url?:string;query:Record<string,string|string[]|undefined>},res:{setHeader:(k:string,v:string)=>void;status:(s:number)=>{send:(s:string)=>void}}){
 if(req.method!=='GET'&&req.method!=='HEAD')return res.status(405).send('Method not allowed')
 const q=(k:string)=>{const v=req.query[k];return Array.isArray(v)?v[0]:v??''},lang=locales.includes(q('lang'))?q('lang'):'en'
 const root=q('root')==='1';const suffix=q('route').replace(/^\/+|\/+$/g,''),route=suffix?'/' + suffix:''
 try{
 if(q('sitemap')==='1'){
  const urls=new Map<string,string|undefined>(locales.map(l=>[homeUrl(l),undefined])),articleLocales=new Set<string>();urls.set(origin+'/showcase.html',undefined);urls.set(origin+'/privacy',undefined);let complete=true
  for(const l of locales)for(const r of ['','/posts','/courses','/teachers','/about','/path','/pricing','/resources','/contact'].filter(r=>r!=='/posts'&&(ACADEMY_MARKETPLACE_VISIBLE||!MARKETPLACE_ROUTES.includes(r.slice(1)))))urls.set(`${origin}/academy${r}?lang=${l}`,undefined)
  // A slow database must not turn the sitemap into the app's HTML: the fixed pages are always listed.
  try{for(const table of ACADEMY_MARKETPLACE_VISIBLE?['academy_post_translations','academy_courses','academy_teachers']:['academy_post_translations']){
   for(let offset=0;offset<50000;offset+=1000){
    const query=table==='academy_post_translations'?'select=post_id,locale,body,updated_at&status=eq.published&order=post_id,locale':table==='academy_courses'?'select=id,title_i18n,description_i18n&status=eq.active&order=id':'select=id,intro_i18n&status=eq.active&order=id'
    const batch=await rows(table,`${query}&limit=1000&offset=${offset}`)
    for(const x of batch)if(table==='academy_post_translations'){if(indexableArticle(x)){articleLocales.add(x.locale);urls.set(`${origin}/academy/posts/${x.post_id}?lang=${x.locale}`,x.updated_at)}}else for(const l of authoredLocales(table==='academy_courses'?'courses':'teachers',x))urls.set(`${origin}/academy/${table==='academy_courses'?'courses':'teachers'}/${x.id}?lang=${l}`,undefined)
    if(batch.length<1000)break
   }
  }}catch{complete=false}
  for(const l of articleLocales)urls.set(`${origin}/academy/posts?lang=${l}`,undefined)
  res.setHeader('Content-Type','application/xml; charset=utf-8');res.setHeader('Cache-Control',complete?'public, s-maxage=900, stale-while-revalidate=3600':'no-store');return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...urls].map(([u,updated])=>`<url><loc>${escapeHtml(u)}</loc>${updated?`<lastmod>${escapeHtml(updated)}</lastmod>`:''}</url>`).join('')}</urlset>`)
 }
 let shell:string
 try{shell=await readFile(path.join(process.cwd(),'dist/index.html'),'utf8')}catch{const r=await fetch(origin+'/index.html',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('Shell unavailable');shell=await r.text()}
 const parts=suffix.split('/'),kind=parts[0]||'home',id=parts[1],home=HOME_PAGE[lang as PublicLocale],text=ACADEMY_MARKETPLACE_VISIBLE?undefined:ACADEMY_PAGES[lang as PublicLocale][kind as 'home'],url=root?homeUrl(lang):`${origin}/academy${route}?lang=${lang}`
 let title=root?home.title:text?.title||names[lang][kind]||names[lang].home,heading:string|undefined=root?home.heading:text?.heading,parent:{name:string;url:string}|undefined,description=root?home.description:text?.description||defaultDescriptions[lang]?.[kind]||title,content='',schema:unknown,alternates=root?locales.map(l=>({locale:l,url:homeUrl(l)})):locales.map(l=>({locale:l,url:`${origin}/academy${route}?lang=${l}`})),noindex=(['my','admin','practice'].includes(kind)||(!ACADEMY_MARKETPLACE_VISIBLE&&MARKETPLACE_ROUTES.includes(kind)))&&!root,status=200,image:string|undefined
 if(root){
  content=`<p>${escapeHtml(home.description)}</p><h2>${escapeHtml(home.featuresTitle)}</h2><ul>${home.features.map(([t,b])=>`<li><h3>${escapeHtml(t)}</h3><p>${escapeHtml(b)}</p></li>`).join('')}</ul><p><a href="/showcase.html">${escapeHtml(home.more)}</a></p><nav>${locales.map(l=>`<a href="${l==='en'?'/':'/?lang='+l}" hreflang="${l}">${languageNames[l]}</a>`).join(' · ')}</nav>`
  schema={'@type':'WebApplication',name:'Lingo3',description,url,inLanguage:lang,applicationCategory:'EducationalApplication',operatingSystem:'Any',browserRequirements:'Requires JavaScript',image:origin+'/og-image.png',publisher:{'@id':origin+'/#organization'}}
 }
 else if(noindex){/* hidden or private page: plain shell, no catalogue text */}
 else if(id&&['posts','courses','teachers'].includes(kind)){
  if(!/^[0-9a-f-]{36}$/i.test(id)){status=404;noindex=true}else if(kind==='posts'){
   const translations=await rows('academy_post_translations',`select=*&post_id=eq.${id}&status=eq.published`),x=translations.find(x=>x.locale===lang)
   alternates=translations.filter(indexableArticle).map(x=>({locale:x.locale,url:`${origin}/academy/posts/${id}?lang=${x.locale}`}))
   if(!x){status=404;noindex=true;content='<p>Translation not published.</p>'}else{
    heading=x.title;title=`${x.title} | Lingo3 Academy`;parent={name:names[lang].posts,url:`${origin}/academy/posts?lang=${lang}`};description=(x.description||x.body).replace(/\s+/g,' ').trim().slice(0,180);noindex=!indexableArticle(x);content=`<article>${x.body.split(/\n\s*\n/).map((s:string)=>`<p style="white-space:pre-wrap">${escapeHtml(s)}</p>`).join('')}${x.video_url?`<a href="${escapeHtml(x.video_url)}" rel="noopener noreferrer">YouTube / Instagram</a>`:''}<p>${x.keywords.map(escapeHtml).join(' · ')}</p></article>`
    schema={'@context':'https://schema.org','@type':'Article',headline:heading,description,inLanguage:lang,datePublished:x.published_at,dateModified:x.updated_at,mainEntityOfPage:url,keywords:x.keywords,author:{'@id':origin+'/#organization'},publisher:{'@id':origin+'/#organization'},image:origin+'/og-image.png'}
   }
  }else{
   const table=kind==='courses'?'academy_courses':'academy_teachers',fields=kind==='courses'?'id,title_i18n,description_i18n,topics_i18n':'id,display_name,display_name_i18n,intro_i18n,photo_url'
   const x=(await rows(table,`select=${fields}&id=eq.${id}&status=eq.active`))[0]
   if(!x){status=404;noindex=true}else{const contentLocales=authoredLocales(kind as 'courses'|'teachers',x);alternates=contentLocales.map(l=>({locale:l,url:`${origin}/academy/${kind}/${id}?lang=${l}`}));if(!contentLocales.includes(lang))noindex=true;title=kind==='courses'?(x.title_i18n[lang]||x.title_i18n.en):(x.display_name_i18n?.[lang]||x.display_name);description=(kind==='courses'?x.description_i18n:x.intro_i18n)?.[lang]||(kind==='courses'?x.description_i18n:x.intro_i18n)?.en||'';image=x.photo_url||undefined;content=`<p>${escapeHtml(description)}</p>`;if(x.topics_i18n)content+=`<ul>${(x.topics_i18n[lang]||[]).map((s:string)=>`<li>${escapeHtml(s)}</li>`).join('')}</ul>`;schema=kind==='courses'?{'@context':'https://schema.org','@type':'Course',name:title,description,inLanguage:lang,url,provider:{'@type':'Organization',name:'Lingo3 Academy',url:origin+'/academy'}}:{'@context':'https://schema.org','@type':'Person',name:title,description,url,image:image||undefined,worksFor:{'@type':'Organization',name:'Lingo3 Academy',url:origin+'/academy'}}}
  }
 }else if(!id&&kind==='posts'){
  const entries=await rows('academy_post_translations',`select=post_id,title,description,body&locale=eq.${lang}&status=eq.published&order=published_at.desc&limit=100`)
  if(!entries.some(indexableArticle))noindex=true // an empty list is not a search result; it returns by itself with the first article
  content=entries.map(x=>`<article><h2><a href="/academy/posts/${x.post_id}?lang=${lang}">${escapeHtml(x.title)}</a></h2><p>${escapeHtml(x.description)}</p></article>`).join('')
 }else if(!id&&['courses','teachers'].includes(kind)){
  const course=kind==='courses',entries=await rows(course?'academy_courses':'academy_teachers',`select=${course?'id,title_i18n,description_i18n':'id,display_name,display_name_i18n,intro_i18n'}&status=eq.active&limit=100`)
  content=entries.map(x=>`<article><h2><a href="/academy/${kind}/${x.id}?lang=${lang}">${escapeHtml(course?(x.title_i18n[lang]||x.title_i18n.en):(x.display_name_i18n?.[lang]||x.display_name))}</a></h2><p>${escapeHtml((course?x.description_i18n:x.intro_i18n)?.[lang]||'')}</p></article>`).join('')
 }else if(!names[lang][kind]&&!noindex){status=404;noindex=true}
 if(!noindex&&status===200){
  const entityType=root?'app':id?({posts:'post',courses:'course',teachers:'teacher'} as Record<string,string>)[kind]:'page'
  const entityId=root?'home':id||kind
  if(entityType){const overrides=await rows('academy_seo_settings',`select=title,description,image_url,target_keywords&entity_type=eq.${entityType}&entity_id=eq.${encodeURIComponent(entityId)}&locale=eq.${lang}&limit=1`)
   const meta=overrides[0]
   if(meta){if(meta.title)title=meta.title;if(meta.description)description=meta.description;if(meta.image_url)image=meta.image_url}
  }
  if(schema&&typeof schema==='object'){const type=(schema as Record<string,unknown>)['@type'];schema={...(schema as Record<string,unknown>),...(type==='Article'?{headline:heading}:type==='WebApplication'?{}:{name:title}),description,...(image?{image}:{} )}}
 }
 if(!content&&!noindex)content=`<p>${escapeHtml(description)}</p><nav>${['path','courses','teachers','posts','about','contact'].filter(r=>ACADEMY_MARKETPLACE_VISIBLE||!MARKETPLACE_ROUTES.includes(r)).map(r=>`<p><a href="/academy/${r}?lang=${lang}">${escapeHtml(names[lang][r])}</a></p>`).join('')}</nav>`
 if(process.env.VITE_BETA==='1')noindex=true // the beta site must never compete with the real one
 if(noindex)alternates=[]
 else if(alternates.length>1){const fallback=alternates.find(a=>a.locale==='en');if(fallback)alternates=[...alternates,{locale:'x-default',url:fallback.url}]}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control',noindex?'private, no-store':'public, s-maxage=900, stale-while-revalidate=3600');res.setHeader('X-Robots-Tag',noindex?'noindex, nofollow':'index, follow, max-image-preview:large')
 return res.status(status).send(renderPage(shell,{title,description,locale:lang,url,content,alternates,schema,noindex,image,heading,parent}))
 }catch{
 // Fail open for every page, not only "/": a refresh must still open the app when the database or the
 // shell lookup is slow. The browser app loads its own data; only the crawlable server text is skipped.
 let fallback=''
 try{fallback=await readFile(path.join(process.cwd(),'dist/index.html'),'utf8')}catch{try{const r=await fetch(origin+'/index.html',{signal:AbortSignal.timeout(3000)});if(r.ok)fallback=await r.text()}catch{}}
 if(fallback){res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.status(200).send(fallback)}
 res.setHeader('Cache-Control','no-store');res.setHeader('Retry-After','60');return res.status(503).send('Content temporarily unavailable. Please retry.')}
}
