import Token from './Token.js';
import ErrorTS from './Error.js';

export default class TSContent {
    constructor(input) {
        this.input = input;
        this.pos = 0;
        this.line = 1;
        this.col = 1;
        this.tokens = [];
        this.errors = new ErrorTS();

        this.keywords = new Set([
            'break','case','catch','class','const','continue','debugger','default','delete','do',
            'else','enum','export','extends','false','finally','for','function','if','import','in',
            'instanceof','new','null','return','super','switch','this','throw','true','try','typeof',
            'var','void','while','with','yield','let','static','implements','interface','package',
            'private','protected','public','await','abstract','readonly','declare','namespace','type','as','from'
        ]);

        this.types = new Set([
            'string','number','boolean','any','unknown','never','void','object','symbol','bigint'
        ]);
    }

    peek(offset = 0) {
        return this.input[this.pos + offset] ?? null;
    }

    advance() {
        const ch = this.input[this.pos++] ?? null;
        if (ch === '\n') { this.line++; this.col = 1; }
        else this.col++;
        return ch;
    }

    addToken(type, lexeme, line = this.line, col = this.col) {
        this.tokens.push(new Token(type, lexeme, line, col));
    }

    addError(message, line = this.line, col = this.col) {
        this.errors.add(message, line, col);
    }

   isLetter(ch) {
    if (ch === null) return false;
    const code = ch.charCodeAt(0);
    return (code >= 65 && code <= 90) ||   // A-Z
           (code >= 97 && code <= 122) ||  // a-z
           ch === '_' || ch === '$';
}

isDigit(ch) {
    if (ch === null) return false;
    const code = ch.charCodeAt(0);
    return code >= 48 && code <= 57; // 0-9
}

isAlnum(ch) {
    return this.isLetter(ch) || this.isDigit(ch);
}
isWhitespace(ch) {
    return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n';
}

    startsWith(s) { return this.input.startsWith(s, this.pos); }

    lex() {
        while (this.pos < this.input.length) {
            const ch = this.peek();
            const startLine = this.line, startCol = this.col;

            // Whitespace
            if (this.isWhitespace(ch)) {
                this.advance();
                continue;
            }

            // Comments
            if (ch === '/') {
                if (this.peek(1) === '/') {
                    let lex = (this.advance() || '') + (this.advance() || '');
                    while (this.peek() !== null && this.peek() !== '\n') lex += this.advance();
                    this.addToken('COMENTARIO_LINEA', lex, startLine, startCol);
                    continue;
                }
                if (this.peek(1) === '*') {
                    let lex = (this.advance() || '') + (this.advance() || '');
                    let closed = false;
                    while (this.peek() !== null) {
                        const c = this.advance();
                        lex += c;
                        if (c === '*' && this.peek() === '/') {
                            lex += this.advance();
                            closed = true;
                            break;
                        }
                    }
                    if (!closed) this.addError('Comentario de bloque no cerrado', startLine, startCol);
                    else this.addToken('COMENTARIO_BLOQUE', lex, startLine, startCol);
                    continue;
                }
            }

            // Template strings
            if (ch === '`') {
                let lex = this.advance() || '';
                let closed = false;
                while (this.peek() !== null) {
                    const c = this.advance();
                    lex += c;
                    if (c === '`') { closed = true; break; }
                    if (c === '\\') {
                        const next = this.advance();
                        if (next !== null) lex += next;
                        continue;
                    }
                    if (c === '$' && this.peek() === '{') {
                        lex += this.advance();
                        this.addToken('TEMPLATE_TEXTO', lex, startLine, startCol);
                        this.addToken('TEMPLATE_EXPR_INICIO', '${', this.line, this.col - 2);

                        let exprLex = '';
                        let depth = 1;
                        while (this.peek() !== null && depth > 0) {
                            const e = this.advance();
                            if (e === '{') { depth++; exprLex += e; continue; }
                            if (e === '}') {
                                depth--; 
                                if (depth === 0) break;
                                exprLex += e;
                                continue;
                            }
                            exprLex += e;
                        }
                        if (exprLex.length > 0) {
                            this.addToken('TEMPLATE_EXPR_CONTENIDO', exprLex, this.line, this.col - exprLex.length);
                        }
                        if (this.peek() === '}') {
                            this.addToken('TEMPLATE_EXPR_FIN', this.advance() || '}', this.line, this.col - 1);
                        }
                        lex = '';
                        continue;
                    }
                }
                if (!closed) this.addError('Template literal no cerrado', startLine, startCol);
                else this.addToken('TEMPLATE_COMPLETO', lex, startLine, startCol);
                continue;
            }

            // Strings
            if (ch === '\'' || ch === '"') {
                const quote = this.advance();
                let lex = quote || '';
                let closed = false;
                while (this.peek() !== null) {
                    const c = this.advance();
                    if (c === null) break;
                    lex += c;
                    if (c === '\\') {
                        const next = this.advance();
                        if (next !== null) lex += next;
                        continue;
                    }
                    if (c === quote) { closed = true; break; }
                    if (c === '\n') {
                        this.addError('Cadena sin cerrar antes de salto de línea', startLine, startCol);
                        break;
                    }
                }
                if (!closed) this.addError('Cadena no cerrada', startLine, startCol);
                else this.addToken('CADENA', lex, startLine, startCol);
                continue;
            }

            // Numbers
            if (this.isDigit(ch) || (ch === '.' && this.isDigit(this.peek(1)))) {
                let lex = '';

                // hex
                if (ch === '0' && (this.peek(1) === 'x' || this.peek(1) === 'X')) {
                    lex += this.advance() + this.advance();
                    while (this.peek() !== null && /[0-9A-Fa-f_]/.test(this.peek())) lex += this.advance();
                    this.addToken('NUMERO_HEXADECIMAL', lex, startLine, startCol);
                    continue;
                }

                // binary
                if (ch === '0' && (this.peek(1) === 'b' || this.peek(1) === 'B')) {
                    lex += this.advance() + this.advance();
                    while (this.peek() !== null && /[01_]/.test(this.peek())) lex += this.advance();
                    this.addToken('NUMERO_BINARIO', lex, startLine, startCol);
                    continue;
                }

                // octal
                if (ch === '0' && (this.peek(1) === 'o' || this.peek(1) === 'O')) {
                    lex += this.advance() + this.advance();
                    while (this.peek() !== null && /[0-7_]/.test(this.peek())) lex += this.advance();
                    this.addToken('NUMERO_OCTAL', lex, startLine, startCol);
                    continue;
                }

                let hasDot = false;
                while (this.peek() !== null && (this.isDigit(this.peek()) || this.peek() === '_' || (this.peek() === '.' && !hasDot))) {
                    if (this.peek() === '.') hasDot = true;
                    lex += this.advance();
                }

                // exponent
                if ((this.peek() === 'e' || this.peek() === 'E') && /[0-9+\-]/.test(this.peek(1) || '')) {
                    lex += this.advance();
                    if (this.peek() === '+' || this.peek() === '-') lex += this.advance();
                    while (this.isDigit(this.peek())) lex += this.advance();
                }

                if (this.peek() === 'n') {
                    lex += this.advance();
                    this.addToken('NUMERO_BIGINT', lex, startLine, startCol);
                    continue;
                }

                this.addToken(hasDot ? 'NUMERO_DECIMAL' : 'NUMERO_ENTERO', lex, startLine, startCol);
                continue;
            }

            // Identifiers / Keywords
           if (this.isLetter(ch) || ch === '#') {
                let lex = this.advance();
                while (this.peek() !== null && this.isAlnum(this.peek())) lex += this.advance();

                // Identificador privado (#algo)
                if (lex.startsWith('#')) {
                 this.addToken('NOMBRE_PRIVADO', lex, startLine, startCol);
                continue;
                }

            // Identificador demasiado largo (>30 chars)
                if (lex.length > 30) {
                    this.addError(`Identificador demasiado largo: '${lex}'`, startLine, startCol);
                 continue;
                }

                if (this.keywords.has(lex)) {
                    this.addToken('PALABRA_RESERVADA', lex, startLine, startCol);
                } else if (this.types.has(lex)) {
                    this.addToken('TIPO', lex, startLine, startCol);
                } else {
                        this.addToken('IDENTIFICADOR', lex, startLine, startCol);
                }
                continue;
            }

            // Decorators
            if (ch === '@') {
                let lex = this.advance();
                while (this.peek() !== null && this.isAlnum(this.peek())) lex += this.advance();
                this.addToken('DECORADOR', lex, startLine, startCol);
                continue;
            }

            // Multi-char operators
            const two = (ch || '') + (this.peek(1) || '');
            const three = two + (this.peek(2) || '');

            if (three === '>>>') {
                this.addToken('OPERADOR', '>>>', startLine, startCol);
                this.advance(); this.advance(); this.advance();
                continue;
            }

            if (three === '>>=') {
                this.addToken('OPERADOR', '>>=', startLine, startCol);
                this.advance(); this.advance(); this.advance();
                continue;
            }

            if (three === '<<=') {
                this.addToken('OPERADOR', '<<=', startLine, startCol);
                this.advance(); this.advance(); this.advance();
                continue;
            }

            if (three === '===') {
                this.addToken('OPERADOR_COMPARACION', '===', startLine, startCol);
                this.advance(); this.advance(); this.advance();
                continue;
            }

            if (three === '!==') {
                this.addToken('OPERADOR_COMPARACION', '!==', startLine, startCol);
                this.advance(); this.advance(); this.advance();
                continue;
            }

            const twoOps = [
                '==','!=','<=','>=','=>','++','--','&&','||','<<','>>','**','?.','??'
            ];

            if (twoOps.includes(two)) {
                if (two === '?.') {
                    this.addToken('ENCADENAMIENTO_OPCIONAL', two, startLine, startCol);
                } else {
                    this.addToken('OPERADOR', two, startLine, startCol);
                }
                this.advance(); this.advance();
                continue;
            }

            // Single character operators/punctuation
            const singleOps = {
                '+':'OPERADOR','-':'OPERADOR','*':'OPERADOR','/':'OPERADOR','%':'OPERADOR',
                '<':'OPERADOR','>':'OPERADOR','=':'OPERADOR','!':'OPERADOR',
                '&':'OPERADOR','|':'OPERADOR','^':'OPERADOR','~':'OPERADOR',
                '?':'PUNTUACION',':':'PUNTUACION',';':'PUNTUACION',',':'PUNTUACION','.':'PUNTUACION',
                '(':'PARENTESIS_APERTURA',')':'PARENTESIS_CIERRE',
                '{':'LLAVE_APERTURA','}':'LLAVE_CIERRE',
                '[':'CORCHETE_APERTURA',']':'CORCHETE_CIERRE'
            };

            if (ch !== null && singleOps[ch]) {

                // ...
                if (ch === '.') {
                    if (this.peek(1) === '.' && this.peek(2) === '.') {
                        this.addToken('PUNTOS_SUSPENSIVOS', '...', startLine, startCol);
                        this.advance(); this.advance(); this.advance();
                        continue;
                    }
                }

                this.addToken(singleOps[ch], this.advance(), startLine, startCol);
                continue;
            }

            // Unrecognized character
            this.addError(`Token no reconocido '${ch}'`, startLine, startCol);
            this.advance();
        }

        return { tokens: this.tokens, errors: this.errors.errors };
    }
}
