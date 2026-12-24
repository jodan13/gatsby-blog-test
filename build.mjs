import { build } from 'esbuild'
import { cp, readdir, readFile } from 'node:fs/promises'
import { basename, dirname, extname, resolve, sep } from 'node:path'
import sharp from 'sharp'
import MarkdownIt from 'markdown-it'
import { parse } from 'yaml'
import Prism from 'prismjs'
import { out, render, write, run } from './common.mjs'

const md = new MarkdownIt({typographer:true, highlight(source,language) {
  return Object.hasOwn(Prism.languages,language) && Prism.languages[language]
    ? Prism.highlight(source,Prism.languages[language],language) : ''
}})
const escape = md.utils.escapeHtml
const image = md.renderer.rules.image
md.renderer.rules.image = (tokens,i,...args) => {
  const markup = image(tokens,i,...args)
  if (!tokens[i].attrGet('srcset') || tokens.slice(0,i).filter(t=>t.type.startsWith('link_')).reduce((n,t)=>n+t.nesting,0)) return markup
  return '<a class="gatsby-resp-image-link" href="'+escape(tokens[i].attrGet('src'))+'">'+markup+'</a>'
}
const date = new Intl.DateTimeFormat('en-US',{month:'long',day:'2-digit',year:'numeric',timeZone:'UTC'})

async function article(file) {
  const source = await readFile('content/blog/'+file,'utf8')
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source)
  if (!match) throw Error('Missing front matter in '+file)
  const meta = parse(match[1])
  const slug = file.split(sep).join('/').replace(/(?:\/index)?\.md$/,'')
  if (!/^[\p{Letter}\p{Number}_/-]+$/u.test(slug)) throw Error('Invalid slug: '+slug)
  const tokens = md.parse(match[2],{})
  for (const token of tokens.flatMap(t=>t.children||[])) {
    if (!['image','link_open'].includes(token.type)) continue
    const field = token.type === 'image' ? 'src' : 'href'
    const value = token.attrGet(field)
    if (!value || /^(?:[a-z]+:|\/|#)/i.test(value)) continue
    const local = resolve('content/blog',dirname(file),decodeURIComponent(value))
    if (!local.startsWith(resolve('content/blog')+sep)) throw Error('Invalid asset path')
    const asset = slug+'/'+basename(local)
    await write(asset,await readFile(local))
    token.attrSet(field,'/'+asset)
    if (field !== 'src' || !/^\.(png|jpe?g|webp)$/i.test(extname(local))) continue
    const {width,height} = await sharp(local).metadata()
    const sources = []
    for (const w of [...new Set([148,295,590,885,1180].map(x=>Math.min(width,x)))]) {
      const name = slug+'/'+w+'-'+basename(local)
      await write(name,await sharp(local).resize(w).toBuffer())
      sources.push('/'+name+' '+w+'w')
    }
    token.attrSet('srcset',sources.join(', '))
    token.attrSet('sizes','(max-width: 590px) 100vw, 590px')
    token.attrSet('width',String(Math.min(590,width)))
    token.attrSet('height',String(Math.round(height*Math.min(590,width)/width)))
  }
  const body = md.renderer.render(tokens,md.options,{})
  const plain = body.replace(/<[^>]+>/g,'').trim().replace(/\s+/g,' ')
  const published = new Date(meta.date)
  return {fields:{slug:'/'+slug+'/'}, published, html:body,
    excerpt:plain.length>140 ? plain.slice(0,140).replace(/\s+\S*$/,'')+'…' : plain,
    frontmatter:{...meta,date:date.format(published)}}
}

await run(async () => {
  const {site:{siteMetadata:site},documentFor} = await render('src/document.js')
  const files = await readdir('content/blog',{recursive:true})
  const posts = await Promise.all(files.filter(name=>name.endsWith('.md')).map(article))
  posts.sort((a,b)=>b.published-a.published)
  if(new Set(posts.map(p=>p.fields.slug)).size!==posts.length) throw Error('Duplicate slug')
  await cp('static',out,{recursive:true})
  for (const [i,post] of posts.entries()) {
    const route=post.fields.slug
    await write(route.slice(1)+'index.html',documentFor(route,posts,i))
  }
  await write('index.html',documentFor('/',posts))
  const missing=documentFor('/404/',posts)
  await write('404/index.html',missing)
  await write('404.html',missing)
  const items = posts.map(p=>{
    const link = escape(new URL(p.fields.slug,site.siteUrl).href)
    return '<item><title>'+escape(p.frontmatter.title)+'</title><link>'+link+'</link><guid>'+link+
      '</guid><pubDate>'+p.published.toUTCString()+'</pubDate><description>'+escape(p.frontmatter.description||p.excerpt)+
      '</description><content:encoded>'+escape(p.html)+'</content:encoded></item>'
  })
  await write('rss.xml','<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>'+
    escape(site.title)+'</title><link>'+escape(site.siteUrl)+'</link><description>'+escape(site.description)+'</description>'+items.join('')+'</channel></rss>')
  for(const w of [50,100]) await write('avatar-'+w+'.jpg',await sharp('content/assets/profile-pic.jpg').resize(w,w).toBuffer())
  const icons=[]
  for(const w of [32,48,72,96,144,192,256,384,512]){
    const sizes=w+'x'+w
    const src=w===32?'favicon-32x32.png':'icons/icon-'+sizes+'.png'
    await write(src,await sharp('content/assets/gatsby-icon.png').resize(w,w).toBuffer())
    icons.push({src:'/'+src,sizes,type:'image/png'})
  }
  await write('manifest.webmanifest',JSON.stringify({name:site.title,short_name:'GatsbyJS',start_url:'/',background_color:'#ffffff',theme_color:'#663399',display:'minimal-ui',icons}))
  await build({entryPoints:['src/style.css'],bundle:true,minify:true,outfile:out+'/style.css',loader:{'.woff':'file','.woff2':'file'}})
  parse(await readFile('static/admin/config.yml','utf8'))
  await cp('node_modules/decap-cms/dist',out+'/admin',{recursive:true,filter:p=>!p.endsWith('.map')})
  await cp('node_modules/netlify-identity-widget/build/netlify-identity-widget.js',out+'/admin/netlify-identity.js')
  await write('admin/index.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="none"><title>Content Manager</title></head><body><script src="/admin/netlify-identity.js"></script><script src="/admin/decap-cms.js"></script></body></html>')
})
