/**
 * Patients — Gestión de pacientes (admin/recepcionista)
 */

const debouncedSearchPatients = debounce(() => {
    const q = document.getElementById('patient-search')?.value || '';
    loadPatientsList(q);
}, 300);

function renderPatientsTable() {
    const tbody = document.getElementById('patients-body');
    if (!tbody) return;

    if (!allPatients || allPatients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary">No se encontraron pacientes</td></tr>';
        return;
    }

    tbody.innerHTML = allPatients.map(p => `
        <tr>
            <td><strong>${p.nombre_completo}</strong></td>
            <td>${p.dni}</td>
            <td>${p.telefono || '—'}</td>
            <td>${p.email || '—'}</td>
            <td>${p.obra_social || '—'}</td>
            <td>
                <div class="table-actions">
                    <button class="btn btn-outline btn-sm" onclick="openPatientModal(${p.id})" title="Editar">✏️</button>
                    <button class="btn btn-secondary btn-sm" onclick="showPatientDetail(${p.id})" title="Ver detalle">📋</button>
                </div>
            </td>
        </tr>
    `).join('');
}

function openPatientModal(patientId = null) {
    document.getElementById('patient-modal-title').textContent = patientId ? 'Editar Paciente' : 'Nuevo Paciente';
    document.getElementById('pat-id').value = '';
    document.getElementById('pat-name').value = '';
    document.getElementById('pat-dni').value = '';
    document.getElementById('pat-birth').value = '';
    document.getElementById('pat-gender').value = '';
    document.getElementById('pat-phone').value = '';
    document.getElementById('pat-email').value = '';
    document.getElementById('pat-address').value = '';
    document.getElementById('pat-insurance').value = '';
    document.getElementById('pat-affiliate').value = '';

    if (patientId) {
        const p = allPatients.find(pat => pat.id === patientId);
        if (p) {
            document.getElementById('pat-id').value = p.id;
            document.getElementById('pat-name').value = p.nombre_completo;
            document.getElementById('pat-dni').value = p.dni;
            document.getElementById('pat-birth').value = p.fecha_nacimiento || '';
            document.getElementById('pat-gender').value = p.genero || '';
            document.getElementById('pat-phone').value = p.telefono || '';
            document.getElementById('pat-email').value = p.email || '';
            document.getElementById('pat-address').value = p.direccion || '';
            document.getElementById('pat-insurance').value = p.obra_social || '';
            document.getElementById('pat-affiliate').value = p.numero_afiliado || '';
        }
    }

    openModal('modal-patient');
}

async function savePatient() {
    const id = document.getElementById('pat-id').value;
    const data = {
        nombre_completo: document.getElementById('pat-name').value.trim(),
        dni: document.getElementById('pat-dni').value.trim(),
        fecha_nacimiento: document.getElementById('pat-birth').value || null,
        genero: document.getElementById('pat-gender').value || null,
        telefono: document.getElementById('pat-phone').value || null,
        email: document.getElementById('pat-email').value || null,
        direccion: document.getElementById('pat-address').value || null,
        obra_social: document.getElementById('pat-insurance').value || null,
        numero_afiliado: document.getElementById('pat-affiliate').value || null,
    };

    if (!data.nombre_completo || !data.dni) {
        showToast('Nombre completo y DNI son obligatorios', 'warning');
        return;
    }

    try {
        if (id) {
            await api.put(`/patients/${id}`, data);
            showToast('Paciente actualizado correctamente', 'success');
        } else {
            await api.post('/patients', data);
            showToast('Paciente creado correctamente', 'success');
        }
        closeModal('modal-patient');
        loadPatientsList();
        loadOverview();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function showPatientDetail(patientId) {
    const body = document.getElementById('patient-detail-body');
    const title = document.getElementById('patient-detail-title');
    body.innerHTML = '<div class="loading-spinner"></div>';
    openModal('modal-patient-detail');

    try {
        const [patient, records, appointments] = await Promise.all([
            api.get(`/patients/${patientId}`),
            api.get(`/patients/${patientId}/clinical-records`),
            api.get(`/patients/${patientId}/appointments`),
        ]);

        title.textContent = patient.nombre_completo;

        let html = '';

        // Info del paciente
        html += `
        <div class="card mb-2" style="box-shadow: none; border: 1px solid var(--border);">
            <div class="card-header"><h3>👤 Datos Personales</h3></div>
            <div class="card-body">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;">
                    <div><strong>DNI:</strong> ${patient.dni}</div>
                    <div><strong>Teléfono:</strong> ${patient.telefono || '—'}</div>
                    <div><strong>Email:</strong> ${patient.email || '—'}</div>
                    <div><strong>Género:</strong> ${patient.genero || '—'}</div>
                    <div><strong>F. Nacimiento:</strong> ${formatDate(patient.fecha_nacimiento)}</div>
                    <div><strong>Dirección:</strong> ${patient.direccion || '—'}</div>
                    <div><strong>Obra Social:</strong> ${patient.obra_social || '—'}</div>
                    <div><strong>Nro. Afiliado:</strong> ${patient.numero_afiliado || '—'}</div>
                </div>
            </div>
        </div>`;

        // Historia Clínica
        html += `
        <div class="card mb-2" style="box-shadow: none; border: 1px solid var(--border);">
            <div class="card-header">
                <h3>🏥 Historia Clínica</h3>
                <button class="btn btn-secondary btn-sm" onclick="openAddRecordForm(${patientId})">+ Agregar</button>
            </div>
            <div class="card-body" id="clinical-records-content">`;

        if (records && records.length > 0) {
            records.forEach(r => {
                let attachHtml = '';
                if (r.archivo_url) {
                    attachHtml = `<div style="margin-top:8px"><a href="${r.archivo_url}" target="_blank" style="display:inline-flex; align-items:center; gap:8px; padding:6px 12px; background:#e2e8f0; border-radius:6px; font-size:0.85rem; text-decoration:none; color:var(--primary-color)"><i class="fa-solid fa-paperclip"></i> Ver PDF/Estudio Clínico</a></div>`;
                }

                html += `
                <div class="record-item" style="border-left: 2px solid var(--primary-color); padding-left: 14px; margin-bottom: 20px; position:relative;">
                    <div style="position:absolute; left:-7px; top:4px; width:12px; height:12px; border-radius:50%; background:var(--primary-color);"></div>
                    <div class="record-date font-semibold" style="color:var(--primary-color)">${formatDate(r.fecha)}</div>
                    <div class="record-diagnosis mt-1"><b>Diagnóstico:</b> ${r.diagnostico || 'Sin diagnóstico'}</div>
                    ${r.observaciones ? `<div class="record-notes text-sm mt-1" style="white-space: pre-line"><b>Evolución:</b><br>${r.observaciones}</div>` : ''}
                    ${r.pedidos_medicos ? `<div class="record-orders text-sm mt-1" style="white-space: pre-line; color:#2c7a7b;"><b>Pedidos Médicos:</b><br>${r.pedidos_medicos}</div>` : ''}
                    ${attachHtml}
                </div>`;
            });
        } else {
            html += '<p class="text-secondary">Sin registros clínicos</p>';
        }

        html += `
            <div id="add-record-form" style="display: none; margin-top: 1rem; padding: 1rem; background: var(--bg); border-radius: var(--radius);">
                <h4 class="mb-1">Nuevo Registro</h4>
                <div class="form-group">
                    <label>Fecha</label>
                    <input type="date" id="record-date" value="${todayISO()}">
                </div>
                <div class="form-group">
                    <label>Diagnóstico</label>
                    <input type="text" id="record-diagnosis" placeholder="Diagnóstico">
                </div>
                <div class="form-group">
                    <label>Observaciones</label>
                    <textarea id="record-notes" placeholder="Observaciones..."></textarea>
                </div>
                <button class="btn btn-primary btn-sm" onclick="saveClinicalRecord(${patientId})">Guardar Registro</button>
            </div>
            </div>
        </div>`;

        // Historial de turnos
        html += `
        <div class="card" style="box-shadow: none; border: 1px solid var(--border);">
            <div class="card-header"><h3>📅 Historial de Turnos</h3></div>
            <div class="card-body">`;

        if (appointments && appointments.length > 0) {
            html += '<div class="table-container"><table><thead><tr><th>Fecha</th><th>Hora</th><th>Médico</th><th>Motivo</th><th>Estado</th></tr></thead><tbody>';
            appointments.forEach(a => {
                html += `<tr>
                    <td>${formatDate(a.fecha)}</td>
                    <td>${formatTime(a.hora)}</td>
                    <td>${a.doctor?.nombre_completo || '—'}</td>
                    <td>${a.motivo || '—'}</td>
                    <td>${estadoBadge(a.estado)}</td>
                </tr>`;
            });
            html += '</tbody></table></div>';
        } else {
            html += '<p class="text-secondary">Sin turnos registrados</p>';
        }

        html += '</div></div>';

        body.innerHTML = html;
    } catch (err) {
        body.innerHTML = `<p class="text-secondary">Error al cargar datos: ${err.message}</p>`;
    }
}

function openAddRecordForm(patientId) {
    const form = document.getElementById('add-record-form');
    if (form) form.style.display = 'block';
}

async function saveClinicalRecord(patientId) {
    const data = {
        fecha: document.getElementById('record-date').value,
        diagnostico: document.getElementById('record-diagnosis').value || null,
        observaciones: document.getElementById('record-notes').value || null,
    };

    if (!data.fecha) {
        showToast('La fecha es obligatoria', 'warning');
        return;
    }

    try {
        await api.post(`/patients/${patientId}/clinical-records`, data);
        showToast('Registro clínico guardado', 'success');
        showPatientDetail(patientId); // Refresh
    } catch (err) {
        showToast(err.message, 'error');
    }
}
