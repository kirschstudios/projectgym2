import { exercises } from './data.js';
import { db, collection, addDoc, getDocs, query, where, orderBy } from './firebase-config.js';
import { drawSmoothLineChart } from './chart.js';

// --- State ---
let currentExerciseId = null;
let allLogs = [];

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initTheme();
    renderLibrary();
    initForms();
    fetchAllLogs(); // For Dashboard
});

// --- Theme ---
function initTheme() {
    const btn = document.getElementById('theme-toggle');
    let isDark = localStorage.getItem('theme') === 'dark';
    if(isDark) document.documentElement.setAttribute('data-theme', 'dark');
    
    btn.addEventListener('click', () => {
        isDark = !isDark;
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
}

// --- Navigation ---
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-links li');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            navLinks.forEach(l => l.classList.remove('active'));
            e.target.classList.add('active');
            showView(e.target.dataset.target);
        });
    });

    document.getElementById('back-btn').addEventListener('click', () => {
        showView('library');
    });

    document.getElementById('log-date').valueAsDate = new Date();
}

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
    document.getElementById(viewId).classList.add('active-view');
    if (viewId === 'dashboard') updateDashboard();
}

// --- UI Rendering ---
function renderLibrary() {
    const grid = document.getElementById('exercise-grid');
    const select = document.getElementById('quick-log-exercise');
    grid.innerHTML = ''; select.innerHTML = '';
    
    exercises.forEach(ex => {
        // Render Card
        const card = document.createElement('div');
        card.className = 'exercise-card';
        card.innerHTML = `
            <img src="${ex.image}" alt="${ex.name}" loading="lazy" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZTBlNWYyIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiM4ZjliYmEiPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg=='">
            <h3>${ex.name}</h3>
            <span class="badge">${ex.muscleGroup}</span>
        `;
        card.addEventListener('click', () => openExerciseDetail(ex));
        grid.appendChild(card);

        // Populate Quick Add Select
        const option = document.createElement('option');
        option.value = ex.id;
        option.textContent = ex.name;
        select.appendChild(option);
    });
}

// --- Exercise Detail & Firebase Fetching ---
async function openExerciseDetail(exercise) {
    currentExerciseId = exercise.id;
    document.getElementById('detail-title').textContent = exercise.name;
    document.getElementById('detail-muscle').textContent = exercise.muscleGroup;
    document.getElementById('detail-image').src = exercise.image;
    
    showView('exercise-detail');
    await fetchExerciseData(currentExerciseId, 'all');
}

async function fetchExerciseData(exerciseId, daysFilter) {
    // Note: To make this robust without complex composite indexes in Firestore, 
    // we fetch all for the exercise and filter in memory since it's a single user app.
    const q = query(collection(db, "exerciseLogs"), where("exerciseId", "==", exerciseId));
    const querySnapshot = await getDocs(q);
    
    let logs = [];
    querySnapshot.forEach((doc) => logs.push(doc.data()));
    
    // Sort by date
    logs.sort((a, b) => new Date(a.date) - new Date(b.date));

    // Filter by days
    if (daysFilter !== 'all') {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - parseInt(daysFilter));
        logs = logs.filter(log => new Date(log.date) >= cutoff);
    }

    updateStatsAndGraph(logs);
}

function updateStatsAndGraph(logs) {
    if (logs.length === 0) {
        drawSmoothLineChart('progress-chart', []);
        document.getElementById('stat-avg').textContent = '0 kg';
        document.getElementById('stat-max').textContent = '0 kg';
        document.getElementById('stat-sessions').textContent = '0';
        document.getElementById('stat-1rm').textContent = '0 kg';
        return;
    }

    const weights = logs.map(l => Number(l.weight));
    const maxWeight = Math.max(...weights);
    const avgWeight = weights.reduce((a, b) => a + b, 0) / weights.length;
    
    // Calculate simple estimated 1RM (Epley formula based on best set)
    const bestLog = logs.reduce((prev, current) => (Number(prev.weight) > Number(current.weight)) ? prev : current);
    const est1RM = bestLog.weight * (1 + bestLog.reps / 30);

    document.getElementById('stat-avg').textContent = `${avgWeight.toFixed(1)} kg`;
    document.getElementById('stat-max').textContent = `${maxWeight} kg`;
    document.getElementById('stat-sessions').textContent = logs.length;
    document.getElementById('stat-1rm').textContent = `${est1RM.toFixed(1)} kg`;

    drawSmoothLineChart('progress-chart', logs);
}

// --- Forms & Saving to Firestore ---
function initForms() {
    // Detail Form
    document.getElementById('log-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const weight = document.getElementById('log-weight').value;
        const reps = document.getElementById('log-reps').value;
        const sets = document.getElementById('log-sets').value;
        const date = document.getElementById('log-date').value;

        await saveLog(currentExerciseId, weight, reps, sets, date);
        e.target.reset();
        document.getElementById('log-date').valueAsDate = new Date();
        await fetchExerciseData(currentExerciseId, 'all'); // Refresh
        fetchAllLogs(); // Update dashboard
    });

    // Graph Filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            fetchExerciseData(currentExerciseId, e.target.dataset.days);
        });
    });

    // Quick Add Modal
    const modal = document.getElementById('quick-add-modal');
    document.getElementById('quick-add-btn').onclick = () => modal.style.display = 'flex';
    document.querySelector('.close-modal').onclick = () => modal.style.display = 'none';
    window.onclick = (e) => { if (e.target == modal) modal.style.display = "none"; }

    document.getElementById('quick-log-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const exId = document.getElementById('quick-log-exercise').value;
        const weight = document.getElementById('quick-log-weight').value;
        const reps = document.getElementById('quick-log-reps').value;
        const sets = document.getElementById('quick-log-sets').value;
        const date = new Date().toISOString().split('T')[0];

        await saveLog(exId, weight, reps, sets, date);
        e.target.reset();
        modal.style.display = 'none';
        fetchAllLogs(); // Refresh dashboard
    });
}

async function saveLog(exerciseId, weight, reps, sets, date) {
    try {
        await addDoc(collection(db, "exerciseLogs"), {
            exerciseId,
            weight: Number(weight),
            reps: Number(reps),
            sets: Number(sets),
            date: date, // Storing as YYYY-MM-DD string for easy vanilla JS sorting
            timestamp: Date.now()
        });
        alert('Progress Saved!');
    } catch (e) {
        console.error("Error adding document: ", e);
        alert('Error saving. Check console.');
    }
}

// --- Dashboard ---
async function fetchAllLogs() {
    const querySnapshot = await getDocs(collection(db, "exerciseLogs"));
    allLogs = [];
    querySnapshot.forEach((doc) => allLogs.push(doc.data()));
    updateDashboard();
}

function updateDashboard() {
    if(!document.getElementById('dashboard').classList.contains('active-view')) return;

    document.getElementById('dash-total-workouts').textContent = allLogs.length;

    // Find most trained muscle
    const muscleCounts = {};
    allLogs.forEach(log => {
        const ex = exercises.find(e => e.id === log.exerciseId);
        if(ex) {
            muscleCounts[ex.muscleGroup] = (muscleCounts[ex.muscleGroup] || 0) + 1;
        }
    });
    
    let mostTrained = '-';
    let max = 0;
    for (const [muscle, count] of Object.entries(muscleCounts)) {
        if (count > max) { max = count; mostTrained = muscle; }
    }
    document.getElementById('dash-most-trained').textContent = mostTrained;

    // Recent Activity (Last 5)
    const recentList = document.getElementById('recent-activity-list');
    recentList.innerHTML = '';
    
    const sortedLogs = [...allLogs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);
    
    sortedLogs.forEach(log => {
        const ex = exercises.find(e => e.id === log.exerciseId);
        if(!ex) return;
        
        const div = document.createElement('div');
        div.style.padding = '1rem'; div.style.background = 'var(--bg-card)'; 
        div.style.marginBottom = '0.5rem'; div.style.borderRadius = '8px'; div.style.boxShadow = 'var(--shadow)';
        div.innerHTML = `<strong>${ex.name}</strong> - ${log.weight}kg x ${log.reps} reps (${log.sets} sets) <span style="float:right; color:var(--text-muted); font-size:0.8rem;">${log.date}</span>`;
        recentList.appendChild(div);
    });
}