const express = require("express");
const cors = require("cors");
const fs = require("fs/promises");
const path = require("path");

const app = express();
const PORT = 3001;
const dataPath = path.join(__dirname, "data.json");

app.use(cors());
app.use(express.json());

async function readData() {
  const raw = await fs.readFile(dataPath, "utf-8");
  return JSON.parse(raw);
}

async function writeData(data) {
  await fs.writeFile(dataPath, JSON.stringify(data, null, 2), "utf-8");
}

function createId(prefix, list) {
  const next = list.length + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/households", async (_req, res) => {
  const data = await readData();
  res.json(data.households);
});

app.post("/api/households", async (req, res) => {
  const { name, owner, phone } = req.body;
  if (!name || !owner || !phone) {
    return res.status(400).json({ message: "name/owner/phone 必填" });
  }

  const data = await readData();
  const household = { id: createId("H", data.households), name, owner, phone };
  data.households.push(household);
  await writeData(data);
  return res.status(201).json(household);
});

app.get("/api/dropoffs", async (_req, res) => {
  const data = await readData();
  res.json(data.dropoffs);
});

app.post("/api/dropoffs", async (req, res) => {
  const { householdId, category, weight } = req.body;
  if (!householdId || !category || !weight) {
    return res.status(400).json({ message: "householdId/category/weight 必填" });
  }

  const data = await readData();
  const householdExists = data.households.some((item) => item.id === householdId);
  if (!householdExists) {
    return res.status(400).json({ message: "householdId 不存在" });
  }

  const dropoff = {
    id: createId("D", data.dropoffs),
    householdId,
    category,
    weight: Number(weight),
    createdAt: new Date().toISOString(),
  };

  data.dropoffs.push(dropoff);
  await writeData(data);
  return res.status(201).json(dropoff);
});

app.get("/api/tasks", async (_req, res) => {
  const data = await readData();
  res.json(data.tasks);
});

app.post("/api/tasks", async (req, res) => {
  const { title, scheduledDate, assignee } = req.body;
  if (!title || !scheduledDate || !assignee) {
    return res.status(400).json({ message: "title/scheduledDate/assignee 必填" });
  }

  const data = await readData();
  const task = {
    id: createId("T", data.tasks),
    title,
    scheduledDate,
    status: "待处理",
    assignee,
  };

  data.tasks.push(task);
  await writeData(data);
  return res.status(201).json(task);
});

app.patch("/api/tasks/:id/status", async (req, res) => {
  const { status } = req.body;
  if (!status) {
    return res.status(400).json({ message: "status 必填" });
  }

  const data = await readData();
  const task = data.tasks.find((item) => item.id === req.params.id);
  if (!task) {
    return res.status(404).json({ message: "任务不存在" });
  }

  task.status = status;
  await writeData(data);
  return res.json(task);
});

app.get("/api/stats", async (_req, res) => {
  const data = await readData();
  const totalWeight = data.dropoffs.reduce((sum, item) => sum + Number(item.weight || 0), 0);
  const byCategory = data.dropoffs.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + Number(item.weight || 0);
    return acc;
  }, {});

  res.json({
    householdCount: data.households.length,
    dropoffCount: data.dropoffs.length,
    totalWeight: Number(totalWeight.toFixed(2)),
    byCategory,
    pendingTasks: data.tasks.filter((task) => task.status !== "已完成").length,
  });
});

app.listen(PORT, () => {
  console.log(`API server running at http://localhost:${PORT}`);
});
