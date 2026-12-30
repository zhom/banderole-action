import fastify from "fastify";
const { greeting } = require("@example/greeting") as { greeting: string };

const app = fastify();
app.get("/", async () => ({ greeting, node: process.version }));

app.inject("/").then((response) => {
  console.log(response.body);
  if (response.statusCode !== 200 || !process.version.startsWith("v24.")) process.exit(1);
});
