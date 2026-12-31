
const http = require("http");
const fs = require("fs");
const path = require("path");

const servidor = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.method === "POST" && req.url === "/chat") {
        let corpo = "";

        req.on("data", parte => {
            corpo += parte;
        });

        req.on("end", async () => {
            try {
                const dados = JSON.parse(corpo);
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

                res.writeHead(200, {
                    "Content-Type": "application/json"
                });

                res.end(JSON.stringify({
                    resposta: resultado.choices[0].message.content
                }));

            } catch (erro) {
                console.error("Erro:", erro.message);

                if (!res.headersSent) {
                    res.writeHead(500, {
                        "Content-Type": "application/json"
                    });

                    res.end(JSON.stringify({
                        erro: "Não foi possível gerar uma resposta."
                    }));
                }
            }
        });

        return;
    }

    const arquivos = {
        "/": "index.html",
        "/index.html": "index.html",
        "/style.css": "style.css",
        "/script.js": "script.js"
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
