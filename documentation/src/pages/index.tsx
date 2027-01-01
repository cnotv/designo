import Link from '@docusaurus/Link'
import useBaseUrl from '@docusaurus/useBaseUrl'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import Heading from '@theme/Heading'
import Layout from '@theme/Layout'
import type { ReactNode } from 'react'

export default function StartPage(): ReactNode {
  const { siteConfig } = useDocusaurusContext()
  // The demo and Storybook are built beside the docs, so they are not pages Docusaurus can route to.
  const demoAddress = useBaseUrl('/demo/')
  const storybookAddress = useBaseUrl('/storybook/')

  return (
    <Layout description={siteConfig.tagline}>
      <main className="container margin-vert--xl">
        <Heading as="h1">{siteConfig.title}</Heading>
        <p className="margin-bottom--lg">{siteConfig.tagline}.</p>
        <div className="row">
          <div className="col col--4 margin-bottom--lg">
            <Link className="card padding--lg start-page-card" to="/introduction">
              <Heading as="h2">Docs</Heading>
              <p>
                Run it on your own server, connect an agent, and see how the pieces fit together.
              </p>
            </Link>
          </div>
          <div className="col col--4 margin-bottom--lg">
            <a className="card padding--lg start-page-card" href={demoAddress}>
              <Heading as="h2">Demo</Heading>
              <p>
                Try the editor on sample files. It has no server, so it is not a place to keep work.
              </p>
            </a>
          </div>
          <div className="col col--4 margin-bottom--lg">
            <a className="card padding--lg start-page-card" href={storybookAddress}>
              <Heading as="h2">Storybook</Heading>
              <p>Look at each part of the editor on its own, and watch the stories act it out.</p>
            </a>
          </div>
        </div>
      </main>
    </Layout>
  )
}
