// Expanded Doctor Portal Logic

// --- Tab Switching ---
function switchTab(tabId) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.getElementById('nav-' + tabId).classList.add('active');

    document.getElementById('view-agenda').style.display = tabId === 'agenda' ? 'grid' : 'none';
    document.getElementById('view-pacientes').style.display = tabId === 'pacientes' ? 'block' : 'none';

    if (tabId === 'pacientes') {
        loadPatientsList();
    }
}

// --- Patient Browsing ---
let allPatientsDoc = [];
const debouncedSearchPatients = debounce(() => {
    const q = document.getElementById('doc-patient-search')?.value || '';
    loadPatientsList(q);
}, 300);

async function loadPatientsList(query = '') {
    const tbody = document.getElementById('doc-patients-body');
    tbody.innerHTML = '<tr><td colspan="4" class="text-center">Cargando...</td></tr>';
    try {
        let url = '/patients';
        if (query) url += `?search=${encodeURIComponent(query)}`;
        allPatientsDoc = await api.get(url);
        
        if (allPatientsDoc.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-secondary">No se encontraron pacientes</td></tr>';
            return;
        }

        tbody.innerHTML = allPatientsDoc.map(p => `
            <tr>
                <td><strong>${p.nombre_completo}</strong></td>
                <td>${p.dni}</td>
                <td>${p.obra_social || 'Particular'}</td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="viewPatientHistoryOnly(${p.id})">🔍 Ver Historial</button>
                </td>
            </tr>
        `).join('');
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-error text-center">Error: ${e.message}</td></tr>`;
    }
}

async function viewPatientHistoryOnly(patientId) {
    const p = allPatientsDoc.find(x => x.id === patientId);
    if (!p) return;

    // Load their history in the consultorio view, hiding agenda
    switchTab('agenda'); 
    document.querySelector('.agenda-panel').style.display = 'none';
    document.getElementById('view-agenda').style.gridTemplateColumns = '1fr';
    
    document.querySelectorAll('.appointment-card').forEach(el => el.classList.remove('active'));
    selectedAppointment = null; // We are not attaching to an appointment

    document.getElementById('consultorio-header').innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start">
            <div>
                <button class="btn btn-outline btn-sm mb-2" onclick="closePatientHistoryOnly()"><i class="fa-solid fa-arrow-left"></i> Volver a Buscador</button>
                <h2 class="h2">${p.nombre_completo}</h2>
                <p class="text-sm text-light">Revisión Libre de Historial</p>
            </div>
            <button class="btn btn-primary btn-sm" onclick="showNewRecordFormManual(${patientId})">+ Agregar Nota Libre</button>
        </div>
    `;

    try {
        currentPatientHistory = await api.get(`/patients/${patientId}/clinical-records`);
        renderConsultorioContent(patientId);
    } catch (e) {
        showToast('No se pudo cargar la historia', 'error');
    }
}

window.closePatientHistoryOnly = function() {
    document.querySelector('.agenda-panel').style.display = 'flex';
    document.getElementById('view-agenda').style.gridTemplateColumns = '380px 1fr';
    switchTab('pacientes');
};

// Override original renderConsultorioContent to handle edit buttons and standalone patientId
function renderConsultorioContent(patientIdFallback = null) {
    const content = document.getElementById('consultorio-content');
    
    if (currentPatientHistory.length === 0) {
        content.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-file-medical"></i>
                <h3>Sin Historia Clínica</h3>
                <p>El paciente no tiene registros previos.</p>
            </div>
        `;
        return;
    }

    let html = `<h4 class="h4" style="margin-bottom:16px;">Historial Clínico</h4><div class="history-timeline">`;
    
    currentPatientHistory.forEach(record => {
        let attachHtml = '';
        if (record.archivo_url) {
            attachHtml = `<div style="margin-top:8px"><a href="${record.archivo_url}" target="_blank" class="attachment-link"><i class="fa-solid fa-paperclip"></i> Ver Documento Adjunto</a></div>`;
        }

        // Show edit button only if medico_id matches current docUser
        let editHtml = '';
        if (record.medico_id === docUser.medico_id || docUser.rol === 'admin') {
            const rawRecord = encodeURIComponent(JSON.stringify(record));
            editHtml = `<button class="btn btn-outline btn-sm mt-2" onclick="openEditRecord('${rawRecord}', ${record.paciente_id})">✏️ Editar Mis Notas</button>`;
        }

        html += `
            <div class="history-item">
                <div class="text-sm font-semibold" style="color:var(--primary-color)">${formatDate(record.fecha)}</div>
                <div style="background:var(--bg-color); padding:16px; border-radius:8px; margin-top:8px; border:1px solid var(--border-color)">
                    <div style="margin-bottom:8px"><b>Diagnóstico:</b> ${record.diagnostico}</div>
                    ${record.observaciones ? `<div class="text-sm mb-2" style="white-space: pre-line"><b>Evolución:</b><br>${record.observaciones}</div>` : ''}
                    ${record.pedidos_medicos ? `<div class="text-sm mb-2" style="white-space: pre-line; color:#2c7a7b;"><b>Pedidos Médicos:</b><br>${record.pedidos_medicos}</div>` : ''}
                    ${attachHtml}
                    ${editHtml}
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    content.innerHTML = html;
}

// --- Edit Clinical Record ---
function openEditRecord(encodedRecord, pacienteId) {
    const record = JSON.parse(decodeURIComponent(encodedRecord));
    
    document.getElementById('edit-record-id').value = record.id;
    document.getElementById('edit-record-paciente-id').value = pacienteId;
    document.getElementById('edit-diag').value = record.diagnostico || '';
    document.getElementById('edit-obs').value = record.observaciones || '';
    document.getElementById('edit-orders').value = record.pedidos_medicos || '';

    openModal('modal-edit-record');
}

document.getElementById('edit-record-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btnNode = document.getElementById('btn-update-record');
    btnNode.disabled = true;
    btnNode.textContent = "Guardando...";

    const recordId = document.getElementById('edit-record-id').value;
    const pacienteId = document.getElementById('edit-record-paciente-id').value;
    
    const payload = {
        diagnostico: document.getElementById('edit-diag').value,
        observaciones: document.getElementById('edit-obs').value || null,
        pedidos_medicos: document.getElementById('edit-orders').value || null
    };

    try {
        await api.put(`/patients/${pacienteId}/clinical-records/${recordId}`, payload);
        showToast('Cambios guardados con éxito', 'success');
        closeModal('modal-edit-record');
        
        // Refresh clinical view
        currentPatientHistory = await api.get(`/patients/${pacienteId}/clinical-records`);
        renderConsultorioContent(pacienteId);
    } catch(err) {
        showToast(`Error al guardar: ${err.message}`, 'error');
    } finally {
        btnNode.disabled = false;
        btnNode.textContent = "Guardar Cambios";
    }
});

function showNewRecordFormManual(patientId) {
    // Like showNewRecordForm but doesn't require selectedAppointment and doesn't mark appointment completed
    const content = document.getElementById('consultorio-content');
    const today = new Date().toISOString().split('T')[0];

    content.innerHTML = `
        <div style="background:#fff; border:1px solid var(--border-color); border-radius:12px; padding:20px; box-shadow:0 4px 6px rgba(0,0,0,0.05)">
            <h3 class="h3 mb-4">Nueva Atención Médica</h3>
            <form id="record-form-manual">
                <div class="form-group">
                    <label class="form-label">Fecha de Evaluación</label>
                    <input type="date" id="doc-fecha" class="form-input" value="${today}" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Diagnóstico Primario *</label>
                    <input type="text" id="doc-diag" class="form-input" placeholder="Ej. Miopía Leve" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Observaciones / Evolución</label>
                    <textarea id="doc-obs" class="form-input" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">Pedidos Médicos / Recetas (Opcional)</label>
                    <textarea id="doc-pedidos" class="form-input" rows="2"></textarea>
                </div>
                <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px;">
                    <button type="button" class="btn" style="background:#e2e8f0; color:#475569" onclick="renderConsultorioContent()">Cancelar</button>
                    <button type="submit" class="btn btn-primary" id="btn-save-record-manual">Guardar Atención</button>
                </div>
            </form>
        </div>
    `;

    document.getElementById('record-form-manual').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        try {
            const recordPayload = {
                fecha: document.getElementById('doc-fecha').value,
                diagnostico: document.getElementById('doc-diag').value,
                observaciones: document.getElementById('doc-obs').value || null,
                pedidos_medicos: document.getElementById('doc-pedidos').value || null
            };

            await api.post(`/patients/${patientId}/clinical-records`, recordPayload);
            showToast('Atención libre registrada exitosamente', 'success');
            
            currentPatientHistory = await api.get(`/patients/${patientId}/clinical-records`);
            renderConsultorioContent();

        } catch (error) {
            showToast(`Error al guardar: ${error.message}`, 'error');
        }
    });
}
