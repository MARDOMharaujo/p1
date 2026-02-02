
// Códigos de departamento generados dinámicamente
let DEPT_CODES = {}; // { DEPT001: "NombreDepto", ... }
const ADMIN_CODE = "Haraujo1324";

let reportData = []; // Aquí guardaremos los datos del Excel
let evaluations = []; // Aquí guardaremos lo que el gerente elija

// Al cargar la página, restaurar datos si existen en localStorage
if (localStorage.getItem('reportData')) {
    try {
        reportData = JSON.parse(localStorage.getItem('reportData'));
    } catch (e) { reportData = []; }
}
if (localStorage.getItem('DEPT_CODES')) {
    try {
        DEPT_CODES = JSON.parse(localStorage.getItem('DEPT_CODES'));
    } catch (e) { DEPT_CODES = {}; }
}

// Restaurar evaluaciones si existen en localStorage
if (localStorage.getItem('evaluations')) {
    try {
        evaluations = JSON.parse(localStorage.getItem('evaluations'));
    } catch (e) { evaluations = []; }
}

// Generar un código aleatorio de 6 letras mayúsculas
function randomCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}

// Sanear/normalizar URLs importadas desde el Excel
function sanitizeUrl(raw) {
    if (!raw && raw !== '') return '';
    let s = String(raw);
    // Buscar la primera aparición de http/https y devolver desde ahí (esto elimina prefijos como ": " o "file:///...:")
    const idx = s.toLowerCase().indexOf('http');
    if (idx !== -1) return s.slice(idx).trim();
    // Si no contiene http, eliminar prefijos comunes (espacios, dos puntos) y retornar
    return s.replace(/^[\s:\/\\]+/, '').trim();
}

// Mostrar una notificación tipo 'toast' en pantalla. Devuelve una Promise que se resuelve cuando desaparece.
function showNotification(message, duration = 3500) {
    return new Promise((resolve) => {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = 'toast';
        // Permitir saltos de línea en el mensaje
        toast.innerHTML = String(message).replace(/\n/g, '<br>');
        container.appendChild(toast);
        // Forzar reflow para activar la transición
        void toast.offsetWidth;
        toast.classList.add('show');
        // Ocultar y quitar después de `duration`
        setTimeout(() => {
            toast.classList.remove('show');
            toast.classList.add('hide');
            setTimeout(() => {
                toast.remove();
                if (container.children.length === 0) container.remove();
                resolve();
            }, 300);
        }, duration);
    });
}
// Generar códigos de departamento después de cargar el Excel
function generateDeptCodes() {
    const uniqueDepts = [...new Set(reportData.map(r => r.Departamento))];
    // Preserve existing codes: DEPT_CODES maps code -> dept
    const existingCodes = Object.assign({}, DEPT_CODES || {});
    const usedCodes = new Set(Object.keys(existingCodes));
    // Build reverse map dept -> code for quick lookup
    const deptToCode = {};
    Object.entries(existingCodes).forEach(([c, d]) => { deptToCode[d] = c; });

    // Ensure DEPT_CODES contains existing mappings, and add only new departments
    DEPT_CODES = Object.assign({}, existingCodes);
    uniqueDepts.forEach((dept) => {
        if (!deptToCode[dept]) {
            let code;
            do {
                code = randomCode();
            } while (usedCodes.has(code));
            usedCodes.add(code);
            DEPT_CODES[code] = dept;
            deptToCode[dept] = code;
        }
    });
    // Guardar en localStorage
    localStorage.setItem('DEPT_CODES', JSON.stringify(DEPT_CODES));
    console.log('Códigos de departamento generados/actualizados:', DEPT_CODES);
}

// Manejo de Login
function handleLogin() {
    const code = document.getElementById('access-code').value.trim();
    
    // Validar que se ingresó un código
    if (!code) {
        alert("Por favor ingrese un código de acceso");
        return;
    }
    
    // Verificar si es el código de administrador
    if (code === ADMIN_CODE) {
        showSection('admin-dashboard');
        document.getElementById('admin-init').classList.remove('hidden');
        // render admin summary when admin opens the dashboard
        try { renderAdminSummary(); } catch (e) { /* ignore if not available */ }
        return;
    }
    
    // Verificar si existen códigos de departamento cargados
    if (!DEPT_CODES || Object.keys(DEPT_CODES).length === 0) {
        alert("No hay códigos de departamento disponibles. El administrador debe cargar primero el archivo Excel con los datos.");
        return;
    }
    
    // Verificar si el código existe en los departamentos
    if (DEPT_CODES[code]) {
        const dept = DEPT_CODES[code];
        showSection('manager-dashboard');
        loadDepartmentReports(dept);
    } else {
        alert("Código inválido. Verifique el código con su administrador.");
    }
}

// Permitir enviar el formulario de login con la tecla Enter
const accessInput = document.getElementById && document.getElementById('access-code');
if (accessInput) {
    accessInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.keyCode === 13) {
            e.preventDefault();
            handleLogin();
        }
    });
}

// Render a summary table in the admin dashboard: total, evaluados, pendientes por departamento
function renderAdminSummary() {
    const container = document.getElementById('admin-summary');
    if (!container) return;
    // gather departments from reportData and DEPT_CODES
    const deptFromData = [...new Set(reportData.map(r => r.Departamento).filter(Boolean))];
    const mapped = Object.values(DEPT_CODES || {}).filter(Boolean);
    const departments = deptFromData.slice();
    mapped.forEach(d => { if (!departments.includes(d)) departments.push(d); });
    if (departments.length === 0) {
        container.innerHTML = '<div>No hay departamentos cargados.</div>';
        return;
    }
    const rows = departments.map(dept => {
        const total = reportData.filter(r => r.Departamento === dept).length;
        const evaluated = evaluations.filter(e => e.departamento === dept && e.status && e.status !== '').length;
        const pending = Math.max(0, total - evaluated);
        // find code for this department (DEPT_CODES maps code -> dept)
        const codeEntry = Object.entries(DEPT_CODES || {}).find(([c, d]) => d === dept);
        const code = codeEntry ? codeEntry[0] : '';
        return `<tr><td style="padding:6px 8px">${code}</td><td style="padding:6px 8px">${dept}</td><td style="padding:6px 8px;text-align:right">${total}</td><td style="padding:6px 8px;text-align:right">${evaluated}</td><td style="padding:6px 8px;text-align:right">${pending}</td></tr>`;
    }).join('');
    container.innerHTML = `
        <h3>Resumen por Departamento</h3>
        <table style="width:100%;border-collapse:collapse;border:1px solid rgba(0,0,0,0.06);">
            <thead><tr style="background:rgba(0,0,0,0.03)"><th style="text-align:left;padding:8px">Código</th><th style="text-align:left;padding:8px">Departamento</th><th style="padding:8px">Total</th><th style="padding:8px">Evaluados</th><th style="padding:8px">Pendientes</th></tr></thead>
            <tbody>${rows}</tbody>
        </table>
    `;
}

// Lectura de Excel
document.getElementById('excel-file').addEventListener('change', (e) => {
    const reader = new FileReader();
    reader.onload = (event) => {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        // Prefer the expected sheet name, else fall back to the first sheet
        const preferred = workbook.SheetNames.find(n => n.trim().toLowerCase() === 'powerbi_reportes' || n.trim().toLowerCase() === 'powerbi-reportes' || n.trim().toLowerCase() === 'powerbi reportes');
        const sheetName = preferred || workbook.SheetNames[0];
        if (!sheetName) {
            alert('No se encontraron hojas en el archivo.');
            return;
        }
        reportData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
        if (!preferred) {
            // notify admin that fallback happened
            console.warn(`Hoja 'PowerBI_Reportes' no encontrada. Usando hoja: ${sheetName}`);
        }
        if (!reportData || reportData.length === 0) {
            alert('El archivo se cargó pero no contiene filas en la hoja seleccionada.');
            return;
        }

        // Normalizar columna Departamento: buscar la clave que corresponde a 'departamento' (case/espacios insensibles)
        const sample = reportData[0];
        const deptKey = Object.keys(sample).find(k => k && k.trim().toLowerCase().replace(/\s+/g,'') === 'departamento');
        if (!deptKey) {
            alert('No se encontró la columna "Departamento" en el archivo. Asegúrate de que exista.');
            return;
        }
        // Crear/normalizar la propiedad `Departamento` en cada fila para que el resto del código la use
        reportData = reportData.map(row => ({ ...row, Departamento: row[deptKey] }));
        localStorage.setItem('reportData', JSON.stringify(reportData));
        
        // Generar códigos automáticamente al cargar el archivo
        generateDeptCodes();
        
        // Descargar automáticamente el archivo TXT con los códigos
        try {
            const lines = Object.entries(DEPT_CODES).map(([code, dept]) => `${code}: ${dept}`);
            const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'codigos_departamentos.txt';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        } catch (e) { console.error('Error al generar TXT de códigos', e); }
        
        // Actualizar resumen en el panel de admin si está visible
        try { renderAdminSummary(); } catch (e) { /* ignore */ }
        
        alert('Archivo cargado correctamente. Los códigos de departamento se generaron automáticamente y se descargaron en codigos_departamentos.txt. Los gerentes ya pueden acceder con sus códigos.');
    };
    reader.readAsArrayBuffer(e.target.files[0]);
});

// Guardar datos: generar códigos y descargar TXT (botón en admin)
function saveData() {
    if (!reportData || reportData.length === 0) {
        alert('No hay datos cargados. Primero sube el archivo Excel.');
        return;
    }
    // Generar/actualizar códigos usando la función existente
    generateDeptCodes();
    // Mostrar la lista de códigos generados en el panel admin
    const lista = Object.entries(DEPT_CODES).map(([code, dept]) => `<li><b>${code}</b>: ${dept}</li>`).join('');
    const target = document.getElementById('codigos-lista');
    if (target) target.innerHTML = `<h4>Códigos de acceso por departamento:</h4><ul>${lista}</ul>`;
    // Descargar TXT con los códigos
    try {
        const lines = Object.entries(DEPT_CODES).map(([code, dept]) => `${code}: ${dept}`);
        const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'codigos_departamentos.txt';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    } catch (e) { console.error('Error al generar TXT de códigos', e); }
    alert('Códigos generados y descargados en codigos_departamentos.txt');
}

function loadDepartmentReports(dept) {
    document.getElementById('dept-title').innerText = `Departamento: ${dept}`;
    const container = document.getElementById('report-list');
    container.innerHTML = "";
    const filtered = reportData.filter(r => r.Departamento === dept);
    if (filtered.length === 0) {
        container.innerHTML = '<div>No hay reportes para este departamento.</div>';
        return;
    }
    // Detectar el nombre real de la columna de reporte (puede variar por mayúsculas/minúsculas o espacios)
    const first = filtered[0];
    let reportNameKey = Object.keys(first).find(k => k.trim().toLowerCase().replace(/\s+/g,"") === "nombrereporte");
    if (!reportNameKey) reportNameKey = Object.keys(first)[1] || ""; // fallback a la segunda columna
    // Detectar columna Link (case-insensitive, ignorando espacios)
    let linkKey = Object.keys(first).find(k => k.trim().toLowerCase().replace(/\s+/g,"") === "link");
    filtered.forEach((report, index) => {
        const nombre = report[reportNameKey] || 'Reporte ' + (index+1);
        const rawLink = linkKey ? (report[linkKey] || '') : '';
        const link = sanitizeUrl(rawLink);
        const linkHtml = link ? `<a href="${link}" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:underline;margin-right:1rem;">Ver reporte</a>` : `<span style="color:rgba(0,0,0,0.5);margin-right:1rem;">Sin enlace</span>`;
        const div = document.createElement('div');
        div.className = 'report-item';
        // Identificador para permitir actualizar la visualización según la clasificación
        div.dataset.reporte = nombre;
        // left content
        const left = document.createElement('div');
        left.style.display = 'flex';
        left.style.alignItems = 'center';
        left.style.gap = '0.75rem';
        left.innerHTML = `${linkHtml}<span>${nombre}</span>`;
        // select element
        const select = document.createElement('select');
        const optEmpty = document.createElement('option'); optEmpty.value = ''; optEmpty.textContent = 'Evaluar...';
        const optB = document.createElement('option'); optB.value = 'Bajo'; optB.textContent = 'Bajo';
        const optM = document.createElement('option'); optM.value = 'Medio'; optM.textContent = 'Medio';
        const optC = document.createElement('option'); optC.value = 'Critico'; optC.textContent = 'Crítico';
        select.appendChild(optEmpty); select.appendChild(optB); select.appendChild(optM); select.appendChild(optC);
        // restore previous evaluation if exists
        const existing = evaluations.find(e => e.reporte === nombre && e.departamento === dept);
        if (existing) {
            select.value = existing.status || '';
            applyStatusClassToDiv(div, existing.status || '');
        }
        // on change, save evaluation including departamento
        select.addEventListener('change', () => saveEval(nombre, select.value, dept));

        div.appendChild(left);
        div.appendChild(select);
        container.appendChild(div);
    });
}

// Aplica / remueve clases visuales en el contenedor del reporte según el estado
function applyStatusClassToDiv(div, status) {
    if (!div) return;
    div.classList.remove('status-bajo', 'status-medio', 'status-critico');
    if (!status) return;
    const s = String(status).toLowerCase();
    if (s === 'bajo' || s === 'baja') div.classList.add('status-bajo');
    else if (s === 'medio' || s === 'media') div.classList.add('status-medio');
    else if (s === 'critico' || s === 'crítico' || s === 'critico') div.classList.add('status-critico');
}

function saveEval(reportName, value, departamento) {
    const index = evaluations.findIndex(e => e.reporte === reportName && e.departamento === departamento);
    const entry = { reporte: reportName, status: value, fecha: new Date().toLocaleDateString(), departamento: departamento };
    if (index > -1) evaluations[index] = Object.assign({}, evaluations[index], entry);
    else evaluations.push(entry);
    // Persistir evaluaciones para que el admin pueda descargarlas posteriormente
    try {
        localStorage.setItem('evaluations', JSON.stringify(evaluations));
    } catch (e) { console.error('Error guardando evaluaciones en localStorage', e); }
    // Actualizar visualmente el estado del reporte en el dashboard del gerente
    try {
        const list = document.getElementById('report-list');
        if (list) {
            const div = Array.from(list.querySelectorAll('.report-item')).find(d => d.dataset.reporte === reportName);
            if (div) applyStatusClassToDiv(div, value);
        }
    } catch (e) { /* ignore UI update errors */ }
    // update admin summary if visible
    try { renderAdminSummary(); } catch (e) { /* ignore */ }
}

function downloadResults() {
    if (!evaluations || evaluations.length === 0) {
        alert('No hay evaluaciones para descargar.');
        return;
    }
    // Map to desired column order: Departamento, Reporte, Status, Fecha
    const rows = evaluations.map(e => ({ Departamento: e.departamento || '', Reporte: e.reporte || '', Status: e.status || '', Fecha: e.fecha || '' }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Resultados");
    XLSX.writeFile(wb, "Evaluaciones_Proyectos.xlsx");
}

function showSection(id) {
    document.querySelectorAll('section').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
}


function clearData() {
    if (confirm('¿Seguro que deseas borrar los datos cargados? Esto eliminará los reportes y códigos de departamento para todos los usuarios.')) {
        localStorage.removeItem('reportData');
        localStorage.removeItem('DEPT_CODES');
        location.reload();
    }
}


// Cerrar sesión para gerente: mensaje de gracias y advertencia si hay reportes sin evaluar
function logout() {
    // Si está en el dashboard de gerente
    if (!document.getElementById('manager-dashboard').classList.contains('hidden')) {
        // Buscar reportes sin evaluar
        const dept = document.getElementById('dept-title').innerText.replace('Departamento: ', '');
        const filtered = reportData.filter(r => r.Departamento === dept);
        // Detectar el nombre real de la columna de reporte
        let reportNameKey = filtered[0] && Object.keys(filtered[0]).find(k => k.trim().toLowerCase().replace(/\s+/g,"") === "nombrereporte");
        if (!reportNameKey) reportNameKey = filtered[0] && Object.keys(filtered[0])[1] || "";
        const evaluados = evaluations.map(e => e.reporte);
        const sinEvaluar = filtered.filter(r => !evaluados.includes(r[reportNameKey]));
        let msg = 'Gracias por llenar\nInteligencia de Negocio';
        if (sinEvaluar.length > 0) {
            msg += `\n\nADVERTENCIA: Dejaste ${sinEvaluar.length} reporte(s) sin evaluar.`;
        }
        // Mostrar notificación en pantalla antes de recargar
        showNotification(msg, 3500).then(() => location.reload());
        return; // evitar recargar de nuevo más abajo
    }
    // fuera del flujo de manager-dashboard, recargar
    location.reload();
}