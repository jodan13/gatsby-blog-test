import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse} from 'yaml'
import sharp from 'sharp'
const read = path => readFileSync('public/'+path,'utf8')
test('routes, article order, feed and metadata',()=>{
  const index=read('index.html')
  let previous=-1
  for(const slug of ['new-beginnings','my-second-post','hello-world']){
    const i=index.indexOf('href="/'+slug+'/"')
    assert.ok(i>previous)
    previous=i
    assert.ok(read('rss.xml').includes('/'+slug+'/</link>'))
    assert.match(read(slug+'/index.html'),/property="og:title"/)
  }
  assert.match(read('404.html'),/Not Found/)
})
test('original image and responsive copies',async()=>{
  const page=read('hello-world/index.html')
  assert.match(page,/href="\/hello-world\/salty_egg.jpg"/)
  for(const [,name,width] of page.matchAll(/(\/hello-world\/[^ ]+\.jpg) (\d+)w/g))
    assert.equal((await sharp('public'+name).metadata()).width,Number(width))
  assert.match(page,/148w/)
  for(const icon of JSON.parse(read('manifest.webmanifest')).icons)
    assert.equal((await sharp('public'+icon.src).metadata()).width,parseInt(icon.sizes))
})
test('CMS entry point and Git Gateway',()=>{
  assert.equal(parse(read('admin/config.yml')).backend.name,'git-gateway')
  for(const script of ['netlify-identity.js','decap-cms.js']) assert.ok(read('admin/'+script).length>1000)
})
