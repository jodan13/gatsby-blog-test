import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Helmet from 'react-helmet'
import Home from './pages/index'
import Post from './templates/blog-post'
import Missing from './pages/404'
import typography from './utils/typography'
import { siteMetadata } from './site'

export const site = {siteMetadata}
export function documentFor(pathname, posts, index) {
  const Page = pathname === '/' ? Home : index == null ? Missing : Post
  const data = {site, markdownRemark:posts[index], allMarkdownRemark:{edges:posts.map(node=>({node}))}}
  const body = renderToStaticMarkup(<Page data={data} location={{pathname}}
    pageContext={{previous:posts[index+1],next:posts[index-1]}}/>)
  const head = Helmet.renderStatic()
  return '<!doctype html>'+renderToStaticMarkup(<html lang="en">
    <head>
      <meta charSet="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
      {head.title.toComponent()}{head.meta.toComponent()}
      <link rel="manifest" href="/manifest.webmanifest"/>
      <link rel="icon" href="/favicon-32x32.png"/>
      <link rel="alternate" type="application/rss+xml" href="/rss.xml"/>
      <style dangerouslySetInnerHTML={{__html: typography.toString()}}/>
      <link rel="stylesheet" href="/style.css"/>
    </head>
    <body dangerouslySetInnerHTML={{__html:body}}/>
  </html>)
}
