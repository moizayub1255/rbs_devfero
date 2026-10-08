require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || "*", credentials: true },
});
app.set("io", io);

app.use(cors({ origin: process.env.CLIENT_URL || "*", credentials: true }));
app.use(express.json({ limit: "5mb" }));

// ---- Routes ----
app.use("/api/auth", require("./routes/auth"));
app.use("/api/users", require("./routes/users"));
app.use("/api/employees", require("./routes/employees"));
app.use("/api/attendance", require("./routes/attendance"));
app.use("/api/leaves", require("./routes/leaves"));
app.use("/api/payroll", require("./routes/payroll"));
app.use("/api/leads", require("./routes/leads"));
app.use("/api/customers", require("./routes/customers"));
app.use("/api/sales-records", require("./routes/salesRecords"));
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/objections", require("./routes/objections"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/mock-evaluation", require("./routes/mockEvaluation"));
app.use("/api/upload", require("./routes/upload"));
app.use("/api/call", require("./routes/call"));
app.use("/api/branches", require("./routes/branches"));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

// 404
app.use("/api", (req, res) =>
  res.status(404).json({ message: "Route not found" }),
);

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ message: err.message || "Something went wrong" });
});

require("./sockets/index")(io);
require("./utils/taskScheduler")(io);
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
