/**
 * Dashboard — Lógica del panel principal (admin/recepcionista)
 */

// Estado global
let currentUser = null;
let allDoctors = [];
let allPatients = [];

document.addEventListener('DOMContentLoaded', () => {
    // Verificar auth
    currentUser = requireAuth(['admin', 'recepcionista']);
    if (!currentUser) return;

    // Setup UI
    setupUserInfo();
    setupDate();

    // Ocultar sección de médicos si no es admin
    if (currentUser.rol !== 'admin') {
        const navDoctors = document.getElementById('nav-doctors');
        if (navDoctors) navDoctors.style.display = 'none';
    }

    // Cargar datos iniciales
    loadOverview();
    loadDoctorsList();
    loadPatientsList();
});

function setupUserInfo() {
    const nameEl = document.getElementById('user-name');
    const roleEl = document.getElementById('user-role');
    const avatarEl = document.getElementById('user-avatar');

    if (nameEl) {
        const firstName = currentUser.nombre.split(' ')[0];
        nameEl.textContent = firstName;
    }
    if (roleEl) {
        roleEl.textContent = currentUser.rol.charAt(0).toUpperCase() + currentUser.rol.slice(1);
    }
    if (avatarEl) {
        avatarEl.textContent = currentUser.nombre.charAt(0).toUpperCase();
    }
}

function setupDate() {
    const dateEl = document.getElementById('topbar-date');
    if (dateEl) {
        const now = new Date();
        dateEl.textContent = now.toLocaleDateString('es-AR', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
    }
}

function logout() {
    removeToken();
    window.location.href = '/';
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ---- Navegación por secciones ----
const sectionTitles = {
    overview: 'Panel General',
    appointments: 'Gestión de Turnos',
    patients: 'Gestión de Pacientes',
    doctors: 'Gestión de Médicos',
    assignments: 'Asignación de Consultorios',
    absences: 'Gestión de Ausencias'
};

function switchSection(sectionId, navElement) {
    // Ocultar todas las secciones
    document.querySelectorAll('.section-panel').forEach(p => p.classList.remove('active'));
    // Mostrar la seleccionada
    const panel = document.getElementById(`section-${sectionId}`);
    if (panel) panel.classList.add('active');

    // Actualizar nav activo
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    if (navElement) navElement.classList.add('active');

    // Título
    const titleEl = document.getElementById('page-title');
    if (titleEl) titleEl.textContent = sectionTitles[sectionId] || sectionId;

    // Cerrar sidebar en mobile
    document.getElementById('sidebar').classList.remove('open');

    // Cargar datos si es necesario
    if (sectionId === 'appointments') {
        initCalendar();
        loadAppointments();
    } else if (sectionId === 'patients') {
        loadPatientsList();
    } else if (sectionId === 'doctors') {
        loadDoctorsList();
    } else if (sectionId === 'assignments') {
        loadAssignments();
    } else if (sectionId === 'absences') {
        loadAbsences();
    }
}

// ---- Overview / Stats ----
async function loadOverview() {
    try {
        const stats = await api.get('/appointments/stats');
        document.getElementById('stat-patients').textContent = stats.total_pacientes;
        document.getElementById('stat-today').textContent = stats.turnos_hoy;
        document.getElementById('stat-pending').textContent = stats.turnos_pendientes;
        document.getElementById('stat-doctors').textContent = stats.total_medicos;

        // Badge
        const badge = document.getElementById('pending-badge');
        if (badge && stats.turnos_pendientes > 0) {
            badge.textContent = stats.turnos_pendientes;
            badge.style.display = 'inline';
        }

        // Turnos de hoy
        try {
            await Promise.all([
                loadTodayAppointments(),
                loadTomorrowAppointments()
            ]);
        } catch (error) {
            console.error('Error loading overview:', error);
        }
    } catch (err) {
        console.error('Error loading stats:', err);
    }
}

async function loadTodayAppointments() {
    const today = todayISO();
    try {
        const appointments = await api.get(`/appointments?fecha_desde=${today}&fecha_hasta=${today}`);
        const tbody = document.getElementById('today-appointments-body');
        if (!appointments || appointments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary">No hay turnos para hoy</td></tr>';
            return;
        }
        tbody.innerHTML = appointments.map(a => renderAppointmentRow(a)).join('');
    } catch (err) {
        console.error('Error loading today appointments:', err);
    }
}

async function loadTomorrowAppointments() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = tomorrow.toISOString().split('T')[0];
    
    try {
        const appointments = await api.get(`/appointments?fecha_desde=${tomorrowISO}&fecha_hasta=${tomorrowISO}`);
        const tbody = document.getElementById('tomorrow-appointments-body');
        if (!tbody) return;
        
        if (!appointments || appointments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary">No hay turnos para mañana</td></tr>';
            return;
        }
        tbody.innerHTML = appointments.map(a => renderAppointmentRow(a)).join('');
    } catch (err) {
        console.error('Error loading tomorrow appointments:', err);
    }
}

function renderAppointmentRow(a) {
    return `
        <tr>
            <td><strong>${formatTime(a.hora)}</strong></td>
            <td>${a.patient?.nombre_completo || '—'}</td>
            <td>${a.doctor?.nombre_completo || '—'}</td>
            <td>${a.motivo || '—'}</td>
            <td>${estadoBadge(a.estado)}</td>
            <td>
                <div class="flex gap-1">
                    ${a.estado === 'revision'
                        ? `<button class="btn btn-primary btn-sm" onclick="approveAppointment(${a.id})" title="Aprobar Solicitud">👍 Aprobar</button>`
                        : ''}
                    ${(a.estado === 'pendiente' || a.estado === 'confirmado') 
                        ? `<button class="btn btn-success btn-sm" onclick="marcarPresencia(${a.id})" title="Recepcionar">🔔 Recibir</button>`
                        : ''}
                    ${a.estado === 'pendiente'
                        ? `<button class="btn btn-outline btn-sm" onclick="confirmAppointment(${a.id})" title="Confirmar Turno">✔️ Conf.</button>`
                        : ''}
                    ${(a.estado !== 'cancelado' && a.estado !== 'completado')
                        ? `<button class="btn btn-danger btn-sm" onclick="cancelAppointment(${a.id})" title="Cancelar Turno">🗑️ Canc.</button>`
                        : ''}
                </div>
            </td>
        </tr>
    `;
}

async function approveAppointment(id) {
    if (!confirm('¿Desea APROBAR esta solicitud de turno?')) return;
    try {
        await api.post(`/appointments/actions/${id}/approve`);
        showToast('Turno aprobado con éxito', 'success');
        loadOverview();
        if (typeof loadAppointments === 'function') loadAppointments();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function confirmAppointment(id) {
    if (!confirm('¿Confirma este turno en nombre del paciente?')) return;
    try {
        await api.post(`/appointments/actions/${id}/confirm`);
        showToast('Turno confirmado', 'success');
        loadOverview();
        if (typeof loadAppointments === 'function') loadAppointments();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function cancelAppointment(id) {
    if (!confirm('¿Seguro que desea CANCELAR este turno?')) return;
    try {
        await api.post(`/appointments/actions/${id}/cancel`);
        showToast('Turno cancelado', 'success');
        loadOverview();
        if (typeof loadAppointments === 'function') loadAppointments();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function marcarPresencia(appId) {
    if (!confirm('¿Marcar al paciente como PRESENTE en la clínica?')) return;
    try {
        await api.put(`/appointments/${appId}`, { estado: 'en_espera' });
        showToast('Paciente ingresado a Sala de Espera', 'success');
        loadOverview();
    } catch (err) {
        showToast('Error al recepcionar: ' + err.message, 'error');
    }
}

// Cargar listas de médicos y pacientes para selects
async function loadDoctorsList() {
    try {
        allDoctors = await api.get('/doctors');
        populateDoctorSelects();
        renderDoctorsTable();
    } catch (err) {
        console.error('Error loading doctors:', err);
    }
}

async function loadPatientsList(search = '') {
    try {
        const query = search ? `?search=${encodeURIComponent(search)}` : '';
        allPatients = await api.get(`/patients${query}`);
        populatePatientSelects();
        renderPatientsTable();
    } catch (err) {
        console.error('Error loading patients:', err);
    }
}

function populateDoctorSelects() {
    // Filter dropdown
    const filterDoc = document.getElementById('filter-doctor');
    if (filterDoc) {
        const currentVal = filterDoc.value;
        filterDoc.innerHTML = '<option value="">Todos los médicos</option>' +
            allDoctors.map(d => `<option value="${d.id}">${d.nombre_completo} — ${d.especialidad}</option>`).join('');
        filterDoc.value = currentVal;
    }
    // Appointment modal
    const aptDoc = document.getElementById('apt-doctor');
    if (aptDoc) {
        aptDoc.innerHTML = '<option value="">Seleccionar médico</option>' +
            allDoctors.map(d => `<option value="${d.id}">${d.nombre_completo} — ${d.especialidad}</option>`).join('');
    }
}

function populatePatientSelects() {
    const aptPat = document.getElementById('apt-patient');
    if (aptPat) {
        aptPat.innerHTML = '<option value="">Seleccionar paciente</option>' +
            allPatients.map(p => `<option value="${p.id}">${p.nombre_completo} — DNI: ${p.dni}</option>`).join('');
    }
}
