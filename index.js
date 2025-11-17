import contenido from './src/contenido.js';

const entrada = document.getElementById('entrada');
const botonAnalizar = document.getElementById('boton-analizar');
const tablaResultados = document.querySelector('#tabla-resultados tbody');
const errores = document.getElementById('errores');

botonAnalizar.addEventListener('click', () => {
    const code = entrada.value;
    const lexer = new contenido(code);
    const { tokens, errors } = lexer.lex();


    tablaResultados.innerHTML = '';
    errores.innerHTML = '';


    tokens.forEach(t => {
        const row = document.createElement('tr');
        row.innerHTML = `<td>${t.lexeme}</td><td>${t.type}</td><td>${t.line}</td><td>${t.col}</td>`;
        tablaResultados.appendChild(row);
    });


    errors.forEach(e => {
        const li = document.createElement('li');
        li.textContent = `${e.msg} (Fila: ${e.line}, Columna: ${e.col})`;
        errorsList.appendChild(li);
    });
});