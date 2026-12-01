const result = document.getElementById("result");
const status = document.getElementById("status");
const scanBtn = document.getElementById("scan");
const compareBtn = document.getElementById("compare");
const toggleBtn = document.getElementById("toggleVerified");
const openBtn = document.getElementById("openAll");
const opciones = document.getElementById("opciones");
const resetBtn = document.getElementById("resetearAmigos");

let lastNotFollowing = [];
let cachedComparison = [];
let excludeVerified = false;

/* =======================
   ESCANEAR
======================= */
scanBtn.onclick = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { action: "SCRAPE" });
};

/* =======================
   COMPARAR
======================= */
compareBtn.onclick = () => {
    compareAndRender();
};

resetBtn.onclick = () => {
    chrome.storage.local.set({ customExcluded: [] }, () => {
        compareAndRender();
    });
};

function compareAndRender() {
    const warnings = [];

    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        chrome.tabs.sendMessage(tab.id, { action: "GET_TOTALS" }, totals => {

            if (!totals) {
                warnings.push(
                    "No se pudieron obtener los totales desde el perfil. Puede haber falsos positivos."
                );
            }

            // 1. Obtenemos también la lista de "customExcluded"
            chrome.storage.local.get(["followers", "following", "customExcluded"], data => {

                if (!data.followers || !data.following) {
                    showWarnings([
                        "Tenés que escanear seguidores y seguidos antes de comparar."
                    ]);
                    return;
                }

                if (totals?.followersTotal && data.followers.length < totals.followersTotal) {
                    warnings.push(
                        `Seguidores incompletos (${data.followers.length}/${totals.followersTotal}).`
                    );
                }

                if (totals?.followingTotal && data.following.length < totals.followingTotal) {
                    warnings.push(
                        `Seguidos incompletos (${data.following.length}/${totals.followingTotal}).`
                    );
                }

                const followersSet = new Set(
                    data.followers.map(u => u.username)
                );

                // Convertimos la lista manual a Set para búsqueda rápida (en minúsculas)
                const customExcludedSet = new Set(
                    (data.customExcluded || []).map(u => u.toLowerCase().trim())
                );

                cachedComparison = data.following.filter(user => {
                    const cleanUsername = user.username.toLowerCase().trim();

                    if (followersSet.has(user.username)) return false;
                    if (excludeVerified && user.verified) return false;

                    // 2. Si el usuario está en la lista manual, lo ignoramos
                    if (customExcludedSet.has(cleanUsername)) return false;

                    return true;
                });

                renderList(cachedComparison);

                if (warnings.length) {
                    showWarnings(warnings);
                } else {
                    status.textContent = "✅ Comparación precisa";
                    status.className = "status done";
                }
            });
        });
    });
}
/* =======================
   TOGGLE VERIFICADOS
======================= */
toggleBtn.onclick = () => {
    excludeVerified = !excludeVerified;

    // 💾 Guardar preferencia
    chrome.storage.local.set({
        excludeVerifiedPreference: excludeVerified
    });

    syncToggleUI();

    // 🔁 Re-filtrar automáticamente
    if (cachedComparison.length || lastNotFollowing.length) {
        compareAndRender();
    }
};

function syncToggleUI() {
    toggleBtn.textContent =
        `Excluir verificados: ${excludeVerified ? "ON" : "OFF"}`;

    toggleBtn.classList.toggle("active", excludeVerified);
}


/* =======================
   RENDER LISTA
======================= */
function renderList(users) {
    result.innerHTML = "";
    lastNotFollowing = users.map(u => u.username);

    if (!users.length) {
        result.innerHTML = "<li>Todos te siguen 👌</li>";
        opciones.style.display = "none";
        return;
    }

    users.forEach(user => {
        const li = document.createElement("li");
        li.style.display = "flex";
        li.style.justifyContent = "space-between";
        li.style.alignItems = "center";

        const a = document.createElement("a");
        a.href = `https://www.instagram.com/${user.username}/`;
        a.textContent = user.username + (user.verified ? " ✔️" : "");
        a.target = "_blank";

        // Botón para excluir manualmente
        const excludeBtn = document.createElement("button");
        excludeBtn.className = "btn-exclude";
        excludeBtn.textContent = "✕ Excluir";
        excludeBtn.onclick = () => excludeUser(user.username);

        li.appendChild(a);
        li.appendChild(excludeBtn);
        result.appendChild(li);
    });

    opciones.style.display = "flex";
}

// Función para guardar el usuario excluido y refrescar la vista
function excludeUser(username) {
    chrome.storage.local.get(["customExcluded"], data => {
        const list = data.customExcluded || [];
        if (!list.includes(username)) {
            list.push(username);
            chrome.storage.local.set({ customExcluded: list }, () => {
                compareAndRender(); // Re-compara para refrescar
            });
        }
    });
}

/* =======================
   MENSAJES DEL CONTENT
======================= */
chrome.runtime.onMessage.addListener(msg => {

    if (msg.action === "SCRAPE_START") {
        status.textContent = "⏳ Escaneando...";
        status.className = "status loading";
        scanBtn.disabled = true;
    }

    if (msg.action === "SCRAPE_PROGRESS") {
        status.textContent = `⏳ Escaneando... (${msg.count})`;
    }

    if (msg.action === "SCRAPE_DONE") {
        status.textContent = `✅ Escaneo completo (${msg.count})`;
        status.className = "status done";
        scanBtn.disabled = false;
    }

    if (msg.action === "SCRAPE_ERROR") {
        status.textContent = `❌ ${msg.message}`;
        status.className = "status error";
        scanBtn.disabled = false;
    }
});

/* =======================
   ADVERTENCIAS
======================= */
function showWarnings(messages) {
    status.innerHTML = `
        ⚠️ <strong>Advertencias:</strong>
        <ul style="margin:6px 0 0; padding-left:16px; text-align:left;">
            ${messages.map(m => `<li>${m}</li>`).join("")}
        </ul>
    `;
    status.className = "status warning";
}

/* =======================
    ABRIR TODOS
======================= */
openBtn.onclick = async () => {
    if (!lastNotFollowing.length) return;

    if (lastNotFollowing.length > 20) {
        if (!confirm("Son muchos perfiles. ¿Querés abrirlos igual?")) return;
    }

    for (let i = 0; i < lastNotFollowing.length; i++) {
        chrome.tabs.create({
            url: `https://www.instagram.com/${lastNotFollowing[i]}/`,
            active: false
        });

        await new Promise(r => setTimeout(r, 400));
    }
};

// =======================
//   CARGAR PREFERENCIAS
// =======================
chrome.storage.local.get(
    ["excludeVerifiedPreference"],
    data => {
        excludeVerified = !!data.excludeVerifiedPreference;
        syncToggleUI();
    }
);
