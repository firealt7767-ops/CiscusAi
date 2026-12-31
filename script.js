
const entrada = document.getElementById("entrada");
const enviar = document.getElementById("enviar");
const mensagens = document.getElementById("mensagens");

function adicionarMensagem(texto, tipo) {
    const mensagem = document.createElement("div");
    mensagem.className = "mensagem " + tipo;
    mensagem.textContent = texto;
    mensagens.appendChild(mensagem);
    mensagens.scrollTop = mensagens.scrollHeight;
}

async function responder(texto) {
    try {
        const resposta = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                mensagem: texto
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.erro || "Erro no servidor");
        }

        return dados.resposta;

    } catch (erro) {
        console.error(erro);
        return "Não consegui conectar à Ciscus IA. Tente novamente.";
    }
}

async function enviarMensagem() {
    const texto = entrada.value.trim();

    if (!texto || enviar.disabled) return;

    adicionarMensagem(texto, "usuario");
    entrada.value = "";
    enviar.disabled = true;

    try {
        const resposta = await responder(texto);
        adicionarMensagem(resposta, "ia");
    } finally {
        enviar.disabled = false;
        entrada.focus();
    }
}

enviar.addEventListener("click", enviarMensagem);

entrada.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        enviarMensagem();
    }
});
