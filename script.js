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
        const resposta = await fetch(
            "URL_DO_SEU_SERVIDOR/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    mensagem: texto
                })
            }
        );

        if (!resposta.ok) {
            throw new Error("Erro no servidor");
        }

        const dados = await resposta.json();
        return dados.resposta;

    } catch (erro) {
        return "Não consegui conectar ao servidor. Tente novamente.";
    }
}

async function enviarMensagem() {
    const texto = entrada.value.trim();

    if (!texto) return;

    adicionarMensagem(texto, "usuario");
    entrada.value = "";
    enviar.disabled = true;

    const resposta = await responder(texto);
    adicionarMensagem(resposta, "ia");

    enviar.disabled = false;
}

enviar.addEventListener("click", enviarMensagem);

entrada.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        enviarMensagem();
    }
});