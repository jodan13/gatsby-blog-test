import React from "react"
import { rhythm } from "../utils/typography"
import { siteMetadata } from "../site"

const Bio = () => {
  const { author, social } = siteMetadata
  return (
    <div
      style={{
        display: `flex`,
        marginBottom: rhythm(2.5),
      }}
    >
      <img
        src="/avatar-50.jpg" srcSet="/avatar-50.jpg 1x, /avatar-100.jpg 2x" width={50} height={50}
        alt={author.name}
        style={{
          marginRight: rhythm(1 / 2),
          marginBottom: 0,
          minWidth: 50,
          borderRadius: `100%`,
        }}
      />
      <p>
        Written by <strong>{author.name}</strong> {author.summary}
        {` `}
        <a href={`https://twitter.com/${social.twitter}`}>
          You should follow him on Twitter
        </a>
      </p>
    </div>
  )
}

export default Bio
