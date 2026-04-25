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
  let maxNum = 0;
  for (const item of list) {
    if (item.id && item.id.startsWith(prefix)) {
      const numStr = item.id.slice(prefix.length);
      const num = parseInt(numStr, 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  const next = maxNum + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

function validatePhone(phone) {
  const phoneRegex = /^1[3-9]\d{9}$/;
  return phoneRegex.test(phone);
}

function validateWeight(weight) {
  const num = Number(weight);
  return !isNaN(num) && num > 0 && num <= 10000;
}

function validateDate(dateStr) {
  if (!dateStr) return false;
  
  const ymdMatch = dateStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);
    
    const date = new Date(year, month - 1, day);
    return (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    );
  }
  
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    return false;
  }
  return true;
}

function isValidDateRange(startDate, endDate) {
  if (!startDate || !endDate) return false;
  return new Date(startDate) <= new Date(endDate);
}

function paginate(list, page, pageSize) {
  const p = Math.max(1, parseInt(page) || 1);
  const s = Math.max(1, Math.min(100, parseInt(pageSize) || 10));
  const total = list.length;
  const totalPages = Math.ceil(total / s);
  const start = (p - 1) * s;
  const end = start + s;
  const data = list.slice(start, end);

  return {
    data,
    pagination: {
      page: p,
      pageSize: s,
      total,
      totalPages,
    },
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/households", async (req, res) => {
  const data = await readData();
  let households = data.households;

  const { building, page, pageSize } = req.query;

  if (building) {
    households = households.filter((h) =>
      h.name.toLowerCase().includes(building.toLowerCase()),
    );
  }

  const result = paginate(households, page, pageSize);
  res.json(result);
});

app.get("/api/households/:id", async (req, res) => {
  const data = await readData();
  const household = data.households.find((h) => h.id === req.params.id);
  if (!household) {
    return res.status(404).json({ message: "住户不存在" });
  }
  res.json(household);
});

app.post("/api/households", async (req, res) => {
  const { name, owner, phone } = req.body;
  if (!name || !owner || !phone) {
    return res.status(400).json({ message: "name/owner/phone 必填" });
  }

  if (!validatePhone(phone)) {
    return res.status(400).json({ message: "手机号格式不正确，请输入11位有效手机号" });
  }

  const data = await readData();
  const household = { id: createId("H", data.households), name, owner, phone };
  data.households.push(household);
  await writeData(data);
  return res.status(201).json(household);
});

app.put("/api/households/:id", async (req, res) => {
  const { name, owner, phone } = req.body;
  if (!name || !owner || !phone) {
    return res.status(400).json({ message: "name/owner/phone 必填" });
  }

  if (!validatePhone(phone)) {
    return res.status(400).json({ message: "手机号格式不正确，请输入11位有效手机号" });
  }

  const data = await readData();
  const index = data.households.findIndex((h) => h.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "住户不存在" });
  }

  data.households[index] = {
    ...data.households[index],
    name,
    owner,
    phone,
  };

  await writeData(data);
  return res.json(data.households[index]);
});

app.delete("/api/households/:id", async (req, res) => {
  const data = await readData();
  const index = data.households.findIndex((h) => h.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "住户不存在" });
  }

  const hasDropoffs = data.dropoffs.some((d) => d.householdId === req.params.id);
  if (hasDropoffs) {
    return res
      .status(400)
      .json({ message: "该住户存在投放记录，无法删除，请先删除相关投放记录" });
  }

  data.households.splice(index, 1);
  await writeData(data);
  return res.json({ message: "删除成功" });
});

app.get("/api/dropoffs", async (req, res) => {
  const data = await readData();
  let dropoffs = data.dropoffs;

  const { category, startDate, endDate, page, pageSize } = req.query;

  if (category) {
    dropoffs = dropoffs.filter((d) => d.category === category);
  }

  if (startDate && endDate) {
    if (!validateDate(startDate) || !validateDate(endDate)) {
      return res.status(400).json({ message: "日期格式不正确" });
    }
    if (!isValidDateRange(startDate, endDate)) {
      return res.status(400).json({ message: "开始日期不能晚于结束日期" });
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    dropoffs = dropoffs.filter((d) => {
      const date = new Date(d.createdAt);
      return date >= start && date <= end;
    });
  } else if (startDate || endDate) {
    return res.status(400).json({ message: "开始日期和结束日期必须同时提供" });
  }

  const result = paginate(dropoffs, page, pageSize);
  res.json(result);
});

app.get("/api/dropoffs/:id", async (req, res) => {
  const data = await readData();
  const dropoff = data.dropoffs.find((d) => d.id === req.params.id);
  if (!dropoff) {
    return res.status(404).json({ message: "投放记录不存在" });
  }
  res.json(dropoff);
});

app.post("/api/dropoffs", async (req, res) => {
  const { householdId, category, weight } = req.body;
  if (!householdId || !category || weight === undefined) {
    return res.status(400).json({ message: "householdId/category/weight 必填" });
  }

  if (!validateWeight(weight)) {
    return res.status(400).json({ message: "重量必须大于0且不超过10000kg" });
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

app.put("/api/dropoffs/:id", async (req, res) => {
  const { householdId, category, weight } = req.body;
  if (!householdId || !category || weight === undefined) {
    return res.status(400).json({ message: "householdId/category/weight 必填" });
  }

  if (!validateWeight(weight)) {
    return res.status(400).json({ message: "重量必须大于0且不超过10000kg" });
  }

  const data = await readData();
  const index = data.dropoffs.findIndex((d) => d.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "投放记录不存在" });
  }

  const householdExists = data.households.some((item) => item.id === householdId);
  if (!householdExists) {
    return res.status(400).json({ message: "householdId 不存在" });
  }

  data.dropoffs[index] = {
    ...data.dropoffs[index],
    householdId,
    category,
    weight: Number(weight),
  };

  await writeData(data);
  return res.json(data.dropoffs[index]);
});

app.delete("/api/dropoffs/:id", async (req, res) => {
  const data = await readData();
  const index = data.dropoffs.findIndex((d) => d.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "投放记录不存在" });
  }

  data.dropoffs.splice(index, 1);
  await writeData(data);
  return res.json({ message: "删除成功" });
});

app.get("/api/tasks", async (req, res) => {
  const data = await readData();
  let tasks = data.tasks;

  const { status, page, pageSize } = req.query;

  if (status) {
    tasks = tasks.filter((t) => t.status === status);
  }

  const result = paginate(tasks, page, pageSize);
  res.json(result);
});

app.get("/api/tasks/:id", async (req, res) => {
  const data = await readData();
  const task = data.tasks.find((t) => t.id === req.params.id);
  if (!task) {
    return res.status(404).json({ message: "任务不存在" });
  }
  res.json(task);
});

app.post("/api/tasks", async (req, res) => {
  const { title, scheduledDate, assignee } = req.body;
  if (!title || !scheduledDate || !assignee) {
    return res.status(400).json({ message: "title/scheduledDate/assignee 必填" });
  }

  if (!validateDate(scheduledDate)) {
    return res.status(400).json({ message: "日期格式不正确" });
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

app.put("/api/tasks/:id", async (req, res) => {
  const { title, scheduledDate, assignee, status } = req.body;
  if (!title || !scheduledDate || !assignee) {
    return res.status(400).json({ message: "title/scheduledDate/assignee 必填" });
  }

  if (!validateDate(scheduledDate)) {
    return res.status(400).json({ message: "日期格式不正确" });
  }

  const data = await readData();
  const index = data.tasks.findIndex((t) => t.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "任务不存在" });
  }

  data.tasks[index] = {
    ...data.tasks[index],
    title,
    scheduledDate,
    assignee,
    status: status || data.tasks[index].status,
  };

  await writeData(data);
  return res.json(data.tasks[index]);
});

app.delete("/api/tasks/:id", async (req, res) => {
  const data = await readData();
  const index = data.tasks.findIndex((t) => t.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ message: "任务不存在" });
  }

  data.tasks.splice(index, 1);
  await writeData(data);
  return res.json({ message: "删除成功" });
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
