import { cloneElement, isValidElement } from 'react'
import OriginalLayout, { generateMetadata as originalGenerateMetadata } from './layout-original'
import SocialLinks from '@/components/SocialLinks'

export function generateMetadata(...args) {
  return originalGenerateMetadata(...args)
}

function isBrandColumn(node) {
  return node.type === 'div' && typeof node.props?.className === 'string' && node.props.className.includes('md:col-span-2')
}

function appendSocial(node, state) {
  if (Array.isArray(node)) return node.map((child) => appendSocial(child, state))
  if (!isValidElement(node) || state.done) return node
  const props = node.props || {}

  if (state.inFooter && isBrandColumn(node)) {
    state.done = true
    const kids = Array.isArray(props.children) ? props.children : [props.children]
    return cloneElement(node, { children: [...kids, <SocialLinks key="dartelm-social" />] })
  }

  if (node.type === 'footer') {
    const inner = { inFooter: true, done: false }
    let children = appendSocial(props.children, inner)
    if (!inner.done) {
      const kids = Array.isArray(children) ? children : [children]
      children = [...kids, <SocialLinks key="dartelm-social" />]
    }
    state.done = true
    return cloneElement(node, { children })
  }

  if (props.children === undefined) return node
  return cloneElement(node, { children: appendSocial(props.children, state) })
}

export default async function RootLayout(props) {
  const tree = await OriginalLayout(props)
  return appendSocial(tree, { inFooter: false, done: false })
}
