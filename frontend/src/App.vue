<script setup>
import { computed, onMounted, reactive, ref } from "vue";

const API_BASE = "http://localhost:3001/api";

const households = ref([]);
const dropoffs = ref([]);
const tasks = ref([]);
const stats = reactive({
  householdCount: 0,
  dropoffCount: 0,
  totalWeight: 0,
  byCategory: {},
  pendingTasks: 0,
});

const householdForm = reactive({
  name: "",
  owner: "",
  phone: "",
});

const dropoffForm = reactive({
  householdId: "",
  category: "可回收物",
  weight: 1,
});

const taskForm = reactive({
  title: "",
  scheduledDate: "",
  assignee: "",
});

const message = ref("");
const loading = ref(false);

const categoryOptions = ["可回收物", "厨余垃圾", "有害垃圾", "其他垃圾"];

const householdMap = computed(() =>
  households.value.reduce((acc, item) => {
    acc[item.id] = item.name;
    return acc;
  }, {}),
);

async function api(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ message: "请求失败" }));
    throw new Error(err.message || "请求失败");
  }
  return response.json();
}

async function loadAll() {
  loading.value = true;
  try {
    const [h, d, t, s] = await Promise.all([
      api("/households"),
      api("/dropoffs"),
      api("/tasks"),
      api("/stats"),
    ]);
    households.value = h;
    dropoffs.value = d;
    tasks.value = t;
    Object.assign(stats, s);
  } catch (error) {
    message.value = error.message;
  } finally {
    loading.value = false;
  }
}

function resetMessage() {
  message.value = "";
}

async function addHousehold() {
  resetMessage();
  try {
    await api("/households", {
      method: "POST",
      body: JSON.stringify(householdForm),
    });
    householdForm.name = "";
    householdForm.owner = "";
    householdForm.phone = "";
    message.value = "住户新增成功";
    await loadAll();
  } catch (error) {
    message.value = error.message;
  }
}

async function addDropoff() {
  resetMessage();
  try {
    await api("/dropoffs", {
      method: "POST",
      body: JSON.stringify(dropoffForm),
    });
    dropoffForm.weight = 1;
    message.value = "投放记录新增成功";
    await loadAll();
  } catch (error) {
    message.value = error.message;
  }
}

async function addTask() {
  resetMessage();
  try {
    await api("/tasks", {
      method: "POST",
      body: JSON.stringify(taskForm),
    });
    taskForm.title = "";
    taskForm.scheduledDate = "";
    taskForm.assignee = "";
    message.value = "回收任务新增成功";
    await loadAll();
  } catch (error) {
    message.value = error.message;
  }
}

async function setTaskStatus(id, status) {
  resetMessage();
  try {
    await api(`/tasks/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    message.value = `任务状态更新为：${status}`;
    await loadAll();
  } catch (error) {
    message.value = error.message;
  }
}

onMounted(loadAll);
</script>

<template>
  <main class="container">
    <header class="header">
      <h1>垃圾回收管理系统</h1>
      <p>Node.js + Vue（本地 JSON 持久化）</p>
      <p v-if="message" class="message">{{ message }}</p>
    </header>

    <section class="panel">
      <h2>概览统计</h2>
      <div class="cards">
        <article class="card">住户数：{{ stats.householdCount }}</article>
        <article class="card">投放次数：{{ stats.dropoffCount }}</article>
        <article class="card">总回收重量：{{ stats.totalWeight }} kg</article>
        <article class="card">待处理任务：{{ stats.pendingTasks }}</article>
      </div>
      <div class="category-box">
        <h3>分类重量汇总</h3>
        <p v-if="Object.keys(stats.byCategory || {}).length === 0">暂无数据</p>
        <ul v-else>
          <li v-for="(weight, category) in stats.byCategory" :key="category">
            {{ category }}：{{ Number(weight).toFixed(2) }} kg
          </li>
        </ul>
      </div>
    </section>

    <section class="grid">
      <article class="panel">
        <h2>住户管理</h2>
        <form @submit.prevent="addHousehold" class="form">
          <input v-model="householdForm.name" placeholder="住户/楼栋号" required />
          <input v-model="householdForm.owner" placeholder="联系人" required />
          <input v-model="householdForm.phone" placeholder="手机号" required />
          <button type="submit">新增住户</button>
        </form>
        <ul class="list">
          <li v-for="item in households" :key="item.id">
            {{ item.id }} | {{ item.name }} | {{ item.owner }} | {{ item.phone }}
          </li>
        </ul>
      </article>

      <article class="panel">
        <h2>投放记录</h2>
        <form @submit.prevent="addDropoff" class="form">
          <select v-model="dropoffForm.householdId" required>
            <option disabled value="">选择住户</option>
            <option v-for="item in households" :key="item.id" :value="item.id">
              {{ item.id }} - {{ item.name }}
            </option>
          </select>
          <select v-model="dropoffForm.category" required>
            <option v-for="item in categoryOptions" :key="item" :value="item">
              {{ item }}
            </option>
          </select>
          <input v-model.number="dropoffForm.weight" type="number" min="0.1" step="0.1" required />
          <button type="submit">新增投放</button>
        </form>
        <ul class="list">
          <li v-for="item in dropoffs" :key="item.id">
            {{ item.id }} | {{ householdMap[item.householdId] || item.householdId }} | {{ item.category }} |
            {{ item.weight }}kg
          </li>
        </ul>
      </article>

      <article class="panel">
        <h2>回收任务</h2>
        <form @submit.prevent="addTask" class="form">
          <input v-model="taskForm.title" placeholder="任务标题" required />
          <input v-model="taskForm.scheduledDate" type="date" required />
          <input v-model="taskForm.assignee" placeholder="负责人" required />
          <button type="submit">新增任务</button>
        </form>
        <ul class="list">
          <li v-for="item in tasks" :key="item.id" class="task-item">
            <span>{{ item.id }} | {{ item.title }} | {{ item.scheduledDate }} | {{ item.assignee }} | {{ item.status }}</span>
            <div class="actions">
              <button type="button" @click="setTaskStatus(item.id, '进行中')">进行中</button>
              <button type="button" @click="setTaskStatus(item.id, '已完成')">已完成</button>
            </div>
          </li>
        </ul>
      </article>
    </section>

    <p v-if="loading">数据加载中...</p>
  </main>
</template>
