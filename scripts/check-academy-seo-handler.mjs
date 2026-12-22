import './lib/loose-source.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
// D-12: while courses and teachers are hidden their pages are noindex and left out of the sitemap.
const marketplaceVisible=/ACADEMY_MARKETPLACE_VISIBLE: boolean = true/.test(fs.readFileSync('src/academy/visibility.ts','utf8'))
const courseId='11111111-1111-4111-8111-111111111111',teacherId='22222222-2222-4222-8222-222222222222',postId='33333333-3333-4333-8333-333333333333'
const course={id:courseId,status:'active',title_i18n:{en:'Swedish A1',fa:'سوئدی A1',sv:'Svenska A1',de:''},description_i18n:{en:'Learn Swedish',fa:'آموزش سوئدی',sv:'Lär dig svenska',de:''},topics_i18n:{en:['Greetings'],fa:['سلام'],sv:['Hälsningar']}}
const teacher={id:teacherId,status:'active',display_name:'Teacher X',display_name_i18n:{en:'Teacher X'},intro_i18n:{en:'Teaching Swedish',fa:'آموزش سوئدی',sv:'',de:''},photo_url:null}
const translation={post_id:postId,locale:'fa',title:'مقاله فارسی',description:'توضیح مقاله',body:'متن مقاله '.repeat(40),keywords:['آموزش'],status:'published',published_at:'2026-11-20T00:00:00Z',updated_at:'2026-11-20T00:00:00Z'}
const metadata=[{entity_type:'page',entity_id:'home',locale:'fa',title:'آکادمی سوئدی آنلاین',description:'دوره‌های خصوصی و گروهی برای یادگیری زبان',image_url:null,target_keywords:['سوئدی']},{entity_type:'course',entity_id:courseId,locale:'en',title:'Online Swedish A1 | Lingo3 Academy',description:'Qualified Swedish teachers and practical online A1 lessons.',image_url:null,target_keywords:['Swedish']}]
process.env.SUPABASE_URL='https://test.invalid';process.env.SUPABASE_ANON_KEY='public-test-key'
let articles=[translation]
globalThis.fetch=async raw=>{
 const u=new URL(raw)
 if(u.pathname.endsWith('/academy_seo_settings')){
  return {ok:true,json:async()=>metadata.filter(x=>!u.searchParams.has('entity_type')||('eq.'+x.entity_type)===u.searchParams.get('entity_type')).filter(x=>!u.searchParams.has('entity_id')||('eq.'+x.entity_id)===u.searchParams.get('entity_id')).filter(x=>!u.searchParams.has('locale')||('eq.'+x.locale)===u.searchParams.get('locale'))}
 }
 if(u.pathname.endsWith('/academy_courses'))return {ok:true,json:async()=>u.searchParams.has('id')&&u.searchParams.get('id')!=='eq.'+courseId?[]:[course]}
 if(u.pathname.endsWith('/academy_teachers'))return {ok:true,json:async()=>u.searchParams.has('id')&&u.searchParams.get('id')!=='eq.'+teacherId?[]:[teacher]}
 if(u.pathname.endsWith('/academy_post_translations'))return {ok:true,json:async()=>u.searchParams.has('locale')&&u.searchParams.get('locale')!=='eq.fa'?[]:articles}
 throw Error('Unexpected fetch '+raw)
}
const shell='<html lang="en"><head><title>Old</title></head><body><div id="root"></div></body></html>'
const output=path.resolve('node_modules/.cache/seo-api-handler-test.mjs');fs.mkdirSync(path.dirname(output),{recursive:true})
await build({entryPoints:['api/academy-page.ts'],outfile:output,bundle:true,platform:'node',format:'esm',plugins:[{name:'shell',setup(build){
 build.onResolve({filter:/^node:fs\/promises$/},()=>({path:'mockfs',namespace:'mock'}))
 build.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const readFile=async()=>'+JSON.stringify(shell)}))
}}]})
const {default:handler}=await import('file://'+output)
async function request(query){const result={status:0,headers:{},body:''};await handler({method:'GET',query},{setHeader(k,v){result.headers[k]=v},status(code){result.status=code;return {send(body){result.body=body}}}});return result}
try{
 const landing=await request({route:'',lang:'fa'})
 assert.equal(landing.status,200)
 assert(landing.body.includes('<title>آکادمی سوئدی آنلاین</title>'))
 assert(landing.body.includes('name="description" content="دوره‌های خصوصی و گروهی'))
 assert(landing.body.includes('rel="canonical" href="https://lingo3.com/academy?lang=fa"'))
 if(marketplaceVisible){
 const courseEn=await request({route:'courses/'+courseId,lang:'en'})
 assert.equal(courseEn.status,200)
 assert(courseEn.body.includes('Online Swedish A1 | Lingo3 Academy'))
 assert(courseEn.body.includes('"@type":"Course"'))
 assert(!courseEn.body.includes('hreflang="de"'))
 const courseDe=await request({route:'courses/'+courseId,lang:'de'})
 assert.equal(courseDe.status,200)
 assert(courseDe.body.includes('noindex, nofollow'))
 const teacherDe=await request({route:'teachers/'+teacherId,lang:'de'})
 assert(teacherDe.body.includes('noindex, nofollow'))
 const activeTeacher=await request({route:'teachers/'+teacherId,lang:'fa'})
 assert(!activeTeacher.body.includes('noindex, nofollow'))
 const missing=await request({route:'teachers/00000000-0000-4000-8000-000000000000',lang:'en'})
 assert.equal(missing.status,404)
 assert(missing.body.includes('noindex, nofollow'))
 const sitemap=await request({sitemap:'1'})
 assert.equal(sitemap.status,200)
 assert(sitemap.body.includes('/academy/courses/'+courseId+'?lang=fa'))
 assert(!sitemap.body.includes('/academy/courses/'+courseId+'?lang=de'))
 assert(!sitemap.body.includes('/academy/teachers/'+teacherId+'?lang=de'))
 assert(sitemap.body.includes('/academy/posts/'+postId+'?lang=fa'))
 assert(!sitemap.body.includes('/academy/admin'))
 }else{
  for(const route of ['courses','teachers','pricing','courses/'+courseId,'teachers/'+teacherId]){
   const hiddenPage=await request({route,lang:'en'})
   assert.equal(hiddenPage.status,200)
   assert(hiddenPage.body.includes('noindex, nofollow'),'Hidden catalogue page must be noindex: '+route)
   assert(!hiddenPage.body.includes('Swedish A1')&&!hiddenPage.body.includes('Teacher X'),'Hidden catalogue page must not print catalogue text: '+route)
  }
  const sitemap=await request({sitemap:'1'})
  assert.equal(sitemap.status,200)
  assert(!/\/academy\/(courses|teachers|pricing)/.test(sitemap.body),'Sitemap must leave out the hidden catalogue')
  assert(sitemap.body.includes('/academy/posts/'+postId+'?lang=fa'))
  assert(sitemap.body.includes('/academy/path?lang=en'))
  const academyHome=await request({route:'',lang:'en'})
  assert(!/href="\/academy\/(courses|teachers)/.test(academyHome.body),'Academy home text must not link to the hidden catalogue')
 }
 const app=await request({root:'1'})
 assert.equal(app.status,200)
 assert(app.body.includes('rel="canonical" href="https://lingo3.com/"'))
 // The front page exists in four languages, each with its own address, text and canonical.
 const homes={en:'https://lingo3.com/',fa:'https://lingo3.com/?lang=fa',sv:'https://lingo3.com/?lang=sv',de:'https://lingo3.com/?lang=de'}
 const titles=new Set()
 for(const [lang,url] of Object.entries(homes)){
  const page=await request({root:'1',lang})
  assert(page.body.includes(`rel="canonical" href="${url}"`),'Front page canonical: '+lang)
  assert(page.body.includes(`<html lang="${lang}"`))
  for(const [other,link] of Object.entries(homes))assert(page.body.includes(`hreflang="${other}" href="${link}"`))
  assert(page.body.includes('hreflang="x-default" href="https://lingo3.com/"'))
  assert(page.body.includes('"@type":"WebSite"')&&page.body.includes('"@type":"WebApplication"')&&!page.body.includes('BreadcrumbList'))
  assert.equal((page.body.match(/<h1>/g)||[]).length,1)
  titles.add(page.body.match(/<title>(.*?)<\/title>/)[1])
 }
 assert.equal(titles.size,4,'Every language needs its own title')
 // (The Persian Academy home is skipped: its title comes from the admin override in the fixture above.)
 // Search text must not promise courses or teachers while they are hidden (D-12).
 if(!marketplaceVisible)for(const lang of Object.keys(homes))for(const query of [{root:'1',lang},...(lang==='fa'?[]:['']).concat('about','path','contact').map(route=>({route,lang}))]){
  const page=await request(query)
  assert(!/teacher|\bcourses?\b|private lesson|(?<!\p{L})lärare(?!\p{L})|kurser|Lehrkr|Kurse\b|استاد|دوره/iu.test(page.body),'Hidden catalogue mentioned: '+JSON.stringify(query))
 }
 // Articles: listed with a date when they have real text; stubs and empty lists stay out of search.
 const fullSitemap=await request({sitemap:'1'})
 for(const url of Object.values(homes))assert(fullSitemap.body.includes(`<loc>${url}</loc>`))
 assert(fullSitemap.body.includes('<lastmod>2026-11-20T00:00:00Z</lastmod>'))
 assert(fullSitemap.body.includes('/academy/posts?lang=fa')&&!fullSitemap.body.includes('/academy/posts?lang=de'))
 const article=await request({route:'posts/'+postId,lang:'fa'})
 assert(article.body.includes('<title>مقاله فارسی | Lingo3 Academy</title>')&&article.body.includes('<h1>مقاله فارسی</h1>'))
 assert(!article.body.includes('noindex')&&article.body.includes('"position":4'))
 assert((await request({route:'posts',lang:'de'})).body.includes('noindex, nofollow'),'Empty article list must stay out of search')
 articles=[{...translation,body:'v2'}]
 assert((await request({route:'posts/'+postId,lang:'fa'})).body.includes('noindex, nofollow'),'Stub article must stay out of search')
 assert(!(await request({sitemap:'1'})).body.includes('/academy/posts'))
 articles=[translation]
 process.env.VITE_BETA='1'
 assert((await request({root:'1'})).body.includes('noindex, nofollow'),'Beta site must stay out of search')
 delete process.env.VITE_BETA
 // App screens are private tools served as one shell; vercel.json keeps them out of search by address.
 const rule=JSON.parse(fs.readFileSync('vercel.json','utf8')).headers.find(h=>h.headers.some(x=>x.key==='X-Robots-Tag'))
 const matches=url=>new RegExp('^'+rule.source+'$').test(url)
 for(const url of ['/settings','/words','/library','/invite/Sara','/no-such-page'])assert(matches(url),'App screen must be noindex: '+url)
 for(const url of ['/','/academy','/academy/path','/privacy','/showcase.html','/og-image.png','/sitemap.xml','/assets/index-a.js'])assert(!matches(url),'Public address must stay indexable: '+url)
 // A refresh must open the app even when the database is down: every route falls back to the plain shell.
 const realFetch=globalThis.fetch;globalThis.fetch=async()=>{throw new Error('database down')}
 try{
  for(const query of [{route:'',lang:'en'},{route:'courses/'+courseId,lang:'en'},{route:'teachers',lang:'fa'}]){
   const down=await request(query)
   assert.equal(down.status,200,'Refresh must not return an error page when the database is down')
   assert(!/temporarily unavailable/i.test(down.body))
   assert.match(down.headers['Cache-Control'],/no-store/)
  }
  const sitemapDown=await request({sitemap:'1'})
  assert.match(sitemapDown.headers['Content-Type'],/xml/,'Sitemap stays XML when the database is down')
  assert.match(sitemapDown.headers['Cache-Control'],/no-store/)
 }finally{globalThis.fetch=realFetch}
 console.log('PASS SEO server: saved admin metadata, published multilingual canonical/hreflang, missing locale noindex, sitemap, drafts and private exclusions.')
}finally{fs.rmSync(output,{force:true})}
