import COMMONMARK_RULES from './commonmark-rules'
import Rules from './rules'
import { escapeMarkdown, extend, trimLeadingNewlines, trimMatching, trimTrailingNewlines } from './utilities'
import RootNode from './root-node'
import Node from './node'
const reduce = Array.prototype.reduce

export default function TurndownService (options) {
  if (!(this instanceof TurndownService)) return new TurndownService(options)

  const defaults = {
    rules: COMMONMARK_RULES,
    headingStyle: 'setext',
    hr: '* * *',
    bulletListMarker: '*',
    codeBlockStyle: 'indented',
    fence: '```',
    emDelimiter: '_',
    strongDelimiter: '**',
    linkStyle: 'inlined',
    linkReferenceStyle: 'full',
    br: '  ',
    preformattedCode: false,
    blankReplacement: function (content, node) {
      return node.isBlock ? '\n\n' : ''
    },
    keepReplacement: function (content, node) {
      return node.isBlock ? '\n\n' + node.outerHTML + '\n\n' : node.outerHTML
    },
    defaultReplacement: function (content, node) {
      return node.isBlock ? '\n\n' + content + '\n\n' : content
    }
  }
  this.options = extend({}, defaults, options)
  this.rules = new Rules(this.options)
}

TurndownService.prototype = {
  /**
   * The entry point for converting a string or DOM node to Markdown
   * @public
   * @param {String|HTMLElement} input The string or DOM node to convert
   * @returns A Markdown representation of the input
   * @type String
   */

  turndown: function (input) {
    if (!canConvert(input)) {
      throw new TypeError(
        input + ' is not a string, or an element/document/fragment node.'
      )
    }

    if (input === '') return ''

    const result = process.call(this, new RootNode(input, this.options))
    return postProcess.call(this, result.output)
  },

  /**
   * Add one or more plugins
   * @public
   * @param {Function|Array} plugin The plugin or array of plugins to add
   * @returns The Turndown instance for chaining
   * @type Object
   */

  use: function (plugin) {
    if (Array.isArray(plugin)) {
      for (let i = 0; i < plugin.length; i++) this.use(plugin[i])
    } else if (typeof plugin === 'function') {
      plugin(this)
    } else {
      throw new TypeError('plugin must be a Function or an Array of Functions')
    }
    return this
  },

  /**
   * Adds a rule
   * @public
   * @param {String} key The unique key of the rule
   * @param {Object} rule The rule
   * @returns The Turndown instance for chaining
   * @type Object
   */

  addRule: function (key, rule) {
    this.rules.add(key, rule)
    return this
  },

  /**
   * Keep a node (as HTML) that matches the filter
   * @public
   * @param {String|Array|Function} filter The unique key of the rule
   * @returns The Turndown instance for chaining
   * @type Object
   */

  keep: function (filter) {
    this.rules.keep(filter)
    return this
  },

  /**
   * Remove a node that matches the filter
   * @public
   * @param {String|Array|Function} filter The unique key of the rule
   * @returns The Turndown instance for chaining
   * @type Object
   */

  remove: function (filter) {
    this.rules.remove(filter)
    return this
  },

  /**
   * Escapes Markdown syntax
   * @public
   * @param {String} string The string to escape
   * @returns A string with Markdown syntax escaped
   * @type String
   */

  escape: function (string) {
    return escapeMarkdown(string)
  }
}

/**
 * Reduces a DOM node down to its Markdown string equivalent
 * @private
 * @param {HTMLElement} parentNode The node to convert
 * @returns Output parts and the original backslash count before a leading link marker
 * @type Object
 */

function process (parentNode) {
  const self = this
  let leadingBang = -1
  const output = reduce.call(parentNode.childNodes, function (output, node) {
    node = new Node(node, self.options)

    let replacement = ''
    if (node.nodeType === 3) {
      replacement = node.isCode ? node.nodeValue : self.escape(node.nodeValue)
    } else if (node.nodeType === 1) {
      const child = replacementForNode.call(self, node)
      replacement = child.text
      if (child.leadingBang >= 0) {
        const run = precedingBackslashes(output, 0)
        if (run.atStart) leadingBang = run.count + child.leadingBang
        // An odd prefix reverses whether the child needed an extra backslash.
        if (run.count % 2) {
          replacement = child.leadingBang % 2 ? '\\' + replacement : replacement.slice(1)
        }
      }
    }

    // A link can turn into an image when joined to a preceding exclamation mark.
    const last = output.length - 1
    if (!node.isCode && replacement.charAt(0) === '[' && last >= 0 && output[last].slice(-1) === '!') {
      const run = precedingBackslashes(output, 1)
      if (run.atStart) leadingBang = run.count
      if (run.count % 2 === 0) output[last] = output[last].slice(0, -1) + '\\!'
    }

    join(output, replacement)
    return output
  }, [])
  return { output, leadingBang }
}

// A run can span several output parts. Skip the final ! if it is in the output.
function precedingBackslashes (output, skip) {
  let count = 0
  for (let i = output.length - 1; i >= 0; i--) {
    const text = output[i]
    for (let j = text.length - skip - 1; j >= 0; j--) {
      if (text.charAt(j) !== '\\') return { count, atStart: false }
      count++
    }
    skip = 0
  }
  return { count, atStart: true }
}

/**
 * Appends strings as each rule requires and trims the output
 * @private
 * @param {Array} output The conversion output accumulator
 * @returns A trimmed version of the ouput
 * @type String
 */

function postProcess (output) {
  const self = this
  this.rules.forEach(function (rule) {
    if (typeof rule.append === 'function') {
      join(output, rule.append(self.options))
    }
  })

  return trimMatching(output.join(''), /[\t\r\n]/, /\s/)
}

/**
 * Converts an element node to its Markdown equivalent
 * @private
 * @param {HTMLElement} node The node to convert
 * @returns The replacement text and any leading link marker it preserves
 * @type Object
 */

function replacementForNode (node) {
  const rule = this.rules.forNode(node)
  const whitespace = node.flankingWhitespace
  const result = process.call(this, node)
  let content = result.output.join('')
  if (whitespace.leading || whitespace.trailing) content = content.trim()
  const text = (
    whitespace.leading +
    rule.replacement(content, node, this.options) +
    whitespace.trailing
  )
  // A custom rule may pass content through or introduce a formatting delimiter.
  let leadingBang = result.leadingBang
  if (leadingBang >= 0) {
    const prefix = content.slice(0, content.indexOf('[') + 1)
    if (text.slice(0, prefix.length) !== prefix) leadingBang = -1
  }
  return { text, leadingBang }
}

/**
 * Joins replacement with the current output accumulator using the appropriate number of new lines
 * (makes sure the only trailing whitespace will be in the last array element)
 * @private
 * @param {String} output The current conversion output accumulator
 * @param {String} replacement The string to append to the output
 */

function join (output, replacement) {
  const tail = output.pop() || ''
  const s1 = trimTrailingNewlines(tail)
  const s2 = trimLeadingNewlines(replacement)
  const nls = Math.max(tail.length - s1.length, replacement.length - s2.length)
  const separator = '\n\n'.substring(0, nls)

  if (s1) output.push(s1)
  if (separator) output.push(separator)
  if (s2) output.push(s2)
}

/**
 * Determines whether an input can be converted
 * @private
 * @param {String|HTMLElement} input Describe this parameter
 * @returns Describe what it returns
 * @type String|Object|Array|Boolean|Number
 */

function canConvert (input) {
  return (
    input != null && (
      typeof input === 'string' ||
      (input.nodeType && (
        input.nodeType === 1 || input.nodeType === 9 || input.nodeType === 11
      ))
    )
  )
}
