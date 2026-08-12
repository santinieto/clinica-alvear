/**
 * Appointments — Calendario semanal y CRUD de turnos
 */

let currentWeekStart = new Date();
let calendarAppointments = [];

// Inicializar el lunes de la semana actual
function initCalendar() {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    currentWeekStart = new Date(now);
    currentWeekStart.setDate(diff);
    currentWeekStart.setHours(0, 0, 0, 0);
    renderCalendar();
}

function changeWeek(direction) {
    currentWeekStart.setDate(currentWeekStart.getDate() + 7 * direction);
    renderCalendar();
}

function goToToday() {
    initCalendar();
}

async function renderCalendar() {
    const grid = document.getElementById("calendar-grid");
    if (!grid) return;

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(currentWeekStart);
        d.setDate(currentWeekStart.getDate() + i);
        weekDates.push(d);
    }

    // Update title
    const titleEl = document.getElementById("calendar-title");
    const startMonth = MONTH_NAMES[weekDates[0].getMonth()];
    const endMonth = MONTH_NAMES[weekDates[6].getMonth()];
    const year = weekDates[0].getFullYear();
    titleEl.textContent =
        startMonth === endMonth
            ? `${weekDates[0].getDate()} — ${weekDates[6].getDate()} ${startMonth} ${year}`
            : `${weekDates[0].getDate()} ${startMonth} — ${weekDates[6].getDate()} ${endMonth} ${year}`;

    // Fetch appointments for this week
    const from = dateToISO(weekDates[0]);
    const to = dateToISO(weekDates[6]);
    try {
        calendarAppointments = await api.get(
            `/appointments?fecha_desde=${from}&fecha_hasta=${to}`,
        );
    } catch (err) {
        calendarAppointments = [];
    }

    const today = todayISO();
    const hours = [];
    for (let h = 8; h <= 21; h++) {
        hours.push(`${String(h).padStart(2, "0")}:00`);
    }

    let html = "";

    // Header row
    html += '<div class="cal-header">Hora</div>';
    weekDates.forEach((d, i) => {
        const iso = dateToISO(d);
        const isToday = iso === today;
        html += `<div class="cal-header ${isToday ? "today" : ""}">
            <div class="cal-day-name">${DAY_NAMES[i]}</div>
            <div class="cal-day-num">${d.getDate()}</div>
        </div>`;
    });

    // Time rows
    hours.forEach((hour) => {
        html += `<div class="cal-time">${hour}</div>`;
        weekDates.forEach((d) => {
            const iso = dateToISO(d);
            const hourInt = parseInt(hour);
            // Find appointments in this slot
            const slotAppts = calendarAppointments.filter((a) => {
                const aptHour = parseInt(a.hora.substring(0, 2));
                return a.fecha === iso && aptHour === hourInt;
            });

            html += `<div class="cal-cell" onclick="openNewAppointmentModal('${iso}', '${hour}')">`;
            slotAppts.forEach((a) => {
                html += `<div class="cal-appointment ${a.estado}" onclick="event.stopPropagation(); editAppointment(${a.id})" title="${a.patient?.nombre_completo || ""} — ${a.motivo || ""}">
                    ${formatTime(a.hora)} ${a.patient?.nombre_completo?.split(" ")[0] || ""}
                </div>`;
            });
            html += "</div>";
        });
    });

    grid.innerHTML = html;
}

// ---- Listado con filtros ----
async function loadAppointments() {
    const tbody = document.getElementById("appointments-body");
    if (!tbody) return;

    const dateFrom = document.getElementById("filter-date-from")?.value;
    const dateTo = document.getElementById("filter-date-to")?.value;
    const doctorId = document.getElementById("filter-doctor")?.value;
    const status = document.getElementById("filter-status")?.value;

    let query = "?";
    if (dateFrom) query += `fecha_desde=${dateFrom}&`;
    if (dateTo) query += `fecha_hasta=${dateTo}&`;
    if (doctorId) query += `medico_id=${doctorId}&`;
    if (status) query += `estado=${status}&`;

    try {
        const appointments = await api.get(`/appointments${query}`);
        if (!appointments || appointments.length === 0) {
            tbody.innerHTML =
                '<tr><td colspan="8" class="text-center text-secondary">No se encontraron turnos</td></tr>';
            return;
        }

        const today = todayISO();
        tbody.innerHTML = appointments
            .map(
                (a) => `
            <tr>
                <td>${formatDate(a.fecha)}</td>
                <td><strong>${formatTime(a.hora)}</strong></td>
                <td>${a.patient?.nombre_completo || "—"}</td>
                <td>${a.patient?.dni || "—"}</td>
                <td>${a.doctor?.nombre_completo || "—"}</td>
                <td>${a.motivo || "—"}</td>
                <td>${estadoBadge(a.estado)}</td>
                <td>
                    <div class="table-actions">
                        ${
                            a.estado === "revision"
                                ? `<button class="btn btn-primary btn-sm" onclick="approveAppointment(${a.id})" title="Aprobar Solicitud">👍</button>`
                                : ""
                        }
                        ${
                            a.fecha === today &&
                            (a.estado === "pendiente" ||
                                a.estado === "confirmado")
                                ? `<button class="btn btn-success btn-sm" onclick="marcarPresencia(${a.id})" title="Recepcionar">🔔</button>`
                                : ""
                        }
                        ${
                            a.estado === "pendiente"
                                ? `<button class="btn btn-success btn-sm" onclick="confirmAppointment(${a.id})" title="Confirmar">✔️</button>`
                                : ""
                        }
                        <button class="btn btn-outline btn-sm" onclick="editAppointment(${a.id})" title="Editar">✏️</button>
                        ${
                            a.estado !== "cancelado" &&
                            a.estado !== "completado"
                                ? `<button class="btn btn-danger btn-sm" onclick="cancelAppointment(${a.id})" title="Cancelar">✕</button>`
                                : ""
                        }
                    </div>
                </td>
            </tr>
        `,
            )
            .join("");
    } catch (err) {
        showToast("Error al cargar turnos: " + err.message, "error");
    }
}

// ---- CRUD Turnos ----
function openNewAppointmentModal(fecha = "", hora = "") {
    document.getElementById("appointment-modal-title").textContent =
        "Nuevo Turno";
    document.getElementById("apt-id").value = "";
    document.getElementById("apt-patient").value = "";
    document.getElementById("apt-doctor").value = "";
    document.getElementById("apt-date").value = fecha || "";
    document.getElementById("apt-time").innerHTML =
        '<option value="">Seleccioná fecha y médico</option>';
    document.getElementById("apt-reason").value = "";
    document.getElementById("apt-notes").value = "";
    document.getElementById("apt-status-group").style.display = "none";

    if (hora) {
        // Pre-select time if coming from calendar click
        const timeSelect = document.getElementById("apt-time");
        timeSelect.innerHTML = `<option value="${hora}:00">${hora.substring(0, 5)}</option>`;
        timeSelect.value = `${hora}:00`;
    }

    openModal("modal-appointment");
}

async function editAppointment(id) {
    try {
        const apt = await api.get(`/appointments/${id}`);
        document.getElementById("appointment-modal-title").textContent =
            "Editar Turno";
        document.getElementById("apt-id").value = apt.id;
        document.getElementById("apt-patient").value = apt.paciente_id;
        document.getElementById("apt-doctor").value = apt.medico_id;
        document.getElementById("apt-date").value = apt.fecha;
        document.getElementById("apt-reason").value = apt.motivo || "";
        document.getElementById("apt-notes").value = apt.observaciones || "";

        // Show status field for edit
        document.getElementById("apt-status-group").style.display = "block";
        document.getElementById("apt-status").value = apt.estado;

        // Load available slots
        await loadAvailableSlots();
        document.getElementById("apt-time").value = apt.hora;

        openModal("modal-appointment");
    } catch (err) {
        showToast("Error al cargar turno: " + err.message, "error");
    }
}

async function saveAppointment() {
    const id = document.getElementById("apt-id").value;
    const data = {
        paciente_id: parseInt(document.getElementById("apt-patient").value),
        medico_id: parseInt(document.getElementById("apt-doctor").value),
        fecha: document.getElementById("apt-date").value,
        hora: document.getElementById("apt-time").value,
        motivo: document.getElementById("apt-reason").value || null,
        observaciones: document.getElementById("apt-notes").value || null,
    };

    if (!data.paciente_id || !data.medico_id || !data.fecha || !data.hora) {
        showToast("Completá todos los campos obligatorios", "warning");
        return;
    }

    try {
        if (id) {
            // Update
            const updateData = {
                fecha: data.fecha,
                hora: data.hora,
                motivo: data.motivo,
                observaciones: data.observaciones,
                estado: document.getElementById("apt-status").value,
            };
            await api.put(`/appointments/${id}`, updateData);
            showToast("Turno actualizado correctamente", "success");
        } else {
            await api.post("/appointments", data);
            showToast("Turno creado correctamente", "success");
        }
        closeModal("modal-appointment");
        loadAppointments();
        renderCalendar();
        loadOverview();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function approveAppointment(id) {
    if (!confirm("¿Desea APROBAR esta solicitud de turno?")) return;
    try {
        await api.post(`/appointments/actions/${id}/approve`);
        showToast("Turno aprobado", "success");
        loadAppointments();
        loadOverview();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function confirmAppointment(id) {
    if (!confirm("¿Confirma este turno en nombre del paciente?")) return;
    try {
        await api.post(`/appointments/actions/${id}/confirm`);
        showToast("Turno confirmado", "success");
        loadAppointments();
        renderCalendar();
        loadOverview();
    } catch (err) {
        showToast(err.message, "error");
    }
}

async function cancelAppointment(id) {
    if (!confirm("¿Seguro que querés cancelar este turno?")) return;
    try {
        await api.post(`/appointments/actions/${id}/cancel`);
        showToast("Turno cancelado", "success");
        loadAppointments();
        renderCalendar();
        loadOverview();
    } catch (err) {
        showToast(err.message, "error");
    }
}

// ---- Slots disponibles ----
function onAptDoctorChange() {
    loadAvailableSlots();
}

function onAptDateChange() {
    loadAvailableSlots();
}

async function loadAvailableSlots() {
    const doctorId = document.getElementById("apt-doctor").value;
    const fecha = document.getElementById("apt-date").value;
    const timeSelect = document.getElementById("apt-time");

    if (!doctorId || !fecha) {
        timeSelect.innerHTML =
            '<option value="">Seleccioná fecha y médico</option>';
        return;
    }

    try {
        const slots = await api.get(
            `/doctors/${doctorId}/available-slots?fecha=${fecha}`,
        );
        if (slots.length === 0) {
            timeSelect.innerHTML =
                '<option value="">Sin horarios disponibles</option>';
        } else {
            timeSelect.innerHTML =
                '<option value="">Seleccionar horario</option>' +
                slots
                    .map(
                        (s) =>
                            `<option value="${s.hora}">${formatTime(s.hora)}</option>`,
                    )
                    .join("");
        }
    } catch (err) {
        timeSelect.innerHTML =
            '<option value="">Error al cargar horarios</option>';
    }
}
