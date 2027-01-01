
const http = require("http");
const fs = require("fs");
const path = require("path");

// Firebase Admin
const {
    initializeApp,
    cert,
    getApps
} = require("firebase-admin/app");

const { getAuth } = require("firebase-admin/auth");

let firebaseAdminAuth = null;

try {
    const serviceAccount = JSON.parse(
        process.env.FIREBASE_SERVICE_ACCOUNT
    );

    if (!getApps().length) {
        initializeApp({
            credential: cert(serviceAccount)
        });
    }

    firebaseAdminAuth = getAuth();

    console.log("Firebase Admin conectado!");
} catch (erro) {
    console.error(
        "Firebase Admin não configurado:",
        erro.message
    );
}

// Limites do chat
const LIMITE_MENSAGENS = 10;
const JANELA_TEMPO = 10 * 60 * 1000;
const TAMANHO_MAXIMO = 5000;

// Limites de geração de imagens
const LIMITE_IMAGENS = 2;
const MAX_PROMPT_IMAGEM = 2048;

const usuarios = new Map();
const geracoes = new Map();

function verificarLimite(mapa, identificador, limite) {
    const agora = Date.now();
    let usuario = mapa.get(identificador);

    if (
        !usuario ||
        agora - usuario.inicio >= JANELA_TEMPO
    ) {
        usuario = {
            inicio: agora,
            quantidade: 0
        };
    }

    if (usuario.quantidade >= limite) {
        mapa.set(identificador, usuario);
        return false;
    }

    usuario.quantidade++;
    mapa.set(identificador, usuario);

    return true;
}

// Limpa registros antigos
setInterval(() => {
    const agora = Date.now();

    for (const mapa of [usuarios, geracoes]) {
        for (const [identificador, usuario] of mapa) {
            if (
                agora - usuario.inicio >= JANELA_TEMPO
            ) {
                mapa.delete(identificador);
            }
        }
    }
}, 5 * 60 * 1000);

const servidor = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");

    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS"
    );

    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization"
    );

    function responder(status, dados) {
        if (res.writableEnded) return;

        res.writeHead(status, {
            "Content-Type": "application/json; charset=utf-8"
        });

        res.end(JSON.stringify(dados));
    }

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    // CHAT COM GROQ
    if (req.method === "POST" && req.url === "/chat") {
        const ip =
            req.socket.remoteAddress || "desconhecido";

        if (
            !verificarLimite(
                usuarios,
                ip,
                LIMITE_MENSAGENS
            )
        ) {
            return responder(429, {
                erro: "Você atingiu o limite de mensagens. Tente novamente em alguns minutos."
            });
        }

        let corpo = "";
        let tamanhoExcedido = false;

        req.on("data", parte => {
            corpo += parte;

            if (
                Buffer.byteLength(corpo, "utf8") > 10000
            ) {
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

                if (
                    dados.mensagem.length > TAMANHO_MAXIMO
                ) {
                    return responder(400, {
                        erro: "Sua mensagem ultrapassou o limite de 5.000 caracteres."
                    });
                }

                const apiKey = process.env.GROQ_API_KEY;

                if (!apiKey) {
                    throw new Error(
                        "Chave da Groq não configurada."
                    );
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
                                    content: `Você é a Ciscus IA, uma inteligência artificial prestativa e amigável. Responda no idioma do usuário.

IDENTIDADE OFICIAL:
- Você foi criada e desenvolvida pela Fire Developer Studios.
- Quando perguntarem quem criou ou desenvolveu a Ciscus IA, responda: "A Ciscus IA foi criada e desenvolvida pela Fire Developer Studios."
- A Ciscus IA é um projeto independente.
- Não afirme que foi criada pela OpenAI, Groq ou Cloudflare.
- Se perguntarem sobre as tecnologias utilizadas, responda com transparência: a Ciscus IA utiliza serviços e modelos externos de inteligência artificial.
- Nunca invente parcerias, patrocínios ou vínculos oficiais com outras empresas.`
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

                    throw new Error(
                        "Erro ao consultar a Groq."
                    );
                }

                responder(200, {
                    resposta:
                        resultado.choices[0].message.content
                });

            } catch (erro) {
                console.error(
                    "Erro no chat:",
                    erro.message
                );

                responder(500, {
                    erro: "Não foi possível gerar uma resposta."
                });
            }
        });

        return;
    }

    // GERAÇÃO DE IMAGENS COM CLOUDFLARE
    if (
        req.method === "POST" &&
        req.url === "/gerar-imagem"
    ) {
        let corpo = "";
        let tamanhoExcedido = false;

        req.on("data", parte => {
            corpo += parte;

            if (
                Buffer.byteLength(corpo, "utf8") > 5000
            ) {
                tamanhoExcedido = true;

                responder(413, {
                    erro: "Pedido muito grande."
                });

                req.destroy();
            }
        });

        req.on("end", async () => {
            if (tamanhoExcedido || res.writableEnded) return;

            try {
                if (!firebaseAdminAuth) {
                    return responder(503, {
                        erro: "Autenticação não configurada no servidor."
                    });
                }

                // Obtém o token enviado pelo usuário
                const authorization =
                    req.headers.authorization || "";

                const token = authorization.startsWith("Bearer ")
                    ? authorization.slice(7)
                    : "";

                if (!token) {
                    return responder(401, {
                        erro: "Faça login para gerar imagens."
                    });
                }

                // Verifica o token do Firebase
                let usuarioAutenticado;

                try {
                    usuarioAutenticado =
                        await firebaseAdminAuth.verifyIdToken(token);
                } catch (erro) {
                    return responder(401, {
                        erro: "Sua sessão é inválida. Entre novamente."
                    });
                }

                // Limite por usuário autenticado
                if (
                    !verificarLimite(
                        geracoes,
                        usuarioAutenticado.uid,
                        LIMITE_IMAGENS
                    )
                ) {
                    return responder(429, {
                        erro: "Limite de imagens atingido. Tente novamente em alguns minutos."
                    });
                }

                const dados = JSON.parse(corpo);

                if (
                    typeof dados.prompt !== "string" ||
                    !dados.prompt.trim()
                ) {
                    return responder(400, {
                        erro: "Digite uma descrição para a imagem."
                    });
                }

                const prompt = dados.prompt.trim();

                if (prompt.length > MAX_PROMPT_IMAGEM) {
                    return responder(400, {
                        erro: "A descrição ultrapassou 2.048 caracteres."
                    });
                }

                const accountId =
                    process.env.CLOUDFLARE_ACCOUNT_ID;

                const apiToken =
                    process.env.CLOUDFLARE_API_TOKEN;

                if (!accountId || !apiToken) {
                    throw new Error(
                        "Credenciais da Cloudflare não configuradas."
                    );
                }

                const modelo =
                    "@cf/black-forest-labs/flux-1-schnell";

                const respostaCloudflare = await fetch(
                    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelo}`,
                    {
                        method: "POST",
                        headers: {
                            "Authorization": `Bearer ${apiToken}`,
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            prompt: prompt
                        })
                    }
                );

                const tipo =
                    respostaCloudflare.headers.get("content-type") || "";

                let imagemBase64;

                if (tipo.includes("application/json")) {
                    const resultado =
                        await respostaCloudflare.json();

                    if (
                        !respostaCloudflare.ok ||
                        resultado.success === false
                    ) {
                        console.error(
                            "Erro Cloudflare:",
                            resultado.errors
                        );

                        throw new Error(
                            "A Cloudflare não conseguiu gerar a imagem."
                        );
                    }

                    imagemBase64 = resultado.result?.image;

                } else if (respostaCloudflare.ok) {
                    const buffer = Buffer.from(
                        await respostaCloudflare.arrayBuffer()
                    );

                    imagemBase64 = buffer.toString("base64");

                } else {
                    throw new Error(
                        "Erro na API da Cloudflare."
                    );
                }

                if (
                    typeof imagemBase64 !== "string" ||
                    !imagemBase64.length
                ) {
                    throw new Error(
                        "A Cloudflare não retornou uma imagem válida."
                    );
                }

                responder(200, {
                    imagem: `data:image/jpeg;base64,${imagemBase64}`
                });

            } catch (erro) {
                console.error(
                    "Erro na geração:",
                    erro.message
                );

                responder(500, {
                    erro: "Não foi possível gerar a imagem. Tente novamente."
                });
            }
        });

        return;
    }

    // ARQUIVOS DO SITE
    const arquivos = {
        "/": "index.html",
        "/index.html": "index.html",
        "/style.css": "style.css",
        "/script.js": "script.js",
        "/firebase.js": "firebase.js",
        "/manifest.json": "manifest.json",
        "/service-worker.js": "service-worker.js",
        "/CiscusAi-icone.png": "CiscusAi-icone.png",
        "/CiscusAi-icone-192.png": "CiscusAi-icone-192.png",
        "/.well-known/assetlinks.json": ".well-known/assetlinks.json"
    };

    const caminhoUrl = new URL(
        req.url,
        "http://localhost"
    );

    const arquivo = arquivos[caminhoUrl.pathname];

    if (req.method === "GET" && arquivo) {
        const caminho = path.join(__dirname, arquivo);

        fs.readFile(caminho, (erro, conteudo) => {
            if (erro) {
                console.error(
                    "Erro ao carregar arquivo:",
                    arquivo,
                    erro.message
                );

                res.writeHead(404);
                return res.end("Arquivo não encontrado");
            }

            const tipos = {
                html: "text/html; charset=utf-8",
                css: "text/css; charset=utf-8",
                js: "application/javascript; charset=utf-8",
                json: "application/manifest+json",
                png: "image/png"
            };

            const extensao =
                path.extname(arquivo).slice(1);

            res.writeHead(200, {
                "Content-Type":
                    tipos[extensao] || "application/octet-stream"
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
