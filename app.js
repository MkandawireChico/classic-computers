"use strict";

const http = require("node:http");
const next = require("next");

const port = Number.parseInt(process.env.PORT || "3000", 10);
const app = next({ dev: false });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((request, response) => {
      handle(request, response);
    });

    server.listen(port, () => {
      console.log(`Classic Computers staging server listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to start the Classic Computers Next.js application:", error);
    process.exit(1);
  });
