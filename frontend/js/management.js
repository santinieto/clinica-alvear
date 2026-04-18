/**
 * Management — Lógica para asignaciones de consultorio y ausencias (admin/recepcionista)
 */

async function loadAssignments() {
    const filterDate = document.getElementById('assign-date-filter').value || todayISO();
    const tbody = document.getElementById('assignments-body');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary">Cargando...</td></tr>';

    try {
        const assignments = await api.get(`/assignments?fecha=${filterDate}`);
        // We also need doctors linked to their IDs to show names properly 
        // if the API doesn't join (in this case it doesn't from the schema looks like it only returns IDs)
        // However, allDoctors is global in dashboard.js
        
        if (assignments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary">No hay consultorios asignados para esta fecha</td></tr>';
            return;
        }

        tbody.innerHTML = assignments.map(a => {
            const doc = allDoctors.find(d => d.id === a.medico_id);
            return `
                <tr>
                    <td><strong>${doc ? doc.nombre_completo : 'Médico ID: ' + a.medico_id}</strong></td>
                    <td>${doc ? doc.especialidad : '—'}</td>
                    <td>${formatDate(a.fecha)}</td>
                    <td><span class="badge badge-primary">${a.consultorio_numero}</span></td>
                    <td>
                        <button class="btn btn-ghost btn-sm" onclick="deleteAssignment(${a.id})">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showToast('Error al cargar asignaciones', 'error');
    }
}

function openAssignmentModal() {
    // Populate doctor select
    const select = document.getElementById('assign-doctor');
    select.innerHTML = allDoctors.map(d => `<option value="${d.id}">${d.nombre_completo}</option>`).join('');
    document.getElementById('assign-date').value = todayISO();
    openModal('modal-assignment');
}

async function saveAssignment() {
    const data = {
        medico_id: parseInt(document.getElementById('assign-doctor').value),
        fecha: document.getElementById('assign-date').value,
        consultorio_numero: document.getElementById('assign-room').value
    };

    try {
        await api.post('/assignments', data);
        showToast('Asignación guardada con éxito', 'success');
        closeModal('modal-assignment');
        loadAssignments();
    } catch (err) {
        showToast(`Error: ${err.message}`, 'error');
    }
}

// --- Absences ---

async function loadAbsences() {
    const tbody = document.getElementById('absences-body');
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary">Cargando...</td></tr>';

    try {
        const absences = await api.get('/absences');
        // We'll need a list of all system users to show names
        const users = await api.get('/auth/users'); // Assuming this exists or we use a custom one
        
        if (absences.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary">No hay ausencias registradas</td></tr>';
            return;
        }

        tbody.innerHTML = absences.map(a => {
            const user = users.find(u => u.id === a.user_id);
            return `
                <tr>
                    <td><strong>${user ? user.nombre : 'Usuario ID: ' + a.user_id}</strong></td>
                    <td>${new Date(a.fecha_inicio).toLocaleString()}</td>
                    <td>${new Date(a.fecha_fin).toLocaleString()}</td>
                    <td>${a.motivo || '—'}</td>
                    <td>
                        <button class="btn btn-ghost btn-sm" onclick="deleteAbsence(${a.id})">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        console.error(err);
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-error">Error al cargar ausencias</td></tr>';
    }
}

async function openAbsenceModal() {
    const select = document.getElementById('abs-user');
    try {
        const users = await api.get('/auth/users');
        select.innerHTML = users.map(u => `<option value="${u.id}">${u.nombre} (${u.rol})</option>`).join('');
        openModal('modal-absence');
    } catch (err) {
        showToast('No se pudo cargar la lista de usuarios', 'error');
    }
}

async function saveAbsence() {
    const data = {
        user_id: parseInt(document.getElementById('abs-user').value),
        fecha_inicio: document.getElementById('abs-start').value,
        fecha_fin: document.getElementById('abs-end').value,
        motivo: document.getElementById('abs-reason').value
    };

    try {
        await api.post('/absences', data);
        showToast('Ausencia registrada exitosamente. Turnos cancelados si aplica.', 'success');
        closeModal('modal-absence');
        loadAbsences();
    } catch (err) {
        showToast(`Error: ${err.message}`, 'error');
    }
}
