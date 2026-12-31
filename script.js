
import { auth, googleProvider, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    doc,
    getDocs,
    setDoc,
    deleteDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// Elementos da página
const entrada = document.getElementById("entrada");
const enviar = document.getElementById("enviar");
const mensagens = document.getElementById("mensagens");

const novaConversa = document.getElementById("novaConversa");
const abrirHistorico = document.getElementById("abrirHistorico");
const historico = document.getElementById("historico");
const listaHistorico = document.getElementById("listaHistorico");

const areaAutenticacao = document.getElementById("areaAutenticacao");
const chat = document.getElementById("chat");

const email = document.getElementById("email");
const senha = document.getElementById("senha");
const entrar = document.getElementById("entrar");
const cadastrar = document.getElementById("cadastrar");
const entrarGoogle = document.getElementById("entrarGoogle");
const sair = document.getElementById("sair");
const mensagemAuth = document.getElementById("mensagemAuth");

const CHAVE_HISTORICO = "ciscus_historico";
const MAX_CONVERSAS = 30;

let conversas = [];
let conversaAtual = null;
let usuarioAtual = null;
let cancelarSincronizacao = null;
let carregandoNuvem = false;

// Histórico local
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
    conversas.sort((a, b) => b.data - a.data);
    conversas = conversas.slice(0, MAX_CONVERSAS);

    try {
        localStorage.setItem(
            CHAVE_HISTORICO,
            JSON.stringify(conversas)
        );
    } catch (erro) {
        console.error("Erro no histórico local:", erro);
    }

    if (usuarioAtual && conversaAtual && !carregandoNuvem) {
        salvarConversaNaNuvem(conversaAtual);
    }

    renderizarHistorico();
}

// Salvar conversa no Firestore
async function salvarConversaNaNuvem(conversa) {
    if (!usuarioAtual || !conversa) return;

    try {
        const referencia = doc(
            db,
            "usuarios",
            usuarioAtual.uid,
            "conversas",
            conversa.id
        );

        await setDoc(referencia, conversa);

    } catch (erro) {
        console.error("Erro ao salvar na nuvem:", erro);
        mensagemAuth.textContent =
            "Não foi possível sincronizar uma conversa.";
    }
}

// Carregar histórico da nuvem
async function carregarConversasDaNuvem(usuario) {
    carregandoNuvem = true;

    try {
        const referencia = collection(
            db,
            "usuarios",
            usuario.uid,
            "conversas"
        );

        let resultado = await getDocs(referencia);

        // Importar histórico antigo se a nuvem estiver vazia
        if (resultado.empty && conversas.length > 0) {
            for (const conversa of conversas) {
                await setDoc(
                    doc(referencia, conversa.id),
                    conversa
                );
            }

            resultado = await getDocs(referencia);
        }

        conversas = resultado.docs.map(item => item.data());

        conversas.sort((a, b) => b.data - a.data);

        localStorage.setItem(
            CHAVE_HISTORICO,
            JSON.stringify(conversas)
        );

    } catch (erro) {
        console.error("Erro ao carregar histórico:", erro);
        mensagemAuth.textContent =
            "Erro ao carregar o histórico da nuvem.";

    } finally {
        carregandoNuvem = false;
    }

    renderizarHistorico();
}

// Sincronização entre dispositivos
function iniciarSincronizacao(usuario) {
    if (cancelarSincronizacao) {
        cancelarSincronizacao();
    }

    const referencia = collection(
        db,
        "usuarios",
        usuario.uid,
        "conversas"
    );

    cancelarSincronizacao = onSnapshot(
        referencia,
        resultado => {
            conversas = resultado.docs.map(
                item => item.data()
            );

            conversas.sort((a, b) => b.data - a.data);

            localStorage.setItem(
                CHAVE_HISTORICO,
                JSON.stringify(conversas)
            );

            if (conversaAtual) {
                const atual = conversas.find(
                    c => c.id === conversaAtual.id
                );

                if (atual) {
                    conversaAtual = atual;
                    renderizarMensagens();
                } else {
                    conversaAtual = null;
                }
            }

            renderizarHistorico();
        },
        erro => {
            console.error("Erro na sincronização:", erro);
        }
    );
}

// Mensagens
function adicionarMensagem(texto, tipo) {
    const mensagem = {
        texto: texto,
        tipo: tipo
    };

    const elemento = document.createElement("div");
    elemento.className = "mensagem " + tipo;
    elemento.textContent = texto;

    mensagens.appendChild(elemento);
    mensagens.scrollTop = mensagens.scrollHeight;

    if (conversaAtual) {
        conversaAtual.mensagens.push(mensagem);

        if (
            tipo === "usuario" &&
            conversaAtual.titulo === "Nova conversa"
        ) {
            conversaAtual.titulo = texto.slice(0, 35);
        }

        conversaAtual.data = Date.now();

        salvarHistorico();
    }
}

function renderizarMensagens() {
    mensagens.innerHTML = "";

    if (!conversaAtual) return;

    conversaAtual.mensagens.forEach(msg => {
        const elemento = document.createElement("div");
        elemento.className = "mensagem " + msg.tipo;
        elemento.textContent = msg.texto;
        mensagens.appendChild(elemento);
    });

    mensagens.scrollTop = mensagens.scrollHeight;
}

// Conversas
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
    historico.hidden = true;
}

function abrirConversa(id) {
    const conversa = conversas.find(c => c.id === id);

    if (!conversa) return;

    conversaAtual = conversa;
    renderizarMensagens();

    historico.hidden = true;
}

async function excluirConversa(id) {
    if (!confirm("Tem certeza que deseja excluir esta conversa?")) {
        return;
    }

    conversas = conversas.filter(c => c.id !== id);

    try {
        if (usuarioAtual) {
            await deleteDoc(
                doc(
                    db,
                    "usuarios",
                    usuarioAtual.uid,
                    "conversas",
                    id
                )
            );
        }
    } catch (erro) {
        console.error("Erro ao excluir na nuvem:", erro);
        alert("Não foi possível excluir a conversa na nuvem.");
        return;
    }

    if (conversaAtual && conversaAtual.id === id) {
        conversaAtual = null;
        mensagens.innerHTML = "";
        salvarHistorico();
        criarConversa();
        return;
    }

    salvarHistorico();
}

// Lista do histórico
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

// Comunicação com a IA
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

    if (!texto || enviar.disabled || !usuarioAtual) return;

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

// Cadastro e login
entrar.addEventListener("click", async () => {
    mensagemAuth.textContent = "";

    try {
        await signInWithEmailAndPassword(
            auth,
            email.value.trim(),
            senha.value
        );
    } catch (erro) {
        mensagemAuth.textContent =
            "Não foi possível entrar. Confira os dados.";
    }
});

cadastrar.addEventListener("click", async () => {
    mensagemAuth.textContent = "";

    try {
        await createUserWithEmailAndPassword(
            auth,
            email.value.trim(),
            senha.value
        );
    } catch (erro) {
        mensagemAuth.textContent =
            "Não foi possível criar a conta. Confira os dados.";
    }
});

// Login com Google
entrarGoogle.addEventListener("click", async () => {
    mensagemAuth.textContent = "";

    try {
        await signInWithPopup(auth, googleProvider);
    } catch (erro) {
        console.error(erro);
        mensagemAuth.textContent =
            "Não foi possível entrar com Google.";
    }
});

// Sair
sair.addEventListener("click", async () => {
    await signOut(auth);
});

// Estado da autenticação
onAuthStateChanged(auth, async usuario => {
    usuarioAtual = usuario;

    if (cancelarSincronizacao) {
        cancelarSincronizacao();
        cancelarSincronizacao = null;
    }

    if (!usuario) {
        areaAutenticacao.hidden = false;
        chat.hidden = true;
        conversaAtual = null;
        return;
    }

    areaAutenticacao.hidden = true;
    chat.hidden = false;
    mensagemAuth.textContent = "";

    await carregarConversasDaNuvem(usuario);

    if (conversas.length > 0) {
        abrirConversa(conversas[0].id);
    } else {
        criarConversa();
    }

    iniciarSincronizacao(usuario);
});

// Eventos do chat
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

// Iniciar
carregarHistorico();
