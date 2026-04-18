/**
 * API Client — Centro Oftalmológico Alvear
 * Wrapper para fetch con manejo de JWT y errores.
 */

const API_BASE = '/api';

/** Obtener token del localStorage */
function getToken() {
    return localStorage.getItem('alvear_token');
}

/** Guardar token */
function setToken(token) {
    localStorage.setItem('alvear_token', token);
}

/** Eliminar token */
function removeToken() {
    localStorage.removeItem('alvear_token');
    localStorage.removeItem('alvear_user');
}

/** Guardar datos del usuario */
function setUser(user) {
    localStorage.setItem('alvear_user', JSON.stringify(user));
}

/** Obtener datos del usuario */
function getUser() {
    const data = localStorage.getItem('alvear_user');
    return data ? JSON.parse(data) : null;
}

/**
 * Realiza una petición a la API.
 * Agrega el header Authorization con JWT automáticamente.
 */
async function apiRequest(method, endpoint, data = null) {
    const url = `${API_BASE}${endpoint}`;
    const headers = {
        'Content-Type': 'application/json',
    };

    const token = getToken();
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const options = { method, headers };
    if (data && method !== 'GET') {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(url, options);

        // Si es 401, redirigir al login
        if (response.status === 401) {
            removeToken();
            window.location.href = '/';
            return null;
        }

        // Si es 204 No Content
        if (response.status === 204) {
            return { success: true };
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.detail || 'Error en la solicitud');
        }

        return result;
    } catch (error) {
        if (error.message === 'Failed to fetch') {
            throw new Error('No se pudo conectar con el servidor');
        }
        throw error;
    }
}

// Métodos de conveniencia
const api = {
    get: (endpoint) => apiRequest('GET', endpoint),
    post: (endpoint, data) => apiRequest('POST', endpoint, data),
    put: (endpoint, data) => apiRequest('PUT', endpoint, data),
    patch: (endpoint, data) => apiRequest('PATCH', endpoint, data),
    delete: (endpoint) => apiRequest('DELETE', endpoint),
};
