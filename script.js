
const entrada = document.getElementById("entrada");
const enviar = document.getElementById("enviar");
const mensagens = document.getElementById("mensagens");

const novaConversa = document.getElementById("novaConversa");
const abrirHistorico = document.getElementById("abrirHistorico");
const historico = document.getElementById("historico");
const listaHistorico = document.getElementById("listaHistorico");

const CHAVE_HISTORICO = "ciscus_historico";
const MAX_CONVERSAS = 30;

let conversas = [];
let conversaAtual = null;

function carregarHistorico() {
    try {
        conversas = JSON.parse(
            localStorage.getItem(CHAVE_HISTORICO)
        ) || [];

        if (!Array.isArray(conversas)) {
            conversas = [];
        }
    } catch (erro) {
        conversas = [];
    }
}

function salvarHistorico() {
    try {
        conversas.sort((a, b) => b.data - a.data);
        conversas = conversas.slice(0, MAX_CONVERSAS);

        localStorage.setItem(
            CHAVE_HISTORICO,
            JSON.stringify(conversas)
        );
    } catch (erro) {
        console.error("Erro ao salvar histórico:", erro);
        alert("Não foi possível salvar o histórico.");
    }
}

function adicionarMensagem(texto, tipo) {
    const mensagem = document.createElement("div");

    mensagem.className = "mensagem " + tipo;
    mensagem.textContent = texto;

    mensagens.appendChild(mensagem);
    mensagens.scrollTop = mensagens.scrollHeight;

    if (conversaAtual) {
        conversaAtual.mensagens.push({
            texto: texto,
            tipo: tipo
        });

        if (tipo === "usuario" && conversaAtual.titulo === "Nova conversa") {
            conversaAtual.titulo = texto.slice(0, 35);
        }

        conversaAtual.data = Date.now();

        salvarHistorico();
    }
}

function criarConversa() {
    conversaAtual = {
        id: Date.now().toString(),
        titulo: "Nova conversa",
        data: Date.now(),
        mensagens: []
    };

    conversas.unshift(conversaAtual);

    mensagens.innerHTML = "";

    adicionarMensagem(
        "Olá! Eu sou a Ciscus IA. Como posso ajudar?",
        "ia"
    );

    salvarHistorico();
    renderizarHistorico();

    historico.hidden = true;
}

function abrirConversa(id) {
    const conversa = conversas.find(c => c.id === id);

    if (!conversa) return;

    conversaAtual = conversa;
    mensagens.innerHTML = "";

    conversa.mensagens.forEach(msg => {
        const elemento = document.createElement("div");
        elemento.className = "mensagem " + msg.tipo;
        elemento.textContent = msg.texto;
        mensagens.appendChild(elemento);
    });

    mensagens.scrollTop = mensagens.scrollHeight;
    historico.hidden = true;
}

function excluirConversa(id) {
    const confirmar = confirm(
        "Tem certeza que deseja excluir esta conversa?"
    );

    if (!confirmar) return;

    conversas = conversas.filter(c => c.id !== id);

    if (conversaAtual && conversaAtual.id === id) {
        conversaAtual = null;
        mensagens.innerHTML = "";
        criarConversa();
        return;
    }

    salvarHistorico();
    renderizarHistorico();
}

function renderizarHistorico() {
    listaHistorico.innerHTML = "";

    if (conversas.length === 0) {
        listaHistorico.textContent = "Nenhuma conversa salva.";
        return;
    }

    conversas.forEach(conversa => {
        const linha = document.createElement("div");
        linha.className = "linhaHistorico";

        const botaoAbrir = document.createElement("button");
        botaoAbrir.textContent = conversa.titulo;
        botaoAbrir.className = "itemHistorico";

        botaoAbrir.addEventListener("click", () => {
            abrirConversa(conversa.id);
        });

        const botaoExcluir = document.createElement("button");
        botaoExcluir.textContent = "🗑️";
        botaoExcluir.className = "botaoExcluir";
        botaoExcluir.title = "Excluir conversa";

        botaoExcluir.addEventListener("click", () => {
            excluirConversa(conversa.id);
        });

        linha.appendChild(botaoAbrir);
        linha.appendChild(botaoExcluir);

        listaHistorico.appendChild(linha);
    });
}

async function responder(texto) {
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

    } catch (erro) {
        console.error(erro);

        adicionarMensagem(
            erro.message || "Não consegui conectar à Ciscus IA.",
            "ia"
        );

    } finally {
        enviar.disabled = false;
        entrada.focus();
    }
}

enviar.addEventListener("click", enviarMensagem);

entrada.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        enviarMensagem();
    }
});

novaConversa.addEventListener("click", criarConversa);

abrirHistorico.addEventListener("click", () => {
    historico.hidden = !historico.hidden;
    renderizarHistorico();
});

// Iniciar Ciscus IA
carregarHistorico();

if (conversas.length > 0) {
    conversas.sort((a, b) => b.data - a.data);
    abrirConversa(conversas[0].id);
} else {
    criarConversa();
}

renderizarHistorico();
