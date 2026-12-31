
const http = require("http");
const fs = require("fs");
const path = require("path");

// Limites de utilização
const LIMITE_MENSAGENS = 10;
const JANELA_TEMPO = 10 * 60 * 1000;
const TAMANHO_MAXIMO = 5000;

// Controle temporário de uso por IP
const usuarios = new Map();

function verificarLimite(ip) {
    const agora = Date.now();
    let usuario = usuarios.get(ip);

    if (!usuario || agora - usuario.inicio >= JANELA_TEMPO) {
        usuario = {
            inicio: agora,
            mensagens: 0
        };
    }

    if (usuario.mensagens >= LIMITE_MENSAGENS) {
        usuarios.set(ip, usuario);
        return false;
    }

    usuario.mensagens++;
    usuarios.set(ip, usuario);
    return true;
}

// Limpa registros antigos
setInterval(() => {
    const agora = Date.now();

    for (const [ip, usuario] of usuarios) {
        if (agora - usuario.inicio >= JANELA_TEMPO) {
            usuarios.delete(ip);
        }
    }
}, 5 * 60 * 1000);

const servidor = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    function responder(status, dados) {
        res.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8"
        });
        res.end(JSON.stringify(dados));
    }

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === "POST" && req.url === "/chat") {
        const ip = req.socket.remoteAddress || "desconhecido";

        if (!verificarLimite(ip)) {
            return responder(429, {
                erro: "Você atingiu o limite de mensagens. Tente novamente em alguns minutos."
            });
        }

        let corpo = "";
        let tamanhoExcedido = false;

        req.on("data", parte => {
            corpo += parte;

            if (Buffer.byteLength(corpo, "utf8") > 10000) {
                tamanhoExcedido = true;
                responder(413, {
                    erro: "Mensagem muito grande."
                });
                req.destroy();
            }
        });

        req.on("end", async () => {
            if (tamanhoExcedido || res.writableEnded) return;

            try {
                const dados = JSON.parse(corpo);

                if (
                    typeof dados.mensagem !== "string" ||
                    !dados.mensagem.trim()
                ) {
                    return responder(400, {
                        erro: "Digite uma mensagem válida."
                    });
                }

                if (dados.mensagem.length > TAMANHO_MAXIMO) {
                    return responder(400, {
                        erro: "Sua mensagem ultrapassou o limite de 5.000 caracteres."
                    });
                }

                const apiKey = process.env.GROQ_API_KEY;

                if (!apiKey) {
                    throw new Error("Chave da Groq não configurada.");
                }

                const respostaIA = await fetch(
                    "https://api.groq.com/openai/v1/chat/completions",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${apiKey}`
                        },
                        body: JSON.stringify({
                            model: "openai/gpt-oss-20b",
                            messages: [
                                {
                                    role: "system",
                                    content: "Você é a Ciscus IA, uma inteligência artificial prestativa e amigável. Responda no idioma do usuário."
                                },
                                {
                                    role: "user",
                                    content: dados.mensagem
                                }
                            ],
                            max_completion_tokens: 700
                        })
                    }
                );

                const resultado = await respostaIA.json();

                if (!respostaIA.ok) {
                    console.error("Erro da Groq:", resultado);
                    throw new Error("Erro ao consultar a Groq.");
                }

                responder(200, {
                    resposta: resultado.choices[0].message.content
                });

            } catch (erro) {
                console.error("Erro:", erro.message);

                if (!res.writableEnded) {
                    responder(500, {
                        erro: "Não foi possível gerar uma resposta."
                    });
                }
            }
        });

        return;
    }

    const arquivos = {
        "/": "index.html",
        "/index.html": "index.html",
        "/style.css": "style.css",
        "/script.js": "script.js",
        "/firebase.js": "firebase.js"
    };

    const arquivo = arquivos[req.url];

    if (req.method === "GET" && arquivo) {
        const caminho = path.join(__dirname, arquivo);

        fs.readFile(caminho, (erro, conteudo) => {
            if (erro) {
                res.writeHead(404);
                return res.end("Arquivo não encontrado");
            }

            const tipos = {
                "html": "text/html; charset=utf-8",
                "css": "text/css; charset=utf-8",
                "js": "application/javascript; charset=utf-8"
            };

            const extensao = path.extname(arquivo).slice(1);

            res.writeHead(200, {
                "Content-Type": tipos[extensao]
            });

            res.end(conteudo);
        });

        return;
    }

    res.writeHead(404);
    res.end("Rota não encontrada");
});

servidor.listen(process.env.PORT || 3000, () => {
    console.log("Servidor da Ciscus IA iniciado!");
});
