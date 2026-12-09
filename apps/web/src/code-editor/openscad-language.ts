import type { Monaco } from '@monaco-editor/react';

const KEYWORDS = [
  'module',
  'function',
  'if',
  'else',
  'for',
  'let',
  'each',
  'true',
  'false',
  'undef',
];

const BUILTINS = [
  // Primitives
  'cube',
  'sphere',
  'cylinder',
  'cone',
  'polyhedron',
  // Booleans
  'union',
  'difference',
  'intersection',
  // Transforms
  'translate',
  'rotate',
  'scale',
  'mirror',
  'multmatrix',
  // Other geometry
  'color',
  'render',
  'hull',
  'minkowski',
  'linear_extrude',
  'rotate_extrude',
  'offset',
  'projection',
  'import',
  'surface',
  'text',
  // Utilities
  'echo',
  'assert',
  'children',
  // Special variables
  '$fn',
  '$fs',
  '$fa',
  '$t',
  '$vpr',
  '$vpd',
  '$vpt',
];

/**
 * Registers the OpenSCAD language with Monaco Editor and defines the
 * 'openscad-dark' theme. Idempotent — safe to call multiple times.
 */
export function registerOpenSCADLanguage(monaco: Monaco): void {
  // Guard against double registration
  if (monaco.languages.getLanguages().some((l) => l.id === 'openscad')) return;

  monaco.languages.register({ id: 'openscad' });

  monaco.languages.setMonarchTokensProvider('openscad', {
    keywords: KEYWORDS,
    builtins: BUILTINS,
    operators: [
      '=',
      '>',
      '<',
      '!',
      '~',
      '?',
      ':',
      '==',
      '<=',
      '>=',
      '!=',
      '&&',
      '||',
      '++',
      '--',
      '+',
      '-',
      '*',
      '/',
      '&',
      '|',
      '^',
      '%',
      '<<',
      '>>',
      '>>>',
      '+=',
      '-=',
      '*=',
      '/=',
      '&=',
      '|=',
      '^=',
      '%=',
      '<<=',
      '>>=',
      '>>>=',
    ],

    symbols: /[=><!~?:&|+\-*/^%]+/,

    tokenizer: {
      root: [
        // Identifiers and keywords
        [
          /[a-zA-Z_$][\w$]*/,
          {
            cases: {
              '@keywords': 'keyword',
              '@builtins': 'type.identifier',
              '@default': 'identifier',
            },
          },
        ],

        // Whitespace
        { include: '@whitespace' },

        // Delimiters & operators
        [/[{}()[\]]/, '@brackets'],
        [/[<>](?!@symbols)/, '@brackets'],
        [
          /@symbols/,
          {
            cases: {
              '@operators': 'operator',
              '@default': '',
            },
          },
        ],

        // Numbers: integer, decimal, optional exponent
        [/\d+(\.\d+)?([eE][+-]?\d+)?/, 'number'],

        // Strings
        [/"([^"\\]|\\.)*$/, 'string.invalid'], // unterminated
        [/"/, 'string', '@string'],

        // Delimiters
        [/[;,.]/, 'delimiter'],
      ],

      whitespace: [
        [/[ \t\r\n]+/, 'white'],
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@block_comment'],
      ],

      block_comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],

      string: [
        [/[^\\"]+/, 'string'],
        [/\\./, 'string.escape'],
        [/"/, 'string', '@pop'],
      ],
    },
  });

  // ── Dark theme ─────────────────────────────────────────────────────────
  monaco.editor.defineTheme('openscad-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: '569CD6', fontStyle: 'bold' }, // blue
      { token: 'type.identifier', foreground: '4EC9B0' }, // teal (builtins)
      { token: 'number', foreground: 'B5CEA8' }, // light green
      { token: 'string', foreground: 'CE9178' }, // orange-red
      { token: 'string.escape', foreground: 'D7BA7D' },
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' }, // dark green
      { token: 'identifier', foreground: 'D4D4D4' },
      { token: 'operator', foreground: 'D4D4D4' },
      { token: 'delimiter', foreground: 'D4D4D4' },
    ],
    colors: {
      'editor.background': '#1a1a2e',
      'editor.foreground': '#D4D4D4',
      'editor.lineHighlightBackground': '#1e1e3a',
      'editorLineNumber.foreground': '#5a5a7a',
      'editorCursor.foreground': '#AEAFAD',
    },
  });
}
