<script setup>
import { computed, onMounted, reactive, ref } from "vue";

const API_BASE = "http://localhost:3001/api";

const households = ref([]);
const allHouseholds = ref([]);
const dropoffs = ref([]);
const tasks = ref([]);
const stats = reactive({
  householdCount: 0,
  dropoffCount: 0,
  totalWeight: 0,
  byCategory: {},
  pendingTasks: 0,
});

const householdPagination = reactive({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
const dropoffPagination = reactive({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
const taskPagination = reactive({ page: 1, pageSize: 10, total: 0, totalPages: 0 });

const householdFilters = reactive({ building: "" });
const dropoffFilters = reactive({ category: "", startDate: "", endDate: "" });
const taskFilters = reactive({ status: "" });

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

const editingHousehold = reactive({
  id: "",
  name: "",
  owner: "",
  phone: "",
});

const editingDropoff = reactive({
  id: "",
  householdId: "",
  category: "可回收物",
  weight: 1,
});

const editingTask = reactive({
  id: "",
  title: "",
  scheduledDate: "",
  assignee: "",
  status: "待处理",
});

const showEditHouseholdModal = ref(false);
const showEditDropoffModal = ref(false);
const showEditTaskModal = ref(false);
const showDeleteConfirmModal = ref(false);
const deleteItem = reactive({ type: "", id: "", name: "" });

const message = ref("");
const loading = ref(false);

const categoryOptions = ["可回收物", "厨余垃圾", "有害垃圾", "其他垃圾"];
const statusOptions = ["待处理", "进行中", "已完成"];

const householdMap = computed(() =>
  allHouseholds.value.reduce((acc, item) => {
    acc[item.id] = item.name;
    return acc;
  }, {}),
);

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

function showMessage(msg, isError = false) {
  message.value = msg;
  setTimeout(() => {
    message.value = "";
  }, 3000);
}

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

function buildQueryString(params) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, value);
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

async function loadStats() {
  const s = await api("/stats");
  Object.assign(stats, s);
}

async function loadAllHouseholds() {
  const result = await api(`/households${buildQueryString({ pageSize: 1000 })}`);
  allHouseholds.value = result.data;
}

async function loadHouseholds() {
  const params = {
    building: householdFilters.building,
    page: householdPagination.page,
    pageSize: householdPagination.pageSize,
  };
  const result = await api(`/households${buildQueryString(params)}`);
  households.value = result.data;
  Object.assign(householdPagination, result.pagination);
}

async function loadDropoffs() {
  const params = {
    category: dropoffFilters.category,
    startDate: dropoffFilters.startDate,
    endDate: dropoffFilters.endDate,
    page: dropoffPagination.page,
    pageSize: dropoffPagination.pageSize,
  };
  const result = await api(`/dropoffs${buildQueryString(params)}`);
  dropoffs.value = result.data;
  Object.assign(dropoffPagination, result.pagination);
}

async function loadTasks() {
  const params = {
    status: taskFilters.status,
    page: taskPagination.page,
    pageSize: taskPagination.pageSize,
  };
  const result = await api(`/tasks${buildQueryString(params)}`);
  tasks.value = result.data;
  Object.assign(taskPagination, result.pagination);
}

async function loadAll() {
  loading.value = true;
  try {
    await Promise.all([loadAllHouseholds(), loadHouseholds(), loadDropoffs(), loadTasks(), loadStats()]);
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    loading.value = false;
  }
}

async function addHousehold() {
  if (!validatePhone(householdForm.phone)) {
    showMessage("手机号格式不正确，请输入11位有效手机号", true);
    return;
  }

  try {
    await api("/households", {
      method: "POST",
      body: JSON.stringify(householdForm),
    });
    householdForm.name = "";
    householdForm.owner = "";
    householdForm.phone = "";
    showMessage("住户新增成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function addDropoff() {
  if (!validateWeight(dropoffForm.weight)) {
    showMessage("重量必须大于0且不超过10000kg", true);
    return;
  }

  try {
    await api("/dropoffs", {
      method: "POST",
      body: JSON.stringify(dropoffForm),
    });
    dropoffForm.weight = 1;
    showMessage("投放记录新增成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function addTask() {
  if (!validateDate(taskForm.scheduledDate)) {
    showMessage("请选择有效的日期", true);
    return;
  }

  try {
    await api("/tasks", {
      method: "POST",
      body: JSON.stringify(taskForm),
    });
    taskForm.title = "";
    taskForm.scheduledDate = "";
    taskForm.assignee = "";
    showMessage("回收任务新增成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

async function setTaskStatus(id, status) {
  try {
    await api(`/tasks/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    showMessage(`任务状态更新为：${status}`);
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function openEditHousehold(item) {
  editingHousehold.id = item.id;
  editingHousehold.name = item.name;
  editingHousehold.owner = item.owner;
  editingHousehold.phone = item.phone;
  showEditHouseholdModal.value = true;
}

async function updateHousehold() {
  if (!validatePhone(editingHousehold.phone)) {
    showMessage("手机号格式不正确，请输入11位有效手机号", true);
    return;
  }

  try {
    await api(`/households/${editingHousehold.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: editingHousehold.name,
        owner: editingHousehold.owner,
        phone: editingHousehold.phone,
      }),
    });
    showEditHouseholdModal.value = false;
    showMessage("住户更新成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function openEditDropoff(item) {
  editingDropoff.id = item.id;
  editingDropoff.householdId = item.householdId;
  editingDropoff.category = item.category;
  editingDropoff.weight = item.weight;
  showEditDropoffModal.value = true;
}

async function updateDropoff() {
  if (!validateWeight(editingDropoff.weight)) {
    showMessage("重量必须大于0且不超过10000kg", true);
    return;
  }

  try {
    await api(`/dropoffs/${editingDropoff.id}`, {
      method: "PUT",
      body: JSON.stringify({
        householdId: editingDropoff.householdId,
        category: editingDropoff.category,
        weight: editingDropoff.weight,
      }),
    });
    showEditDropoffModal.value = false;
    showMessage("投放记录更新成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function openEditTask(item) {
  editingTask.id = item.id;
  editingTask.title = item.title;
  editingTask.scheduledDate = item.scheduledDate;
  editingTask.assignee = item.assignee;
  editingTask.status = item.status;
  showEditTaskModal.value = true;
}

async function updateTask() {
  if (!validateDate(editingTask.scheduledDate)) {
    showMessage("请选择有效的日期", true);
    return;
  }

  try {
    await api(`/tasks/${editingTask.id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: editingTask.title,
        scheduledDate: editingTask.scheduledDate,
        assignee: editingTask.assignee,
        status: editingTask.status,
      }),
    });
    showEditTaskModal.value = false;
    showMessage("任务更新成功");
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function confirmDelete(type, id, name) {
  deleteItem.type = type;
  deleteItem.id = id;
  deleteItem.name = name || id;
  showDeleteConfirmModal.value = true;
}

async function executeDelete() {
  try {
    const typeMap = {
      household: "住户",
      dropoff: "投放记录",
      task: "任务",
    };
    const pathMap = {
      household: "/households",
      dropoff: "/dropoffs",
      task: "/tasks",
    };

    await api(`${pathMap[deleteItem.type]}/${deleteItem.id}`, {
      method: "DELETE",
    });

    showDeleteConfirmModal.value = false;
    showMessage(`${typeMap[deleteItem.type]}删除成功`);
    await loadAll();
  } catch (error) {
    showMessage(error.message, true);
  }
}

function applyHouseholdFilters() {
  householdPagination.page = 1;
  loadHouseholds();
}

function applyDropoffFilters() {
  if (dropoffFilters.startDate || dropoffFilters.endDate) {
    if (!dropoffFilters.startDate || !dropoffFilters.endDate) {
      showMessage("开始日期和结束日期必须同时提供", true);
      return;
    }
    if (!isValidDateRange(dropoffFilters.startDate, dropoffFilters.endDate)) {
      showMessage("开始日期不能晚于结束日期", true);
      return;
    }
  }
  dropoffPagination.page = 1;
  loadDropoffs();
}

function applyTaskFilters() {
  taskPagination.page = 1;
  loadTasks();
}

function resetHouseholdFilters() {
  householdFilters.building = "";
  householdPagination.page = 1;
  loadHouseholds();
}

function resetDropoffFilters() {
  dropoffFilters.category = "";
  dropoffFilters.startDate = "";
  dropoffFilters.endDate = "";
  dropoffPagination.page = 1;
  loadDropoffs();
}

function resetTaskFilters() {
  taskFilters.status = "";
  taskPagination.page = 1;
  loadTasks();
}

function changeHouseholdPage(page) {
  householdPagination.page = page;
  loadHouseholds();
}

function changeDropoffPage(page) {
  dropoffPagination.page = page;
  loadDropoffs();
}

function changeTaskPage(page) {
  taskPagination.page = page;
  loadTasks();
}

function formatDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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

        <div class="filters">
          <input v-model="householdFilters.building" placeholder="输入楼栋号筛选" @keyup.enter="applyHouseholdFilters" />
          <button type="button" class="btn-filter" @click="applyHouseholdFilters">筛选</button>
          <button type="button" class="btn-reset" @click="resetHouseholdFilters">重置</button>
        </div>

        <form @submit.prevent="addHousehold" class="form">
          <input v-model="householdForm.name" placeholder="住户/楼栋号" required />
          <input v-model="householdForm.owner" placeholder="联系人" required />
          <input v-model="householdForm.phone" placeholder="手机号（11位）" type="tel" maxlength="11" required />
          <button type="submit">新增住户</button>
        </form>

        <div class="list-header">
          <span>共 {{ householdPagination.total }} 条记录</span>
        </div>

        <ul class="list">
          <li v-for="item in households" :key="item.id" class="list-item">
            <div class="list-item-content">
              <span class="item-id">{{ item.id }}</span>
              <span>{{ item.name }}</span>
              <span>{{ item.owner }}</span>
              <span>{{ item.phone }}</span>
            </div>
            <div class="list-item-actions">
              <button type="button" class="btn-edit" @click="openEditHousehold(item)">编辑</button>
              <button type="button" class="btn-delete" @click="confirmDelete('household', item.id, item.name)">删除</button>
            </div>
          </li>
          <li v-if="households.length === 0" class="empty-message">暂无数据</li>
        </ul>

        <div class="pagination" v-if="householdPagination.totalPages > 1">
          <button type="button" :disabled="householdPagination.page <= 1" @click="changeHouseholdPage(householdPagination.page - 1)">
            上一页
          </button>
          <span class="page-info">第 {{ householdPagination.page }} / {{ householdPagination.totalPages }} 页</span>
          <button type="button" :disabled="householdPagination.page >= householdPagination.totalPages" @click="changeHouseholdPage(householdPagination.page + 1)">
            下一页
          </button>
        </div>
      </article>

      <article class="panel">
        <h2>投放记录</h2>

        <div class="filters">
          <select v-model="dropoffFilters.category">
            <option value="">全部分类</option>
            <option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option>
          </select>
          <input v-model="dropoffFilters.startDate" type="date" placeholder="开始日期" />
          <input v-model="dropoffFilters.endDate" type="date" placeholder="结束日期" />
          <button type="button" class="btn-filter" @click="applyDropoffFilters">筛选</button>
          <button type="button" class="btn-reset" @click="resetDropoffFilters">重置</button>
        </div>

        <form @submit.prevent="addDropoff" class="form">
          <select v-model="dropoffForm.householdId" required>
            <option disabled value="">选择住户</option>
            <option v-for="item in allHouseholds" :key="item.id" :value="item.id">
              {{ item.id }} - {{ item.name }}
            </option>
          </select>
          <select v-model="dropoffForm.category" required>
            <option v-for="item in categoryOptions" :key="item" :value="item">
              {{ item }}
            </option>
          </select>
          <input v-model.number="dropoffForm.weight" type="number" min="0.1" max="10000" step="0.1" required />
          <button type="submit">新增投放</button>
        </form>

        <div class="list-header">
          <span>共 {{ dropoffPagination.total }} 条记录</span>
        </div>

        <ul class="list">
          <li v-for="item in dropoffs" :key="item.id" class="list-item">
            <div class="list-item-content">
              <span class="item-id">{{ item.id }}</span>
              <span>{{ householdMap[item.householdId] || item.householdId }}</span>
              <span>{{ item.category }}</span>
              <span>{{ item.weight }}kg</span>
              <span class="small-text">{{ formatDate(item.createdAt) }}</span>
            </div>
            <div class="list-item-actions">
              <button type="button" class="btn-edit" @click="openEditDropoff(item)">编辑</button>
              <button type="button" class="btn-delete" @click="confirmDelete('dropoff', item.id)">删除</button>
            </div>
          </li>
          <li v-if="dropoffs.length === 0" class="empty-message">暂无数据</li>
        </ul>

        <div class="pagination" v-if="dropoffPagination.totalPages > 1">
          <button type="button" :disabled="dropoffPagination.page <= 1" @click="changeDropoffPage(dropoffPagination.page - 1)">
            上一页
          </button>
          <span class="page-info">第 {{ dropoffPagination.page }} / {{ dropoffPagination.totalPages }} 页</span>
          <button type="button" :disabled="dropoffPagination.page >= dropoffPagination.totalPages" @click="changeDropoffPage(dropoffPagination.page + 1)">
            下一页
          </button>
        </div>
      </article>

      <article class="panel">
        <h2>回收任务</h2>

        <div class="filters">
          <select v-model="taskFilters.status">
            <option value="">全部状态</option>
            <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
          </select>
          <button type="button" class="btn-filter" @click="applyTaskFilters">筛选</button>
          <button type="button" class="btn-reset" @click="resetTaskFilters">重置</button>
        </div>

        <form @submit.prevent="addTask" class="form">
          <input v-model="taskForm.title" placeholder="任务标题" required />
          <input v-model="taskForm.scheduledDate" type="date" required />
          <input v-model="taskForm.assignee" placeholder="负责人" required />
          <button type="submit">新增任务</button>
        </form>

        <div class="list-header">
          <span>共 {{ taskPagination.total }} 条记录</span>
        </div>

        <ul class="list">
          <li v-for="item in tasks" :key="item.id" class="list-item task-item">
            <div class="list-item-content">
              <span class="item-id">{{ item.id }}</span>
              <span>{{ item.title }}</span>
              <span>{{ item.scheduledDate }}</span>
              <span>{{ item.assignee }}</span>
              <span :class="['status-badge', item.status === '已完成' ? 'status-done' : item.status === '进行中' ? 'status-doing' : 'status-pending']">
                {{ item.status }}
              </span>
            </div>
            <div class="list-item-actions">
              <button type="button" class="btn-edit" @click="openEditTask(item)">编辑</button>
              <button type="button" class="btn-delete" @click="confirmDelete('task', item.id)">删除</button>
            </div>
            <div class="task-status-actions" v-if="item.status !== '已完成'">
              <button type="button" class="btn-status" @click="setTaskStatus(item.id, '进行中')" v-if="item.status === '待处理'">进行中</button>
              <button type="button" class="btn-status btn-status-done" @click="setTaskStatus(item.id, '已完成')">完成</button>
            </div>
          </li>
          <li v-if="tasks.length === 0" class="empty-message">暂无数据</li>
        </ul>

        <div class="pagination" v-if="taskPagination.totalPages > 1">
          <button type="button" :disabled="taskPagination.page <= 1" @click="changeTaskPage(taskPagination.page - 1)">
            上一页
          </button>
          <span class="page-info">第 {{ taskPagination.page }} / {{ taskPagination.totalPages }} 页</span>
          <button type="button" :disabled="taskPagination.page >= taskPagination.totalPages" @click="changeTaskPage(taskPagination.page + 1)">
            下一页
          </button>
        </div>
      </article>
    </section>

    <p v-if="loading">数据加载中...</p>

    <div v-if="showEditHouseholdModal" class="modal-overlay" @click.self="showEditHouseholdModal = false">
      <div class="modal">
        <h3>编辑住户</h3>
        <form @submit.prevent="updateHousehold" class="modal-form">
          <label>
            住户/楼栋号
            <input v-model="editingHousehold.name" required />
          </label>
          <label>
            联系人
            <input v-model="editingHousehold.owner" required />
          </label>
          <label>
            手机号
            <input v-model="editingHousehold.phone" type="tel" maxlength="11" required />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="showEditHouseholdModal = false">取消</button>
            <button type="submit" class="btn-save">保存</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="showEditDropoffModal" class="modal-overlay" @click.self="showEditDropoffModal = false">
      <div class="modal">
        <h3>编辑投放记录</h3>
        <form @submit.prevent="updateDropoff" class="modal-form">
          <label>
            住户
            <select v-model="editingDropoff.householdId" required>
              <option disabled value="">选择住户</option>
              <option v-for="item in allHouseholds" :key="item.id" :value="item.id">
                {{ item.id }} - {{ item.name }}
              </option>
            </select>
          </label>
          <label>
            分类
            <select v-model="editingDropoff.category" required>
              <option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
          <label>
            重量 (kg)
            <input v-model.number="editingDropoff.weight" type="number" min="0.1" max="10000" step="0.1" required />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="showEditDropoffModal = false">取消</button>
            <button type="submit" class="btn-save">保存</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="showEditTaskModal" class="modal-overlay" @click.self="showEditTaskModal = false">
      <div class="modal">
        <h3>编辑任务</h3>
        <form @submit.prevent="updateTask" class="modal-form">
          <label>
            任务标题
            <input v-model="editingTask.title" required />
          </label>
          <label>
            计划日期
            <input v-model="editingTask.scheduledDate" type="date" required />
          </label>
          <label>
            负责人
            <input v-model="editingTask.assignee" required />
          </label>
          <label>
            状态
            <select v-model="editingTask.status" required>
              <option v-for="item in statusOptions" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="showEditTaskModal = false">取消</button>
            <button type="submit" class="btn-save">保存</button>
          </div>
        </form>
      </div>
    </div>

    <div v-if="showDeleteConfirmModal" class="modal-overlay" @click.self="showDeleteConfirmModal = false">
      <div class="modal modal-confirm">
        <h3>确认删除</h3>
        <p>确定要删除 <strong>{{ deleteItem.name }}</strong> 吗？</p>
        <p class="warning-text">此操作不可撤销！</p>
        <div class="modal-actions">
          <button type="button" class="btn-cancel" @click="showDeleteConfirmModal = false">取消</button>
          <button type="button" class="btn-delete" @click="executeDelete">确认删除</button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px;
}

.header {
  text-align: center;
  margin-bottom: 30px;
}

.header h1 {
  color: #2c3e50;
  margin-bottom: 10px;
}

.message {
  background: #e8f5e9;
  color: #2e7d32;
  padding: 10px 20px;
  border-radius: 4px;
  margin-top: 10px;
  display: inline-block;
}

.panel {
  background: white;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.panel h2 {
  color: #2c3e50;
  margin-top: 0;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 2px solid #ecf0f1;
}

.grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
}

@media (min-width: 1024px) {
  .grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 15px;
  margin-bottom: 20px;
}

.card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 20px;
  border-radius: 8px;
  font-weight: 500;
  text-align: center;
}

.category-box {
  background: #f8f9fa;
  padding: 15px;
  border-radius: 6px;
}

.category-box h3 {
  margin-top: 0;
  margin-bottom: 10px;
  color: #495057;
}

.category-box ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.category-box li {
  padding: 5px 0;
  color: #6c757d;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 15px;
  padding: 10px;
  background: #f8f9fa;
  border-radius: 6px;
}

.filters input,
.filters select {
  padding: 8px 12px;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 14px;
}

.btn-filter {
  background: #007bff;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.btn-filter:hover {
  background: #0056b3;
}

.btn-reset {
  background: #6c757d;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.btn-reset:hover {
  background: #5a6268;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 6px;
}

.form input,
.form select {
  padding: 10px;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 14px;
}

.form input:focus,
.form select:focus {
  outline: none;
  border-color: #80bdff;
  box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
}

.form button {
  background: #28a745;
  color: white;
  border: none;
  padding: 10px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.form button:hover {
  background: #218838;
}

.list-header {
  padding: 8px 0;
  margin-bottom: 10px;
  font-size: 13px;
  color: #6c757d;
}

.list {
  list-style: none;
  padding: 0;
  margin: 0;
  max-height: 300px;
  overflow-y: auto;
}

.list-item {
  display: flex;
  flex-direction: column;
  padding: 12px;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  margin-bottom: 10px;
  background: white;
}

.list-item:hover {
  background: #f8f9fa;
}

.list-item-content {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
  align-items: center;
}

.item-id {
  font-weight: 600;
  color: #495057;
  background: #e9ecef;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.small-text {
  font-size: 12px;
  color: #6c757d;
}

.status-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 12px;
  font-weight: 500;
}

.status-pending {
  background: #fff3cd;
  color: #856404;
}

.status-doing {
  background: #cce5ff;
  color: #004085;
}

.status-done {
  background: #d4edda;
  color: #155724;
}

.list-item-actions {
  display: flex;
  gap: 8px;
}

.btn-edit {
  background: #17a2b8;
  color: white;
  border: none;
  padding: 5px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.btn-edit:hover {
  background: #138496;
}

.btn-delete {
  background: #dc3545;
  color: white;
  border: none;
  padding: 5px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.btn-delete:hover {
  background: #c82333;
}

.task-status-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.btn-status {
  background: #007bff;
  color: white;
  border: none;
  padding: 5px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}

.btn-status:hover {
  background: #0056b3;
}

.btn-status-done {
  background: #28a745;
}

.btn-status-done:hover {
  background: #218838;
}

.empty-message {
  text-align: center;
  padding: 30px;
  color: #6c757d;
  font-style: italic;
}

.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 15px;
  margin-top: 15px;
  padding-top: 15px;
  border-top: 1px solid #e9ecef;
}

.pagination button {
  background: #007bff;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.pagination button:disabled {
  background: #6c757d;
  cursor: not-allowed;
  opacity: 0.6;
}

.pagination button:hover:not(:disabled) {
  background: #0056b3;
}

.page-info {
  color: #495057;
  font-size: 14px;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal {
  background: white;
  border-radius: 8px;
  padding: 25px;
  min-width: 400px;
  max-width: 90%;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.modal-confirm {
  text-align: center;
}

.modal h3 {
  margin-top: 0;
  margin-bottom: 20px;
  color: #2c3e50;
  padding-bottom: 10px;
  border-bottom: 2px solid #ecf0f1;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.modal-form label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-weight: 500;
  color: #495057;
}

.modal-form input,
.modal-form select {
  padding: 10px;
  border: 1px solid #ced4da;
  border-radius: 4px;
  font-size: 14px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

.btn-cancel {
  background: #6c757d;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.btn-cancel:hover {
  background: #5a6268;
}

.btn-save {
  background: #28a745;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
}

.btn-save:hover {
  background: #218838;
}

.warning-text {
  color: #dc3545;
  font-weight: 500;
}
</style>
