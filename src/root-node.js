import collapseWhitespace from './collapse-whitespace'
import HTMLParser from './html-parser'
import { isBlock, isVoid } from './utilities'

export default function RootNode (input, options) {
  let root
  if (typeof input === 'string') {
    const doc = htmlParser().parseFromString(
      // DOM parsers arrange elements in the <head> and <body>.
      // Wrapping in a custom element ensures elements are reliably arranged in
      // a single element.
      '<x-turndown id="turndown-root">' + input + '</x-turndown>',
      'text/html'
    )
    root = doc.getElementById('turndown-root')
  } else {
    root = input.cloneNode(true)
  }
  mergeAdjacentCode(root)
  collapseWhitespace({
    element: root,
    isBlock,
    isVoid,
    isPre: options.preformattedCode ? isPreOrCode : null
  })

  return root
}

let _htmlParser
function htmlParser () {
  _htmlParser = _htmlParser || new HTMLParser()
  return _htmlParser
}

function isPreOrCode (node) {
  return node.nodeName === 'PRE' || node.nodeName === 'CODE'
}

// Markdown has no way to write two code spans back to back: the closing
// delimiter of the first and the opening one of the second join into a single
// run of backticks, which readers parse as part of one span. Merge sibling
// <code> elements into one so the output keeps their combined text.
function mergeAdjacentCode (root) {
  const codes = root.getElementsByTagName('code')
  const list = []
  for (let i = 0; i < codes.length; i++) list.push(codes[i])

  for (let i = 0; i < list.length; i++) {
    const code = list[i]
    if (!code.parentNode || code.parentNode.nodeName === 'PRE') continue
    while (code.nextSibling && code.nextSibling.nodeName === 'CODE') {
      const next = code.nextSibling
      while (next.firstChild) code.appendChild(next.firstChild)
      code.parentNode.removeChild(next)
    }
  }
}
