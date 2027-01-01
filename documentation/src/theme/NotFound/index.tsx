import useBaseUrl from '@docusaurus/useBaseUrl'
import NotFound from '@theme-original/NotFound'
import type NotFoundType from '@theme/NotFound'
import type { WrapperProps } from '@docusaurus/types'
import { useEffect, type ReactNode } from 'react'
import { demoAddressFor } from '../../../../packages/editor/src/editing/demoAddress'

export default function NotFoundWrapper(props: WrapperProps<typeof NotFoundType>): ReactNode {
  const demoPath = useBaseUrl('/demo/')

  useEffect(() => {
    const address = demoAddressFor(window.location.pathname, window.location.search, demoPath)
    if (address) window.location.replace(address + window.location.hash)
  }, [demoPath])

  return <NotFound {...props} />
}
