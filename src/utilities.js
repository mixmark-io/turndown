export function extend (destination) {
  for (let i = 1; i < arguments.length; i++) {
    const source = arguments[i]
    for (const key in source) {
      if (Object.prototype.hasOwnProperty.call(source, key)) destination[key] = source[key]
    }
  }
  return destination
}

export function repeat (character, count) {
  return Array(count + 1).join(character)
}

// charRegExp: tests one character (a UTF-16 code unit), without the g or y flag

// Index of the first character that charRegExp doesn't match,
// or `end` (default string.length) if all characters before it match
function indexOfFirstNotMatching (string, charRegExp, end) {
  if (end === undefined) end = string.length
  let index = 0
  while (index < end && charRegExp.test(string.charAt(index))) index++
  return index
}

// Index after the last character that charRegExp doesn't match,
// or `start` (default 0) if all characters from it on match.
// Scans from the end to avoid the match-at-end regexp bottleneck, see #370
function indexAfterLastNotMatching (string, charRegExp, start) {
  if (start === undefined) start = 0
  let index = string.length
  while (index > start && charRegExp.test(string.charAt(index - 1))) index--
  return index
}

export function trimMatching (string, leadingCharRegExp, trailingCharRegExp) {
  const start = indexOfFirstNotMatching(string, leadingCharRegExp)
  return string.substring(start, indexAfterLastNotMatching(string, trailingCharRegExp, start))
}

const NEWLINE = /\n/

export function trimLeadingNewlines (string) {
  return string.substring(indexOfFirstNotMatching(string, NEWLINE))
}

export function trimTrailingNewlines (string) {
  return string.substring(0, indexAfterLastNotMatching(string, NEWLINE))
}

export function trimNewlines (string) {
  return trimMatching(string, NEWLINE, NEWLINE)
}

export var blockElements = [
  'ADDRESS', 'ARTICLE', 'ASIDE', 'AUDIO', 'BLOCKQUOTE', 'BODY', 'CANVAS',
  'CENTER', 'DD', 'DIR', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION', 'FIGURE',
  'FOOTER', 'FORM', 'FRAMESET', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER',
  'HGROUP', 'HR', 'HTML', 'ISINDEX', 'LI', 'MAIN', 'MENU', 'NAV', 'NOFRAMES',
  'NOSCRIPT', 'OL', 'OUTPUT', 'P', 'PRE', 'SECTION', 'TABLE', 'TBODY', 'TD',
  'TFOOT', 'TH', 'THEAD', 'TR', 'UL'
]

export function isBlock (node) {
  return is(node, blockElements)
}

export var voidElements = [
  'AREA', 'BASE', 'BR', 'COL', 'COMMAND', 'EMBED', 'HR', 'IMG', 'INPUT',
  'KEYGEN', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR'
]

export function isVoid (node) {
  return is(node, voidElements)
}

export function hasVoid (node) {
  return has(node, voidElements)
}

const meaningfulWhenBlankElements = [
  'A', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TH', 'TD', 'IFRAME', 'SCRIPT',
  'AUDIO', 'VIDEO'
]

export function isMeaningfulWhenBlank (node) {
  return is(node, meaningfulWhenBlankElements)
}

export function hasMeaningfulWhenBlank (node) {
  return has(node, meaningfulWhenBlankElements)
}

function is (node, tagNames) {
  return tagNames.indexOf(node.nodeName) >= 0
}

function has (node, tagNames) {
  return (
    node.getElementsByTagName &&
    tagNames.some(function (tagName) {
      return node.getElementsByTagName(tagName).length
    })
  )
}

const markdownEscapes = [
  [/\\/g, '\\\\'],
  // Prevent literal character references in HTML text from being decoded again.
  [/&(?:[a-z][a-z0-9]{1,31}|#[0-9]{1,7}|#x[a-f0-9]{1,6});/gi, '\\$&'],
  [/\*/g, '\\*'],
  [/^-/g, '\\-'],
  [/^\+ /g, '\\+ '],
  [/^(=+)/g, '\\$1'],
  [/^(#{1,6}) /g, '\\$1 '],
  [/`/g, '\\`'],
  [/^~~~/g, '\\~~~'],
  [/\[/g, '\\['],
  [/\]/g, '\\]'],
  [/^>/g, '\\>'],
  [/_/g, '\\_'],
  [/^(\d+)\. /g, '$1\\. ']
]

export function escapeMarkdown (string) {
  return markdownEscapes.reduce(function (accumulator, escape) {
    return accumulator.replace(escape[0], escape[1])
  }, string)
}
