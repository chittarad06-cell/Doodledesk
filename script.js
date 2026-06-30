// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAsMockApiKey1234567890Value",
  authDomain: "doodledone-hackathon.firebaseapp.com",
  projectId: "doodledone-hackathon",
  storageBucket: "doodledone-hackathon.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:mockappid123456789"
};

// Global state
let tasks = [];
let noteContent = "";
let geminiApiKey = localStorage.getItem('doodle_gemini_key') || '';
let watchStressActive = false;
let watchHR = 74;
let watchStress = 'Normal';
let currentLampState = 'light'; 
let currentWeatherState = 'sunny'; 
let completedTaskCount = 0;
let clickCounter = 0;
let userProfile = null;

// Speech deduplication flag
let lastVoiceInputTime = 0;
let lastVoiceText = "";
let lastVoiceTaskSignature = "";

// Pomodoro State
let pomoInterval = null;
let pomoSecondsLeft = 1500; 
let pomoTotalDuration = 1500;
let pomoRunning = false;

// Audio Synthesis Engine
const playSynthAudio = (type) => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    if (type === 'pencil_write') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(80, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } else if (type === 'bell_ring') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(987.77, ctx.currentTime);
      osc.frequency.setValueAtTime(1318.51, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      osc.start();
      osc.stop(ctx.currentTime + 1.6);
    } else if (type === 'doodle_squeak') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(350, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(850, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } else if (type === 'paper_crinkle') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(50, ctx.currentTime);
      osc.frequency.setValueAtTime(200, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
  } catch (e) {
    console.log("Audio issue:", e);
  }
};

// Initialize Firebase
let db = null;
let auth = null;
try {
  if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    auth = firebase.auth();
    console.log("Firebase initialized successfully!");
  }
} catch (e) {
  console.log("Firebase CDN load issue, continuing with mock local fallback mode:", e);
}

// Document init
document.addEventListener('DOMContentLoaded', () => {
  const dateEl = document.getElementById('notebook-date');
  const now = new Date();
  dateEl.textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  moveTaskFormIntoNotebook();
  setupNotebookTilt();
  setupDeskObjectMicrointeractions();
  setupNotionTabs();
  loadTasksData();

  const keyInput = document.getElementById('gemini-key');
  if (geminiApiKey) keyInput.value = '••••••••••••••••••••';
  document.getElementById('save-key-btn').addEventListener('click', () => {
    const val = keyInput.value.trim();
    if (val && val !== '••••••••••••••••••••') {
      geminiApiKey = val;
      localStorage.setItem('doodle_gemini_key', val);
      alert("Google Gemini activated!");
      speakToUser("Aha! My cortex is now fully powered by Google Gemini. Procrastinators, beware!");
    } else if (!val) {
      geminiApiKey = '';
      localStorage.removeItem('doodle_gemini_key');
      alert("Reverted to offline banter rules.");
    }
  });

  document.getElementById('google-login-btn').addEventListener('click', handleGoogleAuth);

  const deskLamp = document.getElementById('desk-lamp');
  const windowFrame = document.getElementById('window-frame');
  if (deskLamp) deskLamp.addEventListener('click', cycleDeskLamp);
  if (windowFrame) windowFrame.addEventListener('click', cycleWeather);
  updateWeatherVisuals();

  document.getElementById('coffee-mug').addEventListener('click', drinkCoffee);
  document.getElementById('stress-trigger-btn').addEventListener('click', toggleStressSpike);

  setupPomodoroTimer();
  setupPencilDragging();
  setupBooksModal();
  setupHabitGrid();
  setupDeskClickingDoodles();
  setupVoiceSpeech();
  setupNotionEditorSlashCommands();

  // Task form submit
  document.getElementById('task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('task-title').value.trim();
    const deadline = document.getElementById('task-deadline').value;
    const scope = document.getElementById('task-scope').value;
    const duration = parseInt(document.getElementById('task-duration').value);

    if (watchStressActive) {
      speakToUser("🚨 Adding tasks while heart rate is spiked? Absolutely not! Focus on calming down first.");
      setDoodleMood('panic');
      playSynthAudio('doodle_squeak');
      return;
    }

    addTask(title, deadline, duration, scope);
    document.getElementById('task-form').reset();
  });

  document.getElementById('db-search').addEventListener('input', renderDatabaseView);
  document.getElementById('db-sort-btn').addEventListener('click', sortDatabaseByDeadline);

  document.getElementById('panic-btn').addEventListener('click', solvePanicRoadmap);
  document.getElementById('close-panic-modal').addEventListener('click', () => {
    document.getElementById('panic-modal').style.display = 'none';
  });

  if (auth) {
    auth.onAuthStateChanged(user => {
      if (user) {
        userProfile = user;
        updateAuthIDCard();
        syncFromFirestore();
      } else {
        userProfile = null;
        updateAuthIDCard();
      }
    });
  }

  setInterval(proactiveObserverCheck, 15000);
});

function moveTaskFormIntoNotebook() {
  // The task form stays in the visible left desk panel so users can always find it.
}

function setupNotebookTilt() {
  const notebook = document.getElementById('notebook');
  if (!notebook) return;

  notebook.addEventListener('mousemove', (e) => {
    const rect = notebook.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    notebook.style.transform = `perspective(1200px) rotateX(${y * -2.2}deg) rotateY(${x * 2.2}deg)`;
  });

  notebook.addEventListener('mouseleave', () => {
    notebook.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
  });
}

function setupDeskObjectMicrointeractions() {
  const doodle = document.getElementById('doodle-character');
  if (doodle) {
    doodle.addEventListener('click', () => {
      playSynthAudio('doodle_squeak');
      doodle.animate([
        { transform: 'translateY(0) rotate(0deg)' },
        { transform: 'translateY(-8px) rotate(-6deg)' },
        { transform: 'translateY(0) rotate(4deg)' }
      ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      triggerBanter('doodle_click');
    });
  }

  document.querySelectorAll('.desk-book').forEach(book => {
    book.addEventListener('pointerenter', () => playSynthAudio('paper_crinkle'));
  });

  document.querySelectorAll('.sticky-note').forEach(note => {
    note.addEventListener('click', () => {
      note.animate([
        { transform: 'rotate(-1deg) translateY(0)' },
        { transform: 'rotate(-2deg) translateY(-8px)' },
        { transform: 'rotate(-1deg) translateY(0)' }
      ], { duration: 420, easing: 'ease-out' });
    });
  });
}

// Load tasks data
function loadTasksData() {
  const saved = localStorage.getItem('doodle_desk_tasks');
  if (saved) {
    tasks = JSON.parse(saved);
    completedTaskCount = tasks.filter(t => t.completed).length;
    renderAllViews();
    updatePlantGrowth();
  }
}

// Google Auth handler
function handleGoogleAuth() {
  playSynthAudio('paper_crinkle');
  if (!auth) {
    userProfile = {
      displayName: "Guest Student",
      email: "guest@hackathon.edu",
      photoURL: "https://api.dicebear.com/7.x/pixel-art/svg?seed=doodle"
    };
    updateAuthIDCard();
    speakToUser("Simulated local guest authentication active. Tasks will persist locally!");
    return;
  }

  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider)
    .then(result => {
      userProfile = result.user;
      updateAuthIDCard();
      speakToUser(`Logged in as ${userProfile.displayName}! Fetching your cloud tasks...`);
    })
    .catch(err => {
      console.log("Google popup fail, fallback to anonymous auth:", err);
      auth.signInAnonymously()
        .then(res => {
          userProfile = {
            displayName: "Anonymous Student",
            email: "anonymous@cloud.edu",
            photoURL: "https://api.dicebear.com/7.x/pixel-art/svg?seed=anon"
          };
          updateAuthIDCard();
          speakToUser("Anonymous Google Cloud session activated! Cloud storage enabled.");
        });
    });
}

function updateAuthIDCard() {
  const frame = document.getElementById('id-photo-frame');
  const name = document.getElementById('id-name');
  const email = document.getElementById('id-email');
  const btn = document.getElementById('google-login-btn');

  if (userProfile) {
    frame.innerHTML = `<img src="${userProfile.photoURL || 'https://api.dicebear.com/7.x/pixel-art/svg?seed=doodle'}" alt="user photo">`;
    name.textContent = userProfile.displayName || "Linked User";
    email.textContent = userProfile.email || "cloud-synced";
    btn.textContent = "Logout";
    btn.onclick = () => {
      if (auth) auth.signOut();
      userProfile = null;
      updateAuthIDCard();
      tasks = [];
      saveTasksState();
    };
  } else {
    frame.innerHTML = `<span class="material-icons-outlined">account_circle</span>`;
    name.textContent = "Sign In";
    email.textContent = "Click to link Google";
    btn.textContent = "Link Account";
    btn.onclick = handleGoogleAuth;
  }
}

// Sync Firestore database
function syncToFirestore() {
  if (db && userProfile) {
    db.collection("users").doc(userProfile.uid).set({
      tasks: tasks,
      notes: noteContent
    }).then(() => {
      console.log("Data synced successfully to Cloud Firestore!");
    }).catch(err => {
      console.error("Firestore sync error:", err);
    });
  }
}

function syncFromFirestore() {
  if (db && userProfile) {
    db.collection("users").doc(userProfile.uid).get()
      .then(doc => {
        if (doc.exists) {
          const data = doc.data();
          if (data.tasks) {
            tasks = data.tasks;
            completedTaskCount = tasks.filter(t => t.completed).length;
          }
          if (data.notes) {
            noteContent = data.notes;
            document.getElementById('notion-doc-textarea').value = noteContent;
          }
          renderAllViews();
        }
      });
  }
}

// Notion tabs manager
function setupNotionTabs() {
  const tabs = document.querySelectorAll('.notion-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      playSynthAudio('pencil_write');
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const tabId = tab.getAttribute('data-tab');
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(tabId).classList.add('active');

      if (tabId === 'tab-board') renderKanbanBoard();
      else if (tabId === 'tab-db') renderDatabaseView();
    });
  });
}

// Notion editor markdown inputs
function setupNotionEditorSlashCommands() {
  const txt = document.getElementById('notion-doc-textarea');
  const dropdown = document.getElementById('slash-dropdown');
  const saveBtn = document.getElementById('save-notes-btn');

  txt.addEventListener('input', (e) => {
    noteContent = txt.value;
    const cursor = txt.selectionStart;
    const textBeforeCursor = txt.value.substring(0, cursor);
    if (textBeforeCursor.endsWith('/')) {
      dropdown.style.display = 'flex';
    } else {
      dropdown.style.display = 'none';
    }
  });

  const items = document.querySelectorAll('.slash-item');
  items.forEach(item => {
    item.addEventListener('click', () => {
      playSynthAudio('pencil_write');
      const insertText = item.getAttribute('data-insert');
      const cursor = txt.selectionStart;
      const val = txt.value;
      
      txt.value = val.substring(0, cursor - 1) + insertText + val.substring(cursor);
      txt.focus();
      dropdown.style.display = 'none';
      noteContent = txt.value;
    });
  });

  saveBtn.addEventListener('click', () => {
    playSynthAudio('paper_crinkle');
    localStorage.setItem('doodle_doc_notes', noteContent);
    syncToFirestore();
    alert("Notion Doc Synced!");
  });

  const savedNotes = localStorage.getItem('doodle_doc_notes');
  if (savedNotes) {
    noteContent = savedNotes;
    txt.value = noteContent;
  }
}

// Kanban boards columns
function renderKanbanBoard() {
  const todoContainer = document.querySelector('#col-todo .kanban-cards-container');
  const progressContainer = document.querySelector('#col-progress .kanban-cards-container');
  const doneContainer = document.querySelector('#col-done .kanban-cards-container');

  todoContainer.innerHTML = '';
  progressContainer.innerHTML = '';
  doneContainer.innerHTML = '';

  tasks.forEach(t => {
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.draggable = true;
    card.textContent = `${t.title} (${t.scope || 'daily'})`;
    card.id = `card-${t.id}`;
    
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', t.id);
    });

    if (t.completed) {
      doneContainer.appendChild(card);
    } else if (t.duration >= 60) {
      progressContainer.appendChild(card);
    } else {
      todoContainer.appendChild(card);
    }
  });

  document.querySelectorAll('.kanban-column').forEach(col => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      const id = parseInt(e.dataTransfer.getData('text/plain'));
      const status = col.getAttribute('data-status');
      
      const task = tasks.find(t => t.id === id);
      if (task) {
        if (status === 'done') {
          task.completed = true;
        } else {
          task.completed = false;
        }
        saveTasksState();
        renderKanbanBoard();
      }
    });
  });
}

// Database table columns search
function renderDatabaseView() {
  const tbody = document.getElementById('db-tbody');
  tbody.innerHTML = '';
  const searchVal = document.getElementById('db-search').value.toLowerCase();

  const filtered = tasks.filter(t => t.title.toLowerCase().includes(searchVal));

  filtered.forEach(t => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${t.title}</td>
      <td>${t.deadline}</td>
      <td>${t.scope || 'daily'}</td>
      <td>${t.completed ? '✅ Done' : '⏳ Pending'}</td>
    `;
    tbody.appendChild(tr);
  });
}

function sortDatabaseByDeadline() {
  playSynthAudio('pencil_write');
  tasks.sort((a, b) => a.deadline.localeCompare(b.deadline));
  renderDatabaseView();
}

// Biometrics Watch Spike
function toggleStressSpike() {
  watchStressActive = !watchStressActive;
  const hrVal = document.getElementById('watch-hr-val');
  const stressVal = document.getElementById('watch-stress-val');
  const pulse = document.querySelector('.pulse-line');
  const btn = document.getElementById('stress-trigger-btn');

  if (watchStressActive) {
    watchHR = 118;
    watchStress = 'HIGH 🚨';
    hrVal.innerHTML = `${watchHR} BPM`;
    stressVal.textContent = watchStress;
    stressVal.style.color = '#ff3b30';
    pulse.style.animationDuration = '0.4s';
    btn.textContent = 'CALM WATCH';
    setDoodleMood('panic');
    triggerBanter('watch_spike');
  } else {
    watchHR = 74;
    watchStress = 'Normal';
    hrVal.innerHTML = `${watchHR} BPM`;
    stressVal.textContent = watchStress;
    stressVal.style.color = '#1e1e1e';
    pulse.style.animationDuration = '2.5s';
    btn.textContent = 'SPIKE STRESS';
    setDoodleMood('happy');
    triggerBanter('watch_calm');
  }
  observeWorkspaceConflicts();
}

// Grow Plantpot
function updatePlantGrowth() {
  const leaf3 = document.getElementById('leaf-3');
  const leaf4 = document.getElementById('leaf-4');
  const leaf5 = document.getElementById('leaf-5');

  if (completedTaskCount >= 1 && leaf3) leaf3.style.display = 'block';
  else if (leaf3) leaf3.style.display = 'none';

  if (completedTaskCount >= 3 && leaf4) leaf4.style.display = 'block';
  else if (leaf4) leaf4.style.display = 'none';

  if (completedTaskCount >= 5 && leaf5) leaf5.style.display = 'block';
  else if (leaf5) leaf5.style.display = 'none';

  const panicFill = document.getElementById('panic-meter-fill');
  const panicPct = parseInt(panicFill.style.width) || 0;
  const leaves = document.querySelectorAll('.leaf');
  leaves.forEach(lf => {
    if (panicPct > 70) {
      lf.classList.add('droop');
    } else {
      lf.classList.remove('droop');
    }
  });
}

// Drink Coffee
function drinkCoffee() {
  playSynthAudio('pencil_write');
  const stain = document.getElementById('coffee-stain');
  const size = Math.floor(Math.random() * 20) + 70;
  stain.style.width = `${size}%`;
  stain.style.height = `${size}%`;
  stain.style.borderRadius = `${40 + Math.random() * 20}% ${35 + Math.random() * 28}% ${42 + Math.random() * 18}% ${38 + Math.random() * 24}%`;
  triggerBanter('coffee_click');
}

// Cycle Room light
function cycleDeskLamp() {
  playSynthAudio('paper_crinkle');
  const lightCone = document.getElementById('lamp-light');
  
  if (currentLampState === 'light') {
    currentLampState = 'sunset';
    document.body.style.setProperty('--ambient-color', 'rgba(0,0,0,0.1)');
    document.body.style.setProperty('--ambient-opacity', '1');
    if(lightCone) lightCone.style.opacity = '0.35';
  } else if (currentLampState === 'sunset') {
    currentLampState = 'night';
    document.body.style.setProperty('--ambient-color', 'rgba(0,0,0,0.3)');
    document.body.style.setProperty('--ambient-opacity', '1');
    if(lightCone) lightCone.style.opacity = '0.75';
  } else {
    currentLampState = 'light';
    document.body.style.setProperty('--ambient-opacity', '0');
    if(lightCone) lightCone.style.opacity = '0';
  }
}

// Weather window
function cycleWeather() {
  playSynthAudio('paper_crinkle');
  if (currentWeatherState === 'sunny') currentWeatherState = 'sunset';
  else if (currentWeatherState === 'sunset') currentWeatherState = 'night';
  else if (currentWeatherState === 'night') currentWeatherState = 'rainy';
  else currentWeatherState = 'sunny';
  updateWeatherVisuals();
}

function updateWeatherVisuals() {
  const bg = document.getElementById('weather-bg');
  const sunMoon = document.getElementById('sun-moon');
  const rain = document.getElementById('rain-layer');
  const stars = document.querySelector('.stars-layer');
  
  if(rain) rain.innerHTML = '';
  if (currentWeatherState === 'sunny') {
    if(bg) bg.style.background = 'linear-gradient(#bfe7ff, #fff0bd)';
    if(sunMoon) {
      sunMoon.style.background = '#ffe27c';
      sunMoon.style.boxShadow = '0 0 35px rgba(255,226,124,.85)';
      sunMoon.style.transform = 'translate(0, 0)';
    }
    if(stars) stars.style.opacity = '0';
  } else if (currentWeatherState === 'sunset') {
    if(bg) bg.style.background = 'linear-gradient(#f0a36b, #6e5c8f 58%, #3b315a)';
    if(sunMoon) {
      sunMoon.style.background = '#ffb35d';
      sunMoon.style.boxShadow = '0 0 45px rgba(255,155,72,.7)';
      sunMoon.style.transform = 'translate(20px, 40px)';
    }
    if(stars) stars.style.opacity = '0';
  } else if (currentWeatherState === 'night') {
    if(bg) bg.style.background = 'linear-gradient(#172542, #0a1022)';
    if(sunMoon) {
      sunMoon.style.background = '#f4f1d2';
      sunMoon.style.boxShadow = '0 0 24px rgba(244,241,210,.7)';
      sunMoon.style.transform = 'translate(10px, 10px)';
    }
    if(stars) stars.style.opacity = '1';
  } else if (currentWeatherState === 'rainy') {
    if(bg) bg.style.background = 'linear-gradient(#7d93a6, #40566d)';
    if(sunMoon) {
      sunMoon.style.background = 'rgba(255,255,255,.2)';
      sunMoon.style.boxShadow = 'none';
    }
    if(stars) stars.style.opacity = '0';

    if(rain) {
      for (let i = 0; i < 34; i++) {
        const drop = document.createElement('div');
        drop.className = 'rain-drop';
        drop.style.left = `${Math.random() * 100}%`;
        drop.style.top = `${Math.random() * -20}px`;
        drop.style.animationDelay = `${Math.random() * 0.8}s`;
        rain.appendChild(drop);
      }
    }
  }
}

// Drag Pencil
function setupPencilDragging() {
  const pencil = document.getElementById('pencil-object');
  let currentX = 0, currentY = 0, initialX = 0, initialY = 0;
  let activeDrag = false;

  if(!pencil) return;
  pencil.addEventListener('mousedown', dragStart);
  window.addEventListener('mouseup', dragEnd);
  window.addEventListener('mousemove', drag);

  function dragStart(e) {
    initialX = e.clientX - currentX;
    initialY = e.clientY - currentY;
    if (e.target === pencil) {
      activeDrag = true;
    }
  }

  function dragEnd() {
    activeDrag = false;
    const rect = pencil.getBoundingClientRect();
    const rows = document.querySelectorAll('.task-row');
    rows.forEach(t => {
      const tRect = t.getBoundingClientRect();
      if (rect.right > tRect.left && rect.left < tRect.right && rect.bottom > tRect.top && rect.top < tRect.bottom) {
        const checkbox = t.querySelector('input[type="checkbox"]');
        if (checkbox && !checkbox.checked) {
          checkbox.checked = true;
          checkbox.dispatchEvent(new Event('change'));
        }
      }
    });
  }

  function drag(e) {
    if (!activeDrag) return;
    e.preventDefault();
    currentX = e.clientX - initialX;
    currentY = e.clientY - initialY;
    pencil.style.transform = `translate(${currentX}px, ${currentY}px) rotate(-45deg)`;
  }
}

// Books Stack modal controller
function setupBooksModal() {
  const habitsBtn = document.getElementById('book-habits');
  const statsBtn = document.getElementById('book-stats');
  const achBtn = document.getElementById('book-achievements');
  const modal = document.getElementById('books-modal');
  const title = document.getElementById('books-modal-title');
  const body = document.getElementById('books-modal-body');

  if(habitsBtn) {
    habitsBtn.addEventListener('click', () => {
      title.textContent = 'Habits & Routine Track';
      body.innerHTML = `<p>Your habits are synchronized with the yellow sticky note. Complete your habit grid to build streaks and keep the plant healthy!</p>`;
      modal.style.display = 'flex';
    });
  }

  if(statsBtn) {
    statsBtn.addEventListener('click', () => {
      const totalCount = tasks.length;
      title.textContent = 'Productivity Statistics';
      body.innerHTML = `
        <div style="font-family: var(--handwritten-font); font-size:1.3rem;">
          <p>Total Tasks Logged: <strong>${totalCount}</strong></p>
          <p>Completed Tasks: <strong>${completedTaskCount}</strong></p>
          <p>Procrastination Ratio: <strong>${totalCount > 0 ? Math.round(((totalCount-completedTaskCount)/totalCount)*100) : 0}%</strong></p>
        </div>
      `;
      modal.style.display = 'flex';
    });
  }

  if(achBtn) {
    achBtn.addEventListener('click', () => {
      title.textContent = 'Achievement Medals';
      body.innerHTML = `
        <p>🏅 <strong>Focus Pioneer</strong> - Set Pomodoro timer</p>
        <p>🏅 <strong>Stress Survivor</strong> - Kept biometrics normal</p>
        <p>🏅 <strong>Doodle Buddy</strong> - Talked to the ink blot companion</p>
      `;
      modal.style.display = 'flex';
    });
  }

  if(modal) {
    document.getElementById('close-books-modal').addEventListener('click', () => {
      modal.style.display = 'none';
    });
  }
}

// Habits grid
function setupHabitGrid() {
  const grid = document.getElementById('habit-grid');
  if(!grid) return;
  for (let i = 1; i <= 15; i++) {
    const box = document.createElement('div');
    box.className = 'habit-day-box';
    box.textContent = i;
    
    if (localStorage.getItem(`desk_habit_${i}`) === 'done') {
      box.classList.add('done');
    }

    box.addEventListener('click', () => {
      playSynthAudio('pencil_write');
      if (box.classList.contains('done')) {
        box.classList.remove('done');
        localStorage.removeItem(`desk_habit_${i}`);
      } else {
        box.classList.add('done');
        localStorage.setItem(`desk_habit_${i}`, 'done');
      }
    });
    grid.appendChild(box);
  }
}

// Click spawning doodles on desk table
function setupDeskClickingDoodles() {
  const canvas = document.getElementById('canvas-overlay');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('click', (e) => {
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'button' || tag === 'input' || tag === 'select' || e.target.closest('.notebook-workspace') || e.target.closest('.desk-sidebar-left') || e.target.closest('.desk-main-header') || e.target.closest('.stats-board-card') || e.target.closest('.sticky-note')) return;

    clickCounter++;
    if (clickCounter === 10) {
      speakToUser("🎨 Are you decorating the desk instead of working? Let's focus!");
      setDoodleMood('disappointed');
      clickCounter = 0;
    }

    const x = e.clientX;
    const y = e.clientY;
    const type = Math.floor(Math.random() * 3);
    ctx.strokeStyle = 'rgba(50, 50, 50, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';

    if (type === 0) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        ctx.lineTo(Math.cos((18 + i * 72) * Math.PI / 180) * 10 + x, Math.sin((18 + i * 72) * Math.PI / 180) * 10 + y);
        ctx.lineTo(Math.cos((54 + i * 72) * Math.PI / 180) * 4 + x, Math.sin((54 + i * 72) * Math.PI / 180) * 4 + y);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (type === 1) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 0; i < 20; i++) {
        let a = 0.15 * i;
        ctx.lineTo(x + (1 + a)*Math.cos(a), y + (1 + a)*Math.sin(a));
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 5, y - 10, x - 15, y - 5, x, y + 10);
      ctx.bezierCurveTo(x + 15, y - 5, x + 5, y - 10, x, y);
      ctx.stroke();
    }

    setTimeout(() => {
      ctx.clearRect(x - 20, y - 20, 40, 40);
    }, 1500);
  });
}

// Doodle mood setting
function setDoodleMood(mood) {
  const body = document.getElementById('doodle-body');
  const mouth = document.getElementById('doodle-mouth');
  
  if (mood === 'panic') {
    if(body) body.style.fill = '#fff';
    if(mouth) mouth.setAttribute('d', 'M 90,135 Q 100,120 110,135');
  } else if (mood === 'sleeping') {
    if(body) body.style.fill = '#eee';
    if(mouth) mouth.setAttribute('d', 'M 90,126 Q 100,126 110,126');
  } else if (mood === 'cheering') {
    if(body) body.style.fill = '#fff';
    if(mouth) mouth.setAttribute('d', 'M 88,118 Q 100,142 112,118 Z');
  } else if (mood === 'disappointed') {
    if(body) body.style.fill = '#ccc';
    if(mouth) mouth.setAttribute('d', 'M 90,130 Q 100,118 110,130');
  } else { 
    if(body) body.style.fill = '#fff';
    if(mouth) mouth.setAttribute('d', 'M 90,125 Q 100,132 110,125');
  }
}

function speakToUser(txt) {
  const bubble = document.getElementById('doodle-bubble');
  if(bubble) bubble.textContent = txt;
}

// Voice Speech parsing commands
function setupVoiceSpeech() {
  const voiceBtn = document.getElementById('voice-btn');
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition || !voiceBtn) {
    if(voiceBtn) voiceBtn.style.display = 'none';
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  voiceBtn.addEventListener('click', () => {
    playSynthAudio('pencil_write');
    if (voiceBtn.classList.contains('active')) {
      recognition.stop();
    } else {
      voiceBtn.classList.add('active');
      recognition.start();
      speakToUser("Listening... Speak task name & time (e.g. 'read docs at 6 PM')");
    }
  });

  recognition.onresult = (e) => {
    let speech = "";
    for (let i = e.resultIndex || 0; i < e.results.length; i++) {
      if (e.results[i].isFinal) {
        speech = e.results[i][0].transcript.toLowerCase().trim();
        break;
      }
    }
    if (!speech) return;
    
    // De-duplication check to prevent duplicates
    const nowTime = Date.now();
    const normalizedSpeech = speech.replace(/[^\w\s:]/g, '').replace(/\s+/g, ' ').trim();
    if (normalizedSpeech === lastVoiceText && (nowTime - lastVoiceInputTime) < 10000) {
      speakToUser("I heard that already, so I did not add it twice.");
      return;
    }
    lastVoiceInputTime = nowTime;
    lastVoiceText = normalizedSpeech;

    speakToUser(`Heard: "${speech}"`);
    parseVoiceCommand(speech);
  };

  recognition.onspeechend = () => {
    voiceBtn.classList.remove('active');
    recognition.stop();
  };

  recognition.onerror = () => {
    voiceBtn.classList.remove('active');
  };
}

function parseVoiceCommand(text) {
  const timeRegex = /(\d+)\s*(pm|am|p\.m\.|a\.m\.)/i;
  const match = text.match(timeRegex);
  
  let title = text.replace(/remind me to|add task|schedule/gi, '').trim();
  let timeStr = "17:00"; 

  if (match) {
    let hour = parseInt(match[1]);
    const am = match[2].toLowerCase();
    if (am.includes('p') && hour < 12) hour += 12;
    if (am.includes('a') && hour === 12) hour = 0;
    timeStr = `${hour.toString().padStart(2, '0')}:00`;
    title = title.replace(match[0], '').replace(/\s+at\s*$/i, '').trim();
  }

  title = title.replace(/\s+/g, ' ').trim();
  if (!title || title.length < 2) {
    speakToUser("I could not catch a real task name. Try typing it in the Add Task card.");
    return;
  }

  const signature = `${title.toLowerCase()}|${timeStr}|daily`;
  const nowTime = Date.now();
  if (signature === lastVoiceTaskSignature && (nowTime - lastVoiceInputTime) < 10000) {
    speakToUser("Duplicate voice task blocked. One copy is enough for the panic meter.");
    return;
  }
  lastVoiceTaskSignature = signature;
  addTask(title, timeStr, 30, 'daily');
}

// Kitchen Pomodoro Timer
function setupPomodoroTimer() {
  const dial = document.getElementById('pomo-dial');
  const playBtn = document.getElementById('pomo-play');
  const clearBtn = document.getElementById('pomo-clear');

  let activeDrag = false;
  if(!dial) return;
  dial.addEventListener('mousedown', () => activeDrag = true);
  window.addEventListener('mouseup', () => activeDrag = false);
  
  dial.addEventListener('mousemove', (e) => {
    if (!activeDrag || pomoRunning) return;
    const r = dial.getBoundingClientRect();
    const x = e.clientX - r.left - r.width/2;
    const y = e.clientY - r.top - r.height/2;
    let angle = Math.atan2(y, x) * (180 / Math.PI) + 90;
    if (angle < 0) angle += 360;

    let minutes = Math.round((angle / 360) * 60);
    if (minutes === 60) minutes = 0;

    dial.style.transform = `rotate(${angle}deg)`;
    pomoSecondsLeft = minutes * 60;
    pomoTotalDuration = pomoSecondsLeft;
    updatePomoDisplay();
  });

  playBtn.addEventListener('click', () => {
    if (pomoRunning) {
      clearInterval(pomoInterval);
      pomoRunning = false;
      playBtn.textContent = 'Resume';
      setDoodleMood('sleeping');
    } else {
      if (pomoSecondsLeft <= 0) pomoSecondsLeft = 1500;
      pomoRunning = true;
      playBtn.textContent = 'Pause';
      setDoodleMood('happy');

      pomoInterval = setInterval(() => {
        pomoSecondsLeft--;
        updatePomoDisplay();
        
        const angle = (pomoSecondsLeft / pomoTotalDuration) * 360;
        dial.style.transform = `rotate(${angle}deg)`;

        if (pomoSecondsLeft <= 0) {
          clearInterval(pomoInterval);
          pomoRunning = false;
          playSynthAudio('bell_ring');
          alert("Focus session complete!");
          playBtn.textContent = 'Start';
          setDoodleMood('cheering');
          triggerBanter('pomo_complete');
        }
      }, 1000);
    }
  });

  clearBtn.addEventListener('click', () => {
    clearInterval(pomoInterval);
    pomoRunning = false;
    pomoSecondsLeft = 1500;
    pomoTotalDuration = 1500;
    dial.style.transform = 'rotate(0deg)';
    playBtn.textContent = 'Start';
    updatePomoDisplay();
    setDoodleMood('happy');
  });
}

function updatePomoDisplay() {
  const m = Math.floor(pomoSecondsLeft / 60);
  const s = pomoSecondsLeft % 60;
  const display = document.getElementById('pomo-time');
  if(display) display.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

// Task management
function addTask(title, deadline, duration, scope = 'daily') {
  title = (title || '').trim();
  if (!title) return;

  const duplicate = tasks.some(t =>
    !t.completed &&
    t.title.trim().toLowerCase() === title.toLowerCase() &&
    t.deadline === deadline &&
    (t.scope || 'daily') === scope
  );

  if (duplicate) {
    speakToUser(`"${title}" is already on your task list for ${deadline}. I did not add another copy.`);
    return;
  }

  const task = {
    id: Date.now(),
    title,
    deadline,
    duration,
    scope,
    completed: false
  };
  tasks.push(task);
  saveTasksState();
  triggerBanter('task_added', { title });
  observeWorkspaceConflicts();
}

function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveTasksState();
  triggerBanter('task_deleted');
}

function toggleTaskComplete(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    if (task.completed) {
      completedTaskCount++;
      playSynthAudio('pencil_write');
      setDoodleMood('cheering');
      launchPencilShavingConfetti();
      triggerBanter('task_done');
    } else {
      completedTaskCount = Math.max(0, completedTaskCount - 1);
    }
    saveTasksState();
  }
}

function launchPencilShavingConfetti() {
  const origin = document.getElementById('plant-pot')?.getBoundingClientRect() || {
    left: window.innerWidth / 2,
    top: window.innerHeight / 2,
    width: 1,
    height: 1
  };

  for (let i = 0; i < 28; i++) {
    const shaving = document.createElement('span');
    shaving.className = 'confetti-shaving';
    shaving.style.left = `${origin.left + origin.width / 2}px`;
    shaving.style.top = `${origin.top + origin.height / 2}px`;
    shaving.style.background = ['#d28a37', '#f3cc6a', '#7b4a2b', '#e8b05c'][i % 4];
    shaving.style.setProperty('--dx', `${Math.random() * 220 - 110}px`);
    shaving.style.setProperty('--dy', `${Math.random() * -170 - 30}px`);
    document.body.appendChild(shaving);
    setTimeout(() => shaving.remove(), 1000);
  }
}

function saveTasksState() {
  localStorage.setItem('doodle_desk_tasks', JSON.stringify(tasks));
  renderAllViews();
  syncToFirestore();
}

function renderAllViews() {
  renderTasks();
  renderDatabaseView();
  calculateProgressAnalytics();
  
  const tab = document.querySelector('.notion-tab[data-tab="tab-board"]');
  if (tab && tab.classList.contains('active')) renderKanbanBoard();
}

function renderTasks() {
  const list = document.getElementById('task-list');
  if(!list) return;
  list.innerHTML = '';

  let riskFactor = 0;
  const now = new Date();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  let activeScopeHeading = '';

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'task-empty-state';
    empty.innerHTML = '<strong>No tasks yet.</strong><span>Use the Add a task card. Your tasks will appear here immediately.</span>';
    list.appendChild(empty);
  }

  tasks.slice().sort((a, b) => {
    const scopeOrder = { daily: 0, monthly: 1, quarterly: 2 };
    const scopeDiff = (scopeOrder[a.scope || 'daily'] ?? 0) - (scopeOrder[b.scope || 'daily'] ?? 0);
    return scopeDiff || a.deadline.localeCompare(b.deadline);
  }).forEach(t => {
    const scopeName = t.scope || 'daily';
    if (scopeName !== activeScopeHeading) {
      activeScopeHeading = scopeName;
      const scopedTasks = tasks.filter(item => (item.scope || 'daily') === scopeName);
      const doneCount = scopedTasks.filter(item => item.completed).length;
      const header = document.createElement('li');
      header.className = 'task-group-heading';
      header.innerHTML = `<span>${scopeName} tasks</span><strong>${doneCount}/${scopedTasks.length} done</strong>`;
      list.appendChild(header);
    }

    const row = document.createElement('li');
    row.className = `task-row ${t.completed ? 'done' : ''}`;

    const [dh, dm] = t.deadline.split(':').map(Number);
    const deadMins = dh * 60 + dm;
    const minsLeft = deadMins - currentMins;

    let badge = t.scope || 'daily';
    let badgeClass = 'badge-plan';

    if (!t.completed) {
      if (minsLeft <= 0) {
        badge = 'PANIC!';
        badgeClass = 'badge-panic';
        riskFactor += 100;
      } else if (minsLeft <= 60) {
        badgeClass = 'badge-panic';
        riskFactor += (t.duration / minsLeft) * 100;
      } else {
        badgeClass = 'badge-now';
      }
    }

    row.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" ${t.completed ? 'checked' : ''} onchange="toggleTaskComplete(${t.id})">
        <span class="task-text">${t.title}</span>
      </div>
      <div class="task-row-meta">
        <span>⏱ ${t.duration}m</span>
        <span>🕒 ${t.deadline}</span>
        <span class="task-row-badge ${badgeClass}">${badge}</span>
        <button class="delete-row-btn" onclick="deleteTask(${t.id})">
          <span class="material-icons-outlined">close</span>
        </button>
      </div>
    `;
    list.appendChild(row);
  });

  const panicBar = document.getElementById('panic-meter-fill');
  const panicNum = document.getElementById('panic-index-num');
  let finalIdx = Math.min(Math.round(riskFactor), 100);
  if (tasks.length === 0) finalIdx = 0;

  if(panicBar) panicBar.style.width = `${finalIdx}%`;
  if(panicNum) panicNum.textContent = `${finalIdx}%`;

  if (finalIdx > 70) {
    setDoodleMood('panic');
  }
  updatePlantGrowth();
  renderGoogleCalendarGrid();
}

// Progress metrics calculations
function calculateProgressAnalytics() {
  const daily = tasks.filter(t => t.scope === 'daily');
  const monthly = tasks.filter(t => t.scope === 'monthly');
  const quarterly = tasks.filter(t => t.scope === 'quarterly');

  updateSingleProgressBar('daily', daily);
  updateSingleProgressBar('monthly', monthly);
  updateSingleProgressBar('quarterly', quarterly);
}

function updateSingleProgressBar(scope, taskList) {
  const textEl = document.getElementById(`stat-${scope}-pct`);
  const barEl = document.getElementById(`bar-${scope}`);
  
  if (!textEl || !barEl) return;
  if (taskList.length === 0) {
    textEl.textContent = '0%';
    barEl.style.width = '0%';
    return;
  }

  const completed = taskList.filter(t => t.completed).length;
  const pct = Math.round((completed / taskList.length) * 100);
  
  textEl.textContent = `${pct}%`;
  barEl.style.width = `${pct}%`;
}

// Google Calendar sync mapping
function renderGoogleCalendarGrid() {
  const grid = document.getElementById('calendar-grid');
  if(!grid) return;
  grid.innerHTML = '';

  const startH = new Date().getHours();
  for (let i = 0; i < 5; i++) {
    const hr = (startH + i) % 24;
    const am = hr >= 12 ? 'PM' : 'AM';
    const displayH = hr % 12 === 0 ? 12 : hr % 12;

    const row = document.createElement('div');
    row.className = 'gcal-hour-row';

    const matches = tasks.filter(t => {
      const [th] = t.deadline.split(':').map(Number);
      return th === hr;
    });

    let blocksHtml = '';
    matches.forEach(t => {
      blocksHtml += `<div class="gcal-block">${t.title}</div>`;
    });

    row.innerHTML = `
      <div class="gcal-hour-lbl">${displayH}:00 ${am}</div>
      <div class="gcal-hour-blocks">${blocksHtml}</div>
    `;
    grid.appendChild(row);
  }
}

// Proactive checks
function proactiveObserverCheck() {
  if (pomoRunning && tasks.filter(t => !t.completed).length > 0) {
    speakToUser("⚠️ Hey! The Pomodoro is ticking. Are we studying, or just admiring the wood grain textures?");
    setDoodleMood('disappointed');
  }
}

function observeWorkspaceConflicts() {
  const active = tasks.filter(t => !t.completed);
  if (active.length < 2) return;

  const hours = {};
  active.forEach(t => {
    const hour = t.deadline.split(':')[0];
    if (!hours[hour]) hours[hour] = [];
    hours[hour].push(t);
  });

  for (const hr in hours) {
    if (hours[hr].length >= 2) {
      speakToUser(`🚨 Proactive Alert! You scheduled multiple deadlines in the ${hr}:00 hour. Let's run the Panic Optimizer before we fail both!`);
      setDoodleMood('panic');
      playSynthAudio('doodle_squeak');
      break;
    }
  }
}

// Emergency Panic Solver
function solvePanicRoadmap() {
  playSynthAudio('paper_crinkle');
  const modal = document.getElementById('panic-modal');
  const output = document.getElementById('panic-schedule-output');
  if(!modal || !output) return;
  output.innerHTML = '';

  const active = tasks.filter(t => !t.completed);
  if (active.length === 0) {
    output.innerHTML = `<div class="panic-slot">Zero tasks pending. Go outside and touch some grass!</div>`;
    modal.style.display = 'flex';
    return;
  }

  active.sort((a, b) => a.deadline.localeCompare(b.deadline));
  let startH = new Date().getHours() + 1;

  active.forEach(t => {
    const displayH = startH % 12 === 0 ? 12 : startH % 12;
    const am = startH >= 12 ? 'PM' : 'AM';
    const row = document.createElement('div');
    row.className = 'panic-slot';
    row.innerHTML = `
      <div class="panic-time">${displayH}:00 ${am}</div>
      <div class="panic-task"><strong>${t.title}</strong> (${t.duration}m)</div>
    `;
    output.appendChild(row);
    startH += Math.ceil(t.duration / 60);
  });

  modal.style.display = 'flex';
}

// AI Banter engine
async function triggerBanter(action, extraData = {}) {
  if (geminiApiKey) {
    speakToUser("Thinking...");
    try {
      const prompt = `You are "Doodle", a sassy, funny, handwritten ink-blot companion living on a student's wooden study table.
      You critique their schedule and banter about their biometrics. 
      Trigger event: "${action}". 
      Workspace context: tasks count = ${tasks.length}, watch HR = ${watchHR} BPM, stress = ${watchStress}, lamp mode = ${currentLampState}, weather = ${currentWeatherState}. 
      Give a sassy, witty, 1-2 sentence response.`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      const data = await res.json();
      const reply = data.candidates[0].content.parts[0].text.trim().replace(/^"|"$/g, '');
      speakToUser(reply);
    } catch (err) {
      speakToUser(getLocalBanter(action, extraData));
    }
  } else {
    speakToUser(getLocalBanter(action, extraData));
  }
}

function getLocalBanter(action, data) {
  const options = {
    task_added: [
      `Okay, logged "${data.title || 'a task'}". Let's see if it actually gets done or just rots on the paper.`,
      `Added. Your notebook is looking full. Ready to sweat?`
    ],
    task_done: [
      `No way! You checked off a task! The plant is happy, and I'm mildly impressed.`,
      `Scratch! One step closer to freedom. Keep pushing!`
    ],
    task_deleted: [
      `Poof! Deleted. Out of sight, out of mind, right?`,
      `Scribbled out. The easiest way to get things done.`
    ],
    watch_spike: `Whoa! Heart rate is ${watchHR} BPM. You are entering full panic! Defer minor meetings and take a breather now!`,
    watch_calm: `Heart rate stabilized. Good. Now grab your pencil and let's tackle these lines systematically.`,
    pomo_complete: `Alarm rings! Get up, stretch, and get away from the desk for five minutes!`,
    coffee_click: [
      `Ah, coffee! This cup is 80% sugar, 20% hope, and 100% panic.`,
      `Another sip of coffee? You're basically running on liquid caffeine and deadlines.`,
      `Steam forms a tiny heart. Cute. Now back to work!`
    ],
    doodle_click: [
      `Yes, I am alive. No, tapping me does not count as productivity.`,
      `Tiny wave delivered. Now give me a task to guard.`
    ]
  };

  const list = options[action];
  if (Array.isArray(list)) {
    return list[Math.floor(Math.random() * list.length)];
  }
  return "Let's keep coding!";
}
