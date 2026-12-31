
const http = require("http");

const servidor = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.url === "/" && req.method === "GET") {
        res.writeHead(200, {
            "Content-Type": "application/json"
        });
        return res.end(JSON.stringify({
            status: "Ciscus IA online!"
        }));
    }

    if (req.url === "/chat" && req.method === "POST") {
        let corpo = "";

        req.on("data", parte => {
            corpo += parte;
        });

        req.on("end", async () => {
            try {
                const dados = JSON.parse(corpo);

                if (!dados.mensagem || typeof dados.mensagem !== "string") {
                    res.writeHead(400, {
                        "Content-Type": "application/json"
                    });
                    return res.end(JSON.stringify({
                        erro: "Envie uma mensagem válida."
                    }));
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
                                    content: "Você é a Ciscus IA, uma inteligência artificial prestativa, amigável e inteligente. Responda em português quando o usuário falar português."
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
                    throw new Error("A Groq não conseguiu gerar uma resposta.");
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
                        erro: "Não foi possível gerar uma resposta. Tente novamente."
                    }));
                }
            }
        });

        return;
    }

    res.writeHead(404);
    res.end("Rota não encontrada");
});

servidor.listen(process.env.PORT || 3000, () => {
    console.log("Servidor da Ciscus IA iniciado!");
});
