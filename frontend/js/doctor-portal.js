// Lógica para el Portal del Médico

let docUser = null;
let todayAppointments = [];
let selectedAppointment = null;
let currentPatientHistory = [];

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Check auth
    docUser = requireAuth(["medico"]);
    if (!docUser) return;

    setupDocUI();
    loadAgenda();
});

function setupDocUI() {
    const nameEl = document.getElementById("doc-user-name");
    const avatarEl = document.getElementById("doc-user-avatar");
    const greetingEl = document.getElementById("doc-greeting-name");
    const dateEl = document.getElementById("doc-topbar-date");

    const firstName = docUser.nombre.split(" ")[0];
    const lastName = docUser.nombre.split(" ").slice(1).join(" ");

    console.log("Doc User:", docUser);
    console.log("First Name:", firstName);
    console.log("Last Name:", lastName);

    if (nameEl) nameEl.textContent = `${firstName} ${lastName}`;
    if (greetingEl) greetingEl.textContent = `${firstName} ${lastName}`;
    if (avatarEl) avatarEl.textContent = firstName.charAt(0).toUpperCase();

    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString("es-AR", {
            weekday: "long",
            day: "numeric",
            month: "long",
        });
    }
}

async function loadAgenda() {
    const agendaList = document.getElementById("agenda-list");
    agendaList.innerHTML = `<div class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i><p>Cargando turnos...</p></div>`;

    try {
        const today = new Date().toISOString().split("T")[0];
        // En un entorno de producción, filtraríamos solo por la fecha de hoy.
        // Como son datos de semilla variados, traemos los turnos recientes asignados a él y filtramos

        let url = `/appointments?medico_id=${docUser.medico_id}`;
        const data = await api.get(url);

        // Filtramos solo pendientes o confirmados, o los de hoy
        todayAppointments = data
            .filter((a) => a.estado !== "cancelado")
            .sort((a, b) => {
                if (a.fecha === b.fecha) return a.hora.localeCompare(b.hora);
                return a.fecha.localeCompare(b.fecha);
            });

        renderAgenda();
    } catch (error) {
        showToast(`Error al cargar agenda: ${error.message}`, "error");
        agendaList.innerHTML = `<div class="empty-state text-error"><i class="fa-solid fa-circle-exclamation"></i><p>No se pudo cargar la agenda.</p></div>`;
    }
}

function renderAgenda() {
    const agendaList = document.getElementById("agenda-list");

    if (todayAppointments.length === 0) {
        agendaList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-mug-hot"></i>
                <h3>No hay turnos agendados</h3>
                <p>No tenés pacientes asignados hoy.</p>
            </div>
        `;
        return;
    }

    let html = "";
    const today = new Date().toISOString().split("T")[0];

    todayAppointments.forEach((app) => {
        const isToday = app.fecha === today;
        const dateBadge = isToday
            ? '<span class="badge badge-primary" style="font-size:0.7rem">HOY</span>'
            : `<span class="badge" style="font-size:0.7rem">${app.fecha}</span>`;
        const stateColor =
            app.estado === "confirmado"
                ? "success"
                : app.estado === "completado"
                  ? ""
                  : "warning";

        html += `
            <div class="appointment-card" id="app-card-${app.id}" onclick="selectAppointment(${app.id})">
                <div>
                    <div class="appointment-time">${app.hora.substring(0, 5)} ${dateBadge}</div>
                    <div style="font-weight:600; font-size:1.1rem">${app.patient.nombre_completo}</div>
                    <div class="text-sm text-light">DNI: ${app.patient.dni} | Motivo: ${app.motivo || "Consulta general"}</div>
                </div>
                <div style="text-align: right;">
                    <span class="badge badge-${stateColor}" style="display:block; margin-bottom:8px;">${app.estado.toUpperCase()}</span>
                    ${app.estado === "en_espera" ? `<button class="btn btn-outline btn-sm" style="font-size:0.7rem; padding:4px 8px;" onclick="event.stopPropagation(); llamarTurno(${app.id})">📣 Llamar</button>` : ""}
                    ${app.estado === "llamando" ? `<span style="font-size:0.75rem; color:#d97706; font-weight:bold; animation: pulse 1s infinite;">Llamando...</span>` : ""}
                </div>
            </div>
        `;
    });

    agendaList.innerHTML = html;
}

async function selectAppointment(id) {
    // Quitar active de cards anteriores
    document
        .querySelectorAll(".appointment-card")
        .forEach((el) => el.classList.remove("active"));
    document.getElementById(`app-card-${id}`).classList.add("active");

    selectedAppointment = todayAppointments.find((a) => a.id === id);
    if (!selectedAppointment) return;

    renderConsultorioHeader();

    // Cargar historial
    try {
        currentPatientHistory = await api.get(
            `/patients/${selectedAppointment.paciente_id}/clinical-records`,
        );
        renderConsultorioContent();
    } catch (e) {
        showToast("No se pudo cargar la historia clínica", "error");
    }
}

function renderConsultorioHeader() {
    const header = document.getElementById("consultorio-header");
    header.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start">
            <div>
                <h2 class="h2">${selectedAppointment.patient.nombre_completo}</h2>
                <p class="text-sm text-light">
                    O.S: ${selectedAppointment.patient.obra_social || "Particular"} -
                    Afiliado: ${selectedAppointment.patient.numero_afiliado || "-"} <br>
                    Motivo actual: <b>${selectedAppointment.motivo || "Consulta general"}</b>
                </p>
            </div>
            ${
                selectedAppointment.estado !== "completado"
                    ? `<button class="btn btn-primary btn-sm" onclick="showNewRecordForm()">+ Redactar Atención</button>`
                    : `<span class="badge badge-success"><i class="fa-solid fa-check"></i> Completado</span>`
            }
        </div>
    `;
}

function renderConsultorioContent() {
    const content = document.getElementById("consultorio-content");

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

    let html = `<h4 class="h4" style="margin-bottom:16px;">Historial Previo</h4><div class="history-timeline">`;

    currentPatientHistory.forEach((record) => {
        let attachHtml = "";
        if (record.archivo_url) {
            attachHtml = `<a href="${record.archivo_url}" target="_blank" class="attachment-link"><i class="fa-solid fa-paperclip"></i> Ver Documento Adjunto</a>`;
        }

        html += `
            <div class="history-item">
                <div class="text-sm font-semibold" style="color:var(--primary-color)">${formatDate(record.fecha)}</div>
                <div style="background:var(--bg-color); padding:16px; border-radius:8px; margin-top:8px; border:1px solid var(--border-color)">
                    <div style="margin-bottom:8px"><b>Diagnóstico:</b> ${record.diagnostico}</div>
                    ${record.observaciones ? `<div class="text-sm mb-2" style="white-space: pre-line"><b>Notas:</b><br>${record.observaciones}</div>` : ""}
                    ${record.pedidos_medicos ? `<div class="text-sm mb-2" style="white-space: pre-line; color:#2c7a7b;"><b>Pedidos Médicos:</b><br>${record.pedidos_medicos}</div>` : ""}
                    ${attachHtml}
                </div>
            </div>
        `;
    });

    html += `</div>`;
    content.innerHTML = html;
}

function showNewRecordForm() {
    const content = document.getElementById("consultorio-content");
    const today = new Date().toISOString().split("T")[0];

    content.innerHTML = `
        <div style="background:#fff; border:1px solid var(--border-color); border-radius:12px; padding:20px; box-shadow:0 4px 6px rgba(0,0,0,0.05)">
            <h3 class="h3 mb-4">Nueva Atención Médica</h3>

            <form id="record-form">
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
                    <textarea id="doc-obs" class="form-input" rows="3" placeholder="Detalle clínico de la sesión..."></textarea>
                </div>

                <div class="form-group">
                    <label class="form-label">Pedidos Médicos / Recetas (Opcional)</label>
                    <textarea id="doc-pedidos" class="form-input" rows="2" placeholder="Indicaciones de anteojos, estudios, mediación..."></textarea>
                </div>

                <div class="form-group">
                    <label class="form-label">Subir Adjunto (PDF o Imagen)</label>
                    <input type="file" id="doc-file" accept=".pdf,.png,.jpg,.jpeg" class="form-input" style="padding-top:10px;">
                    <p class="text-sm text-light mt-1">Límite sugerido 5MB. Recetas firmadas u OCT guardado.</p>
                </div>

                <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:24px;">
                    <button type="button" class="btn" style="background:#e2e8f0; color:#475569" onclick="renderConsultorioContent()">Cancelar</button>
                    <button type="submit" class="btn btn-primary" id="btn-save-record">Guardar Atención y Completar Turno</button>
                </div>
            </form>
        </div>
    `;

    document
        .getElementById("record-form")
        .addEventListener("submit", async (e) => {
            e.preventDefault();

            const btnNode = document.getElementById("btn-save-record");
            const originalText = btnNode.textContent;
            btnNode.innerHTML =
                '<i class="fa-solid fa-spinner fa-spin"></i> Guardando...';
            btnNode.disabled = true;

            try {
                // 1. Manejar el archivo si lo subieron
                let archivo_url = null;
                const fileInput = document.getElementById("doc-file");
                if (fileInput.files.length > 0) {
                    const formData = new FormData();
                    formData.append("file", fileInput.files[0]);

                    // Fetch the upload API route explicitly due to multipart
                    const token = getToken();
                    const uploadRes = await fetch("/api/upload", {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                        body: formData,
                    });
                    if (!uploadRes.ok) {
                        const err = await uploadRes.json();
                        throw new Error(err.detail || "Fallo upload");
                    }
                    const uploadData = await uploadRes.json();
                    archivo_url = uploadData.url;
                }

                // 2. Armar objeto para Clinical Record
                const recordPayload = {
                    fecha: document.getElementById("doc-fecha").value,
                    diagnostico: document.getElementById("doc-diag").value,
                    observaciones:
                        document.getElementById("doc-obs").value || null,
                    pedidos_medicos:
                        document.getElementById("doc-pedidos").value || null,
                    archivo_url: archivo_url,
                };

                // Crear el registro clínico en la API
                await api.post(
                    `/patients/${selectedAppointment.paciente_id}/clinical-records`,
                    recordPayload,
                );

                // 3. Modificar el turno a completado
                await api.put(`/appointments/${selectedAppointment.id}`, {
                    estado: "completado",
                });

                showToast("Atención registrada exitosamente", "success");

                // Recargar datos actualizados
                await loadAgenda();
                // Mantener activo visualmente si es completado (al volver a cargarse desaparecen si así se programó
                // pero actualmente los re ordenamos).
                currentPatientHistory = await api.get(
                    `/patients/${selectedAppointment.paciente_id}/clinical-records`,
                );
                selectedAppointment.estado = "completado";
                renderConsultorioHeader();
                renderConsultorioContent();
            } catch (error) {
                showToast(`Error al guardar: ${error.message}`, "error");
                btnNode.textContent = originalText;
                btnNode.disabled = false;
            }
        });
}

// Update the render content to call the fallback override defined in extras
function renderConsultorioContentBase() {
    if (typeof renderConsultorioContent === "function") {
        return renderConsultorioContent();
    }
}

async function llamarTurno(appId) {
    try {
        // First check for today's assignment
        const today = new Date().toISOString().split("T")[0];
        const assignments = await api.get(
            `/assignments?medico_id=${docUser.medico_id}&fecha=${today}`,
        );

        if (assignments.length === 0) {
            showToast(
                "No podés llamar pacientes: Administración no te asignó un Consultorio hoy.",
                "error",
            );
            return;
        }

        await api.put(`/appointments/${appId}`, { estado: "llamando" });
        showToast(
            `Llamando paciente a ${assignments[0].consultorio_numero}`,
            "info",
        );
        loadAgenda();
    } catch (err) {
        showToast("Error al llamar: " + err.message, "error");
    }
}
function logout() {
    removeToken();
    window.location.href = "/index.html";
}
