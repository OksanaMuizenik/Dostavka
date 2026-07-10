const LOCATIONS = [
  "РПМ",
  "РПГД",
  "РЛМ",
  "РЛГД",
  "ПМ",
  "ПГД",
  "АДАММ",
  "АДАМГД",
  "АДАМ ВАТА",
  "СПМ",
  "СПГД",
  "ВПМ",
  "ВПГД",
  "ЗМ",
  "ЗГД",
  "ВЛМ",
  "ВЛГД",
  "СЛГД",
  "СЛМ",
  "ЕваГД",
  "ЕваМ",
  "Ева Карета",
  "В Карета",
  "З Карета",
  "РФ Карета",
];

const COURIERS = Array.from({ length: 7 }, (_, index) => ({
  id: `courier-${index + 1}`,
  number: index + 1,
  label: `Курьер ${index + 1}`,
}));

const ORDER_STATUSES = {
  draft: "Черновик",
  created: "Заказ выбит",
  shipped: "Отправлен со склада",
  delivered: "Доставлен на точку",
  completed: "Завершен",
  canceled: "Отменен",
};

const RUN_STATUSES = {
  preparing: "Подготовка",
  waiting: "Ожидает отправки",
  active: "В пути",
  delivered: "Все доставки выполнены",
  returning: "Возвращается на склад",
  completed: "Завершен",
  canceled: "Отменен",
};

const ROLE_LABELS = {
  operator: "Оператор",
  picker: "Комплектовщик",
  warehouse: "Управляющий складом",
  courier: "Курьер",
  locationAdmin: "Админ точки",
  leader: "Руководитель",
};

const ROLE_SELECT_ORDER = ["operator", "picker", "warehouse", "courier", "locationAdmin", "leader"];

const DEFAULT_ROLE_PASSWORDS = {
  operator: "1111",
  picker: "2222",
  warehouse: "3333",
  courier: "4444",
  locationAdmin: "5555",
  leader: "1983",
};

const SLA_MS = 90 * 60 * 1000;
const PICKING_SLA_MS = 15 * 60 * 1000;
const WAREHOUSE_WAIT_SLA_MS = 5 * 60 * 1000;
const RETURN_SLA_MS = 20 * 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const SHIFT_CLOSE_HOUR = 20;
const WARNING_MS = 15 * 60 * 1000;
const PICKING_WARNING_MS = 3 * 60 * 1000;
const RETURN_WARNING_MS = 5 * 60 * 1000;
const STORAGE_KEY = "mt-delivery-control-state-v1";
const channel = "BroadcastChannel" in window ? new BroadcastChannel("mt-delivery-control") : null;
const SHIFT_MESSAGES = [
  "Смена, держим темп: каждый собранный заказ приближает точку к спокойному дню.",
  "Операторы, точный старт решает все. Хорошо выбитый заказ уже наполовину доставлен.",
  "Комплектовщики, сегодня играем без забытых бутылей и лишних кругов. Руки быстрые, голова холодная.",
  "Курьеры, маршрут любит порядок. Берем свое, едем четко, возвращаемся вовремя.",
  "Склад, сегодня наша суперсила простая: быстро увидеть, быстро собрать, быстро отправить.",
  "Команда, меньше хаоса, больше ритма. Заказы идут, мы их ведем.",
  "Если рейс собран аккуратно, курьер едет уверенно. Красота логистики в деталях.",
  "Сегодня работаем так, чтобы Dashboard улыбался без уговоров.",
  "Смена, помним правило дня: сначала точность, потом скорость. Вместе они дают бонусы.",
  "Операторы, комплектовщики, курьеры: один заказ, одна цепочка, один общий результат.",
  "Пусть красный цвет сегодня остается только в дизайне, а не в просрочках.",
  "Каждая точка ждет свой заказ. Доставим так, чтобы никто не гадал, где его коробки.",
  "Сегодня без потерянных мест: ящики к ящикам, бутыли к бутылям, рейсы к победам.",
  "Смена на связи. Видим заказ, берем в работу, закрываем красиво.",
];

let currentView = "control";
let currentRole = sessionStorage.getItem("mt-delivery-role") || "";
let locationScope = LOCATIONS[0];
let state = loadState();
let selectedOrders = new Set();
let expandedRuns = new Set();
let partialDeliveryForms = new Set();
let partialDeliveryDrafts = new Map();
let pickerNameDrafts = new Map();
let returnCommentForms = new Set();
let returnCommentDrafts = new Map();
let completedCourierFilter = "all";
let completedLocationFilter = "all";
let historyPeriod = "today";
let bonusRoleFilter = "all";
let bonusWorkerFilter = "all";
let bonusSort = "premium";

const $ = (selector) => document.querySelector(selector);
const emptyTemplate = $("#emptyTemplate");

const refs = {
  appShell: $("#appShell"),
  loginScreen: $("#loginScreen"),
  loginForm: $("#loginForm"),
  loginRole: $("#loginRole"),
  loginPassword: $("#loginPassword"),
  loginError: $("#loginError"),
  roleSelect: $("#roleSelect"),
  logoutBtn: $("#logoutBtn"),
  locationScope: $("#locationScope"),
  locationScopeWrap: $("#locationScopeWrap"),
  newOrderLocation: $("#newOrderLocation"),
  newOrderInvoiceCount: $("#newOrderInvoiceCount"),
  deferOrderToggle: $("#deferOrderToggle"),
  deferredStartWrap: $("#deferredStartWrap"),
  deferredStartTime: $("#deferredStartTime"),
  courierSelect: $("#courierSelect"),
  courierNameInput: $("#courierNameInput"),
  selectionHint: $("#selectionHint"),
  createOrderForm: $("#createOrderForm"),
  createRunBtn: $("#createRunBtn"),
  warehouseTools: $("#warehouseTools"),
  createOrderPanel: $("#createOrderPanel"),
  kpiStrip: $("#kpiStrip"),
  newOrdersList: $("#newOrdersList"),
  activeRunsList: $("#activeRunsList"),
  completedRunsList: $("#completedRunsList"),
  completedCourierFilter: $("#completedCourierFilter"),
  completedLocationFilter: $("#completedLocationFilter"),
  newOrdersCount: $("#newOrdersCount"),
  activeRunsCount: $("#activeRunsCount"),
  completedRunsCount: $("#completedRunsCount"),
  dashboardGrid: $("#dashboardGrid"),
  passwordPanel: $("#passwordPanel"),
  passwordForm: $("#passwordForm"),
  receivedOrdersPanel: $("#receivedOrdersPanel"),
  receivedOrdersList: $("#receivedOrdersList"),
  receivedOrdersCount: $("#receivedOrdersCount"),
  pickedOrdersPanel: $("#pickedOrdersPanel"),
  pickedOrdersList: $("#pickedOrdersList"),
  pickedOrdersCount: $("#pickedOrdersCount"),
  courierStats: $("#courierStats"),
  bonusStats: $("#bonusStats"),
  runHistory: $("#runHistory"),
  runHistoryCount: $("#runHistoryCount"),
  historyTitle: $("#historyTitle"),
  heroCourier: $("#heroCourier"),
  todayLabel: $("#todayLabel"),
  weekRangeLabel: $("#weekRangeLabel"),
  shiftMessage: $("#shiftMessage"),
};

init();

function init() {
  syncRoleSelectOptions();
  fillSelect(refs.newOrderLocation, LOCATIONS);
  fillSelect(refs.locationScope, LOCATIONS);
  fillSelect(
    refs.completedCourierFilter,
    ["Все курьеры", ...COURIERS.map((courier) => courier.label)],
    ["all", ...COURIERS.map((courier) => courier.id)],
  );
  fillSelect(refs.completedLocationFilter, ["Все точки", ...LOCATIONS], ["all", ...LOCATIONS]);

  refs.roleSelect.value = currentRole || "operator";
  refs.locationScope.value = locationScope;
  refs.roleSelect.disabled = true;

  bindEvents();
  renderAuthState();
  closeForgottenReturnsAtShiftEnd(Date.now());
  render();
  window.setInterval(() => {
    if (isEditingField()) return;
    if (!closeForgottenReturnsAtShiftEnd(Date.now(), true)) render();
  }, 1000);
  registerServiceWorker();
}

function syncRoleSelectOptions() {
  const labels = ROLE_SELECT_ORDER.map((role) => ROLE_LABELS[role]);
  fillSelect(refs.loginRole, labels, ROLE_SELECT_ORDER);
  fillSelect(refs.roleSelect, labels, ROLE_SELECT_ORDER);
}

function bindEvents() {
  refs.loginForm.addEventListener("submit", (event) => {
    event.preventDefault();
    loginAsRole(refs.loginRole.value, refs.loginPassword.value);
  });

  refs.logoutBtn.addEventListener("click", logoutCurrentRole);

  refs.passwordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    saveRolePasswords();
  });

  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.addEventListener("click", () => {
      currentView = button.dataset.view;
      document.querySelectorAll(".nav-tab").forEach((item) => item.classList.toggle("active", item === button));
      document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
      $(`#${currentView}View`).classList.add("active");
      renderHeroCourier();
    });
  });

  refs.roleSelect.addEventListener("change", () => {
    refs.roleSelect.value = currentRole || "operator";
  });

  refs.locationScope.addEventListener("change", () => {
    locationScope = refs.locationScope.value;
    selectedOrders.clear();
    render();
  });

  refs.createOrderForm.addEventListener("submit", (event) => {
    event.preventDefault();
    createOrder(refs.newOrderLocation.value, refs.newOrderInvoiceCount.value, {
      deferred: refs.deferOrderToggle.checked,
      startTime: refs.deferredStartTime.value,
    });
    refs.newOrderInvoiceCount.value = "1";
    refs.deferOrderToggle.checked = false;
    refs.deferredStartWrap.classList.add("hidden");
  });

  refs.deferOrderToggle.addEventListener("change", () => {
    refs.deferredStartWrap.classList.toggle("hidden", !refs.deferOrderToggle.checked);
  });

  refs.createRunBtn.addEventListener("click", createRunFromSelected);
  refs.activeRunsList.addEventListener("click", handleRunListClick);
  refs.activeRunsList.addEventListener("input", handleRunListInput);
  refs.courierSelect.addEventListener("change", () => {
    syncCourierNameInput();
    render();
  });
  refs.courierNameInput.addEventListener("input", () => {
    setDailyCourierName(refs.courierSelect.value, refs.courierNameInput.value, { persistState: false });
    renderCountsAndKpis();
  });
  refs.courierNameInput.addEventListener("change", () => {
    setDailyCourierName(refs.courierSelect.value, refs.courierNameInput.value);
  });
  refs.completedCourierFilter.addEventListener("change", () => {
    completedCourierFilter = refs.completedCourierFilter.value;
    renderRuns();
  });
  refs.completedLocationFilter.addEventListener("change", () => {
    completedLocationFilter = refs.completedLocationFilter.value;
    renderRuns();
  });
  refs.bonusStats.addEventListener("change", handleBonusFilterChange);
  document.querySelectorAll("[data-history-period]").forEach((button) => {
    button.addEventListener("click", () => {
      historyPeriod = button.dataset.historyPeriod;
      document.querySelectorAll("[data-history-period]").forEach((item) => item.classList.toggle("active", item === button));
      renderHistory();
    });
  });

  $("#seedDemoBtn").addEventListener("click", () => {
    state = createDemoState();
    selectedOrders.clear();
    expandedRuns = new Set(state.runs.filter((run) => isActiveRun(run)).map((run) => run.id));
    persist(true);
  });

  $("#resetBtn").addEventListener("click", () => {
    state = createEmptyState();
    selectedOrders.clear();
    expandedRuns.clear();
    persist(true);
  });

  channel?.addEventListener("message", (event) => {
    if (event.data?.type === "state" && event.data.state.updatedAt > state.updatedAt) {
      state = pruneState(event.data.state);
      cleanupTransientState();
      render();
    }
  });
}

function fillSelect(select, labels, values = labels) {
  select.innerHTML = labels.map((label, index) => `<option value="${values[index]}">${label}</option>`).join("");
}

function loginAsRole(role, password) {
  const expectedPassword = rolePassword(role);
  if (password !== expectedPassword) {
    refs.loginError.textContent = "Неверный пароль для выбранной роли.";
    return;
  }
  currentRole = role;
  sessionStorage.setItem("mt-delivery-role", role);
  refs.loginPassword.value = "";
  refs.loginError.textContent = "";
  selectedOrders.clear();
  currentView = "control";
  renderAuthState();
  render();
}

function logoutCurrentRole() {
  sessionStorage.removeItem("mt-delivery-role");
  currentRole = "";
  selectedOrders.clear();
  renderAuthState();
}

function renderAuthState() {
  const isLoggedIn = Boolean(currentRole);
  refs.loginScreen.classList.toggle("hidden", isLoggedIn);
  refs.appShell.classList.toggle("hidden", !isLoggedIn);
  applyWorkspaceMode();
  if (!isLoggedIn) return;
  refs.roleSelect.value = currentRole;
  applyRoleNavigation();
  renderPasswordPanel();
}

function applyWorkspaceMode() {
  refs.appShell.classList.remove("mode-computer", "mode-field");
  document.body.classList.remove("mode-computer", "mode-field");
  if (!currentRole) return;
  const mode = computerRole(currentRole) ? "mode-computer" : "mode-field";
  refs.appShell.classList.add(mode);
  document.body.classList.add(mode);
}

function computerRole(role) {
  return ["operator", "leader"].includes(role);
}

function applyRoleNavigation() {
  const allowedViews = roleViews(currentRole);
  if (!allowedViews.includes(currentView)) currentView = allowedViews[0] ?? "control";
  document.querySelectorAll(".nav-tab").forEach((button) => {
    const allowed = allowedViews.includes(button.dataset.view);
    button.classList.toggle("hidden", !allowed);
    button.classList.toggle("active", button.dataset.view === currentView);
  });
  document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
  $(`#${currentView}View`)?.classList.add("active");
}

function roleViews(role) {
  if (role === "leader") return ["control", "dashboard", "history", "rules"];
  if (role === "warehouse") return ["control", "dashboard", "history", "rules"];
  if (role === "operator" || role === "picker" || role === "courier" || role === "locationAdmin") return ["control", "history", "rules"];
  return ["control"];
}

function rolePassword(role) {
  return state.rolePasswords?.[role] ?? DEFAULT_ROLE_PASSWORDS[role] ?? "";
}

function renderPasswordPanel() {
  refs.passwordPanel.classList.toggle("hidden", currentRole !== "leader");
  if (currentRole !== "leader") return;
  refs.passwordForm.innerHTML = `
    <div class="password-note">
      <span>Пароль руководителя</span>
      <strong>1983</strong>
      <p>Руководитель входит по фиксированному паролю и настраивает доступ остальным ролям.</p>
    </div>
  ` + Object.entries(ROLE_LABELS)
    .filter(([role]) => role !== "leader")
    .map(
      ([role, label]) => `
        <label>
          ${label}
          <input data-role-password="${role}" type="text" value="${escapeHtml(rolePassword(role))}" autocomplete="off" />
        </label>
      `,
    )
    .join("") + `<button class="primary-button" type="submit">Сохранить пароли</button>`;
}

function saveRolePasswords() {
  state.rolePasswords = state.rolePasswords ?? { ...DEFAULT_ROLE_PASSWORDS };
  state.rolePasswords.leader = DEFAULT_ROLE_PASSWORDS.leader;
  refs.passwordForm.querySelectorAll("[data-role-password]").forEach((input) => {
    const value = input.value.trim();
    if (value) state.rolePasswords[input.dataset.rolePassword] = value;
  });
  state.rolePasswords.leader = DEFAULT_ROLE_PASSWORDS.leader;
  persist(true);
}

function syncCourierSelect() {
  const currentCourierId = refs.courierSelect.value;
  const signature = state.couriers
    .map((courier) => `${courier.id}:${isCourierFree(courier.id) ? "free" : "busy"}:${dailyCourierName(courier.id)}`)
    .join("|");
  if (refs.courierSelect.dataset.signature !== signature) {
    refs.courierSelect.dataset.signature = signature;
    refs.courierSelect.innerHTML = [
      `<option value="">Выберите курьера</option>`,
      ...state.couriers.map((courier) => {
        const free = isCourierFree(courier.id);
        return `<option value="${courier.id}" ${free ? "" : "disabled"}>${courierDisplay(courier.id)}${free ? "" : " · занят"}</option>`;
      }),
    ].join("");
    if (currentCourierId && isCourierFree(currentCourierId)) {
      refs.courierSelect.value = currentCourierId;
    }
  }

  if (refs.courierSelect.value && !isCourierFree(refs.courierSelect.value)) {
    refs.courierSelect.value = "";
  }
  syncCourierNameInput();
}

function syncCourierNameInput() {
  const courierId = refs.courierSelect.value;
  refs.courierNameInput.value = courierId ? dailyCourierName(courierId) : "";
  refs.courierNameInput.disabled = !courierId;
  refs.courierNameInput.placeholder = courierId ? "Фамилия только на сегодня" : "Сначала выберите курьера";
}

function createEmptyState() {
  const now = Date.now();
  return {
    nextOrderNumber: 1,
    nextRunNumber: 1,
    orders: [],
    runs: [],
    couriers: COURIERS,
    locations: LOCATIONS.map((name, index) => ({ id: `location-${index + 1}`, name })),
    dailyCourierNames: {},
    rolePasswords: { ...DEFAULT_ROLE_PASSWORDS },
    bonuses: [],
    orderStatusHistory: [],
    runStatusHistory: [],
    updatedAt: now,
  };
}

function createDemoState() {
  const now = Date.now();
  const base = createEmptyState();
  base.dailyCourierNames[dateKey(now)] = {
    "courier-1": "Илья",
    "courier-2": "Макс",
    "courier-3": "Даня",
    "courier-4": "Саша",
  };
  const orderSeed = [
    ["РПМ", "created", now - 11 * 60 * 1000, 1, { crates: 0, bottles19: 0, coneBoxes: 0 }],
    ["СПГД", "created", now - 31 * 60 * 1000, 3, { crates: 4, bottles19: 1, coneBoxes: 0 }],
    ["ЕваМ", "shipped", now - 42 * 60 * 1000, 2, { crates: 3, bottles19: 0, coneBoxes: 2 }],
    ["АДАМ ВАТА", "shipped", now - 78 * 60 * 1000, 1, { crates: 2, bottles19: 1, coneBoxes: 1 }],
    ["З Карета", "delivered", now - 49 * 60 * 1000, 4, { crates: 5, bottles19: 2, coneBoxes: 0 }],
    ["ВПМ", "completed", now - 120 * 60 * 1000, 2, { crates: 2, bottles19: 0, coneBoxes: 1 }],
    ["СЛМ", "completed", now - 155 * 60 * 1000, 1, { crates: 1, bottles19: 1, coneBoxes: 0 }],
  ];

  orderSeed.forEach(([location, status, createdAt, invoiceCount, packages], index) => {
    const picked = packageTotal(packages) > 0;
    const order = {
      id: crypto.randomUUID(),
      number: nextOrderNumberForDay(base, createdAt),
      location,
      invoiceCount,
      pickingStatus: picked ? "picked" : "picking",
      pickingStartedAt: picked ? createdAt + 6 * 60 * 1000 : createdAt,
      pickedAt: picked ? createdAt + 14 * 60 * 1000 : null,
      packageCounts: packages,
      pickerName: picked ? (index % 2 ? "Аня" : "Никита") : null,
      pickerNameAt: picked ? createdAt + 14 * 60 * 1000 : null,
      fulfillmentIssue: false,
      fulfillmentIssueComment: null,
      fulfillmentIssueAt: null,
      status,
      runId: null,
      courierId: null,
      createdAt,
      shippedAt: status !== "created" ? createdAt + 18 * 60 * 1000 : null,
      deliveredAt: ["delivered", "completed"].includes(status) ? createdAt + (index % 2 ? 72 : 54) * 60 * 1000 : null,
      completedAt: status === "completed" ? createdAt + 95 * 60 * 1000 : null,
      canceledAt: null,
    };
    base.orders.push(order);
    pushOrderHistory(base, order, ORDER_STATUSES.created, createdAt);
    if (order.shippedAt) pushOrderHistory(base, order, ORDER_STATUSES.shipped, order.shippedAt);
    if (order.deliveredAt) pushOrderHistory(base, order, ORDER_STATUSES.delivered, order.deliveredAt);
    if (order.completedAt) pushOrderHistory(base, order, ORDER_STATUSES.completed, order.completedAt);
  });

  const runAOrders = base.orders.filter((order) => ["ЕваМ", "АДАМ ВАТА"].includes(order.location));
  const runA = makeRun(base, "courier-2", runAOrders, now - 24 * 60 * 1000);
  runA.status = "active";
  runA.sentAt = now - 24 * 60 * 1000;
  runAOrders.forEach((order) => {
    order.runId = runA.id;
    order.courierId = runA.courierId;
  });
  pushRunHistory(base, runA, RUN_STATUSES.active, runA.sentAt);

  const runBOrders = base.orders.filter((order) => ["З Карета"].includes(order.location));
  const runB = makeRun(base, "courier-4", runBOrders, now - 65 * 60 * 1000);
  runB.status = "returning";
  runB.sentAt = now - 65 * 60 * 1000;
  runB.allDeliveredAt = runBOrders[0].deliveredAt;
  runB.returnStartedAt = runBOrders[0].deliveredAt;
  runBOrders.forEach((order) => {
    order.runId = runB.id;
    order.courierId = runB.courierId;
  });
  pushRunHistory(base, runB, RUN_STATUSES.active, runB.sentAt);
  pushRunHistory(base, runB, RUN_STATUSES.returning, runB.returnStartedAt);

  const runCOrders = base.orders.filter((order) => ["ВПМ", "СЛМ"].includes(order.location));
  const runC = makeRun(base, "courier-1", runCOrders, now - 132 * 60 * 1000);
  runC.status = "completed";
  runC.sentAt = now - 126 * 60 * 1000;
  runC.allDeliveredAt = now - 54 * 60 * 1000;
  runC.returnStartedAt = runC.allDeliveredAt;
  runC.completedAt = now - 37 * 60 * 1000;
  runCOrders.forEach((order) => {
    order.runId = runC.id;
    order.courierId = runC.courierId;
  });
  pushRunHistory(base, runC, RUN_STATUSES.active, runC.sentAt);
  pushRunHistory(base, runC, RUN_STATUSES.completed, runC.completedAt);

  awardBonuses(base);
  base.updatedAt = now;
  return base;
}

function makeRun(base, courierId, orders, createdAt = Date.now()) {
  const run = {
    id: crypto.randomUUID(),
    number: nextRunNumberForDay(base, createdAt),
    courierId,
    orderIds: orders.map((order) => order.id),
    route: orders.map((order) => order.location),
    status: "waiting",
    createdAt,
    sentAt: null,
    allDeliveredAt: null,
    returnStartedAt: null,
    returnComment: null,
    returnCommentAt: null,
    completedAt: null,
    canceledAt: null,
  };
  base.runs.push(run);
  pushRunHistory(base, run, RUN_STATUSES.preparing, createdAt);
  pushRunHistory(base, run, RUN_STATUSES.waiting, createdAt + 1000);
  return run;
}

function createOrder(location, invoiceCountValue = 1, options = {}) {
  const now = Date.now();
  const invoiceCount = normalizeInvoiceCount(invoiceCountValue);
  const scheduledStartAt = options.deferred ? nextDayAtTime(options.startTime || "08:00", now) : null;
  const order = {
    id: crypto.randomUUID(),
    number: null,
    location,
    invoiceCount,
    pickingStatus: "draft",
    pickingStartedAt: null,
    scheduledStartAt,
    pickedAt: null,
    packageCounts: emptyPackageCounts(),
    pickerName: null,
    pickerNameAt: null,
    fulfillmentIssue: false,
    fulfillmentIssueComment: null,
    fulfillmentIssueAt: null,
    status: "draft",
    runId: null,
    courierId: null,
    draftedAt: now,
    createdAt: now,
    shippedAt: null,
    deliveredAt: null,
    completedAt: null,
    canceledAt: null,
  };
  state.orders.unshift(order);
  pushOrderHistory(state, order, ORDER_STATUSES.draft, now, scheduledStartAt ? `План запуска: ${formatDateTime(scheduledStartAt)}` : null);
  persist(true);
}

function launchOrder(orderId) {
  const order = getOrder(orderId);
  if (!order || order.status !== "draft") return;
  const now = Date.now();
  const workStartAt = order.scheduledStartAt ?? now;
  order.status = "created";
  order.number = nextOrderNumberForDay(state, workStartAt);
  order.pickingStatus = "picking";
  order.createdAt = now;
  order.pickingStartedAt = workStartAt;
  pushOrderHistory(state, order, ORDER_STATUSES.created, now, order.scheduledStartAt ? `Отложен до ${formatDateTime(order.scheduledStartAt)}` : null);
  persist(true);
}

function createRunFromSelected() {
  const pendingOrders = visibleOrders().filter((order) => order.status === "created" && !order.runId && isOrderReadyForRun(order));
  const pendingIds = new Set(pendingOrders.map((order) => order.id));
  const orderIds = [...selectedOrders].filter((id) => pendingIds.has(id));
  if (!orderIds.length) return;
  const orders = orderIds
    .map((id) => getOrder(id))
    .filter((order) => order && order.status === "created" && !order.runId);
  if (!orders.length) return;
  if (!hasSinglePicker(orders)) {
    window.alert("Один рейс должен быть собран одним сборщиком. Выберите заказы одного сборщика.");
    return;
  }

  const courierId = refs.courierSelect.value;
  if (!courierId) return;
  const courierName = selectedCourierName(courierId);
  if (!courierName) {
    window.alert("Укажите фамилию курьера перед сборкой рейса.");
    refs.courierNameInput.focus();
    return;
  }
  if (!isCourierFree(courierId)) return;
  setDailyCourierName(courierId, courierName, { persistState: false });

  const now = Date.now();
  const run = makeRun(state, courierId, orders, now);
  run.status = "waiting";
  orders.forEach((order) => {
    order.runId = run.id;
    order.courierId = courierId;
  });
  expandedRuns.add(run.id);
  selectedOrders.clear();
  refs.courierSelect.value = "";
  persist(true);
}

function sendRun(runId) {
  const run = getRun(runId);
  if (!run || run.status !== "waiting") return;
  const now = Date.now();
  run.status = "active";
  run.sentAt = now;
  run.orderIds.forEach((orderId) => {
    const order = getOrder(orderId);
    if (order && order.status === "created") {
      order.status = "shipped";
      order.shippedAt = now;
      pushOrderHistory(state, order, ORDER_STATUSES.shipped, now);
    }
  });
  pushRunHistory(state, run, RUN_STATUSES.active, now);
  persist(true);
}

function deliverOrder(orderId, options = {}) {
  const order = getOrder(orderId);
  if (!order || order.status !== "shipped") return;
  const now = Date.now();
  if (options.partial) {
    const trimmedComment = String(options.comment ?? "").trim();
    if (!trimmedComment) {
      window.alert("Комментарий обязателен, если заказ получен не в полном объеме.");
      return;
    }
    order.fulfillmentIssue = true;
    order.fulfillmentIssueComment = trimmedComment;
    order.fulfillmentIssueAt = now;
  }
  order.status = "delivered";
  order.deliveredAt = now;
  partialDeliveryForms.delete(order.id);
  partialDeliveryDrafts.delete(order.id);
  pushOrderHistory(
    state,
    order,
    options.partial ? "Доставлен не в полном объеме" : ORDER_STATUSES.delivered,
    now,
    options.partial ? order.fulfillmentIssueComment : null,
  );

  const run = getRun(order.runId);
  if (run && getRunOrders(run).every((item) => ["delivered", "completed", "canceled"].includes(item.status))) {
    run.status = "returning";
    run.allDeliveredAt = now;
    run.returnStartedAt = now;
    pushRunHistory(state, run, RUN_STATUSES.delivered, now);
    pushRunHistory(state, run, RUN_STATUSES.returning, now + 500);
  }

  awardBonuses(state);
  persist(true);
}

function completeRun(runId) {
  const run = getRun(runId);
  if (!run || !["returning", "delivered"].includes(run.status)) return;
  const now = Date.now();
  if (isReturnOverdue(run) && !run.returnComment) {
    const comment = returnCommentDrafts.get(run.id) ?? "";
    const trimmedComment = comment.trim();
    if (!trimmedComment) {
      returnCommentForms.add(run.id);
      renderRuns();
      return;
    }
    run.returnComment = trimmedComment;
    run.returnCommentAt = now;
  }
  run.status = "completed";
  run.completedAt = now;
  getRunOrders(run).forEach((order) => {
    if (order.status === "delivered") {
      order.status = "completed";
      order.completedAt = now;
      pushOrderHistory(state, order, ORDER_STATUSES.completed, now);
    }
  });
  returnCommentForms.delete(run.id);
  returnCommentDrafts.delete(run.id);
  pushRunHistory(state, run, RUN_STATUSES.completed, now, run.returnComment);
  persist(true);
}

function cancelOrder(orderId) {
  const order = getOrder(orderId);
  if (!order || ["delivered", "completed", "canceled"].includes(order.status)) return;
  const now = Date.now();
  order.status = "canceled";
  order.canceledAt = now;
  pushOrderHistory(state, order, ORDER_STATUSES.canceled, now);

  const run = getRun(order.runId);
  if (run && getRunOrders(run).every((item) => ["delivered", "completed", "canceled"].includes(item.status))) {
    run.status = run.sentAt ? "returning" : "completed";
    run.allDeliveredAt = now;
    run.returnStartedAt = now;
    pushRunHistory(state, run, run.sentAt ? RUN_STATUSES.returning : RUN_STATUSES.completed, now);
  }

  selectedOrders.delete(order.id);
  persist(true);
}

function moveOrder(runId, orderId, direction) {
  const run = getRun(runId);
  if (!run || !["preparing", "waiting"].includes(run.status)) return;
  const index = run.orderIds.indexOf(orderId);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= run.orderIds.length) return;
  [run.orderIds[index], run.orderIds[next]] = [run.orderIds[next], run.orderIds[index]];
  run.route = run.orderIds.map((id) => getOrder(id)?.location).filter(Boolean);
  persist(true);
}

function removeOrderFromRun(runId, orderId) {
  const run = getRun(runId);
  const order = getOrder(orderId);
  if (!run || !order || run.status !== "waiting" || !run.orderIds.includes(orderId)) return;

  const now = Date.now();
  run.orderIds = run.orderIds.filter((id) => id !== orderId);
  run.route = run.orderIds.map((id) => getOrder(id)?.location).filter(Boolean);
  order.runId = null;
  order.courierId = null;
  selectedOrders.delete(order.id);

  pushOrderHistory(state, order, "Убран из рейса", now, `Рейс №${run.number}`);
  pushRunHistory(state, run, `Убран заказ #${order.number}`, now, order.location);

  if (!run.orderIds.length) {
    run.status = "canceled";
    run.canceledAt = now;
    expandedRuns.delete(run.id);
    pushRunHistory(state, run, RUN_STATUSES.canceled, now, "Рейс расформирован: все заказы убраны");
  }

  persist(true);
}

function disbandRun(runId) {
  const run = getRun(runId);
  if (!run || run.status !== "waiting" || !run.orderIds.length) return;
  const confirmed = window.confirm(`Разобрать рейс №${run.number}? Все заказы вернутся в готовые к рейсу.`);
  if (!confirmed) return;

  const now = Date.now();
  const orderIds = [...run.orderIds];
  orderIds.forEach((orderId) => {
    const order = getOrder(orderId);
    if (!order) return;
    order.runId = null;
    order.courierId = null;
    selectedOrders.delete(order.id);
    pushOrderHistory(state, order, "Убран из рейса", now, `Рейс №${run.number} разобран`);
  });

  run.orderIds = [];
  run.route = [];
  run.status = "canceled";
  run.canceledAt = now;
  expandedRuns.delete(run.id);
  pushRunHistory(state, run, RUN_STATUSES.canceled, now, `Рейс разобран: ${orderIds.length} заказ(ов) возвращено`);
  persist(true);
}

function finishPicking(orderId) {
  const order = getOrder(orderId);
  if (!order || order.status !== "created" || order.runId) return;
  if (isOrderDeferred(order)) {
    window.alert(`Заказ отложен до ${formatDateTime(order.scheduledStartAt)}.`);
    return;
  }
  const pickerName = pickerNameFromInput(orderId);
  if (!pickerName) {
    window.alert("Укажите фамилию сборщика перед завершением сборки.");
    document.querySelector(`[data-picker-name="${orderId}"]`)?.focus();
    return;
  }
  const counts = packageCountsFromInputs(orderId);
  if (packageTotal(counts) === 0) {
    window.alert("Укажите хотя бы одно место: ящик, бутыль 19 л или коробка рожков.");
    return;
  }
  if (counts.crates === 0) {
    const confirmed = window.confirm("Ящиков указано 0. Точно в заказе нет ящиков?");
    if (!confirmed) return;
  }
  const now = Date.now();
  order.packageCounts = counts;
  order.pickerName = pickerName;
  order.pickerNameAt = now;
  order.pickingStatus = "picked";
  order.pickingStartedAt = order.pickingStartedAt ?? now;
  order.pickedAt = now;
  pushOrderHistory(state, order, `Собран: ${packageSummary(counts)}`, now);
  selectedOrders.delete(order.id);
  pickerNameDrafts.delete(order.id);
  persist(true);
}

function render() {
  renderDatePanel();
  if (currentRole) applyRoleNavigation();
  applyRoleVisibility();
  renderCountsAndKpis();
  renderNewOrders();
  renderRuns();
  renderReceivedOrders();
  renderPickedOrders();
  renderDashboard();
  renderHistory();
  renderHeroCourier();
}

function renderDatePanel() {
  const now = Date.now();
  refs.todayLabel.textContent = formatDateLong(now);
  refs.weekRangeLabel.textContent = "";
  refs.shiftMessage.textContent = dailyShiftMessage(now);
}

function applyRoleVisibility() {
  const isOperator = ["operator", "leader"].includes(currentRole);
  const isWarehouse = ["warehouse", "leader"].includes(currentRole);
  const canSeeNewOrders = ["operator", "picker", "warehouse", "leader"].includes(currentRole);
  const canSeeActiveRuns = ["warehouse", "courier", "locationAdmin", "leader"].includes(currentRole);
  const canSeeCompleted = ["warehouse", "courier", "leader"].includes(currentRole);
  const canSeeReceivedOrders = ["locationAdmin", "leader"].includes(currentRole);
  const canSeePickedOrders = currentRole === "picker";
  refs.createOrderPanel.classList.toggle("hidden", !isOperator);
  refs.warehouseTools.classList.toggle("hidden", !isWarehouse);
  refs.newOrdersList.closest(".column").classList.toggle("hidden", !canSeeNewOrders);
  refs.activeRunsList.closest(".column").classList.toggle("hidden", !canSeeActiveRuns);
  refs.completedRunsList.closest(".column").classList.toggle("hidden", !canSeeCompleted);
  refs.receivedOrdersPanel.classList.toggle("hidden", !canSeeReceivedOrders);
  refs.pickedOrdersPanel.classList.toggle("hidden", !canSeePickedOrders);
  refs.locationScopeWrap.classList.add("hidden");
  $("#seedDemoBtn").classList.toggle("hidden", currentRole !== "leader");
  $("#resetBtn").classList.toggle("hidden", currentRole !== "leader");
  renderPasswordPanel();
}

function visibleOrders() {
  return state.orders.filter(isOrderInCurrentDay);
}

function visibleRuns() {
  return state.runs.filter(isRunInCurrentDay);
}

function renderCountsAndKpis() {
  const orders = visibleOrders();
  const runs = visibleRuns();
  const activeRuns = activeRunsForCurrentRole(runs);
  const completedRuns = runs.filter((run) => run.status === "completed");
  const pendingOrders = orders.filter((order) => ["draft", "created"].includes(order.status) && !order.runId && canCurrentRoleSeeNewOrder(order));
  const workOrders = orders.filter(isCountableOrder);
  const late = workOrders.filter((order) => !["completed", "canceled"].includes(order.status) && elapsedOrderMs(order) > SLA_MS);
  const busyCouriers = busyCourierCount(runs);
  const onTime = deliveredOrders(orders).filter((order) => deliveryMs(order) <= SLA_MS).length;
  const delivered = deliveredOrders(orders).length;
  const formation = orderFormationStats(orders);
  const invoiceStats = invoiceFormationStats(orders);
  const pickingStats = pickingFormationStats(orders);
  const packageStats = packageFormationStats(orders);
  const pickingLate = workOrders.filter((order) => isPickingLate(order)).length;
  const fulfillmentIssues = workOrders.filter((order) => order.fulfillmentIssue).length;
  const fulfillmentIssueMarker = currentRole === "operator" ? fulfillmentIssueSummary(orders) : "приняты не полностью";

  refs.newOrdersCount.textContent = pendingOrders.length;
  refs.activeRunsCount.textContent = activeRuns.length;
  refs.completedRunsCount.textContent = completedRuns.length;
  syncCourierSelect();
  const readyPendingOrders = pendingOrders.filter((order) => order.status === "created" && isOrderReadyForRun(order));
  const selectedPendingCount = [...selectedOrders].filter((id) => readyPendingOrders.some((order) => order.id === id)).length;
  const selectedReadyOrders = [...selectedOrders].map(getOrder).filter((order) => order && readyPendingOrders.some((item) => item.id === order.id));
  const singlePickerReady = selectedReadyOrders.length === 0 || hasSinglePicker(selectedReadyOrders);
  const courierId = refs.courierSelect.value;
  const courierReady = Boolean(courierId) && isCourierFree(courierId);
  const courierNameReady = Boolean(selectedCourierName(courierId));
  refs.selectionHint.textContent = selectionHintText(selectedPendingCount, courierId, courierReady, singlePickerReady, courierNameReady);
  refs.createRunBtn.disabled = selectedPendingCount === 0 || !courierReady || !singlePickerReady || !courierNameReady;

  const cards = [
    ["picked", "Собранные заказы", `${pickingStats.picked} из ${pickingStats.total}`, "собрал комплектовщик / всего выбито сегодня", "var(--green)"],
    ["pickingLate", "Сборка 15 минут норматив", pickingLate, "просрочены по сборке", "var(--red)"],
    ["formed", "Заказы в рейсах", `${formation.inRuns} из ${formation.total}`, "скомпонованы управляющим / всего выбито сегодня", "var(--violet)"],
    ["invoices", "Накладные в рейсах", `${invoiceStats.inRuns} из ${invoiceStats.total}`, "накладные уже в рейсах / всего выбито сегодня", "var(--orange)"],
    ["issues", "Замечания", fulfillmentIssues, fulfillmentIssueMarker, "var(--red)"],
    ["activeRuns", "Активные рейсы", activeRuns.length, "сейчас выполняются", "var(--blue)"],
    ["busyCouriers", "Заняты в доставке", busyCouriers, "курьеры в пути", "var(--orange)"],
  ];

  refs.kpiStrip.innerHTML = roleKpiCards(cards)
    .map(
      ([key, label, value, marker, color]) => `
        <article class="metric-card ${key === "issues" && value ? "issue-metric" : ""}" style="--accent:${color}">
          <span>${label}</span>
          <strong>${value}</strong>
          <p>${marker}</p>
        </article>
      `,
    )
    .join("");
}

function roleKpiCards(cards) {
  const byRole = {
    operator: ["formed", "invoices", "issues"],
    picker: ["picked", "pickingLate", "issues"],
    warehouse: ["picked", "pickingLate", "formed", "invoices", "issues", "activeRuns", "busyCouriers"],
    courier: ["activeRuns", "busyCouriers", "issues"],
    locationAdmin: ["activeRuns", "issues"],
    leader: ["picked", "pickingLate", "formed", "invoices", "issues", "activeRuns", "busyCouriers"],
  };
  const allowed = byRole[currentRole] ?? byRole.operator;
  return cards.filter(([key]) => allowed.includes(key));
}

function fulfillmentIssueSummary(orders) {
  const issues = orders.filter((order) => order.fulfillmentIssue && order.status !== "canceled");
  if (!issues.length) return "нет замечаний";
  const visible = issues.slice(0, 3).map((order) => `#${order.number} ${order.location}`).join(" · ");
  return issues.length > 3 ? `${visible} · еще ${issues.length - 3}` : visible;
}

function renderNewOrders() {
  const orders = visibleOrders().filter((order) => ["draft", "created"].includes(order.status) && !order.runId && canCurrentRoleSeeNewOrder(order));
  refs.newOrdersList.innerHTML = orders.length
    ? orders.map((order) => renderOrderCard(order, { selectable: order.status === "created" && ["warehouse", "leader"].includes(currentRole) })).join("")
    : emptyTemplate.innerHTML;

  refs.newOrdersList.querySelectorAll("[data-select-order]").forEach((card) => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("button,input,select,textarea,label,.picking-panel")) return;
      const id = card.dataset.selectOrder;
      const order = getOrder(id);
      if (!order || !isOrderReadyForRun(order)) return;
      selectedOrders.has(id) ? selectedOrders.delete(id) : selectedOrders.add(id);
      renderNewOrders();
    });
  });

  bindOrderButtons(refs.newOrdersList);
  bindPickingButtons(refs.newOrdersList);
}

function renderRuns() {
  const runs = visibleRuns();
  const activeRuns = activeRunsForCurrentRole(runs);
  const completedRuns = runs
    .filter((run) => run.status === "completed")
    .filter((run) => completedCourierFilter === "all" || run.courierId === completedCourierFilter)
    .filter((run) => completedLocationFilter === "all" || getRunOrders(run).some((order) => order.location === completedLocationFilter))
    .slice(0, 8);

  refs.activeRunsList.innerHTML = activeRuns.length ? activeRuns.map(renderRunCard).join("") : emptyTemplate.innerHTML;
  refs.completedRunsList.innerHTML = completedRuns.length ? completedRuns.map(renderCompactRun).join("") : emptyTemplate.innerHTML;

  bindOrderButtons(refs.activeRunsList);
  bindPickingButtons(refs.activeRunsList);
}

function renderReceivedOrders() {
  const orders = visibleOrders()
    .filter((order) => ["delivered", "completed"].includes(order.status))
    .sort((a, b) => (b.deliveredAt ?? b.completedAt ?? b.createdAt) - (a.deliveredAt ?? a.completedAt ?? a.createdAt))
    .slice(0, 12);

  refs.receivedOrdersCount.textContent = orders.length;
  refs.receivedOrdersList.innerHTML = orders.length ? orders.map(renderReceivedOrderItem).join("") : emptyTemplate.innerHTML;
}

function renderReceivedOrderItem(order) {
  const run = getRun(order.runId);
  const courier = order.courierId ? courierDisplay(order.courierId, order.createdAt) : "не назначен";
  const status = order.fulfillmentIssue ? "получен с замечанием" : "получен полностью";
  return `
    <article class="received-order-item ${order.fulfillmentIssue ? "with-issue" : ""}">
      <div>
        <strong>#${order.number} ${order.location}</strong>
        <span>${run ? `Рейс №${run.number}` : "без рейса"} · ${courier}</span>
      </div>
      <div>
        <strong>${status}</strong>
        <span>${order.deliveredAt ? formatTime(order.deliveredAt) : "время не указано"}</span>
      </div>
    </article>
  `;
}

function renderPickedOrders() {
  const orders = visibleOrders()
    .filter((order) => order.pickedAt && order.status !== "canceled")
    .sort((a, b) => b.pickedAt - a.pickedAt)
    .slice(0, 16);

  refs.pickedOrdersCount.textContent = orders.length;
  refs.pickedOrdersList.innerHTML = orders.length ? orders.map(renderPickedOrderItem).join("") : emptyTemplate.innerHTML;
}

function renderPickedOrderItem(order) {
  const pickingMs = pickingElapsedMs(order);
  const late = pickingMs > PICKING_SLA_MS;
  const picker = order.pickerName ? escapeHtml(order.pickerName) : "не указан";
  return `
    <article class="picked-order-item ${late ? "late" : ""}">
      <div>
        <strong>#${order.number} ${order.location}</strong>
        <span>Сборщик: ${picker}</span>
      </div>
      <div>
        <strong>${formatDuration(pickingMs)}</strong>
        <span>${late ? "просрочил 15 мин" : "в нормативе"} · ${formatTime(order.pickedAt)}</span>
      </div>
    </article>
  `;
}

function handleRunListClick(event) {
  const button = event.target.closest("button");
  if (!button || !refs.activeRunsList.contains(button)) return;

  if (button.dataset.toggleRun) {
    event.preventDefault();
    const runId = button.dataset.toggleRun;
    expandedRuns.has(runId) ? expandedRuns.delete(runId) : expandedRuns.add(runId);
    renderRuns();
    return;
  }

  if (button.dataset.sendRun) {
    event.preventDefault();
    sendRun(button.dataset.sendRun);
    return;
  }

  if (button.dataset.disbandRun) {
    event.preventDefault();
    disbandRun(button.dataset.disbandRun);
    return;
  }

  if (button.dataset.completeRun) {
    event.preventDefault();
    completeRun(button.dataset.completeRun);
    return;
  }

  if (button.dataset.confirmReturn) {
    event.preventDefault();
    completeRun(button.dataset.confirmReturn);
    return;
  }

  if (button.dataset.moveOrder) {
    event.preventDefault();
    moveOrder(button.dataset.runId, button.dataset.moveOrder, Number(button.dataset.direction));
    return;
  }

  if (button.dataset.removeFromRun) {
    event.preventDefault();
    removeOrderFromRun(button.dataset.runId, button.dataset.removeFromRun);
    return;
  }
}

function handleRunListInput(event) {
  const textarea = event.target.closest("[data-return-comment]");
  if (!textarea || !refs.activeRunsList.contains(textarea)) return;
  returnCommentDrafts.set(textarea.dataset.returnComment, textarea.value);
}

function renderPickingControls(order) {
  const counts = packageCounts(order);
  const pickingInfo = pickingSeverity(order);
  const pickerName = pickerNameDrafts.get(order.id) ?? order.pickerName ?? "";
  return `
    <div class="picking-panel" style="--picking-color:${pickingInfo.color}">
      <div class="picking-head">
        <strong>${pickingLabel(order)}</strong>
        <span>${pickingTimerLabel(order)} / 00:15:00</span>
      </div>
      <div class="picking-sla">${pickingInfo.label}</div>
      <label class="picker-name-field">
        Фамилия сборщика обязательно
        <input data-picker-name="${order.id}" type="text" value="${escapeHtml(pickerName)}" placeholder="Например: Петров" autocomplete="off" required />
      </label>
      <div class="package-inputs">
        <label>Ящики<input data-package-input="${order.id}" data-package-type="crates" type="number" min="0" step="1" value="${counts.crates}" inputmode="numeric" /></label>
        <label>Бутыль 19 л<input data-package-input="${order.id}" data-package-type="bottles19" type="number" min="0" step="1" value="${counts.bottles19}" inputmode="numeric" /></label>
        <label>Коробка рожков<input data-package-input="${order.id}" data-package-type="coneBoxes" type="number" min="0" step="1" value="${counts.coneBoxes}" inputmode="numeric" /></label>
      </div>
      <div class="order-actions">
        <button class="primary-button" data-finish-picking="${order.id}">Заказ собран</button>
      </div>
    </div>
  `;
}

function renderOrderCard(order, options = {}) {
  const severity = orderSeverity(order);
  const run = getRun(order.runId);
  const courier = order.courierId ? courierDisplay(order.courierId, order.createdAt) : "не назначен";
  const selectableClass = selectedOrders.has(order.id) ? " selected" : "";
  const canLaunch = ["operator", "leader"].includes(currentRole) && order.status === "draft";
  const canCancel = currentRole === "operator" && !["delivered", "completed", "canceled"].includes(order.status);
  const canDeliver = ["locationAdmin", "leader"].includes(currentRole) && order.status === "shipped";
  const canPick = ["picker", "leader"].includes(currentRole) && order.status === "created" && !order.runId && isOrderAvailableForWork(order) && !isOrderReadyForRun(order);
  const readyForRun = isOrderReadyForRun(order);
  const slaFocusClass = currentRole === "courier" ? ` courier-sla-focus ${orderSeverity(order).level}` : "";

  return `
    <article class="order-card${selectableClass}" style="--status-color:${severity.color}" ${options.selectable ? `data-select-order="${order.id}"` : ""}>
      <div class="card-top">
        <div>
          <h3 class="card-title">${orderNumberLabel(order)} <span>${order.location}</span></h3>
          <div class="timer ${isOrderDeferred(order) ? "deferred-timer" : ""}">${orderTimerLabel(order)}</div>
        </div>
        ${
          options.selectable
            ? `<span class="select-chip ${readyForRun ? "" : "blocked"}">${readyForRun ? (selectedOrders.has(order.id) ? "Выбрано" : "В рейс") : isOrderDeferred(order) ? "Отложен" : "Сборка"}</span>`
            : `<span class="status-pill" style="--status-color:${severity.color}">${displayOrderStatus(order)}</span>`
        }
      </div>
      <div class="meta-grid">
        <div class="meta"><span>Рейс</span><strong>${run ? `№${run.number}` : "ожидает"}</strong></div>
        <div class="meta"><span>Курьер</span><strong>${courier}</strong></div>
        <div class="meta"><span>Накладные</span><strong>${invoiceCount(order)}</strong></div>
        <div class="meta"><span>Сборщик</span><strong>${order.pickerName ? escapeHtml(order.pickerName) : "не указан"}</strong></div>
        <div class="meta"><span>Сборка</span><strong>${pickingLabel(order)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${metricColor(warehouseWaitMs(order), WAREHOUSE_WAIT_SLA_MS)}"><span>Ожидание отправки</span><strong>${warehouseWaitLabel(order)}</strong></div>
        <div class="meta"><span>Места</span><strong>${packageSummary(packageCounts(order))}</strong></div>
        <div class="meta"><span>Получение</span><strong>${fulfillmentLabel(order)}</strong></div>
        <div class="meta${slaFocusClass}"><span>До норматива</span><strong>${formatSlaLeft(order)}</strong></div>
        <div class="meta"><span>Бонус</span><strong>${hasBonus(order.id) ? "начислен" : "нет"}</strong></div>
        ${order.scheduledStartAt ? `<div class="meta deferred-meta"><span>Запуск</span><strong>${deferredStartLabel(order)}</strong></div>` : ""}
      </div>
      ${order.fulfillmentIssue ? `<div class="issue-note"><strong>Неполное получение</strong><span>${escapeHtml(order.fulfillmentIssueComment)}</span></div>` : ""}
      ${canDeliver && partialDeliveryForms.has(order.id) ? renderPartialDeliveryPanel(order) : ""}
      ${canPick ? renderPickingControls(order) : ""}
      <div class="order-actions">
        ${canLaunch ? `<button class="primary-button" data-launch-order="${order.id}">Выбить</button>` : ""}
        ${canDeliver ? `<button class="primary-button" data-deliver-order="${order.id}">Доставлен на точку</button>` : ""}
        ${canDeliver ? `<button class="danger-button" data-partial-deliver-order="${order.id}">Получен не полностью</button>` : ""}
        ${canCancel ? `<button class="danger-button" data-cancel-order="${order.id}">Отменить</button>` : ""}
      </div>
    </article>
  `;
}

function renderPartialDeliveryPanel(order) {
  const draft = partialDeliveryDrafts.get(order.id) ?? "";
  return `
    <div class="partial-panel">
      <label>
        Замечание администратора
        <textarea data-partial-comment="${order.id}" rows="3" placeholder="Что именно получено не в полном объеме?">${escapeHtml(draft)}</textarea>
      </label>
      <div class="order-actions">
        <button class="danger-button" data-confirm-partial-delivery="${order.id}">Завершить с замечанием</button>
        <button class="ghost-button" data-cancel-partial-delivery="${order.id}">Отмена</button>
      </div>
    </div>
  `;
}

function renderRunCard(run) {
  const orders = getRunOrders(run);
  const severity = runSeverity(run);
  const returnInfo = returnSeverity(run);
  const delivered = orders.filter((order) => ["delivered", "completed", "canceled"].includes(order.status)).length;
  const isOpen = expandedRuns.has(run.id);
  const courier = courierDisplay(run.courierId, run.createdAt);
  const canWarehouse = ["warehouse", "leader"].includes(currentRole);
  const tinyClass = severity.level === "late" ? "late" : run.status === "active" ? "run" : "";
  const packageTotals = runPackageTotals(run);
  const returnFocusClass = currentRole === "courier" && run.returnStartedAt ? " courier-return-focus" : "";
  const showCourierPackageAlert = currentRole === "courier" && isRunSentToCourier(run);

  return `
    <article class="run-card ${isOpen ? "open" : ""}" style="--status-color:${severity.color}">
      <div class="run-main">
        <div>
          <div class="card-top">
            <div>
              <h3 class="card-title">Рейс №${run.number}</h3>
              <div class="route">${run.route.map((point) => `<span>${point}</span>`).join("")}</div>
            </div>
            <span class="status-pill" style="--status-color:${severity.color}">${RUN_STATUSES[run.status]}</span>
          </div>
          <div class="meta-grid">
            <div class="meta"><span>Курьер</span><strong>${courier}</strong></div>
            <div class="meta"><span>Заказы</span><strong>${delivered}/${orders.length}</strong></div>
            <div class="meta"><span>Места рейса</span><strong>${packageSummary(packageTotals)}</strong></div>
            <div class="meta"><span>Рейс</span><strong>${formatDuration(elapsedRunMs(run))}</strong></div>
            <div class="meta"><span>В пути</span><strong>${run.sentAt ? formatDuration(travelElapsedMs(run)) : "не отправлен"}</strong></div>
            <div class="meta${returnFocusClass}" style="--return-color:${returnInfo.color}">
              <span>Возврат</span>
              <strong>${run.returnStartedAt ? `${formatDuration(returnElapsedMs(run))} / 00:20:00` : "не начат"}</strong>
            </div>
          </div>
          ${
            showCourierPackageAlert
              ? `<div class="courier-package-alert">
                  <strong>Проверь сколько мест в рейсе!</strong>
                  <span>${packageSummary(packageTotals)}</span>
                </div>`
              : ""
          }
          ${
            run.returnStartedAt
              ? `<div class="return-note${returnFocusClass}" style="--return-color:${returnInfo.color}">
                  <strong>${returnInfo.label}</strong>
                  <span>${returnSlaLeft(run)}</span>
                </div>`
              : ""
          }
          ${run.returnComment ? `<div class="return-comment"><strong>Комментарий возврата</strong><span>${escapeHtml(run.returnComment)}</span></div>` : ""}
          ${canWarehouse && returnCommentForms.has(run.id) ? renderReturnCommentPanel(run) : ""}
        </div>
        <div class="tiny-courier ${tinyClass}" aria-hidden="true"></div>
      </div>

      <div class="run-actions">
        <button type="button" class="ghost-button" data-toggle-run="${run.id}">${isOpen ? "Свернуть" : "Открыть"}</button>
        ${canWarehouse && run.status === "waiting" ? `<button type="button" class="danger-button" data-disband-run="${run.id}">Разобрать рейс</button>` : ""}
        ${canWarehouse && run.status === "waiting" ? `<button type="button" class="primary-button" data-send-run="${run.id}">Отправить</button>` : ""}
        ${canWarehouse && run.status === "returning" ? `<button type="button" class="primary-button" data-complete-run="${run.id}">Курьер вернулся на склад</button>` : ""}
      </div>

      <div class="run-details">
        ${orders
          .map(
            (order) => `
              <div>
                ${renderOrderCard(order)}
                ${
                  canWarehouse && run.status === "waiting"
                    ? `<div class="mini-actions">
                        <button type="button" class="icon-button" title="Выше" data-run-id="${run.id}" data-move-order="${order.id}" data-direction="-1">↑</button>
                        <button type="button" class="icon-button" title="Ниже" data-run-id="${run.id}" data-move-order="${order.id}" data-direction="1">↓</button>
                        <button type="button" class="danger-button mini-remove-button" data-run-id="${run.id}" data-remove-from-run="${order.id}">Убрать из рейса</button>
                      </div>`
                    : ""
                }
              </div>
            `,
          )
          .join("")}
      </div>
    </article>
  `;
}

function renderReturnCommentPanel(run) {
  const draft = returnCommentDrafts.get(run.id) ?? "";
  return `
    <div class="return-comment-panel">
      <label>
        Комментарий по возврату
        <textarea data-return-comment="${run.id}" rows="3" placeholder="Почему курьер вернулся позже 20 минут?">${escapeHtml(draft)}</textarea>
      </label>
      <div class="order-actions">
        <button type="button" class="primary-button" data-confirm-return="${run.id}">Закрыть рейс с комментарием</button>
      </div>
    </div>
  `;
}

function renderCompactRun(run) {
  const orders = getRunOrders(run);
  const visibleOrders =
    completedLocationFilter === "all"
      ? orders
      : orders.filter((order) => order.location === completedLocationFilter);
  const delivery = runAverageDeliveryMs(run);
  const picking = runAveragePickingMs(run);
  const warehouseWait = runAverageWarehouseWaitMs(run);
  const total = elapsedRunMs(run);
  const returnMs = runReturnMs(run);
  const issueCount = orders.filter((order) => order.fulfillmentIssue).length;
  const deliveryColor = total > SLA_MS ? "var(--red)" : metricColor(delivery, SLA_MS);
  return `
    <article class="run-card">
      <div class="card-top">
        <div>
          <h3 class="card-title">Рейс №${run.number}</h3>
          <div class="route">${run.route.map((point) => `<span>${point}</span>`).join("")}</div>
        </div>
        <span class="status-pill">${orders.length} зак.</span>
      </div>
      <div class="meta-grid">
        <div class="meta"><span>Курьер</span><strong>${courierDisplay(run.courierId, run.createdAt)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${deliveryColor}"><span>Доставка</span><strong>${formatMinutes(delivery)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${metricColor(picking, PICKING_SLA_MS)}"><span>Сборка</span><strong>${formatMinutes(picking)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${metricColor(warehouseWait, WAREHOUSE_WAIT_SLA_MS)}"><span>Ожидание отправки</span><strong>${formatMinutes(warehouseWait)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${metricColor(total, SLA_MS)}"><span>Рейс</span><strong>${formatMinutes(total)}</strong></div>
        <div class="meta status-meta" style="--metric-color:${issueCount ? "var(--red)" : "var(--green)"}"><span>Замечания</span><strong>${issueCount ? `${issueCount} есть` : "нет"}</strong></div>
        <div class="meta status-meta" style="--metric-color:${metricColor(returnMs, RETURN_SLA_MS)}"><span>Возврат</span><strong>${formatMinutes(returnMs)}</strong></div>
      </div>
      <div class="completed-order-strip">
        <span>Заказы</span>
        <strong>${visibleOrders.map((order) => `#${order.number} ${order.location}`).join(" · ")}</strong>
      </div>
    </article>
  `;
}

function renderDashboard() {
  const scopedOrders = visibleOrders();
  const scopedRuns = visibleRuns();
  const orders = scopedOrders.filter(isCountableOrder);
  const formation = orderFormationStats(scopedOrders);
  const invoiceStats = invoiceFormationStats(scopedOrders);
  const pickingStats = pickingFormationStats(scopedOrders);
  const packageStats = packageFormationStats(scopedOrders);
  const pickingLate = orders.filter(isPickingLate).length;
  const fulfillmentIssues = orders.filter((order) => order.fulfillmentIssue).length;
  const warehouseWait = averageWarehouseWaitMs(scopedOrders);
  const delivered = deliveredOrders(scopedOrders);
  const late = delivered.filter((order) => deliveryMs(order) > SLA_MS).length;
  const avgDelivery = delivered.length ? Math.round(delivered.reduce((sum, order) => sum + deliveryMs(order), 0) / delivered.length / 60000) : 0;
  const onTimePercent = delivered.length ? Math.round(((delivered.length - late) / delivered.length) * 100) : 100;
  const courierEfficiency = courierEfficiencyScore(scopedOrders);
  const pickerEfficiency = pickerEfficiencyScore(scopedOrders);
  const activeRuns = scopedRuns.filter(isActiveRun).length;
  const waitingOrders = scopedOrders.filter((order) => order.status === "created" && !order.runId).length;
  const busyCouriers = busyCourierCount(scopedRuns);
  const completedRuns = scopedRuns.filter((run) => run.status === "completed");
  const standardRuns = completedRuns.filter(isRunStandard).length;
  const violatedRuns = completedRuns.length - standardRuns;
  const standardRatio = completedRuns.length ? `${standardRuns}/${violatedRuns}` : "—";
  const standardAdvice = runStandardAdvice(completedRuns);

  const dashboardCards = [
    ["Заказы", orders.length, "в работе и истории", "var(--blue)"],
    ["Сборка", `${pickingStats.picked}/${pickingStats.total}`, "собрано / выбито", "var(--green)"],
    ["Сборка 15 минут норматив", pickingLate, "просрочены по сборке", "var(--red)"],
    ["Ожидание отправки", warehouseWait === null ? "—" : formatMinutes(warehouseWait), "норматив 5 минут после сборки", warehouseWait !== null && warehouseWait > WAREHOUSE_WAIT_SLA_MS ? "var(--red)" : "var(--yellow)"],
    ["Рейсы стандарт / нарушения", standardRatio, standardAdvice, violatedRuns ? "var(--red)" : "var(--green)"],
    ["Сформировано", `${formation.inRuns}/${formation.total}`, "заказы в рейсах / выбито", "var(--violet)"],
    ["Накладные", `${invoiceStats.inRuns}/${invoiceStats.total}`, "накладные в рейсах / выбито", "var(--orange)"],
    ["Места", `${packageStats.inRuns}/${packageStats.total}`, "места в рейсах / собрано", "var(--blue)"],
    ["Замечания", fulfillmentIssues, "нарушения сборки / погрузки", "var(--red)"],
    ["Среднее", `${avgDelivery} мин`, "доставка до точки", "var(--green)"],
    ["Вовремя", `${onTimePercent}%`, "по нормативу", "var(--yellow)"],
    ["Эфф. курьера", formatScore(courierEfficiency), "60% скорость доставки + 40% без замечаний", "var(--blue)"],
    ["Эфф. сборщика", formatScore(pickerEfficiency), "60% сборка до 15 мин + 40% без замечаний", "var(--green)"],
    ["Просрочки", late, "доставленные позже 90 мин", "var(--red)"],
    ["Активные", activeRuns, "рейсы сейчас", "var(--pink)"],
    ["Склад", `${waitingOrders}/${busyCouriers}`, "ожидают / заняты", "var(--orange)"],
  ];

  refs.dashboardGrid.innerHTML = dashboardCards
    .map(
      ([label, value, caption, color]) => `
        <article class="metric-card" style="--accent:${color}">
          <span>${label}</span>
          <strong>${value}</strong>
          <p>${caption}</p>
        </article>
      `,
    )
    .join("");

  renderBonusStats(scopedOrders, scopedRuns);

  const ratedRuns = scopedRuns
    .filter((run) => getRunOrders(run).length > 0)
    .sort((a, b) => b.createdAt - a.createdAt);
  refs.courierStats.innerHTML = ratedRuns.length ? ratedRuns.map(renderRunEfficiencyStat).join("") : emptyTemplate.innerHTML;
}

function renderBonusStats(orders, runs) {
  const courierRows = sortBonusRows(courierBonusRows(orders, runs));
  const pickerRows = sortBonusRows(pickerBonusRows(orders));
  if (bonusRoleFilter === "courier" && !bonusWorkerFilter.startsWith("courier:")) bonusWorkerFilter = "all";
  if (bonusRoleFilter === "picker" && !bonusWorkerFilter.startsWith("picker:")) bonusWorkerFilter = "all";
  const visibleCourierRows = bonusRoleFilter === "picker" ? [] : filterBonusRows(courierRows, "courier");
  const visiblePickerRows = bonusRoleFilter === "courier" ? [] : filterBonusRows(pickerRows, "picker");
  refs.bonusStats.innerHTML = `
    <div class="bonus-tools">
      <label>
        Кого смотреть
        <select data-bonus-filter="role">
          <option value="all" ${bonusRoleFilter === "all" ? "selected" : ""}>Все</option>
          <option value="courier" ${bonusRoleFilter === "courier" ? "selected" : ""}>Курьеры</option>
          <option value="picker" ${bonusRoleFilter === "picker" ? "selected" : ""}>Сборщики</option>
        </select>
      </label>
      <label>
        Сотрудник
        <select data-bonus-filter="worker">
          ${bonusWorkerOptions(courierRows, pickerRows)}
        </select>
      </label>
      <label>
        Сортировка
        <select data-bonus-filter="sort">
          <option value="premium" ${bonusSort === "premium" ? "selected" : ""}>По премии</option>
          <option value="score" ${bonusSort === "score" ? "selected" : ""}>По эффективности</option>
          <option value="orders" ${bonusSort === "orders" ? "selected" : ""}>По количеству заказов</option>
          <option value="issues" ${bonusSort === "issues" ? "selected" : ""}>По замечаниям</option>
        </select>
      </label>
    </div>
    <div class="bonus-group">
      <h3>Курьеры</h3>
      <div class="bonus-list">${visibleCourierRows.length ? visibleCourierRows.map(renderCourierBonusRow).join("") : emptyTemplate.innerHTML}</div>
    </div>
    <div class="bonus-group">
      <h3>Сборщики</h3>
      <div class="bonus-list">${visiblePickerRows.length ? visiblePickerRows.map(renderPickerBonusRow).join("") : emptyTemplate.innerHTML}</div>
    </div>
    ${renderBonusDetail(orders, runs)}
  `;
}

function courierBonusRows(orders, runs) {
  return COURIERS.map((courier) => {
    const workerOrders = orders.filter((order) => order.courierId === courier.id && order.deliveredAt && order.status !== "canceled");
    if (!workerOrders.length) return null;
    const workerRuns = runs.filter((run) => run.courierId === courier.id && getRunOrders(run).some((order) => workerOrders.includes(order)));
    const score = courierEfficiencyScore(workerOrders);
    const issues = workerOrders.filter((order) => order.fulfillmentIssue).length;
    const bonusOrders = workerOrders.filter((order) => hasBonus(order.id)).length;
    const avgTravel = workerOrders.reduce((sum, order) => sum + courierTravelMs(order), 0) / workerOrders.length;
    return {
      id: `courier:${courier.id}`,
      workerId: courier.id,
      role: "courier",
      name: bonusCourierName(courier.id),
      score,
      orders: workerOrders.length,
      runs: workerRuns.length,
      issues,
      bonusOrders,
      avg: avgTravel,
    };
  })
    .filter(Boolean)
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.orders - a.orders);
}

function pickerBonusRows(orders) {
  const byName = new Map();
  orders
    .filter((order) => order.pickedAt && order.status !== "canceled")
    .forEach((order) => {
      const name = order.pickerName?.trim() || "не указан";
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(order);
    });

  return [...byName.entries()]
    .map(([name, workerOrders]) => {
      const score = pickerEfficiencyScore(workerOrders);
      const issues = workerOrders.filter((order) => order.fulfillmentIssue).length;
      const inTime = workerOrders.filter((order) => pickingElapsedMs(order) <= PICKING_SLA_MS).length;
      const avgPicking = workerOrders.reduce((sum, order) => sum + pickingElapsedMs(order), 0) / workerOrders.length;
      return {
        id: `picker:${name}`,
        role: "picker",
        name,
        score,
        orders: workerOrders.length,
        inTime,
        issues,
        avg: avgPicking,
      };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.orders - a.orders);
}

function handleBonusFilterChange(event) {
  const control = event.target.closest("[data-bonus-filter]");
  if (!control) return;
  if (control.dataset.bonusFilter === "role") {
    bonusRoleFilter = control.value;
    bonusWorkerFilter = "all";
  }
  if (control.dataset.bonusFilter === "worker") bonusWorkerFilter = control.value;
  if (control.dataset.bonusFilter === "sort") bonusSort = control.value;
  renderDashboard();
}

function filterBonusRows(rows, role) {
  if (bonusWorkerFilter === "all") return rows;
  return rows.filter((row) => row.role === role && row.id === bonusWorkerFilter);
}

function sortBonusRows(rows) {
  const sorted = [...rows];
  sorted.sort((a, b) => {
    if (bonusSort === "orders") return b.orders - a.orders || (b.score ?? -1) - (a.score ?? -1);
    if (bonusSort === "issues") return a.issues - b.issues || (b.score ?? -1) - (a.score ?? -1);
    if (bonusSort === "score") return (b.score ?? -1) - (a.score ?? -1) || b.orders - a.orders;
    return bonusRank(b.score, b.issues) - bonusRank(a.score, a.issues) || (b.score ?? -1) - (a.score ?? -1) || b.orders - a.orders;
  });
  return sorted;
}

function bonusWorkerOptions(courierRows, pickerRows) {
  const parts = [`<option value="all" ${bonusWorkerFilter === "all" ? "selected" : ""}>Все сотрудники</option>`];
  if (bonusRoleFilter !== "picker" && courierRows.length) {
    parts.push(`<option value="" disabled>Курьеры</option>`);
    courierRows.forEach((row) => {
      parts.push(`<option value="${escapeHtml(row.id)}" ${bonusWorkerFilter === row.id ? "selected" : ""}>${row.name}</option>`);
    });
  }
  if (bonusRoleFilter !== "courier" && pickerRows.length) {
    parts.push(`<option value="" disabled>Сборщики</option>`);
    pickerRows.forEach((row) => {
      parts.push(`<option value="${escapeHtml(row.id)}" ${bonusWorkerFilter === row.id ? "selected" : ""}>${escapeHtml(row.name)}</option>`);
    });
  }
  return parts.join("");
}

function bonusRank(score, issues = 0) {
  if (score === null) return 0;
  if (score >= 90 && issues === 0) return 4;
  if (score >= 80) return 3;
  if (score >= 65) return 2;
  return 1;
}

function bonusCourierName(courierId) {
  const courier = getCourier(courierId);
  if (!courier) return "Курьер не указан";
  const name = dailyCourierName(courierId);
  return name ? `${courier.label} · ${escapeHtml(name)}` : `${courier.label} · фамилия не указана`;
}

function renderCourierBonusRow(row) {
  return renderBonusRow({
    title: row.name,
    subtitle: `${row.runs} рейс(ов) · ${row.orders} заказ(ов) · бонусных ${row.bonusOrders}`,
    score: row.score,
    stats: [
      ["Среднее в пути", formatMinutes(row.avg)],
      ["Замечания", row.issues],
      ["Рекомендация", bonusRecommendation(row.score, row.issues)],
    ],
  });
}

function renderPickerBonusRow(row) {
  return renderBonusRow({
    title: escapeHtml(row.name),
    subtitle: `${row.orders} заказ(ов) собрано · в нормативе ${row.inTime}/${row.orders}`,
    score: row.score,
    stats: [
      ["Средняя сборка", formatMinutes(row.avg)],
      ["Замечания", row.issues],
      ["Рекомендация", bonusRecommendation(row.score, row.issues)],
    ],
  });
}

function renderBonusRow({ title, subtitle, score, stats }) {
  const color = scoreColor(score);
  return `
    <article class="bonus-row" style="--score-color:${color}">
      <div>
        <strong>${title}</strong>
        <span>${subtitle}</span>
      </div>
      <div class="bonus-score">${formatScore(score)}</div>
      <div class="bonus-meta">
        ${stats.map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`).join("")}
      </div>
    </article>
  `;
}

function bonusRecommendation(score, issues = 0) {
  if (score === null) return "нет данных";
  if (score >= 90 && issues === 0) return "высокая премия";
  if (score >= 80) return "премия";
  if (score >= 65) return "на усмотрение";
  return "разбор смены";
}

function renderBonusDetail(orders, runs) {
  if (bonusWorkerFilter === "all") {
    return `
      <div class="bonus-detail">
        <strong>Расшифровка</strong>
        <span>Выберите фамилию сотрудника, чтобы увидеть все его рейсы и заказы за день.</span>
      </div>
    `;
  }
  if (bonusWorkerFilter.startsWith("courier:")) {
    const courierId = bonusWorkerFilter.replace("courier:", "");
    return renderCourierBonusDetail(courierId, orders, runs);
  }
  if (bonusWorkerFilter.startsWith("picker:")) {
    const picker = bonusWorkerFilter.replace("picker:", "");
    return renderPickerBonusDetail(picker, orders, runs);
  }
  return "";
}

function renderCourierBonusDetail(courierId, orders, runs) {
  const workerRuns = runs
    .filter((run) => run.courierId === courierId && getRunOrders(run).some((order) => order.status !== "canceled"))
    .sort((a, b) => (b.sentAt ?? b.createdAt) - (a.sentAt ?? a.createdAt));
  const workerOrders = orders.filter((order) => order.courierId === courierId && order.deliveredAt && order.status !== "canceled");
  const summary = courierEfficiencyScore(workerOrders);
  return `
    <div class="bonus-detail">
      <div class="bonus-detail-head">
        <div>
          <strong>${bonusCourierName(courierId)}</strong>
          <span>Все рейсы курьера за день</span>
        </div>
        <b style="--score-color:${scoreColor(summary)}">${formatScore(summary)}</b>
      </div>
      <div class="bonus-detail-list">
        ${workerRuns.length ? workerRuns.map((run) => renderBonusRunDetail(run, getRunOrders(run).filter((order) => order.courierId === courierId), "courier")).join("") : emptyTemplate.innerHTML}
      </div>
    </div>
  `;
}

function renderPickerBonusDetail(picker, orders, runs) {
  const workerOrders = orders.filter((order) => (order.pickerName?.trim() || "не указан") === picker && order.pickedAt && order.status !== "canceled");
  const workerRuns = runs
    .map((run) => ({ run, orders: getRunOrders(run).filter((order) => workerOrders.includes(order)) }))
    .filter((item) => item.orders.length)
    .sort((a, b) => (b.run.sentAt ?? b.run.createdAt) - (a.run.sentAt ?? a.run.createdAt));
  const withoutRun = workerOrders.filter((order) => !order.runId);
  const summary = pickerEfficiencyScore(workerOrders);
  return `
    <div class="bonus-detail">
      <div class="bonus-detail-head">
        <div>
          <strong>${escapeHtml(picker)}</strong>
          <span>Все рейсы и заказы сборщика за день</span>
        </div>
        <b style="--score-color:${scoreColor(summary)}">${formatScore(summary)}</b>
      </div>
      <div class="bonus-detail-list">
        ${workerRuns.length ? workerRuns.map(({ run, orders: runOrders }) => renderBonusRunDetail(run, runOrders, "picker")).join("") : ""}
        ${withoutRun.length ? renderBonusRunDetail(null, withoutRun, "picker") : ""}
        ${!workerRuns.length && !withoutRun.length ? emptyTemplate.innerHTML : ""}
      </div>
    </div>
  `;
}

function renderBonusRunDetail(run, orders, type) {
  const score = type === "courier" ? courierEfficiencyScore(orders) : pickerEfficiencyScore(orders);
  const issues = orders.filter((order) => order.fulfillmentIssue).length;
  const bonusOrders = type === "courier" ? orders.filter((order) => hasBonus(order.id)).length : orders.filter((order) => !order.fulfillmentIssue && pickingElapsedMs(order) <= PICKING_SLA_MS).length;
  const average = type === "courier"
    ? orders.filter((order) => order.deliveredAt).reduce((sum, order) => sum + courierTravelMs(order), 0) / Math.max(1, orders.filter((order) => order.deliveredAt).length)
    : orders.reduce((sum, order) => sum + pickingElapsedMs(order), 0) / Math.max(1, orders.length);
  return `
    <article class="bonus-detail-row" style="--score-color:${scoreColor(score)}">
      <div>
        <strong>${run ? `Рейс №${run.number}` : "Без рейса"}</strong>
        <span>${run ? RUN_STATUSES[run.status] : "ожидает комплектации в рейс"} · ${orders.map((order) => `#${order.number} ${order.location}`).join(" · ")}</span>
      </div>
      <div class="bonus-detail-meta">
        <div><span>Эфф.</span><strong>${formatScore(score)}</strong></div>
        <div><span>${type === "courier" ? "Бонусные" : "В нормативе"}</span><strong>${bonusOrders}/${orders.length}</strong></div>
        <div><span>${type === "courier" ? "В пути" : "Сборка"}</span><strong>${formatMinutes(average)}</strong></div>
        <div><span>Замечания</span><strong>${issues}</strong></div>
        <div><span>Премия</span><strong>${bonusRecommendation(score, issues)}</strong></div>
      </div>
    </article>
  `;
}

function renderRunEfficiencyStat(run) {
  const orders = getRunOrders(run);
  const courier = courierDisplay(run.courierId, run.createdAt);
  const pickers = pickerSummary(orders);
  const delivered = orders.filter((order) => order.deliveredAt);
  const delivery = runAverageDeliveryMs(run);
  const warehouseWait = runAverageWarehouseWaitMs(run);
  const total = elapsedRunMs(run);
  const returnMs = run.returnStartedAt ? returnElapsedMs(run) : 0;
  const issues = orders.filter((order) => order.fulfillmentIssue).length;
  const pickingLate = orders.filter(isPickingLate).length;
  const score = runEfficiencyScore(run);
  const courierScore = courierEfficiencyScore(orders);
  const pickerScore = pickerEfficiencyScore(orders);

  return `
    <article class="courier-row">
      <div class="courier-avatar">Р${run.number}</div>
      <div>
        <h3>Рейс №${run.number}</h3>
        <div class="meta-grid">
          <div class="meta"><span>Курьер</span><strong>${courier}</strong></div>
          <div class="meta"><span>Сборщик</span><strong>${pickers}</strong></div>
          <div class="meta"><span>Заказы</span><strong>${delivered.length}/${orders.length}</strong></div>
          <div class="meta"><span>Доставка</span><strong>${formatMinutes(delivery)}</strong></div>
          <div class="meta status-meta" style="--metric-color:${metricColor(warehouseWait, WAREHOUSE_WAIT_SLA_MS)}"><span>Ожидание отправки</span><strong>${formatMinutes(warehouseWait)}</strong></div>
          <div class="meta"><span>Рейс всего</span><strong>${formatMinutes(total)}</strong></div>
          <div class="meta"><span>Возврат</span><strong>${run.returnStartedAt ? formatMinutes(returnMs) : "не начат"}</strong></div>
          <div class="meta status-meta" style="--metric-color:${scoreColor(courierScore)}"><span>Эфф. курьера</span><strong>${formatScore(courierScore)}</strong></div>
          <div class="meta status-meta" style="--metric-color:${scoreColor(pickerScore)}"><span>Эфф. сборщика</span><strong>${formatScore(pickerScore)}</strong></div>
          <div class="meta"><span>Сборка 15 минут норматив</span><strong>${pickingLate}</strong></div>
          <div class="meta"><span>Замечания</span><strong>${issues}</strong></div>
        </div>
        <div class="bars">
          <div class="bar"><span style="--value:${score}%;--accent:${score > 70 ? "var(--green)" : "var(--yellow)"}"></span></div>
          <p class="score-note">Расчет: 100 - просрочка рейса - просрочка возврата - просрочки сборки - замечания.</p>
        </div>
      </div>
      <span class="status-pill" style="--status-color:${score > 70 ? "var(--green)" : "var(--yellow)"}">${score}</span>
    </article>
  `;
}

function runEfficiencyScore(run) {
  const orders = getRunOrders(run);
  const runOverMinutes = Math.ceil(Math.max(0, elapsedRunMs(run) - SLA_MS) / 60000);
  const returnOverMinutes = run.returnStartedAt ? Math.ceil(Math.max(0, returnElapsedMs(run) - RETURN_SLA_MS) / 60000) : 0;
  const pickingLate = orders.filter(isPickingLate).length;
  const issues = orders.filter((order) => order.fulfillmentIssue).length;
  const penalty = Math.min(35, runOverMinutes) + Math.min(25, returnOverMinutes) + pickingLate * 8 + issues * 15;
  return Math.max(0, Math.min(100, 100 - penalty));
}

function isRunStandard(run) {
  const orders = getRunOrders(run).filter((order) => order.status !== "canceled");
  const warehouseWait = runAverageWarehouseWaitMs(run);
  if (!orders.length) return false;
  return (
    elapsedRunMs(run) <= SLA_MS &&
    warehouseWait !== null &&
    warehouseWait <= WAREHOUSE_WAIT_SLA_MS &&
    (!run.returnStartedAt || returnElapsedMs(run) <= RETURN_SLA_MS) &&
    orders.every((order) => pickingElapsedMs(order) <= PICKING_SLA_MS && !order.fulfillmentIssue)
  );
}

function runStandardAdvice(runs) {
  if (!runs.length) return "сегодня еще нет закрытых рейсов";
  const problems = {
    picking: 0,
    wait: 0,
    delivery: 0,
    return: 0,
    composition: 0,
  };
  runs.forEach((run) => {
    const orders = getRunOrders(run);
    if (orders.some((order) => pickingElapsedMs(order) > PICKING_SLA_MS)) problems.picking += 1;
    if (runAverageWarehouseWaitMs(run) > WAREHOUSE_WAIT_SLA_MS) problems.wait += 1;
    if (elapsedRunMs(run) > SLA_MS) problems.delivery += 1;
    if (run.returnStartedAt && returnElapsedMs(run) > RETURN_SLA_MS) problems.return += 1;
    if (orders.some((order) => order.fulfillmentIssue)) problems.composition += 1;
  });
  const [area, count] = Object.entries(problems).sort((a, b) => b[1] - a[1])[0];
  if (!count) return "держим темп: рейсы закрываются по стандарту";
  const labels = {
    picking: "усилить сборку: быстрее закрывать заказ до 15 минут",
    wait: "усилить склад: отправлять готовый рейс за 5 минут",
    delivery: "усилить маршрут: быстрее довозить до точки",
    return: "усилить возврат: отмечать курьера на складе до 20 минут",
    composition: "усилить состав заказа: проверять места до отправки",
  };
  return labels[area];
}

function courierEfficiencyScore(orders) {
  const delivered = orders.filter((order) => order.deliveredAt && order.status !== "canceled");
  if (!delivered.length) return null;
  const onTime = delivered.filter((order) => courierTravelMs(order) <= SLA_MS).length;
  const withoutIssues = delivered.filter((order) => !order.fulfillmentIssue).length;
  return Math.round((onTime / delivered.length) * 60 + (withoutIssues / delivered.length) * 40);
}

function pickerEfficiencyScore(orders) {
  const picked = orders.filter((order) => order.pickedAt && order.status !== "canceled");
  if (!picked.length) return null;
  const inTime = picked.filter((order) => pickingElapsedMs(order) <= PICKING_SLA_MS).length;
  const withoutIssues = picked.filter((order) => !order.fulfillmentIssue).length;
  return Math.round((inTime / picked.length) * 60 + (withoutIssues / picked.length) * 40);
}

function courierTravelMs(order) {
  if (!order.deliveredAt) return 0;
  return order.deliveredAt - (order.shippedAt ?? order.createdAt);
}

function formatScore(score) {
  return score === null ? "—" : `${score}%`;
}

function scoreColor(score) {
  if (score === null) return "var(--muted)";
  return score >= 80 ? "var(--green)" : score >= 60 ? "var(--yellow)" : "var(--red)";
}

function renderHistory() {
  const cutoff = historyPeriod === "week" ? weekCutoff() : dayStart();
  const limit = historyPeriod === "week" ? 120 : 80;
  const history = roleHistoryData(cutoff, limit);
  refs.historyTitle.textContent = history.title;
  refs.runHistoryCount.textContent = history.total;
  refs.runHistory.innerHTML = history.items.length ? history.items.join("") : emptyTemplate.innerHTML;
}

function roleHistoryData(cutoff, limit) {
  if (currentRole === "operator") return orderHistoryData(cutoff, limit);
  if (currentRole === "picker") return pickerHistoryData(cutoff, limit);
  if (currentRole === "warehouse") return warehouseHistoryData(cutoff, limit);
  if (currentRole === "courier") return courierHistoryData(cutoff, limit);
  if (currentRole === "locationAdmin") return locationAdminHistoryData(cutoff, limit);
  return leaderHistoryData(cutoff, limit);
}

function orderHistoryData(cutoff, limit) {
  const orders = state.orders
    .filter((order) => latestOrderActivityAt(order) >= cutoff)
    .sort((a, b) => latestOrderActivityAt(b) - latestOrderActivityAt(a));
  return {
    title: "История заказов",
    total: orders.length,
    items: orders.slice(0, limit).map(renderOrderHistoryItem),
  };
}

function pickerHistoryData(cutoff, limit) {
  const orders = state.orders
    .filter((order) => order.pickedAt && order.pickedAt >= cutoff && order.status !== "canceled")
    .sort((a, b) => b.pickedAt - a.pickedAt);
  return {
    title: "История сборки",
    total: orders.length,
    items: orders.slice(0, limit).map(renderPickerHistoryItem),
  };
}

function warehouseHistoryData(cutoff, limit) {
  const runs = state.runs
    .filter((run) => latestRunActivityAt(run) >= cutoff)
    .sort((a, b) => latestRunActivityAt(b) - latestRunActivityAt(a));
  return {
    title: "История рейсов склада",
    total: runs.length,
    items: runs.slice(0, limit).map(renderWarehouseHistoryItem),
  };
}

function courierHistoryData(cutoff, limit) {
  const runs = state.runs
    .filter((run) => run.status === "completed" && (run.completedAt ?? latestRunActivityAt(run)) >= cutoff)
    .sort((a, b) => (b.completedAt ?? latestRunActivityAt(b)) - (a.completedAt ?? latestRunActivityAt(a)));
  return {
    title: "История закрытых рейсов",
    total: runs.length,
    items: runs.slice(0, limit).map(renderCourierHistoryItem),
  };
}

function locationAdminHistoryData(cutoff, limit) {
  const orders = state.orders
    .filter((order) => order.deliveredAt && order.deliveredAt >= cutoff)
    .sort((a, b) => b.deliveredAt - a.deliveredAt);
  return {
    title: "История получений",
    total: orders.length,
    items: orders.slice(0, limit).map(renderLocationAdminHistoryItem),
  };
}

function leaderHistoryData(cutoff, limit) {
  const completedRuns = state.runs
    .filter((run) => run.status === "completed" && (run.completedAt ?? run.createdAt) >= cutoff)
    .sort((a, b) => (b.completedAt ?? b.createdAt) - (a.completedAt ?? a.createdAt));
  return {
    title: "История сделанных рейсов",
    total: completedRuns.length,
    items: completedRuns.slice(0, limit).map(renderDoneRunHistoryItem),
  };
}

function renderOrderHistoryItem(order) {
  const run = getRun(order.runId);
  const issue = order.fulfillmentIssue ? ` · замечание: ${escapeHtml(order.fulfillmentIssueComment)}` : "";
  return `
    <div class="history-item" style="--accent:var(--blue)">
      <strong>#${order.number} ${order.location}</strong>
      <span>${formatDateTime(order.createdAt)} · ${invoiceCount(order)} накл. · ${displayOrderStatus(order)}</span>
      <span>${run ? `Рейс №${run.number} · ${courierDisplay(order.courierId, order.createdAt)}` : "рейс не сформирован"}${issue}</span>
    </div>
  `;
}

function renderPickerHistoryItem(order) {
  const elapsed = pickingElapsedMs(order);
  const color = elapsed > PICKING_SLA_MS ? "var(--red)" : "var(--green)";
  return `
    <div class="history-item" style="--accent:${color}">
      <strong>#${order.number} ${order.location} · ${formatDuration(elapsed)}</strong>
      <span>${formatDateTime(order.pickedAt)} · сборщик: ${order.pickerName ? escapeHtml(order.pickerName) : "не указан"}</span>
      <span>${packageSummary(packageCounts(order))} · ${elapsed > PICKING_SLA_MS ? "сборка просрочена" : "сборка в нормативе"}</span>
    </div>
  `;
}

function renderWarehouseHistoryItem(run) {
  const orders = getRunOrders(run);
  const sent = run.sentAt ? ` · отправлен ${formatTime(run.sentAt)}` : "";
  const done = run.completedAt ? ` · закрыт ${formatTime(run.completedAt)}` : "";
  return `
    <div class="history-item" style="--accent:var(--violet)">
      <strong>Рейс №${run.number} · ${RUN_STATUSES[run.status]}</strong>
      <span>${courierDisplay(run.courierId, run.createdAt)} · ${orders.length} заказ(ов)${sent}${done}</span>
      <span>${run.route.join(" → ") || "маршрут не задан"}</span>
    </div>
  `;
}

function renderCourierHistoryItem(run) {
  const orders = getRunOrders(run);
  return `
    <div class="history-item" style="--accent:var(--orange)">
      <strong>Рейс №${run.number} · ${courierDisplay(run.courierId, run.createdAt)}</strong>
      <span>${formatDateTime(run.completedAt ?? latestRunActivityAt(run))} · ${orders.length} заказ(ов)</span>
      <span>доставка ${formatMinutes(runAverageDeliveryMs(run))} · возврат ${runReturnMs(run) ? formatMinutes(runReturnMs(run)) : "не отмечен"}</span>
    </div>
  `;
}

function renderLocationAdminHistoryItem(order) {
  const run = getRun(order.runId);
  const status = order.fulfillmentIssue ? "получен с замечанием" : "получен полностью";
  return `
    <div class="history-item" style="--accent:${order.fulfillmentIssue ? "var(--red)" : "var(--green)"}">
      <strong>#${order.number} ${order.location} · ${status}</strong>
      <span>${formatDateTime(order.deliveredAt)} · ${run ? `рейс №${run.number}` : "без рейса"} · ${courierDisplay(order.courierId, order.createdAt)}</span>
      ${order.fulfillmentIssue ? `<span>${escapeHtml(order.fulfillmentIssueComment)}</span>` : ""}
    </div>
  `;
}

function renderDoneRunHistoryItem(run) {
  const orders = getRunOrders(run);
  const compositionIssues = orders.filter((order) => order.fulfillmentIssue);
  const timeIssue = run.returnComment || elapsedRunMs(run) > SLA_MS || runReturnMs(run) > RETURN_SLA_MS;
  const compositionComment = compositionIssues
    .map((order) => `#${order.number} ${order.location}: ${order.fulfillmentIssueComment}`)
    .filter(Boolean)
    .join(" · ");
  return `
    <div class="history-item" style="--accent:var(--pink)">
      <strong>Рейс №${run.number}: ${courierDisplay(run.courierId, run.createdAt)}</strong>
      <span>${formatDateTime(run.completedAt ?? run.createdAt)} · ${run.route.join(" → ")}</span>
      <span>${orders.length} заказ(ов) · рейс ${formatMinutes(elapsedRunMs(run))} · возврат ${runReturnMs(run) ? formatMinutes(runReturnMs(run)) : "не отмечен"}</span>
      <span>Замечание по времени: ${timeIssue ? "есть" : "нет"}</span>
      <span>Замечание по составу заказа: ${compositionIssues.length ? `${compositionIssues.length} есть` : "нет"}</span>
      ${run.returnComment ? `<span>Время: ${escapeHtml(run.returnComment)}</span>` : ""}
      ${compositionComment ? `<span>Состав: ${escapeHtml(compositionComment)}</span>` : ""}
    </div>
  `;
}

function renderHeroCourier() {
  const hasLate = state.orders.some((order) => isCountableOrder(order) && !["completed", "canceled"].includes(order.status) && elapsedOrderMs(order) > SLA_MS);
  const hasActive = state.runs.some((run) => run.status === "active");
  const hasReturning = state.runs.some((run) => run.status === "returning");
  const hasWaiting = state.runs.some((run) => run.status === "waiting");
  const justSuccess = state.runs.some((run) => run.status === "completed" && Date.now() - run.completedAt < 5 * 60 * 1000);
  refs.heroCourier.className = "courier-character";
  if (hasLate) refs.heroCourier.classList.add("courier-late");
  else if (hasActive) refs.heroCourier.classList.add("courier-running");
  else if (hasReturning) refs.heroCourier.classList.add("courier-returning");
  else if (hasWaiting) refs.heroCourier.classList.add("courier-waiting");
  else if (justSuccess) refs.heroCourier.classList.add("courier-success");
  else refs.heroCourier.classList.add("courier-idle");
}

function bindOrderButtons(root) {
  root.querySelectorAll("[data-launch-order]").forEach((button) => {
    button.addEventListener("click", () => launchOrder(button.dataset.launchOrder));
  });
  root.querySelectorAll("[data-deliver-order]").forEach((button) => {
    button.addEventListener("click", () => {
      const orderId = button.dataset.deliverOrder;
      if (!confirmFullDelivery(orderId)) return;
      deliverOrder(orderId);
    });
  });
  root.querySelectorAll("[data-partial-deliver-order]").forEach((button) => {
    button.addEventListener("click", () => {
      partialDeliveryForms.add(button.dataset.partialDeliverOrder);
      render();
    });
  });
  root.querySelectorAll("[data-partial-comment]").forEach((textarea) => {
    textarea.addEventListener("input", () => {
      partialDeliveryDrafts.set(textarea.dataset.partialComment, textarea.value);
    });
  });
  root.querySelectorAll("[data-confirm-partial-delivery]").forEach((button) => {
    button.addEventListener("click", () => {
      const orderId = button.dataset.confirmPartialDelivery;
      const comment = root.querySelector(`[data-partial-comment="${orderId}"]`)?.value ?? partialDeliveryDrafts.get(orderId) ?? "";
      deliverOrder(orderId, { partial: true, comment });
    });
  });
  root.querySelectorAll("[data-cancel-partial-delivery]").forEach((button) => {
    button.addEventListener("click", () => {
      const orderId = button.dataset.cancelPartialDelivery;
      partialDeliveryForms.delete(orderId);
      partialDeliveryDrafts.delete(orderId);
      render();
    });
  });
  root.querySelectorAll("[data-cancel-order]").forEach((button) => {
    button.addEventListener("click", () => cancelOrder(button.dataset.cancelOrder));
  });
}

function confirmFullDelivery(orderId) {
  if (currentRole !== "locationAdmin") return true;
  const order = getOrder(orderId);
  if (!order) return false;
  return window.confirm(`Подтвердите получение заказа #${order.number} на точку ${order.location}. Закрыть именно этот заказ как полученный полностью?`);
}

function bindPickingButtons(root) {
  root.querySelectorAll("[data-picker-name]").forEach((input) => {
    input.addEventListener("input", () => {
      pickerNameDrafts.set(input.dataset.pickerName, input.value);
    });
  });
  root.querySelectorAll("[data-finish-picking]").forEach((button) => {
    button.addEventListener("click", () => finishPicking(button.dataset.finishPicking));
  });
}

function orderSeverity(order) {
  if (order.status === "draft") return { level: "draft", color: "var(--yellow)" };
  if (order.status === "canceled") return { level: "canceled", color: "var(--muted)" };
  if (isOrderDeferred(order)) return { level: "waiting", color: "var(--blue)" };
  if (["delivered", "completed"].includes(order.status)) return { level: "ok", color: "var(--green)" };
  const elapsed = elapsedOrderMs(order);
  if (elapsed > SLA_MS) return { level: "late", color: "var(--red)" };
  if (SLA_MS - elapsed <= WARNING_MS) return { level: "warning", color: "var(--yellow)" };
  return { level: "ok", color: "var(--green)" };
}

function runSeverity(run) {
  const orders = getRunOrders(run);
  const returnInfo = returnSeverity(run);
  if (!orders.length) return returnInfo;
  const ranked = [...orders.map(orderSeverity), returnInfo].sort((a, b) => severityRank(b.level) - severityRank(a.level));
  return ranked[0];
}

function severityRank(level) {
  return { late: 4, warning: 3, ok: 2, canceled: 1 }[level] ?? 0;
}

function returnSeverity(run) {
  if (!run.returnStartedAt || run.status === "completed") return { level: "ok", color: "var(--green)", label: "Возврат в норме" };
  const elapsed = returnElapsedMs(run);
  if (elapsed > RETURN_SLA_MS) return { level: "late", color: "var(--red)", label: "Возврат просрочен" };
  if (RETURN_SLA_MS - elapsed <= RETURN_WARNING_MS) {
    return { level: "warning", color: "var(--yellow)", label: "Возврат близко к лимиту" };
  }
  return { level: "ok", color: "var(--green)", label: "Возврат в норме" };
}

function pickingSeverity(order) {
  if (order.pickingStatus === "picked" && !isPickingLate(order)) {
    return { level: "ok", color: "var(--green)", label: "Собран в норматив" };
  }
  const elapsed = pickingElapsedMs(order);
  if (elapsed > PICKING_SLA_MS) return { level: "late", color: "var(--red)", label: "Сборка просрочена" };
  if (PICKING_SLA_MS - elapsed <= PICKING_WARNING_MS) {
    return { level: "warning", color: "var(--yellow)", label: "Сборка близко к лимиту" };
  }
  return { level: "ok", color: "var(--green)", label: "Сборка в норме" };
}

function elapsedOrderMs(order) {
  if (order.status === "draft") return 0;
  const startAt = orderStartedAt(order);
  if (order.deliveredAt) return Math.max(0, order.deliveredAt - startAt);
  if (order.canceledAt) return Math.max(0, order.canceledAt - startAt);
  return Math.max(0, Date.now() - startAt);
}

function elapsedRunMs(run) {
  return runDeliveryFinishedAt(run) - runStartedAt(run);
}

function travelElapsedMs(run) {
  if (!run.sentAt) return 0;
  return runDeliveryFinishedAt(run) - run.sentAt;
}

function runAverageDeliveryMs(run) {
  const delivered = getRunOrders(run).filter((order) => order.deliveredAt && order.status !== "canceled");
  if (!delivered.length || !run.sentAt) return 0;
  return delivered.reduce((sum, order) => sum + Math.max(0, order.deliveredAt - run.sentAt), 0) / delivered.length;
}

function runAveragePickingMs(run) {
  const picked = getRunOrders(run).filter((order) => order.pickedAt && order.status !== "canceled");
  if (!picked.length) return 0;
  return picked.reduce((sum, order) => sum + pickingElapsedMs(order), 0) / picked.length;
}

function runAverageWarehouseWaitMs(run) {
  const waiting = getRunOrders(run).filter((order) => order.pickedAt && order.status !== "canceled");
  if (!waiting.length) return 0;
  return waiting.reduce((sum, order) => sum + warehouseWaitMs(order), 0) / waiting.length;
}

function averageWarehouseWaitMs(orders) {
  const waiting = orders.filter((order) => order.pickedAt && order.status !== "canceled");
  if (!waiting.length) return null;
  return waiting.reduce((sum, order) => sum + warehouseWaitMs(order), 0) / waiting.length;
}

function runReturnMs(run) {
  if (!run.returnStartedAt || !run.completedAt) return 0;
  return run.completedAt - run.returnStartedAt;
}

function returnElapsedMs(run) {
  if (!run.returnStartedAt) return 0;
  return (run.completedAt ?? Date.now()) - run.returnStartedAt;
}

function isReturnOverdue(run) {
  return Boolean(run.returnStartedAt) && returnElapsedMs(run) > RETURN_SLA_MS;
}

function runStartedAt(run) {
  const orders = getRunOrders(run);
  if (!orders.length) return run.createdAt;
  return Math.min(...orders.map(orderStartedAt));
}

function runDeliveryFinishedAt(run) {
  const orders = getRunOrders(run);
  const activeOrders = orders.filter((order) => order.status !== "canceled");
  const deliveredOrdersInRun = activeOrders.filter((order) => order.deliveredAt);
  if (activeOrders.length && deliveredOrdersInRun.length === activeOrders.length) {
    return Math.max(...deliveredOrdersInRun.map((order) => order.deliveredAt));
  }
  if (!activeOrders.length && (run.allDeliveredAt || run.completedAt || run.canceledAt)) {
    return run.allDeliveredAt ?? run.completedAt ?? run.canceledAt;
  }
  return Date.now();
}

function deliveryMs(order) {
  return Math.max(0, (order.deliveredAt ?? Date.now()) - orderStartedAt(order));
}

function pickingElapsedMs(order) {
  return (order.pickedAt ?? Date.now()) - pickingStartedAt(order);
}

function warehouseWaitMs(order) {
  if (!order.pickedAt) return 0;
  return (order.shippedAt ?? Date.now()) - order.pickedAt;
}

function warehouseWaitLabel(order) {
  if (!order.pickedAt) return "не собран";
  return formatDuration(warehouseWaitMs(order));
}

function isPickingLate(order) {
  return order.pickingStatus !== "picked" || Boolean(order.pickedAt)
    ? pickingElapsedMs(order) > PICKING_SLA_MS
    : false;
}

function formatDuration(ms) {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatMinutes(ms) {
  return `${Math.round(Math.max(0, ms) / 60000)} мин`;
}

function metricColor(ms, limitMs) {
  return ms <= limitMs ? "var(--green)" : "var(--red)";
}

function formatSlaLeft(order) {
  if (order.status === "draft") return "после кнопки Выбить";
  if (isOrderDeferred(order)) return `старт ${formatDateTime(order.scheduledStartAt)}`;
  if (["delivered", "completed"].includes(order.status)) return deliveryMs(order) <= SLA_MS ? "успел" : "просрочен";
  if (order.status === "canceled") return "отменен";
  const left = SLA_MS - elapsedOrderMs(order);
  return left >= 0 ? formatDuration(left) : `-${formatDuration(Math.abs(left))}`;
}

function orderTimerLabel(order) {
  if (order.status === "draft") return "Проверьте заказ";
  return isOrderDeferred(order) ? `Старт ${formatDateTime(order.scheduledStartAt)}` : formatDuration(elapsedOrderMs(order));
}

function returnSlaLeft(run) {
  if (!run.returnStartedAt) return "Таймер не начат";
  const left = RETURN_SLA_MS - returnElapsedMs(run);
  return left >= 0 ? `Осталось ${formatDuration(left)}` : `Превышено на ${formatDuration(Math.abs(left))}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDateTime(timestamp) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(timestamp));
}

function deferredStartLabel(order) {
  if (!order.scheduledStartAt) return "сразу";
  return isOrderDeferred(order) ? formatDateTime(order.scheduledStartAt) : `запущен ${formatTime(order.scheduledStartAt)}`;
}

function nextDayAtTime(timeValue, now = Date.now()) {
  const [hours = "8", minutes = "0"] = String(timeValue || "08:00").split(":");
  const value = new Date(now);
  value.setDate(value.getDate() + 1);
  value.setHours(Number.parseInt(hours, 10) || 8, Number.parseInt(minutes, 10) || 0, 0, 0);
  return value.getTime();
}

function formatTime(timestamp) {
  return new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

function formatDateShort(timestamp) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(timestamp));
}

function formatDateLong(timestamp) {
  const value = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  }).format(new Date(timestamp));
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function dailyShiftMessage(timestamp) {
  const key = dateKey(timestamp);
  const index = [...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % SHIFT_MESSAGES.length;
  return SHIFT_MESSAGES[index];
}

function selectionHintText(selectedCount, courierId, courierReady, singlePickerReady = true, courierNameReady = true) {
  if (!selectedCount) return "Выберите заказы";
  if (!singlePickerReady) return `Выбрано: ${selectedCount}. Разные сборщики`;
  if (!courierId) return `Выбрано: ${selectedCount}`;
  if (!courierNameReady) return `Выбрано: ${selectedCount}. Укажите фамилию курьера`;
  if (!courierReady) return `Выбрано: ${selectedCount}. Курьер занят`;
  return `Выбрано: ${selectedCount}`;
}

function isEditingField() {
  const active = document.activeElement;
  return Boolean(active?.matches?.("input, textarea, select"));
}

function getOrder(id) {
  return state.orders.find((order) => order.id === id);
}

function getRun(id) {
  return state.runs.find((run) => run.id === id);
}

function getCourier(id) {
  return state.couriers.find((courier) => courier.id === id);
}

function dailyCourierName(courierId, timestamp = Date.now()) {
  return state.dailyCourierNames?.[dateKey(timestamp)]?.[courierId]?.trim() ?? "";
}

function selectedCourierName(courierId) {
  if (!courierId) return "";
  if (refs.courierSelect.value === courierId) return refs.courierNameInput.value.trim();
  return dailyCourierName(courierId);
}

function courierDisplay(courierId, timestamp = Date.now()) {
  const courier = getCourier(courierId);
  if (!courier) return "не назначен";
  const name = dailyCourierName(courierId, timestamp);
  return name ? `${courier.label} · ${escapeHtml(name)}` : courier.label;
}

function setDailyCourierName(courierId, value, options = {}) {
  if (!courierId) return;
  const { persistState = true } = options;
  const key = dateKey(Date.now());
  state.dailyCourierNames = state.dailyCourierNames ?? {};
  state.dailyCourierNames[key] = state.dailyCourierNames[key] ?? {};
  const name = value.trim();
  if (name) state.dailyCourierNames[key][courierId] = name;
  else delete state.dailyCourierNames[key][courierId];
  refs.courierSelect.dataset.signature = "";
  if (persistState) persist(true);
}

function getRunOrders(run) {
  return run.orderIds.map(getOrder).filter(Boolean);
}

function isActiveRun(run) {
  return ["preparing", "waiting", "active", "delivered", "returning"].includes(run.status);
}

function isRunSentToCourier(run) {
  return Boolean(run.sentAt) && ["active", "delivered", "returning"].includes(run.status);
}

function activeRunsForCurrentRole(runs = visibleRuns()) {
  const activeRuns = runs.filter(isActiveRun);
  if (currentRole === "courier") return activeRuns.filter(isRunSentToCourier);
  return activeRuns;
}

function isCourierFree(courierId) {
  return !state.runs.some((run) => run.courierId === courierId && isActiveRun(run));
}

function busyCourierCount(runs = state.runs) {
  return new Set(
    runs
      .filter((run) => ["active", "returning"].includes(run.status))
      .map((run) => run.courierId),
  ).size;
}

function deliveredOrders(orders = state.orders) {
  return orders.filter((order) => order.deliveredAt && order.status !== "canceled");
}

function fulfillmentLabel(order) {
  if (order.fulfillmentIssue) return "не в полном объеме";
  if (order.deliveredAt) return "полностью";
  return "ожидает";
}

function displayOrderStatus(order) {
  if (order.status === "draft") return "Черновик";
  if (isOrderDeferred(order)) return "Отложен";
  if (order.status === "created" && !order.runId && isOrderReadyForRun(order)) return "Готов к рейсу";
  if (order.status === "created" && !order.runId) return "Собирается";
  return ORDER_STATUSES[order.status];
}

function isOrderReadyForRun(order) {
  return isOrderAvailableForWork(order) && order.pickingStatus === "picked";
}

function isOrderDeferred(order) {
  return order.status !== "draft" && Boolean(order.scheduledStartAt) && Date.now() < order.scheduledStartAt;
}

function isOrderAvailableForWork(order) {
  return !isOrderDeferred(order);
}

function canCurrentRoleSeeNewOrder(order) {
  if (order.status === "draft") return ["operator", "leader"].includes(currentRole);
  if (!isOrderDeferred(order)) return true;
  return ["operator", "leader"].includes(currentRole);
}

function hasSinglePicker(orders) {
  const pickers = new Set(orders.map((order) => (order.pickerName || "без сборщика").trim()));
  return pickers.size <= 1;
}

function isOrderInCurrentDay(order) {
  if (!["completed", "canceled"].includes(order.status)) return true;
  return latestOrderActivityAt(order) >= dayStart();
}

function isRunInCurrentDay(run) {
  const orders = getRunOrders(run);
  if (isActiveRun(run)) return true;
  return orders.some(isOrderInCurrentDay) || latestTimestamp([run.completedAt, run.canceledAt, run.returnCommentAt]) >= dayStart();
}

function orderFormationStats(orders) {
  const activeOrders = orders.filter(isCountableOrder);
  return {
    total: activeOrders.length,
    inRuns: activeOrders.filter((order) => Boolean(order.runId)).length,
  };
}

function invoiceFormationStats(orders) {
  const activeOrders = orders.filter(isCountableOrder);
  return {
    total: activeOrders.reduce((sum, order) => sum + invoiceCount(order), 0),
    inRuns: activeOrders.filter((order) => Boolean(order.runId)).reduce((sum, order) => sum + invoiceCount(order), 0),
  };
}

function pickingFormationStats(orders) {
  const activeOrders = orders.filter(isCountableOrder);
  return {
    total: activeOrders.length,
    picked: activeOrders.filter(isOrderReadyForRun).length,
  };
}

function packageFormationStats(orders) {
  const activeOrders = orders.filter(isCountableOrder);
  const packedOrders = activeOrders.filter((order) => order.pickingStatus === "picked");
  return {
    total: packedOrders.reduce((sum, order) => sum + packageTotal(packageCounts(order)), 0),
    inRuns: packedOrders.filter((order) => Boolean(order.runId)).reduce((sum, order) => sum + packageTotal(packageCounts(order)), 0),
  };
}

function isCountableOrder(order) {
  return !["draft", "canceled"].includes(order.status);
}

function invoiceCount(order) {
  return normalizeInvoiceCount(order.invoiceCount);
}

function orderNumberLabel(order) {
  return Number.isFinite(Number(order.number)) ? `#${order.number}` : "Черновик";
}

function normalizeInvoiceCount(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function emptyPackageCounts() {
  return { crates: 0, bottles19: 0, coneBoxes: 0 };
}

function packageCounts(order) {
  return {
    ...emptyPackageCounts(),
    ...(order.packageCounts ?? {}),
  };
}

function packageCountsFromInputs(orderId) {
  const counts = emptyPackageCounts();
  document.querySelectorAll(`[data-package-input="${orderId}"]`).forEach((input) => {
    counts[input.dataset.packageType] = normalizePackageCount(input.value);
  });
  return counts;
}

function pickerNameFromInput(orderId) {
  return document.querySelector(`[data-picker-name="${orderId}"]`)?.value.trim() ?? pickerNameDrafts.get(orderId)?.trim() ?? "";
}

function pickerSummary(orders) {
  const names = [...new Set(orders.map((order) => order.pickerName?.trim()).filter(Boolean))];
  if (!names.length) return "не указан";
  return names.map(escapeHtml).join(", ");
}

function normalizePackageCount(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function packageTotal(counts) {
  return normalizePackageCount(counts.crates) + normalizePackageCount(counts.bottles19) + normalizePackageCount(counts.coneBoxes);
}

function packageSummary(counts) {
  const normalized = { ...emptyPackageCounts(), ...counts };
  const parts = [
    normalized.crates ? `ящики ${normalized.crates}` : "",
    normalized.bottles19 ? `бутыль 19 л ${normalized.bottles19}` : "",
    normalized.coneBoxes ? `рожки ${normalized.coneBoxes}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" / ") : "0 мест";
}

function runPackageTotals(run) {
  return getRunOrders(run).reduce((totals, order) => {
    const counts = packageCounts(order);
    totals.crates += normalizePackageCount(counts.crates);
    totals.bottles19 += normalizePackageCount(counts.bottles19);
    totals.coneBoxes += normalizePackageCount(counts.coneBoxes);
    return totals;
  }, emptyPackageCounts());
}

function pickingLabel(order) {
  if (order.status === "draft") return "не запущен";
  if (order.pickingStatus === "picked") return `собран ${pickingDurationLabel(order)}`;
  return "собирается";
}

function pickingTimerLabel(order) {
  if (order.status === "draft") return "00:00:00";
  if (order.pickingStatus === "picked") return pickingDurationLabel(order);
  return formatDuration(Date.now() - pickingStartedAt(order));
}

function pickingDurationLabel(order) {
  if (!order.pickedAt) return "00:00:00";
  return formatDuration(order.pickedAt - pickingStartedAt(order));
}

function pickingStartedAt(order) {
  return order.pickingStartedAt ?? orderStartedAt(order);
}

function orderStartedAt(order) {
  return order.scheduledStartAt ?? order.createdAt;
}

function hasBonus(orderId) {
  return state.bonuses.some((bonus) => bonus.orderId === orderId);
}

function awardBonuses(base) {
  base.orders.forEach((order) => {
    if (!order.deliveredAt || !order.courierId || hasBonusIn(base, order.id)) return;
    if (order.fulfillmentIssue) return;
    if (deliveryMs(order) <= SLA_MS) {
      base.bonuses.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        courierId: order.courierId,
        amount: 1,
        reason: "Доставка быстрее 1:30",
        createdAt: order.deliveredAt,
      });
    }
  });
}

function hasBonusIn(base, orderId) {
  return base.bonuses.some((bonus) => bonus.orderId === orderId);
}

function pushOrderHistory(base, order, status, at, comment = null, actor = null) {
  base.orderStatusHistory.push({
    id: crypto.randomUUID(),
    orderId: order.id,
    number: order.number,
    status,
    at,
    actor: actor ?? ROLE_LABELS[currentRole] ?? "Система",
    comment,
  });
}

function pushRunHistory(base, run, status, at, comment = null, actor = null) {
  base.runStatusHistory.push({
    id: crypto.randomUUID(),
    runId: run.id,
    number: run.number,
    status,
    at,
    actor: actor ?? ROLE_LABELS[currentRole] ?? "Система",
    comment,
  });
}

function closeForgottenReturnsAtShiftEnd(now = Date.now(), broadcast = false) {
  const comment = "Автозакрытие в 20:00: управляющий не отметил возврат курьера.";
  let changed = false;

  state.runs
    .filter((run) => ["returning", "delivered"].includes(run.status))
    .forEach((run) => {
      const returnStartedAt = run.returnStartedAt ?? run.allDeliveredAt;
      if (!returnStartedAt) return;
      const closeAt = shiftCloseAtForActivity(returnStartedAt);
      if (now < closeAt) return;
      run.status = "completed";
      run.completedAt = closeAt;
      run.returnComment = run.returnComment || comment;
      run.returnCommentAt = run.returnCommentAt || closeAt;
      getRunOrders(run).forEach((order) => {
        if (order.status === "delivered") {
          order.status = "completed";
          order.completedAt = closeAt;
          pushOrderHistory(state, order, ORDER_STATUSES.completed, closeAt, comment, "Система");
        }
      });
      returnCommentForms.delete(run.id);
      returnCommentDrafts.delete(run.id);
      pushRunHistory(state, run, RUN_STATUSES.completed, closeAt, run.returnComment, "Система");
      changed = true;
    });

  if (changed) {
    persist(broadcast);
  }
  return changed;
}

function shiftCloseAt(now = Date.now()) {
  const value = new Date(now);
  value.setHours(SHIFT_CLOSE_HOUR, 0, 0, 0);
  return value.getTime();
}

function shiftCloseAtForActivity(timestamp) {
  const closeAt = shiftCloseAt(timestamp);
  return timestamp <= closeAt ? closeAt : closeAt + 24 * 60 * 60 * 1000;
}

function persist(broadcast = false) {
  state = pruneState(state);
  cleanupTransientState();
  state.updatedAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
  if (broadcast) channel?.postMessage({ type: "state", state });
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return pruneState(JSON.parse(raw));
  } catch (error) {
    console.warn("Cannot read local state", error);
  }
  return pruneState(createDemoState());
}

function pruneState(base, now = Date.now()) {
  const cutoff = weekCutoff(now);
  const orders = (base.orders ?? []).filter((order) => latestOrderActivityAt(order) >= cutoff);
  const orderMap = new Map(orders.map((order) => [order.id, order]));
  const orderIds = new Set(orderMap.keys());

  const runs = (base.runs ?? [])
    .map((run) => {
      const runOrderIds = (run.orderIds ?? []).filter((orderId) => orderIds.has(orderId));
      return {
        ...run,
        orderIds: runOrderIds,
        route: runOrderIds.map((orderId) => orderMap.get(orderId)?.location).filter(Boolean),
      };
    })
    .filter((run) => run.orderIds.length > 0);
  const runIds = new Set(runs.map((run) => run.id));
  const orderStatusHistory = base.orderStatusHistory ?? [];
  const runStatusHistory = base.runStatusHistory ?? [];
  normalizeDailyOrderNumbers(orders, orderStatusHistory);
  normalizeDailyRunNumbers(runs, runStatusHistory);

  return {
    ...base,
    rolePasswords: { ...DEFAULT_ROLE_PASSWORDS, ...(base.rolePasswords ?? {}), leader: DEFAULT_ROLE_PASSWORDS.leader },
    orders,
    runs,
    dailyCourierNames: pruneDailyCourierNames(base.dailyCourierNames ?? {}, cutoff),
    bonuses: (base.bonuses ?? []).filter((bonus) => orderIds.has(bonus.orderId) && isInWeek(bonus.createdAt, cutoff)),
    orderStatusHistory: orderStatusHistory.filter((item) => orderIds.has(item.orderId) && isInWeek(item.at, cutoff)),
    runStatusHistory: runStatusHistory.filter((item) => runIds.has(item.runId) && isInWeek(item.at, cutoff)),
    updatedAt: base.updatedAt ?? now,
  };
}

function pruneDailyCourierNames(namesByDay, cutoff) {
  return Object.fromEntries(
    Object.entries(namesByDay).filter(([key]) => {
      const timestamp = new Date(`${key}T23:59:59`).getTime();
      return Number.isFinite(timestamp) && timestamp >= cutoff;
    }),
  );
}

function nextOrderNumberForDay(base, timestamp) {
  const dayKey = dateKey(timestamp);
  const sameDayNumbers = (base.orders ?? [])
    .filter((order) => order.status !== "draft" && dateKey(orderNumberedAt(order)) === dayKey)
    .map((order) => Number(order.number))
    .filter(Number.isFinite);
  return sameDayNumbers.length ? Math.max(...sameDayNumbers) + 1 : 1;
}

function nextRunNumberForDay(base, timestamp) {
  const dayKey = dateKey(timestamp);
  const sameDayNumbers = (base.runs ?? [])
    .filter((run) => dateKey(run.createdAt) === dayKey)
    .map((run) => Number(run.number))
    .filter(Number.isFinite);
  return sameDayNumbers.length ? Math.max(...sameDayNumbers) + 1 : 1;
}

function normalizeDailyOrderNumbers(orders, orderStatusHistory = []) {
  const historyByOrder = new Map();
  orderStatusHistory.forEach((item) => {
    if (!historyByOrder.has(item.orderId)) historyByOrder.set(item.orderId, []);
    historyByOrder.get(item.orderId).push(item);
  });

  const ordersByDay = new Map();
  orders.filter((order) => order.status !== "draft").forEach((order) => {
    const dayKey = dateKey(orderNumberedAt(order));
    if (!ordersByDay.has(dayKey)) ordersByDay.set(dayKey, []);
    ordersByDay.get(dayKey).push(order);
  });

  ordersByDay.forEach((dayOrders) => {
    dayOrders
      .sort((a, b) => orderNumberedAt(a) - orderNumberedAt(b))
      .forEach((order, index) => {
        order.number = index + 1;
        (historyByOrder.get(order.id) ?? []).forEach((item) => {
          item.number = order.number;
        });
      });
  });
}

function orderNumberedAt(order) {
  return order.scheduledStartAt ?? order.createdAt;
}

function normalizeDailyRunNumbers(runs, runStatusHistory = []) {
  const historyByRun = new Map();
  runStatusHistory.forEach((item) => {
    if (!historyByRun.has(item.runId)) historyByRun.set(item.runId, []);
    historyByRun.get(item.runId).push(item);
  });

  const runsByDay = new Map();
  runs.forEach((run) => {
    const dayKey = dateKey(run.createdAt);
    if (!runsByDay.has(dayKey)) runsByDay.set(dayKey, []);
    runsByDay.get(dayKey).push(run);
  });

  runsByDay.forEach((dayRuns) => {
    dayRuns
      .sort((a, b) => a.createdAt - b.createdAt)
      .forEach((run, index) => {
        run.number = index + 1;
        (historyByRun.get(run.id) ?? []).forEach((item) => {
          item.number = run.number;
        });
      });
  });
}

function dateKey(timestamp) {
  const value = new Date(timestamp);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function cleanupTransientState() {
  const orderIds = new Set(state.orders.map((order) => order.id));
  const runIds = new Set(state.runs.map((run) => run.id));
  selectedOrders = new Set([...selectedOrders].filter((orderId) => orderIds.has(orderId)));
  expandedRuns = new Set([...expandedRuns].filter((runId) => runIds.has(runId)));
  partialDeliveryForms = new Set([...partialDeliveryForms].filter((orderId) => orderIds.has(orderId)));
  partialDeliveryDrafts = new Map([...partialDeliveryDrafts].filter(([orderId]) => orderIds.has(orderId)));
  pickerNameDrafts = new Map([...pickerNameDrafts].filter(([orderId]) => orderIds.has(orderId)));
  returnCommentForms = new Set([...returnCommentForms].filter((runId) => runIds.has(runId)));
  returnCommentDrafts = new Map([...returnCommentDrafts].filter(([runId]) => runIds.has(runId)));
}

function weekCutoff(now = Date.now()) {
  return now - WEEK_MS;
}

function dayStart(now = Date.now()) {
  const value = new Date(now);
  value.setHours(0, 0, 0, 0);
  return value.getTime();
}

function isInWeek(timestamp, cutoff = weekCutoff()) {
  return Number.isFinite(timestamp) && timestamp >= cutoff;
}

function latestOrderActivityAt(order) {
  return latestTimestamp([
    order.createdAt,
    order.scheduledStartAt,
    order.pickingStartedAt,
    order.pickedAt,
    order.shippedAt,
    order.deliveredAt,
    order.completedAt,
    order.canceledAt,
    order.fulfillmentIssueAt,
  ]);
}

function latestRunActivityAt(run) {
  return latestTimestamp([
    run.createdAt,
    run.sentAt,
    run.allDeliveredAt,
    run.returnStartedAt,
    run.returnCommentAt,
    run.completedAt,
    run.canceledAt,
    ...getRunOrders(run).map(latestOrderActivityAt),
  ]);
}

function latestTimestamp(values) {
  const timestamps = values.filter(Number.isFinite);
  return timestamps.length ? Math.max(...timestamps) : 0;
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}
