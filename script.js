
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

// Elementos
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

// Elementos de geração de imagens
const descricaoImagem = document.getElementById("descricaoImagem");
const areaGeracaoImagem = document.getElementById("areaGeracaoImagem");
const abrirGeracaoImagem = document.getElementById("abrirGeracaoImagem");
const fecharGeracaoImagem = document.getElementById("fecharGeracaoImagem");
const gerarImagemBotao = document.getElementById("gerarImagem");
const statusImagem = document.getElementById("statusImagem");
const imagemGerada = document.getElementById("imagemGerada");

const CHAVE_HISTORICO = "ciscus_historico";
const MAX_CONVERSAS = 30;

let conversas = [];
let conversaAtual = null;
let usuarioAtual = null;
let cancelarSincronizacao = null;
let carregandoNuvem = false;

// Controle visual das telas
function mostrarLogin() {
    areaAutenticacao.hidden = false;
    chat.hidden = true;

    areaAutenticacao.style.display = "block";
    chat.style.display = "none";
}

function mostrarChat() {
    areaAutenticacao.hidden = true;
    chat.hidden = false;

    areaAutenticacao.style.display = "none";
    chat.style.display = "flex";

    chat.classList.remove("animacao-entrada");

    // Reinicia a animação
    void chat.offsetWidth;

    chat.classList.add("animacao-entrada");

}

// Histórico local
function carregarHistorico() {
    try {
        const dados = JSON.parse(
            localStorage.getItem(CHAVE_HISTORICO)
        );

        conversas = Array.isArray(dados) ? dados : [];
    } catch {
        conversas = [];
    }
}

function salvarHistorico() {
    conversas.sort((a, b) => b.data - a.data);
    conversas = conversas.slice(0, MAX_CONVERSAS);

    localStorage.setItem(
        CHAVE_HISTORICO,
        JSON.stringify(conversas)
    );

    if (usuarioAtual && conversaAtual && !carregandoNuvem) {
        salvarConversaNaNuvem(conversaAtual);
    }

    renderizarHistorico();
}

// Firebase: salvar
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
        console.error("Erro ao salvar:", erro);
        mensagemAuth.textContent =
            "Erro ao sincronizar a conversa.";
    }
}

// Firebase: carregar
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
        console.error("Erro ao carregar:", erro);
        mensagemAuth.textContent =
            "Erro ao carregar o histórico.";

    } finally {
        carregandoNuvem = false;
    }

    renderizarHistorico();
}

// Sincronização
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
            conversas = resultado.docs.map(item => item.data());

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
                    mensagens.innerHTML = "";
                }
            }

            renderizarHistorico();
        },
        erro => console.error("Erro na sincronização:", erro)
    );
}

// Mensagens
function adicionarMensagem(texto, tipo) {
    const mensagem = { texto, tipo };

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
    if (!confirm("Deseja excluir esta conversa?")) return;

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

        conversas = conversas.filter(c => c.id !== id);

        if (conversaAtual?.id === id) {
            conversaAtual = null;
            mensagens.innerHTML = "";
            criarConversa();
        } else {
            salvarHistorico();
        }

    } catch (erro) {
        console.error(erro);
        alert("Não foi possível excluir a conversa.");
    }
}

// Histórico visual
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
        botaoAbrir.onclick = () => abrirConversa(conversa.id);

        const botaoExcluir = document.createElement("button");
        botaoExcluir.textContent = "🗑️";
        botaoExcluir.className = "botaoExcluir";
        botaoExcluir.onclick = () => excluirConversa(conversa.id);

        linha.append(botaoAbrir, botaoExcluir);
        listaHistorico.appendChild(linha);
    });
}

// Comunicação com a Groq
async function responder(texto) {
    const resposta = await fetch("/chat", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ mensagem: texto })
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
        throw new Error(dados.erro || "Erro no servidor.");
    }

    return dados.resposta;
}

// Geração de imagens com Cloudflare

async function gerarImagem() {
    const prompt = descricaoImagem.value.trim();

    if (!prompt || gerarImagemBotao.disabled) {
        statusImagem.textContent = "Digite uma descrição para a imagem.";
        return;
    }

    if (!auth.currentUser) {
        statusImagem.textContent = "Faça login para gerar imagens.";
        return;
    }

    gerarImagemBotao.disabled = true;
    statusImagem.textContent = "Gerando sua imagem... Aguarde! 🎨";

    try {
        const token = await auth.currentUser.getIdToken();

        const resposta = await fetch("/gerar-imagem", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ prompt })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(
                dados.erro || "Não foi possível gerar a imagem."
            );
        }

        if (!dados.imagem) {
            throw new Error("A imagem não foi recebida corretamente.");
        }

        imagemGerada.src = dados.imagem;
        imagemGerada.hidden = false;

        statusImagem.textContent =
            "Imagem criada com sucesso! 🎉";

    } catch (erro) {
        console.error("Erro ao gerar imagem:", erro);

        statusImagem.textContent =
            erro.message || "Erro ao gerar imagem.";

    } finally {
        gerarImagemBotao.disabled = false;
    }
}


// Enviar mensagem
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
            erro.message || "Erro ao conectar à Ciscus IA.",
            "ia"
        );
    } finally {
        enviar.disabled = false;
        entrada.focus();
    }
}

// Cadastro
cadastrar.addEventListener("click", async () => {
    mensagemAuth.textContent = "";

    try {
        await createUserWithEmailAndPassword(
            auth,
            email.value.trim(),
            senha.value
        );
    } catch (erro) {
        console.error(erro);
        mensagemAuth.textContent =
            "Não foi possível criar a conta. Confira os dados.";
    }
});

// Login
entrar.addEventListener("click", async () => {
    mensagemAuth.textContent = "";

    try {
        await signInWithEmailAndPassword(
            auth,
            email.value.trim(),
            senha.value
        );
    } catch (erro) {
        console.error(erro);
        mensagemAuth.textContent =
            "Não foi possível entrar. Confira os dados.";
    }
});

// Login Google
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

// Estado do login
onAuthStateChanged(auth, async usuario => {
    usuarioAtual = usuario;

    if (cancelarSincronizacao) {
        cancelarSincronizacao();
        cancelarSincronizacao = null;
    }

    if (!usuario) {
        mostrarLogin();
        conversaAtual = null;
        conversas = [];
        mensagens.innerHTML = "";
        listaHistorico.innerHTML = "";
        return;
    }

    mostrarChat();
    mensagemAuth.textContent = "";

    await carregarConversasDaNuvem(usuario);

    if (conversas.length > 0) {
        abrirConversa(conversas[0].id);
    } else {
        criarConversa();
    }

    iniciarSincronizacao(usuario);
});

// Eventos
// Abrir painel de criação de imagens
abrirGeracaoImagem.addEventListener("click", () => {
    areaGeracaoImagem.hidden = false;
    areaGeracaoImagem.classList.remove("animacao-fechar");
    areaGeracaoImagem.classList.add("animacao-abrir");

    abrirGeracaoImagem.hidden = true;
});

// Fechar painel de criação de imagens
fecharGeracaoImagem.addEventListener("click", () => {
    areaGeracaoImagem.classList.remove("animacao-abrir");
    areaGeracaoImagem.classList.add("animacao-fechar");

    areaGeracaoImagem.addEventListener("animationend", () => {
        areaGeracaoImagem.hidden = true;
        areaGeracaoImagem.classList.remove("animacao-fechar");
        abrirGeracaoImagem.hidden = false;
    }, { once: true });
});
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

gerarImagemBotao.addEventListener("click", gerarImagem);

// Registro do Service Worker
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/service-worker.js")
            .then(registro => {
                console.log("Service Worker registrado:", registro.scope);
            })
            .catch(erro => {
                console.error("Erro ao registrar Service Worker:", erro);
            });
    });
}

// Inicialização
mostrarLogin();
carregarHistorico();
