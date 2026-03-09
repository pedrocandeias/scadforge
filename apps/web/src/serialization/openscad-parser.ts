/**
 * Minimal recursive-descent parser for common OpenSCAD constructs.
 *
 * Handles: module calls, named/positional args, numbers, vectors,
 * strings, booleans, unary minus, inline children, block children, comments.
 *
 * Unknown/unsupported constructs are silently skipped.
 * Never throws — malformed source returns a partial AST.
 */

import type {
  OpenSCADAst, OpenSCADNode, OpenSCADArg, OpenSCADExpr,
} from '@openscad-studio/ui';

// ── Tokenizer ─────────────────────────────────────────────────────────────

type TK =
  | 'ident' | 'number' | 'str'
  | '{' | '}' | '(' | ')' | '[' | ']'
  | ',' | ';' | '=' | '-' | 'eof';

interface Token { kind: TK; val: string; }

function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i]!;

    // Whitespace
    if (ch <= ' ') { i++; continue; }

    // Single-line comment
    if (ch === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
      continue;
    }

    // Block comment
    if (ch === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }

    // Identifier — includes $fn, $fa, etc.
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i;
      while (j < n && /[a-zA-Z0-9_$]/.test(src[j]!)) j++;
      out.push({ kind: 'ident', val: src.slice(i, j) });
      i = j;
      continue;
    }

    // Number (integer or decimal, optional exponent)
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(src[i + 1] ?? ''))) {
      let j = i;
      while (j < n && /[0-9.]/.test(src[j]!)) j++;
      if (j < n && (src[j] === 'e' || src[j] === 'E')) {
        j++;
        if (j < n && (src[j] === '+' || src[j] === '-')) j++;
        while (j < n && /[0-9]/.test(src[j]!)) j++;
      }
      out.push({ kind: 'number', val: src.slice(i, j) });
      i = j;
      continue;
    }

    // String literal
    if (ch === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') {
        if (src[j] === '\\') j++;
        j++;
      }
      out.push({ kind: 'str', val: src.slice(i + 1, j) });
      i = j + 1;
      continue;
    }

    // Single-char tokens
    const singles: Partial<Record<string, TK>> = {
      '{': '{', '}': '}', '(': '(', ')': ')',
      '[': '[', ']': ']', ',': ',', ';': ';', '=': '=', '-': '-',
    };
    const sk = singles[ch];
    if (sk) {
      out.push({ kind: sk, val: ch });
      i++;
      continue;
    }

    // Skip unknown characters (e.g. + * / ^ etc.)
    i++;
  }

  out.push({ kind: 'eof', val: '' });
  return out;
}

// ── Parser ────────────────────────────────────────────────────────────────

class Parser {
  private t: Token[];
  private i = 0;

  constructor(tokens: Token[]) { this.t = tokens; }

  private peek(): Token  { return this.t[this.i] ?? { kind: 'eof', val: '' }; }
  private next(): Token  { return this.t[this.i++] ?? { kind: 'eof', val: '' }; }
  private at(k: TK): boolean { return this.peek().kind === k; }
  private eat(k: TK): boolean {
    if (this.at(k)) { this.next(); return true; }
    return false;
  }

  parseProgram(): OpenSCADAst {
    const nodes: OpenSCADNode[] = [];
    while (!this.at('eof')) {
      const n = this.tryStatement();
      if (n) nodes.push(n);
      else this.next(); // skip unrecognized token
    }
    return nodes;
  }

  private tryStatement(): OpenSCADNode | null {
    if (!this.at('ident')) return null;

    // Peek ahead: if next token after ident is '=', it's a variable — skip
    const lookahead = this.t[this.i + 1];
    if (lookahead?.kind === '=') {
      // variable assignment: skip to ';'
      while (!this.at(';') && !this.at('eof')) this.next();
      this.eat(';');
      return null;
    }

    const name = this.next().val; // consume ident

    // Must have '(' to be a module call
    if (!this.eat('(')) return null;

    const args = this.parseArgs();
    this.eat(')');

    let children: OpenSCADNode[] = [];

    if (this.eat('{')) {
      // Block children
      while (!this.at('}') && !this.at('eof')) {
        const child = this.tryStatement();
        if (child) children.push(child);
        else this.next();
      }
      this.eat('}');
    } else if (this.eat(';')) {
      // No children
    } else if (this.at('ident')) {
      // Inline child (e.g. translate([...]) sphere(...))
      const child = this.tryStatement();
      if (child) children = [child];
    }

    return { kind: 'module-call', name, args, children };
  }

  private parseArgs(): OpenSCADArg[] {
    const args: OpenSCADArg[] = [];
    while (!this.at(')') && !this.at('eof')) {
      const a = this.tryArg();
      if (a) args.push(a);
      if (!this.eat(',')) break;
    }
    return args;
  }

  private tryArg(): OpenSCADArg | null {
    // Named: IDENT '=' expr
    if (this.at('ident') && this.t[this.i + 1]?.kind === '=') {
      const name = this.next().val;
      this.next(); // '='
      const value = this.tryExpr();
      return value ? { name, value } : null;
    }
    // Positional
    const value = this.tryExpr();
    return value ? { value } : null;
  }

  private tryExpr(): OpenSCADExpr | null {
    // Unary minus
    if (this.eat('-')) {
      const operand = this.tryExpr();
      if (!operand) return null;
      return { kind: 'unary-op', op: '-', operand };
    }

    // Number
    if (this.at('number')) {
      return { kind: 'number', value: parseFloat(this.next().val) };
    }

    // String
    if (this.at('str')) {
      return { kind: 'string', value: this.next().val };
    }

    // Vector [...]
    if (this.eat('[')) {
      const elements: OpenSCADExpr[] = [];
      while (!this.at(']') && !this.at('eof')) {
        const e = this.tryExpr();
        if (e) elements.push(e);
        if (!this.eat(',')) break;
      }
      this.eat(']');
      return { kind: 'vector', elements };
    }

    // Identifier — true/false/undef or variable ref
    if (this.at('ident')) {
      const name = this.next().val;
      if (name === 'true')  return { kind: 'boolean', value: true };
      if (name === 'false') return { kind: 'boolean', value: false };
      return { kind: 'identifier', name };
    }

    return null;
  }
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Parse an OpenSCAD source string into a minimal AST.
 * Best-effort — unrecognized constructs are silently skipped.
 * Never throws.
 */
export function parseOpenSCAD(src: string): OpenSCADAst {
  try {
    const tokens = tokenize(src);
    return new Parser(tokens).parseProgram();
  } catch {
    return [];
  }
}
