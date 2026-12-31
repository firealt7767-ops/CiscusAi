const http = require("http");

const servidor = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    if (req.url === "/chat" && req.method === "POST") {
        let corpo = "";

        req.on("data", parte => {
            corpo += parte;
        });

        req.on("end", () => {
            const dados = JSON.parse(corpo);

            res.writeHead(200, {
                "Content-Type": "application/json"
            });

            res.end(JSON.stringify({
                resposta: "Olá! A Ciscus IA recebeu sua mensagem: " + dados.mensagem
            }));
        });

        return;
    }

    res.writeHead(404);
    res.end("Rota não encontrada");
});

servidor.listen(process.env.PORT || 3000, () => {
    console.log("Servidor da Ciscus IA iniciado!");
});;
