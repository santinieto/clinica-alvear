/**
 * Patient Portal — Portal de autogestión del paciente
 */

let ppUser = null;
let ppAppointments = [];
let ppDoctors = [];

// Estado del wizard de nuevo turno
let ppSelectedDoctor = null;
let ppSelectedDate = null;
let ppSelectedTime = null;

document.addEventListener('DOMContentLoaded', () => {
    ppUser = requireAuth(['paciente']);
    if (!ppUser) return;

    setupPortalUI();
    loadMyAppointments();
});

function setupPortalUI() {
    const nameEl = document.getElementById('pp-user-name');
    const avatarEl = document.getElementById('pp-user-avatar');
    const dateEl = document.getElementById('pp-topbar-date');

    if (nameEl) {
        const firstName = ppUser.nombre.split(' ')[0];
        nameEl.textContent = firstName;
    }
    if (avatarEl) {
        avatarEl.textContent = ppUser.nombre.charAt(0).toUpperCase();
    }
    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString('es-AR', {
            weekday: 'long', day: 'numeric', month: 'long'
        });
    }
    
    // Also capitalize the generic role indicator if it exists
    const roleEl = document.querySelector('.user-role');
    if (roleEl) {
        roleEl.textContent = ppUser.rol.charAt(0).toUpperCase() + ppUser.rol.slice(1);
    }
}

function ppLogout() {
    removeToken();
    window.location.href = '/';
}

function ppToggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ---- Navegación ----
const ppSectionTitles = {
    'my-appointments': 'Mis Turnos',
    'new-appointment': 'Solicitar Turno',
    'my-records': 'Historia Clínica',
    'my-profile': 'Mis Datos',
};

function ppSwitchSection(sectionId, navEl) {
    document.querySelectorAll('.section-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById(`section-${sectionId}`);
    if (panel) panel.classList.add('active');

    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    if (navEl) navEl.classList.add('active');

    const title = document.getElementById('pp-page-title');
    if (title) title.textContent = ppSectionTitles[sectionId] || '';

    document.getElementById('sidebar').classList.remove('open');

    // Load data
    if (sectionId === 'my-appointments') loadMyAppointments();
    if (sectionId === 'new-appointment') loadDoctorsForBooking();
    if (sectionId === 'my-records') loadMyRecords();
    if (sectionId === 'my-profile') loadMyProfile();
}

// ---- Mis Turnos ----
async function loadMyAppointments() {
    const container = document.getElementById('pp-appointments-list');
    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        ppAppointments = await api.get('/appointments/my');
        ppFilterAppointments('upcoming', document.querySelector('.tab-btn.active'));
    } catch (err) {
        container.innerHTML = `<div class="empty-state"><p>Error al cargar turnos: ${err.message}</p></div>`;
    }
}

function ppFilterAppointments(filter, tabEl) {
    // Update tab UI
    document.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
    if (tabEl) tabEl.classList.add('active');

    const container = document.getElementById('pp-appointments-list');
    const today = todayISO();

    let filtered = ppAppointments;
    if (filter === 'upcoming') {
        filtered = ppAppointments.filter(a => a.fecha >= today && a.estado !== 'cancelado');
    } else if (filter === 'past') {
        filtered = ppAppointments.filter(a => a.fecha < today || a.estado === 'completado');
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📅</div>
                <p>No tenés turnos ${filter === 'upcoming' ? 'próximos' : filter === 'past' ? 'pasados' : ''}</p>
                <button class="btn btn-primary btn-sm" onclick="ppSwitchSection('new-appointment', document.querySelector('[data-section=new-appointment]'))">
                    Solicitar un turno
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.map(a => `
        <div class="card mb-1" style="overflow: hidden;">
            <div class="card-body flex items-center justify-between gap-2" style="flex-wrap: wrap;">
                <div style="flex: 1; min-width: 200px;">
                    <div class="flex items-center gap-1 mb-1">
                        ${estadoBadge(a.estado)}
                        <span class="text-sm text-secondary">${formatDateLong(a.fecha)}</span>
                    </div>
                    <div style="font-size: 1.1rem; font-weight: 700;">
                        🕐 ${formatTime(a.hora)} — ${a.doctor?.nombre_completo || ''}
                    </div>
                    <div class="text-sm text-secondary mt-1">
                        ${a.doctor?.especialidad || ''} ${a.motivo ? '• ' + a.motivo : ''}
                    </div>
                </div>
                <div class="flex gap-1">
                    ${(() => {
                        // Solo se puede confirmar si ya fue aprobado (estado 'pendiente')
                        if (a.estado !== 'pendiente') return '';
                        const aptDate = new Date(`${a.fecha}T${a.hora}`);
                        const now = new Date();
                        const diffHours = (aptDate - now) / (1000 * 3600);
                        if (diffHours > 0 && diffHours <= 24) {
                            return `<button class="btn btn-success btn-sm" onclick="ppConfirmAttendance(${a.id})">Confirmar Asistencia</button>`;
                        }
                        return '';
                    })()}
                    ${(a.estado === 'pendiente' || a.estado === 'confirmado') && a.fecha >= today
                        ? `<button class="btn btn-danger btn-sm" onclick="ppCancelAppointment(${a.id})">Cancelar</button>`
                        : ''}
                </div>
            </div>
        </div>
    `).join('');
}

async function ppConfirmAttendance(id) {
    if (!confirm('¿Confirma que asistirá a este turno?')) return;
    try {
        await api.post(`/appointments/actions/${id}/confirm`);
        showToast('Turno confirmado con éxito', 'success');
        loadMyAppointments();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function ppCancelAppointment(id) {
    if (!confirm('¿Seguro que querés cancelar este turno?')) return;
    try {
        await api.post(`/appointments/actions/${id}/cancel`);
        showToast('Turno cancelado', 'success');
        loadMyAppointments();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ---- Solicitar Turno (wizard) ----
async function loadDoctorsForBooking() {
    ppGoToStep(1);
    const container = document.getElementById('pp-doctors-list');
    container.innerHTML = '<div class="loading-spinner"></div>';

    try {
        ppDoctors = await api.get('/doctors');
        container.innerHTML = ppDoctors.map(d => `
            <div class="card mb-1" style="cursor: pointer; overflow: hidden;" onclick="ppSelectDoctor(${d.id})">
                <div class="card-body flex items-center gap-2">
                    <div style="width: 48px; height: 48px; border-radius: var(--radius); background: var(--primary-light); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0;">🩺</div>
                    <div>
                        <div style="font-weight: 700;">${d.nombre_completo}</div>
                        <div class="text-sm text-secondary">${d.especialidad}</div>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (err) {
        container.innerHTML = `<p class="text-secondary">Error al cargar médicos</p>`;
    }
}

function ppSelectDoctor(doctorId) {
    ppSelectedDoctor = ppDoctors.find(d => d.id === doctorId);
    if (!ppSelectedDoctor) return;

    document.getElementById('pp-selected-doctor-name').textContent =
        `${ppSelectedDoctor.nombre_completo} — ${ppSelectedDoctor.especialidad}`;

    // Set min date to today
    const dateInput = document.getElementById('pp-apt-date');
    dateInput.value = '';
    dateInput.min = todayISO();

    ppGoToStep(2);
}

async function ppLoadSlots() {
    ppSelectedDate = document.getElementById('pp-apt-date').value;
    if (!ppSelectedDate || !ppSelectedDoctor) return;

    document.getElementById('pp-selected-date-text').textContent =
        `${ppSelectedDoctor.nombre_completo} — ${formatDateLong(ppSelectedDate)}`;

    const grid = document.getElementById('pp-slots-grid');
    grid.innerHTML = '<div class="loading-spinner"></div>';

    ppGoToStep(3);

    try {
        const slots = await api.get(`/doctors/${ppSelectedDoctor.id}/available-slots?fecha=${ppSelectedDate}`);
        if (slots.length === 0) {
            grid.innerHTML = '<div class="empty-state"><div class="empty-icon">😔</div><p>No hay horarios disponibles para esta fecha</p></div>';
            return;
        }
        grid.innerHTML = slots.map(s => `
            <button class="slot-btn" onclick="ppSelectTime('${s.hora}', this)">
                ${formatTime(s.hora)}
            </button>
        `).join('');
    } catch (err) {
        grid.innerHTML = `<p class="text-secondary">Error al cargar horarios</p>`;
    }
}

function ppSelectTime(time, btn) {
    ppSelectedTime = time;
    // Highlight selected
    document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');

    // Go to confirm step
    document.getElementById('pp-confirm-doctor').textContent =
        `${ppSelectedDoctor.nombre_completo} — ${ppSelectedDoctor.especialidad}`;
    document.getElementById('pp-confirm-date').textContent = formatDateLong(ppSelectedDate);
    document.getElementById('pp-confirm-time').textContent = formatTime(ppSelectedTime);
    document.getElementById('pp-apt-reason').value = '';

    ppGoToStep(4);
}

async function ppConfirmAppointment() {
    const data = {
        paciente_id: ppUser.paciente_id,
        medico_id: ppSelectedDoctor.id,
        fecha: ppSelectedDate,
        hora: ppSelectedTime,
        motivo: document.getElementById('pp-apt-reason').value || null,
    };

    try {
        await api.post('/appointments', data);
        showToast('¡Turno solicitado exitosamente!', 'success');

        // Reset and go to my appointments
        ppSelectedDoctor = null;
        ppSelectedDate = null;
        ppSelectedTime = null;

        ppSwitchSection('my-appointments', document.querySelector('[data-section="my-appointments"]'));
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function ppGoToStep(stepNum) {
    // Update step indicators
    for (let i = 1; i <= 4; i++) {
        const step = document.getElementById(`step-${i}`);
        const content = document.getElementById(`step-content-${i}`);
        step.classList.remove('active', 'completed');
        content.style.display = 'none';

        if (i < stepNum) step.classList.add('completed');
        if (i === stepNum) step.classList.add('active');
    }
    document.getElementById(`step-content-${stepNum}`).style.display = 'block';
}

// ---- Historia Clínica ----
async function loadMyRecords() {
    const container = document.getElementById('pp-records-list');
    container.innerHTML = '<div class="loading-spinner"></div>';

    if (!ppUser.paciente_id) {
        container.innerHTML = '<p class="text-secondary">No se encontró información del paciente</p>';
        return;
    }

    try {
        const records = await api.get(`/patients/${ppUser.paciente_id}/clinical-records`);
        if (records.length === 0) {
            container.innerHTML = '<div class="empty-state"><div class="empty-icon">📋</div><p>No hay registros clínicos</p></div>';
            return;
        }
        container.innerHTML = records.map(r => `
            <div class="record-item">
                <div class="record-date">${formatDate(r.fecha)}</div>
                <div class="record-diagnosis">${r.diagnostico || 'Sin diagnóstico'}</div>
                <div class="record-notes">${r.observaciones || ''}</div>
            </div>
        `).join('');
    } catch (err) {
        container.innerHTML = `<p class="text-secondary">Error: ${err.message}</p>`;
    }
}

// ---- Mi Perfil ----
async function loadMyProfile() {
    const container = document.getElementById('pp-profile-content');
    container.innerHTML = '<div class="loading-spinner"></div>';

    if (!ppUser.paciente_id) {
        container.innerHTML = '<p class="text-secondary">No se encontró información del paciente</p>';
        return;
    }

    try {
        const p = await api.get(`/patients/${ppUser.paciente_id}`);
        container.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                <div class="form-group">
                    <label class="text-sm text-secondary">Nombre completo</label>
                    <p class="font-semibold">${p.nombre_completo}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">DNI</label>
                    <p class="font-semibold">${p.dni}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Fecha de nacimiento</label>
                    <p class="font-semibold">${formatDate(p.fecha_nacimiento)}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Género</label>
                    <p class="font-semibold">${p.genero || '—'}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Teléfono</label>
                    <p class="font-semibold">${p.telefono || '—'}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Email</label>
                    <p class="font-semibold">${p.email || '—'}</p>
                </div>
                <div class="form-group" style="grid-column: span 2;">
                    <label class="text-sm text-secondary">Dirección</label>
                    <p class="font-semibold">${p.direccion || '—'}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Obra Social / Prepaga</label>
                    <p class="font-semibold">${p.obra_social || '—'}</p>
                </div>
                <div class="form-group">
                    <label class="text-sm text-secondary">Nro. de Afiliado</label>
                    <p class="font-semibold">${p.numero_afiliado || '—'}</p>
                </div>
            </div>
            <p class="text-xs text-light mt-2">Para modificar tus datos, contactá a recepción.</p>
        `;
    } catch (err) {
        container.innerHTML = `<p class="text-secondary">Error: ${err.message}</p>`;
    }
}
