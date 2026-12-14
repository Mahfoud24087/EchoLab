/**
 * Safe client-side expression compiler. Expressions are tokenized and parsed
 * with a recursive-descent parser into closures — no eval / Function().
 */

type Token =
  | { type: 'num'; value: number }
  | { type: 'id'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lp' }
  | { type: 'rp' }
  | { type: 'comma' }

export type CompiledFn = (x: number) => number

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
}

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: Math.PI * 2 }

export class ExpressionError extends Error {}

function tokenize(src: string): Token[] {
  const tokens: Token[] = []
  const s = src.replace(/\s+/g, '').replace(/\*\*/g, '^').replace(/π/g, 'pi')
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/[0-9.]/.test(c)) {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i))
      if (!m) throw new ExpressionError(`Invalid number near "${s.slice(i, i + 4)}"`)
      tokens.push({ type: 'num', value: parseFloat(m[0]) })
      i += m[0].length
    } else if (/[a-z]/i.test(c)) {
      const m = /^[a-z][a-z0-9]*/i.exec(s.slice(i))!
      tokens.push({ type: 'id', value: m[0].toLowerCase() })
      i += m[0].length
    } else if ('+-*/^'.includes(c)) {
      tokens.push({ type: 'op', value: c as '+' })
      i++
    } else if (c === '(' || c === '[') {
      tokens.push({ type: 'lp' })
      i++
    } else if (c === ')' || c === ']') {
      tokens.push({ type: 'rp' })
      i++
    } else if (c === ',') {
      tokens.push({ type: 'comma' })
      i++
    } else {
      throw new ExpressionError(`Unexpected character "${c}"`)
    }
  }
  return tokens
}

export function compileExpression(src: string): CompiledFn {
  if (src.length > 300) throw new ExpressionError('Expression is too long')
  const tokens = tokenize(src)
  if (tokens.length === 0) throw new ExpressionError('Expression is empty')
  let pos = 0
  const peek = () => tokens[pos]
  const next = () => tokens[pos++]

  // expr := term (('+'|'-') term)*
  function parseExpr(): CompiledFn {
    let left = parseTerm()
    while (peek()?.type === 'op' && (peek() as { value: string }).value.match(/[+-]/)) {
      const op = (next() as { value: string }).value
      const a = left
      const b = parseTerm()
      left = op === '+' ? (x) => a(x) + b(x) : (x) => a(x) - b(x)
    }
    return left
  }

  // term := unary (('*'|'/'|implicit) unary)*
  function parseTerm(): CompiledFn {
    let left = parseUnary()
    while (true) {
      const t = peek()
      if (t?.type === 'op' && (t.value === '*' || t.value === '/')) {
        next()
        const a = left
        const b = parseUnary()
        left = t.value === '*' ? (x) => a(x) * b(x) : (x) => a(x) / b(x)
      } else if (t && (t.type === 'num' || t.type === 'id' || t.type === 'lp')) {
        const a = left
        const b = parseUnary()
        left = (x) => a(x) * b(x)
      } else break
    }
    return left
  }

  // unary := ('-'|'+') unary | power
  function parseUnary(): CompiledFn {
    const t = peek()
    if (t?.type === 'op' && (t.value === '-' || t.value === '+')) {
      next()
      const inner = parseUnary()
      return t.value === '-' ? (x) => -inner(x) : inner
    }
    return parsePower()
  }

  // power := primary ('^' unary)?   (right-associative)
  function parsePower(): CompiledFn {
    const base = parsePrimary()
    const t = peek()
    if (t?.type === 'op' && t.value === '^') {
      next()
      const exp = parseUnary()
      return (x) => Math.pow(base(x), exp(x))
    }
    return base
  }

  function parsePrimary(): CompiledFn {
    const t = next()
    if (!t) throw new ExpressionError('Unexpected end of expression')
    if (t.type === 'num') {
      const v = t.value
      return () => v
    }
    if (t.type === 'lp') {
      const inner = parseExpr()
      if (next()?.type !== 'rp') throw new ExpressionError('Missing closing parenthesis')
      return inner
    }
    if (t.type === 'id') {
      if (t.value === 'x') return (x) => x
      if (t.value in CONSTANTS) {
        const v = CONSTANTS[t.value]
        return () => v
      }
      const fn = FUNCTIONS[t.value]
      if (!fn) throw new ExpressionError(`Unknown name "${t.value}"`)
      if (peek()?.type !== 'lp') throw new ExpressionError(`"${t.value}" needs parentheses, e.g. ${t.value}(x)`)
      next()
      const args: CompiledFn[] = [parseExpr()]
      while (peek()?.type === 'comma') {
        next()
        args.push(parseExpr())
      }
      if (next()?.type !== 'rp') throw new ExpressionError('Missing closing parenthesis')
      if (args.length === 1) {
        const a = args[0]
        return (x) => fn(a(x))
      }
      return (x) => fn(...args.map((a) => a(x)))
    }
    throw new ExpressionError('Unexpected symbol')
  }

  const fn = parseExpr()
  if (pos < tokens.length) throw new ExpressionError('Unexpected trailing input')
  return (x: number) => {
    const y = fn(x)
    return Number.isFinite(y) ? y : NaN
  }
}

export function tryCompile(src: string): { fn: CompiledFn | null; error: string | null } {
  if (!src.trim()) return { fn: null, error: null }
  try {
    const fn = compileExpression(src)
    fn(0.123)
    return { fn, error: null }
  } catch (e) {
    return { fn: null, error: e instanceof Error ? e.message : 'Invalid expression' }
  }
}
