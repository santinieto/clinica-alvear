// Lógica del Turnero Público (TV de la Sala de Espera)

const API_BASE_URL = 'http://127.0.0.1:8000/api';
let lastCalledPatientId = null;

// Audio context (needs to be initialized on user interaction if we want sound, 
// for now we rely on the visual flash overlay).
// To add sound, receptionist can click once on the screen to enable audio.

function startClock() {
    setInterval(() => {
        const d = new Date();
        document.getElementById('clock').textContent = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    }, 1000);
}

async function fetchQueue() {
    try {
        const d = new Date().toISOString().split('T')[0];
        // Note: For TV We shouldn't need a token, but the route is currently protected.
        // In a real scenario we might have an API Key or Receptionist logs in. 
        // For local test, we'll try to read the token from localStorage (assume reception started the TV).
        const token = localStorage.getItem('alvear_token');
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/appointments?fecha_desde=${d}&fecha_hasta=${d}`, { headers });
        if (!res.ok) return;
        const appointments = await res.json();

        // 1. Encontrar pacientes "llamando" (ordenados por reciencia)
        const llamando = appointments.filter(a => a.estado === 'llamando');
        
        // Enhance "llamando" with room info
        for (let l of llamando) {
            try {
                const assignRes = await fetch(`${API_BASE_URL}/assignments?medico_id=${l.medico_id}&fecha=${d}`, { headers });
                if (assignRes.ok) {
                    const assignments = await assignRes.json();
                    if (assignments.length > 0) {
                        l.room = assignments[0].consultorio_numero;
                    }
                }
            } catch(ex) { console.error("Room fetch error", ex); }
        }

        // 2. Encontrar pacientes "en_espera"
        const enEspera = appointments.filter(a => a.estado === 'en_espera').sort((a,b) => a.hora.localeCompare(b.hora));

        updateUI(llamando, enEspera);

    } catch(e) {
        console.error("Turnero API error:", e);
    }
}

function updateUI(llamados, esperar) {
    // 1. Panel de Llamado (Top 1)
    const callZone = document.getElementById('calling-zone');
    if (llamados.length > 0) {
        const currentCall = llamados[llamados.length - 1]; // Tomar el último activado
        
        // Trigger visual flash if it's a NEW call
        if (currentCall.id !== lastCalledPatientId) {
            triggerCallAlert();
            lastCalledPatientId = currentCall.id;
        }

        callZone.innerHTML = `
            <div class="calling-title">Turno Actual</div>
            <div class="calling-card">
                <h1 class="calling-name">${currentCall.patient.nombre_completo}</h1>
                <div class="calling-doc">${currentCall.doctor.nombre_completo}</div>
                ${currentCall.room ? `<div style="font-size:3rem; margin-top:20px; background:rgba(0,0,0,0.2); padding:10px; border-radius:15px;">${currentCall.room}</div>` : ''}
            </div>
        `;
    } else {
        callZone.innerHTML = `<div style="font-size: 2rem; color: #64748b;">Aguarde a ser llamado...</div>`;
    }

    // 2. Panel de Espera
    const waitList = document.getElementById('waiting-list');
    if (esperar.length > 0) {
        waitList.innerHTML = esperar.slice(0, 8).map(e => `
            <div class="waiting-item">
                <div class="waiting-name">${e.patient.nombre_completo}</div>
                <div class="waiting-doc">${e.doctor.nombre_completo.split(' ').slice(-1)}</div>
            </div>
        `).join('');
    } else {
        waitList.innerHTML = `<div style="color: #64748b; font-size: 1.5rem;">Sala vacía</div>`;
    }
}

function triggerCallAlert() {
    const flash = document.getElementById('flash-overlay');
    flash.classList.remove('flash-active');
    void flash.offsetWidth; // Force reflow
    flash.classList.add('flash-active');
    
    // Aquí se reproduciría un sonido
    // const audio = new Audio('ding.mp3'); audio.play();
}

document.addEventListener('DOMContentLoaded', () => {
    startClock();
    // Poll every 3 seconds
    setInterval(fetchQueue, 3000);
    fetchQueue(); 
});
