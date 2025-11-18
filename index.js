import Contenido from './src/contenido.js';

const entrada = document.getElementById('entrada');
const botonAnalizar = document.getElementById('boton-analizar');
const tablaResultados = document.querySelector('#tablaTokens tbody');
const erroresDiv = document.getElementById('errores');

// Muestra errores bonitos
function mostrarError(msg) {
    erroresDiv.innerHTML = `
        <div class="error-box">
            <strong>❌ Error:</strong> ${msg}
        </div>
    `;
}

// Muestra mensaje OK
function mostrarOk(msg) {
    erroresDiv.innerHTML = `
        <div class="ok-box">
            ✔ ${msg}
        </div>
    `;
}

// Limpia y llena la tabla con los tokens actuales
function renderTabla(tokens) {
    tablaResultados.innerHTML = "";

    tokens.forEach(token => {
        const fila = document.createElement("tr");
        fila.innerHTML = `
            <td>${token.type}</td>
            <td>${token.lexeme}</td>
            <td>${token.type}</td>
            <td>(${token.line}, ${token.col})</td>
`       ;
        tablaResultados.appendChild(fila);
    });
}

botonAnalizar.addEventListener('click', () => {
    erroresDiv.innerHTML = ""; 

    const code = entrada.value.trim();
    if (code === "") {
        mostrarError("Debes escribir código para analizar.");
        return;
    }

    const lexer = new Contenido(code);
    const { tokens, errors } = lexer.lex();

    // Renderizar tokens SOLO de ESTA ejecución
    renderTabla(tokens);

    // Mostrar errores
    if (errors.length === 0) {
        mostrarOk("Análisis completado sin errores.");
    } else {
        errors.forEach(e => {
            erroresDiv.innerHTML += `
                <div class="error-box">
                    <strong>❌ ${e.msg}</strong><br>
                    Línea: ${e.line} | Columna: ${e.col}
                </div>
            `;
        });
    }
});