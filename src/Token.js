class Token {
    constructor(type, lexeme, line, col) {
        this.type = type;    
        this.lexeme = lexeme;   
        this.line = line;   
        this.col = col;   
    }
}

export default Token;