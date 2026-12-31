const http = require("http");

const servidor = http.createServer((req, res) => {
    res.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
    });

    res.end(JSON.stringify({
        resposta: "Servidor da Ciscus IA funcionando!"
    }));
});

servidor.listen(3000, () => {
    console.log("Servidor iniciado na porta 3000");
});