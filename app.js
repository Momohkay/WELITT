/**
 * TaskPulse - Modern Todo & Productivity Dashboard Engine
 * HTML5, Vanilla CSS, JS with WebStorage (localStorage)
 */

(function () {
  'use strict';

  // Storage Keys
  const STORAGE_KEY_TASKS = 'taskpulse_tasks_data_v1';
  const STORAGE_KEY_SETTINGS = 'taskpulse_settings_v1';

  // Sample initial data for standard first boot
  const SAMPLE_TASKS = [
    {
      id: 'task-101',
      title: 'Finalize Q3 Product Design Sprint & Wireframes',
      description: 'Review responsive components, check high-fidelity mocks with team lead, and finalize prototype link.',
      category: 'Work',
      priority: 'high',
      status: 'in-progress',
      dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16), // Tomorrow
      subtasks: [
        { id: 'sub-1', text: 'Audit responsive layout grids', completed: true },
        { id: 'sub-2', text: 'Verify accessible color contrast', completed: true },
        { id: 'sub-3', text: 'Export SVG assets for dev team', completed: false }
      ],
      tags: ['design', 'sprint', 'ui'],
      createdAt: new Date(Date.now() - 172800000).toISOString()
    },
    {
      id: 'task-102',
      title: 'Perform Weekly Code Quality & Security Audit',
      description: 'Run automated vulnerability scanner, inspect webstorage handlers, and verify no console leaks.',
      category: 'Work',
      priority: 'medium',
      status: 'todo',
      dueDate: new Date(Date.now() + 172800000).toISOString().slice(0, 16),
      subtasks: [
        { id: 'sub-4', text: 'Check dependencies for updates', completed: false },
        { id: 'sub-5', text: 'Review WebStorage sanitization', completed: false }
      ],
      tags: ['security', 'code-review'],
      createdAt: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: 'task-103',
      title: 'Morning 5K Run & Core Strength Routine',
      description: 'Target pace: under 5:15 min/km. Hydrate and stretch afterwards.',
      category: 'Fitness',
      priority: 'medium',
      status: 'completed',
      dueDate: new Date().toISOString().slice(0, 16),
      subtasks: [],
      tags: ['health', 'morning'],
      createdAt: new Date(Date.now() - 43200000).toISOString(),
      completedAt: new Date().toISOString()
    },
    {
      id: 'task-104',
      title: 'Read 2 Chapters of Clean Architecture',
      description: 'Take markdown notes on domain entities, use cases, and adapter layers.',
      category: 'Education',
      priority: 'low',
      status: 'in-review',
      dueDate: new Date(Date.now() + 259200000).toISOString().slice(0, 16),
      subtasks: [
        { id: 'sub-6', text: 'Chapter 14: Component Coupling', completed: true }
      ],
      tags: ['learning', 'books'],
      createdAt: new Date(Date.now() - 259200000).toISOString()
    },
    {
      id: 'task-105',
      title: 'Review Monthly Budget & Savings Goal',
      description: 'Export expense CSV from banking portal and re-balance investment allocation.',
      category: 'Finance',
      priority: 'high',
      status: 'todo',
      dueDate: new Date(Date.now() - 36000000).toISOString().slice(0, 16), // Overdue
      subtasks: [],
      tags: ['finance', 'budget'],
      createdAt: new Date(Date.now() - 345600000).toISOString()
    }
  ];

  // App State
  let tasks = [];
  let currentView = 'dashboard';
  let activeCategoryFilter = 'all';
  let activePriorityFilter = 'all';
  let activeStatusFilter = 'all';
  let activeSortBy = 'dueDate';
  let searchQuery = '';
  let calendarCurrentDate = new Date();
  let subtaskInputsDraft = [];
  let soundEnabled = true;

  // Web Audio Context for Chimes & Sound Feedback
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
  }

  function playSound(type) {
    if (!soundEnabled) return;
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (type === 'complete') {
        // Double chime melody
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'add') {
        // High soft pop
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (type === 'delete') {
        // Low soft thud
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.15);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch (e) {
      console.warn('Audio playback error:', e);
    }
  }

  // --- INITIALIZATION ---
  function init() {
    loadSettings();
    loadTasks();
    setupEventListeners();
    updateDateDisplay();
    renderCategoryNav();
    renderAllViews();
  }

  // --- LOCALSTORAGE PERSISTENCE ---
  function loadTasks() {
    const data = localStorage.getItem(STORAGE_KEY_TASKS);
    if (data) {
      try {
        tasks = JSON.parse(data);
      } catch (e) {
        console.error('Failed to parse tasks from localStorage', e);
        tasks = [...SAMPLE_TASKS];
      }
    } else {
      tasks = [...SAMPLE_TASKS];
      saveTasks();
    }
  }

  function saveTasks() {
    localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(tasks));
    renderAllViews();
  }

  function loadSettings() {
    const settingsStr = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (settingsStr) {
      try {
        const s = JSON.parse(settingsStr);
        if (s.theme === 'light') {
          document.body.classList.replace('dark-theme', 'light-theme');
          document.getElementById('themeLabelText').textContent = 'Light Mode';
        }
        if (typeof s.soundEnabled === 'boolean') {
          soundEnabled = s.soundEnabled;
          updateSoundToggleUI();
        }
      } catch (e) {
        console.warn('Error loading settings', e);
      }
    }
  }

  function saveSettings() {
    const isLight = document.body.classList.contains('light-theme');
    const s = {
      theme: isLight ? 'light' : 'dark',
      soundEnabled: soundEnabled
    };
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(s));
  }

  // --- DATE & TIME GREETING ---
  function updateDateDisplay() {
    const now = new Date();
    const hrs = now.getHours();
    let greeting = 'Good Morning';
    if (hrs >= 12 && hrs < 17) greeting = 'Good Afternoon';
    else if (hrs >= 17) greeting = 'Good Evening';

    const greetingHeading = document.getElementById('greetingHeading');
    if (greetingHeading) greetingHeading.textContent = `${greeting}, Workspace Pro 👋`;

    const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
    const dateStr = now.toLocaleDateString('en-US', options);
    const dateSubtext = document.getElementById('currentDateSubtext');
    if (dateSubtext) dateSubtext.textContent = dateStr;
  }

  // --- RENDER ROUTER & VIEWS ---
  function renderAllViews() {
    updateNavBadges();
    if (currentView === 'dashboard') renderDashboard();
    else if (currentView === 'tasks') renderTaskList();
    else if (currentView === 'kanban') renderKanbanBoard();
    else if (currentView === 'calendar') renderCalendarView();
  }

  function switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.nav-item').forEach(btn => {
      if (btn.dataset.view === viewName) btn.classList.add('active');
      else btn.classList.remove('active');
    });

    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    const activePanel = document.getElementById(`${viewName}View`);
    if (activePanel) activePanel.classList.add('active');

    renderAllViews();
  }

  // --- NAVIGATION BADGES & CATEGORY NAV ---
  function updateNavBadges() {
    const totalBadge = document.getElementById('totalTasksNavBadge');
    if (totalBadge) totalBadge.textContent = tasks.length;
  }

  function getUniqueCategories() {
    const cats = new Set(['Work', 'Personal', 'Fitness', 'Education', 'Finance']);
    tasks.forEach(t => {
      if (t.category) cats.add(t.category);
    });
    return Array.from(cats);
  }

  function renderCategoryNav() {
    const categoryNavList = document.getElementById('categoryNavList');
    const categoryFilterSelect = document.getElementById('categoryFilterSelect');
    if (!categoryNavList) return;

    const categories = getUniqueCategories();
    const colors = {
      'Work': '#3b82f6',
      'Personal': '#10b981',
      'Fitness': '#f59e0b',
      'Education': '#8b5cf6',
      'Finance': '#ec4899'
    };

    let html = `<div class="category-nav-item ${activeCategoryFilter === 'all' ? 'active' : ''}" data-cat="all">
      <span class="category-dot" style="background-color: #6366f1;"></span>
      <span>All Tasks</span>
    </div>`;

    categories.forEach(cat => {
      const color = colors[cat] || '#64748b';
      html += `
        <div class="category-nav-item ${activeCategoryFilter === cat ? 'active' : ''}" data-cat="${cat}">
          <span class="category-dot" style="background-color: ${color};"></span>
          <span>${cat}</span>
        </div>
      `;
    });

    categoryNavList.innerHTML = html;

    // Populate dropdown in task list filter
    if (categoryFilterSelect) {
      let selectHtml = `<option value="all">All Categories</option>`;
      categories.forEach(cat => {
        selectHtml += `<option value="${cat}" ${activeCategoryFilter === cat ? 'selected' : ''}>${cat}</option>`;
      });
      categoryFilterSelect.innerHTML = selectHtml;
    }
  }


  // --- DASHBOARD VIEW CALCULATIONS & CHARTS ---
  function renderDashboard() {
    const totalCount = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed');
    const completedCount = completedTasks.length;
    const activeCount = totalCount - completedCount;
    const ratePercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    // Calculate Due Today & Overdue
    const todayStr = new Date().toISOString().slice(0, 10);
    const dueTodayCount = tasks.filter(t => t.status !== 'completed' && t.dueDate && t.dueDate.slice(0, 10) === todayStr).length;
    const overdueCount = tasks.filter(t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < new Date()).length;
    const highPriorityPending = tasks.filter(t => t.status !== 'completed' && t.priority === 'high').length;

    // Metric Text Elements
    document.getElementById('dashTotalCount').textContent = totalCount;
    document.getElementById('dashActiveSubtext').textContent = `${activeCount} Active, ${completedCount} Completed`;
    document.getElementById('dashRatePercent').textContent = `${ratePercent}%`;
    document.getElementById('dashProgressBar').style.width = `${ratePercent}%`;
    document.getElementById('dashDueTodayCount').textContent = dueTodayCount;
    document.getElementById('dashOverdueSubtext').textContent = `${overdueCount} Overdue Tasks`;
    document.getElementById('dashHighPriorityCount').textContent = highPriorityPending;
    document.getElementById('dashHighPendingSubtext').textContent = `${highPriorityPending} Pending High Priority`;

    // Calculate Streak
    const streak = calculateStreak();
    document.getElementById('streakCountText').textContent = `${streak} Day${streak === 1 ? '' : 's'} Streak`;

    // SVG Ring Chart Update
    const ringCircle = document.getElementById('ringSvgCircle');
    const ringText = document.getElementById('ringPercentageText');
    if (ringCircle && ringText) {
      const radius = 50;
      const circumference = 2 * Math.PI * radius; // ~314.15
      const offset = circumference - (ratePercent / 100) * circumference;
      ringCircle.style.strokeDashoffset = offset;
      ringText.textContent = `${ratePercent}%`;
    }

    // Legend Counts
    const inProgressCount = tasks.filter(t => t.status === 'in-progress' || t.status === 'in-review').length;
    const todoCount = tasks.filter(t => t.status === 'todo').length;
    document.getElementById('legendCompletedVal').textContent = completedCount;
    document.getElementById('legendInProgressVal').textContent = inProgressCount;
    document.getElementById('legendTodoVal').textContent = todoCount;

    // Category Bar Chart Render
    renderCategoryBarChart();

    // Urgent Tasks List Widget Render
    renderUrgentTasksWidget();
  }

  function calculateStreak() {
    const completedDates = tasks
      .filter(t => t.status === 'completed' && t.completedAt)
      .map(t => t.completedAt.slice(0, 10));

    if (completedDates.length === 0) return 0;

    const uniqueDates = Array.from(new Set(completedDates)).sort().reverse();
    let streak = 0;
    const today = new Date().toISOString().slice(0, 10);
    let checkDate = new Date();

    for (let i = 0; i < 30; i++) {
      const dStr = checkDate.toISOString().slice(0, 10);
      if (uniqueDates.includes(dStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (i === 0 && dStr === today) {
        // If today not yet completed, check yesterday
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  function renderCategoryBarChart() {
    const container = document.getElementById('categoryBarChartContainer');
    if (!container) return;

    const categories = getUniqueCategories();
    const total = tasks.length || 1;

    const colors = {
      'Work': '#3b82f6',
      'Personal': '#10b981',
      'Fitness': '#f59e0b',
      'Education': '#8b5cf6',
      'Finance': '#ec4899'
    };

    let html = '';
    categories.forEach(cat => {
      const catTasks = tasks.filter(t => t.category === cat);
      const count = catTasks.length;
      const pct = Math.round((count / total) * 100);
      const color = colors[cat] || '#6366f1';

      html += `
        <div class="cat-bar-item">
          <div class="cat-bar-meta">
            <span>${cat}</span>
            <span>${count} tasks (${pct}%)</span>
          </div>
          <div class="cat-bar-track">
            <div class="cat-bar-fill" style="width: ${pct}%; background-color: ${color};"></div>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  function renderUrgentTasksWidget() {
    const container = document.getElementById('urgentTasksListContainer');
    if (!container) return;

    const urgentTasks = tasks
      .filter(t => t.status !== 'completed')
      .sort((a, b) => {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      })
      .slice(0, 4);

    if (urgentTasks.length === 0) {
      container.innerHTML = `<div class="subtext">All clear! No urgent tasks pending. 🎉</div>`;
      return;
    }

    let html = '';
    urgentTasks.forEach(task => {
      const dueStr = task.dueDate ? formatDueDate(task.dueDate) : 'No due date';
      const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();

      html += `
        <div class="urgent-item-row">
          <div class="urgent-item-title">${escapeHtml(task.title)}</div>
          <span class="urgent-item-due ${isOverdue ? 'overdue' : ''}">${dueStr}</span>
        </div>
      `;
    });

    container.innerHTML = html;
  }


  // --- TASK LIST VIEW & FILTERING ---
  function getFilteredTasks() {
    return tasks.filter(task => {
      // Search
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const inTitle = task.title.toLowerCase().includes(q);
        const inDesc = task.description ? task.description.toLowerCase().includes(q) : false;
        const inTag = task.tags ? task.tags.some(tg => tg.toLowerCase().includes(q)) : false;
        if (!inTitle && !inDesc && !inTag) return false;
      }

      // Category
      if (activeCategoryFilter !== 'all' && task.category !== activeCategoryFilter) {
        return false;
      }

      // Priority
      if (activePriorityFilter !== 'all' && task.priority !== activePriorityFilter) {
        return false;
      }

      // Status
      if (activeStatusFilter === 'pending' && task.status === 'completed') return false;
      if (activeStatusFilter === 'completed' && task.status !== 'completed') return false;
      if (activeStatusFilter === 'overdue') {
        const isOverdue = task.status !== 'completed' && task.dueDate && new Date(task.dueDate) < new Date();
        if (!isOverdue) return false;
      }

      return true;
    }).sort((a, b) => {
      if (activeSortBy === 'dueDate') {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
      }
      if (activeSortBy === 'priority') {
        const pOrder = { high: 1, medium: 2, low: 3 };
        return pOrder[a.priority] - pOrder[b.priority];
      }
      if (activeSortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      if (activeSortBy === 'created') {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return 0;
    });
  }

  function renderTaskList() {
    const container = document.getElementById('taskListContainer');
    const emptyState = document.getElementById('tasksEmptyState');
    if (!container) return;

    const filtered = getFilteredTasks();

    if (filtered.length === 0) {
      container.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    } else {
      if (emptyState) emptyState.classList.add('hidden');
    }

    let html = '';
    filtered.forEach(task => {
      const isCompleted = task.status === 'completed';
      const dueText = task.dueDate ? formatDueDate(task.dueDate) : '';
      const isOverdue = !isCompleted && task.dueDate && new Date(task.dueDate) < new Date();

      const subtasksCount = task.subtasks ? task.subtasks.length : 0;
      const subtasksDoneCount = task.subtasks ? task.subtasks.filter(s => s.completed).length : 0;

      html += `
        <div class="task-card-item ${isCompleted ? 'completed-task' : ''}" data-id="${task.id}">
          <input type="checkbox" class="custom-checkbox task-check-btn" data-id="${task.id}" ${isCompleted ? 'checked' : ''}>
          
          <div class="task-item-main">
            <div class="task-title-row">
              <span class="task-item-title">${escapeHtml(task.title)}</span>
            </div>
            ${task.description ? `<div class="task-item-desc">${escapeHtml(task.description)}</div>` : ''}
            
            <div class="task-meta-row" style="margin-top: 8px;">
              <span class="badge-tag priority-badge priority-${task.priority}">${task.priority.toUpperCase()}</span>
              <span class="badge-tag category-pill">${escapeHtml(task.category || 'General')}</span>
              ${dueText ? `<span class="due-badge ${isOverdue ? 'overdue' : ''}">🕒 ${dueText}</span>` : ''}
              ${subtasksCount > 0 ? `<span class="subtask-progress-badge">✓ ${subtasksDoneCount}/${subtasksCount} subtasks</span>` : ''}
            </div>
          </div>

          <div class="task-actions-group">
            <button class="icon-btn edit-task-btn" data-id="${task.id}" title="Edit Task">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
              </svg>
            </button>
            <button class="icon-btn delete-task-btn" data-id="${task.id}" title="Delete Task">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      `;
    });

    container.innerHTML = html;
  }


  // --- KANBAN BOARD VIEW & DRAG AND DROP ---
  function renderKanbanBoard() {
    const statuses = ['todo', 'in-progress', 'in-review', 'completed'];

    statuses.forEach(status => {
      const zone = document.getElementById(`kanbanZone${capitalizeFirstLetter(status).replace('-', '')}`);
      const countEl = document.getElementById(`kanbanCount${capitalizeFirstLetter(status).replace('-', '')}`);
      if (!zone) return;

      const columnTasks = tasks.filter(t => {
        if (status === 'todo' && t.status === 'todo') return true;
        if (status === 'in-progress' && t.status === 'in-progress') return true;
        if (status === 'in-review' && t.status === 'in-review') return true;
        if (status === 'completed' && t.status === 'completed') return true;
        return false;
      });

      if (countEl) countEl.textContent = columnTasks.length;

      let html = '';
      columnTasks.forEach(task => {
        const dueText = task.dueDate ? formatDueDate(task.dueDate) : '';
        html += `
          <div class="kanban-card" draggable="true" data-id="${task.id}">
            <div class="kanban-card-title">${escapeHtml(task.title)}</div>
            <div class="task-meta-row">
              <span class="badge-tag priority-badge priority-${task.priority}">${task.priority}</span>
              <span class="badge-tag category-pill">${escapeHtml(task.category)}</span>
            </div>
            <div class="kanban-card-footer">
              <span class="due-badge" style="font-size:0.7rem;">${dueText}</span>
              <button class="icon-btn edit-task-btn" data-id="${task.id}" style="width:24px;height:24px;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
              </button>
            </div>
          </div>
        `;
      });

      zone.innerHTML = html;
    });

    setupKanbanDragAndDrop();
  }

  function setupKanbanDragAndDrop() {
    const cards = document.querySelectorAll('.kanban-card');
    const zones = document.querySelectorAll('.kanban-cards-dropzone');

    cards.forEach(card => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.id);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    zones.forEach(zone => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });

      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });

      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const taskId = e.dataTransfer.getData('text/plain');
        const newStatus = zone.dataset.status;

        const task = tasks.find(t => t.id === taskId);
        if (task && task.status !== newStatus) {
          task.status = newStatus;
          if (newStatus === 'completed') {
            task.completedAt = new Date().toISOString();
            playSound('complete');
            showToast('Task marked as completed! 🎉');
          } else {
            playSound('add');
          }
          saveTasks();
        }
      });
    });
  }


  // --- CALENDAR VIEW ---
  function renderCalendarView() {
    const monthYearText = document.getElementById('calendarMonthYearText');
    const grid = document.getElementById('calendarDaysGrid');
    if (!grid || !monthYearText) return;

    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    monthYearText.textContent = `${monthNames[month]} ${year}`;

    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const prevLastDate = new Date(year, month, 0).getDate();

    const todayStr = new Date().toISOString().slice(0, 10);

    let html = '';

    // Previous Month Days
    for (let i = firstDayIndex; i > 0; i--) {
      html += `<div class="cal-day-cell other-month"><span class="cal-day-num">${prevLastDate - i + 1}</span></div>`;
    }

    // Current Month Days
    for (let date = 1; date <= lastDate; date++) {
      const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
      const isToday = dateString === todayStr;

      // Filter tasks due on this date
      const dayTasks = tasks.filter(t => t.dueDate && t.dueDate.slice(0, 10) === dateString);

      html += `<div class="cal-day-cell ${isToday ? 'today-cell' : ''}">
        <span class="cal-day-num">${date}</span>
      `;

      dayTasks.forEach(task => {
        const chipClass = task.priority === 'high' ? 'high-chip' : (task.priority === 'medium' ? 'medium-chip' : 'low-chip');
        html += `<div class="cal-task-chip ${chipClass} edit-task-btn" data-id="${task.id}">${escapeHtml(task.title)}</div>`;
      });

      html += `</div>`;
    }

    // Next Month Days padding to 35 or 42 cells
    const totalCells = firstDayIndex + lastDate;
    const nextDays = (totalCells > 35 ? 42 : 35) - totalCells;

    for (let j = 1; j <= nextDays; j++) {
      html += `<div class="cal-day-cell other-month"><span class="cal-day-num">${j}</span></div>`;
    }

    grid.innerHTML = html;
  }


  // --- TASK FORM MODAL CREATION / EDITING ---
  function openTaskModal(taskId = null, defaultStatus = 'todo') {
    const modal = document.getElementById('taskModalBackdrop');
    const form = document.getElementById('taskForm');
    const titleText = document.getElementById('taskModalTitleText');
    if (!modal || !form) return;

    form.reset();
    subtaskInputsDraft = [];
    renderSubtaskInputsDraft();

    if (taskId) {
      const task = tasks.find(t => t.id === taskId);
      if (task) {
        titleText.textContent = 'Edit Task';
        document.getElementById('taskIdInput').value = task.id;
        document.getElementById('taskTitleInput').value = task.title;
        document.getElementById('taskDescInput').value = task.description || '';
        document.getElementById('taskCategorySelect').value = task.category || 'Work';
        document.getElementById('taskPrioritySelect').value = task.priority || 'medium';
        document.getElementById('taskStatusSelect').value = task.status || 'todo';
        document.getElementById('taskDueDateInput').value = task.dueDate || '';
        document.getElementById('taskTagsInput').value = task.tags ? task.tags.join(', ') : '';

        if (task.subtasks) {
          subtaskInputsDraft = [...task.subtasks];
          renderSubtaskInputsDraft();
        }
      }
    } else {
      titleText.textContent = 'Create New Task';
      document.getElementById('taskIdInput').value = '';
      document.getElementById('taskStatusSelect').value = defaultStatus;
    }

    modal.classList.remove('hidden');
  }

  function closeTaskModal() {
    const modal = document.getElementById('taskModalBackdrop');
    if (modal) modal.classList.add('hidden');
  }

  function renderSubtaskInputsDraft() {
    const list = document.getElementById('subtasksInputList');
    if (!list) return;

    let html = '';
    subtaskInputsDraft.forEach((sub, idx) => {
      html += `
        <li class="subtask-item-input-row">
          <span>${escapeHtml(sub.text)}</span>
          <button type="button" class="icon-btn remove-subtask-draft-btn" data-idx="${idx}" style="width:20px;height:20px;">×</button>
        </li>
      `;
    });
    list.innerHTML = html;
  }

  function saveTaskFromForm(e) {
    e.preventDefault();
    const id = document.getElementById('taskIdInput').value;
    const title = document.getElementById('taskTitleInput').value.trim();
    const description = document.getElementById('taskDescInput').value.trim();
    const category = document.getElementById('taskCategorySelect').value;
    const priority = document.getElementById('taskPrioritySelect').value;
    const status = document.getElementById('taskStatusSelect').value;
    const dueDate = document.getElementById('taskDueDateInput').value;
    const tagsRaw = document.getElementById('taskTagsInput').value;

    if (!title) return;

    const tags = tagsRaw ? tagsRaw.split(',').map(t => t.trim()).filter(Boolean) : [];

    if (id) {
      // Edit existing
      const task = tasks.find(t => t.id === id);
      if (task) {
        task.title = title;
        task.description = description;
        task.category = category;
        task.priority = priority;
        task.status = status;
        task.dueDate = dueDate;
        task.tags = tags;
        task.subtasks = subtaskInputsDraft;

        if (status === 'completed' && !task.completedAt) {
          task.completedAt = new Date().toISOString();
        }
      }
      showToast('Task updated successfully');
    } else {
      // Create new
      const newTask = {
        id: 'task-' + Date.now(),
        title,
        description,
        category,
        priority,
        status,
        dueDate,
        tags,
        subtasks: subtaskInputsDraft,
        createdAt: new Date().toISOString(),
        completedAt: status === 'completed' ? new Date().toISOString() : null
      };
      tasks.unshift(newTask);
      playSound('add');
      showToast('New task created ✨');
    }

    saveTasks();
    renderCategoryNav();
    closeTaskModal();
  }


  // --- EVENT LISTENERS ---
  function setupEventListeners() {
    // Nav Navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Category Nav Click
    document.getElementById('categoryNavList')?.addEventListener('click', (e) => {
      const item = e.target.closest('.category-nav-item');
      if (item) {
        activeCategoryFilter = item.dataset.cat;
        renderCategoryNav();
        switchView('tasks');
      }
    });

    // Header Create Task Button
    document.getElementById('headerCreateTaskBtn')?.addEventListener('click', () => openTaskModal());
    document.getElementById('openNewTaskBtn')?.addEventListener('click', () => openTaskModal());
    document.getElementById('emptyStateAddBtn')?.addEventListener('click', () => openTaskModal());

    // Search Input
    const searchInput = document.getElementById('globalSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        renderAllViews();
      });
    }

    // Task List Filters & Sorting
    document.getElementById('categoryFilterSelect')?.addEventListener('change', (e) => {
      activeCategoryFilter = e.target.value;
      renderCategoryNav();
      renderTaskList();
    });

    document.getElementById('priorityFilterSelect')?.addEventListener('change', (e) => {
      activePriorityFilter = e.target.value;
      renderTaskList();
    });

    document.getElementById('statusFilterSelect')?.addEventListener('change', (e) => {
      activeStatusFilter = e.target.value;
      renderTaskList();
    });

    document.getElementById('sortBySelect')?.addEventListener('change', (e) => {
      activeSortBy = e.target.value;
      renderTaskList();
    });

    // Task Card Actions (Delegation)
    document.addEventListener('click', (e) => {
      // Task Checkbox Toggle
      if (e.target.classList.contains('task-check-btn')) {
        const id = e.target.dataset.id;
        const task = tasks.find(t => t.id === id);
        if (task) {
          task.status = e.target.checked ? 'completed' : 'todo';
          task.completedAt = e.target.checked ? new Date().toISOString() : null;
          if (e.target.checked) playSound('complete');
          saveTasks();
        }
      }

      // Edit Task Btn
      const editBtn = e.target.closest('.edit-task-btn');
      if (editBtn) {
        openTaskModal(editBtn.dataset.id);
      }

      // Delete Task Btn
      const deleteBtn = e.target.closest('.delete-task-btn');
      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        if (confirm('Are you sure you want to delete this task?')) {
          tasks = tasks.filter(t => t.id !== id);
          playSound('delete');
          saveTasks();
          renderCategoryNav();
          showToast('Task deleted');
        }
      }

      // Quick Add in Kanban Column Header
      const colAddBtn = e.target.closest('.quick-col-add-btn');
      if (colAddBtn) {
        openTaskModal(null, colAddBtn.dataset.status);
      }

      // Subtask Draft Removal in Modal
      if (e.target.classList.contains('remove-subtask-draft-btn')) {
        const idx = parseInt(e.target.dataset.idx, 10);
        subtaskInputsDraft.splice(idx, 1);
        renderSubtaskInputsDraft();
      }
    });

    // Subtask Add Button in Form
    document.getElementById('addSubtaskItemBtn')?.addEventListener('click', () => {
      const subInput = document.getElementById('newSubtaskTextInput');
      if (subInput && subInput.value.trim() !== '') {
        subtaskInputsDraft.push({
          id: 'sub-' + Date.now(),
          text: subInput.value.trim(),
          completed: false
        });
        subInput.value = '';
        renderSubtaskInputsDraft();
      }
    });

    // Form Submit
    document.getElementById('taskForm')?.addEventListener('submit', saveTaskFromForm);
    document.getElementById('closeTaskModalBtn')?.addEventListener('click', closeTaskModal);
    document.getElementById('cancelTaskModalBtn')?.addEventListener('click', closeTaskModal);

    // View All Tasks Link in Dashboard
    document.getElementById('viewAllTasksLink')?.addEventListener('click', () => switchView('tasks'));

    // Calendar Navigation
    document.getElementById('calPrevMonthBtn')?.addEventListener('click', () => {
      calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() - 1);
      renderCalendarView();
    });
    document.getElementById('calNextMonthBtn')?.addEventListener('click', () => {
      calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + 1);
      renderCalendarView();
    });
    document.getElementById('calTodayBtn')?.addEventListener('click', () => {
      calendarCurrentDate = new Date();
      renderCalendarView();
    });

    // Theme Toggle
    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
      if (document.body.classList.contains('dark-theme')) {
        document.body.classList.replace('dark-theme', 'light-theme');
        document.getElementById('themeLabelText').textContent = 'Light Mode';
      } else {
        document.body.classList.replace('light-theme', 'dark-theme');
        document.getElementById('themeLabelText').textContent = 'Dark Mode';
      }
      saveSettings();
    });

    // Sound Toggle
    document.getElementById('soundToggleBtn')?.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      updateSoundToggleUI();
      saveSettings();
    });

    // Settings Modal
    const settingsModal = document.getElementById('settingsModalBackdrop');
    document.getElementById('openSettingsModalBtn')?.addEventListener('click', () => {
      if (settingsModal) settingsModal.classList.remove('hidden');
    });
    document.getElementById('closeSettingsModalBtn')?.addEventListener('click', () => {
      if (settingsModal) settingsModal.classList.add('hidden');
    });

    // Export Data JSON
    document.getElementById('exportDataBtn')?.addEventListener('click', () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tasks, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `taskpulse_export_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast('Exported tasks data file!');
    });

    // Import Data JSON
    const fileInput = document.getElementById('importFileInput');
    document.getElementById('importDataBtn')?.addEventListener('click', () => {
      fileInput?.click();
    });

    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const imported = JSON.parse(event.target.result);
          if (Array.isArray(imported)) {
            tasks = imported;
            saveTasks();
            renderCategoryNav();
            if (settingsModal) settingsModal.classList.add('hidden');
            showToast('Workspace data imported successfully!');
          } else {
            alert('Invalid JSON structure.');
          }
        } catch (err) {
          alert('Failed to parse JSON file.');
        }
      };
      reader.readAsText(file);
    });

    // Reset Sample Data
    document.getElementById('resetSampleDataBtn')?.addEventListener('click', () => {
      if (confirm('Reset workspace and load initial demo tasks?')) {
        tasks = [...SAMPLE_TASKS];
        saveTasks();
        renderCategoryNav();
        if (settingsModal) settingsModal.classList.add('hidden');
        showToast('Sample data restored');
      }
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        document.getElementById('globalSearchInput')?.focus();
      } else if ((e.key === 'n' || e.key === 'N') && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault();
        openTaskModal();
      } else if (e.key === 'Escape') {
        closeTaskModal();
        if (settingsModal) settingsModal.classList.add('hidden');
      }
    });
  }

  function updateSoundToggleUI() {
    const btn = document.getElementById('soundToggleBtn');
    const label = document.getElementById('soundLabelText');
    if (!btn || !label) return;
    if (soundEnabled) {
      btn.classList.remove('sound-muted');
      label.textContent = 'Sound On';
    } else {
      btn.classList.add('sound-muted');
      label.textContent = 'Muted';
    }
  }

  // --- HELPER UTILITIES ---
  function formatDueDate(dueDateStr) {
    if (!dueDateStr) return '';
    const date = new Date(dueDateStr);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  function capitalizeFirstLetter(string) {
    return string.charAt(0).toUpperCase() + string.slice(1);
  }

  function showToast(message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>ℹ️</span> <span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  // Initialize App on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
