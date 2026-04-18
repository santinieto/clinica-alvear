/**
 * Auth — Login y manejo de sesión
 */

document.addEventListener('DOMContentLoaded', () => {
    // Si ya está autenticado, redirigir
    const token = getToken();
    const user = getUser();
    if (token && user) {
        if (user.rol === 'paciente') {
            window.location.href = '/patient-portal.html';
        } else if (user.rol === 'medico') {
            window.location.href = '/doctor-portal.html';
        } else {
            window.location.href = '/dashboard.html';
        }
        return;
    }

    // Login form
    const form = document.getElementById('login-form');
    if (form) {
        form.addEventListener('submit', handleLogin);
    }
});

async function handleLogin(e) {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const errorEl = document.getElementById('login-error');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        errorEl.textContent = 'Completá email y contraseña';
        errorEl.style.display = 'block';
        return;
    }

    btn.classList.add('loading');
    btn.disabled = true;
    errorEl.style.display = 'none';

    try {
        const result = await api.post('/auth/login', { email, password });
        if (result && result.access_token) {
            setToken(result.access_token);
            setUser(result.user);

            // Redirigir según rol
            if (result.user.rol === 'paciente') {
                window.location.href = '/patient-portal.html';
            } else {
                window.location.href = '/dashboard.html';
            }
        }
    } catch (error) {
        errorEl.textContent = error.message || 'Error al iniciar sesión';
        errorEl.style.display = 'block';
    } finally {
        btn.classList.remove('loading');
        btn.disabled = false;
    }
}
