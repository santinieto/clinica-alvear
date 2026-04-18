/**
 * Utilidades compartidas — Centro Oftalmológico Alvear
 */

// ---- Formateo de fechas y horas ----

function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateLong(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatTime(timeStr) {
    if (!timeStr) return '—';
    // timeStr puede ser "HH:MM:SS" o "HH:MM"
    return timeStr.substring(0, 5);
}

function todayISO() {
    return new Date().toISOString().split('T')[0];
}

function getWeekDates(referenceDate) {
    const d = new Date(referenceDate);
    const day = d.getDay(); // 0=Dom
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Ajustar a Lunes
    const monday = new Date(d);
    monday.setDate(diff);

    const dates = [];
    for (let i = 0; i < 7; i++) {
        const date = new Date(monday);
        date.setDate(monday.getDate() + i);
        dates.push(date);
    }
    return dates;
}

function dateToISO(d) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DAY_NAMES_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];


// ---- Toast Notifications ----

function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span class="toast-icon">${icons[type] || icons.info}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close" onclick="this.parentElement.classList.add('removing'); setTimeout(() => this.parentElement.remove(), 300)">✕</button>
    `;

    container.appendChild(toast);

    // Auto-remove después de 4 segundos
    setTimeout(() => {
        if (toast.parentElement) {
            toast.classList.add('removing');
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}


// ---- Modal helpers ----

function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }
}

// Cerrar modal al hacer clic fuera
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay') && e.target.classList.contains('active')) {
        e.target.classList.remove('active');
        document.body.style.overflow = '';
    }
});


// ---- Badge de estado ----

function estadoBadge(estado) {
    const labels = {
        revision: 'Pendiente de Aprobación',
        pendiente: 'Pendiente',
        confirmado: 'Confirmado',
        en_espera: 'En Sala de Espera',
        llamando: 'Llamando',
        cancelado: 'Cancelado',
        completado: 'Completado',
    };
    return `<span class="badge badge-${estado}">${labels[estado] || estado}</span>`;
}


// ---- Debounce ----

function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}


// ---- Verificar autenticación ----

function requireAuth(allowedRoles = []) {
    const token = getToken();
    const user = getUser();

    if (!token || !user) {
        window.location.href = '/';
        return null;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.rol)) {
        // Redirigir según rol
        if (user.rol === 'paciente') {
            window.location.href = '/patient-portal.html';
        } else if (user.rol === 'medico') {
            window.location.href = '/doctor-portal.html';
        } else {
            window.location.href = '/dashboard.html';
        }
        return null;
    }

    return user;
}
