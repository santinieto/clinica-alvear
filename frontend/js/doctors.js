/**
 * Doctors — ABM de médicos y configuración de disponibilidad
 */

const DAY_LABELS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

function renderDoctorsTable() {
    const tbody = document.getElementById('doctors-body');
    if (!tbody) return;

    if (!allDoctors || allDoctors.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary">No hay médicos registrados</td></tr>';
        return;
    }

    tbody.innerHTML = allDoctors.map(d => `
        <tr>
            <td><strong>${d.nombre_completo}</strong></td>
            <td>${d.matricula}</td>
            <td>${d.especialidad}</td>
            <td>${d.telefono || '—'}</td>
            <td>${d.email || '—'}</td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-outline btn-sm" onclick="openDoctorModal(${d.id})" title="Editar">✏️</button>
                    <button class="btn btn-secondary btn-sm" onclick="openAvailabilityConfig(${d.id})" title="Horarios">🕐</button>
                    ${currentUser?.rol === 'admin' ? `<button class="btn btn-danger btn-sm" onclick="deleteDoctor(${d.id})" title="Eliminar">🗑</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function openDoctorModal(doctorId = null) {
    document.getElementById('doctor-modal-title').textContent = doctorId ? 'Editar Médico' : 'Nuevo Médico';
    document.getElementById('doc-id').value = '';
    document.getElementById('doc-name').value = '';
    document.getElementById('doc-matricula').value = '';
    document.getElementById('doc-specialty').value = '';
    document.getElementById('doc-phone').value = '';
    document.getElementById('doc-email').value = '';
    document.getElementById('doc-availability-section').style.display = 'none';

    if (doctorId) {
        const d = allDoctors.find(doc => doc.id === doctorId);
        if (d) {
            document.getElementById('doc-id').value = d.id;
            document.getElementById('doc-name').value = d.nombre_completo;
            document.getElementById('doc-matricula').value = d.matricula;
            document.getElementById('doc-specialty').value = d.especialidad;
            document.getElementById('doc-phone').value = d.telefono || '';
            document.getElementById('doc-email').value = d.email || '';

            // Show availability section on edit
            document.getElementById('doc-availability-section').style.display = 'block';
            renderAvailabilityGrid(d.availabilities || []);
        }
    }

    openModal('modal-doctor');
}

function renderAvailabilityGrid(availabilities) {
    const grid = document.getElementById('doc-availability-grid');
    if (!grid) return;

    grid.innerHTML = DAY_LABELS.map((day, idx) => {
        const avail = availabilities.find(a => a.dia_semana === idx);
        const isActive = avail ? avail.activo : (idx < 5); // Default: L-V activo
        const horaInicio = avail ? avail.hora_inicio.substring(0, 5) : '08:00';
        const horaFin = avail ? avail.hora_fin.substring(0, 5) : '16:00';
        const duracion = avail ? avail.duracion_turno_min : 30;

        return `
        <div class="availability-row">
            <span class="day-label">${day}</span>
            <label class="toggle">
                <input type="checkbox" data-day="${idx}" class="avail-toggle" ${isActive ? 'checked' : ''}>
                <span class="slider"></span>
            </label>
            <input type="time" data-day="${idx}" class="avail-start" value="${horaInicio}" title="Hora inicio">
            <span>a</span>
            <input type="time" data-day="${idx}" class="avail-end" value="${horaFin}" title="Hora fin">
            <select data-day="${idx}" class="avail-duration" style="padding: 0.4rem; border: 1.5px solid var(--border); border-radius: var(--radius-sm); font-family: var(--font); font-size: 0.85rem;">
                <option value="15" ${duracion === 15 ? 'selected' : ''}>15 min</option>
                <option value="20" ${duracion === 20 ? 'selected' : ''}>20 min</option>
                <option value="30" ${duracion === 30 ? 'selected' : ''}>30 min</option>
                <option value="45" ${duracion === 45 ? 'selected' : ''}>45 min</option>
                <option value="60" ${duracion === 60 ? 'selected' : ''}>60 min</option>
            </select>
        </div>`;
    }).join('');
}

async function saveDoctor() {
    const id = document.getElementById('doc-id').value;
    const data = {
        nombre_completo: document.getElementById('doc-name').value.trim(),
        matricula: document.getElementById('doc-matricula').value.trim(),
        especialidad: document.getElementById('doc-specialty').value.trim(),
        telefono: document.getElementById('doc-phone').value || null,
        email: document.getElementById('doc-email').value || null,
    };

    if (!data.nombre_completo || !data.matricula || !data.especialidad) {
        showToast('Nombre, matrícula y especialidad son obligatorios', 'warning');
        return;
    }

    try {
        if (id) {
            await api.put(`/doctors/${id}`, data);

            // Also save availability
            const availData = collectAvailabilityData();
            await api.put(`/doctors/${id}/availability`, availData);

            showToast('Médico actualizado correctamente', 'success');
        } else {
            await api.post('/doctors', data);
            showToast('Médico creado correctamente', 'success');
        }
        closeModal('modal-doctor');
        loadDoctorsList();
        loadOverview();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function collectAvailabilityData() {
    const data = [];
    for (let day = 0; day < 7; day++) {
        const toggle = document.querySelector(`.avail-toggle[data-day="${day}"]`);
        const start = document.querySelector(`.avail-start[data-day="${day}"]`);
        const end = document.querySelector(`.avail-end[data-day="${day}"]`);
        const duration = document.querySelector(`.avail-duration[data-day="${day}"]`);

        if (toggle && start && end && duration) {
            data.push({
                dia_semana: day,
                hora_inicio: start.value + ':00',
                hora_fin: end.value + ':00',
                duracion_turno_min: parseInt(duration.value),
                activo: toggle.checked,
            });
        }
    }
    return data;
}

async function deleteDoctor(id) {
    if (!confirm('¿Seguro que querés eliminar este médico? Esta acción no se puede deshacer.')) return;
    try {
        await api.delete(`/doctors/${id}`);
        showToast('Médico eliminado', 'success');
        loadDoctorsList();
        loadOverview();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openAvailabilityConfig(doctorId) {
    // Shortcut: just open the doctor modal in edit mode
    openDoctorModal(doctorId);
}
