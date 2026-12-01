async function scrapeUsers() {
    chrome.runtime.sendMessage({ action: "SCRAPE_START" });

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    const dialog = document.querySelector('div[role="dialog"]');
    if (!dialog) {
        chrome.runtime.sendMessage({
            action: "SCRAPE_ERROR",
            message: "Abrí Seguidores o Seguidos primero"
        });
        return;
    }

    const type = detectType(dialog);
    if (!type) {
        chrome.runtime.sendMessage({
            action: "SCRAPE_ERROR",
            message: "No se pudo detectar Seguidores / Seguidos"
        });
        return;
    }

    const users = new Map();
    let same = 0;
    let lastSize = 0;

    while (same < (dialog.querySelector('[role="progressbar"]') ? 8 : 3)) {
        dialog.querySelectorAll('a[href^="/"]').forEach(link => {
            // El usuario se saca del href (/usuario/), más estable que el texto
            const match = (link.getAttribute("href") || "").match(/^\/([A-Za-z0-9._]+)\/?$/);
            if (!match) return;

            const username = match[1];

            // Cada usuario tiene 2 enlaces (foto y nombre): se evalúa en ambos
            // y, una vez detectado como verificado, se mantiene.
            const row = findRow(link, dialog);
            const verified = (users.get(username)?.verified) || (row ? isVerified(row) : false);

            users.set(username, {
                username,
                verified
            });
        });

        chrome.runtime.sendMessage({
            action: "SCRAPE_PROGRESS",
            count: users.size
        });

        scrollList(dialog);
        await sleep(1200);

        if (users.size === lastSize) same++;
        else {
            same = 0;
            lastSize = users.size;
        }
    }

    chrome.storage.local.set({
        [type]: Array.from(users.values())
    });

    chrome.runtime.sendMessage({
        action: "SCRAPE_DONE",
        type,
        count: users.size
    });
}

// El título del modal es un <h2> sin role="heading"
function detectType(dialog) {
    const heading = dialog.querySelector('h1, h2, [role="heading"]');
    if (!heading) return null;

    const text = heading.innerText.toLowerCase();
    if (text.includes("seguidores") || text.includes("followers")) return "followers";
    if (text.includes("seguidos") || text.includes("siguiendo") || text.includes("following")) return "following";

    return null;
}

// El div con overflow auto y height:auto NO scrollea. Se busca, subiendo desde
// las filas, el primer ancestro con overflow auto/scroll que realmente desborde.
function findScrollContainer(dialog) {
    let el = dialog.querySelector('a[href^="/"]')?.parentElement;

    while (el && el !== document.body) {
        const o = getComputedStyle(el).overflowY;
        if ((o === "auto" || o === "scroll" || o === "overlay") && el.scrollHeight > el.clientHeight + 2) {
            return el;
        }
        el = el.parentElement;
    }
    return null;
}

// Baja la lista: scrollTop del contenedor real + scrollIntoView como respaldo
function scrollList(dialog) {
    const scroller = findScrollContainer(dialog);
    if (scroller) scroller.scrollTop = scroller.scrollHeight;

    const links = dialog.querySelectorAll('a[href^="/"]');
    const target =
        dialog.querySelector('[role="progressbar"]') ||
        links[links.length - 1];

    if (target) target.scrollIntoView({ block: "end" });
}

// Sube desde el enlace hasta la fila completa: el ancestro más grande que
// contiene solo enlaces de ESE usuario (incluye foto, nombre y check).
function findRow(link, dialog) {
    const href = link.getAttribute("href");
    let el = link;

    for (let i = 0; i < 15; i++) {
        const parent = el.parentElement;
        if (!parent || parent === dialog) break;

        const hasOtherUser = [...parent.querySelectorAll('a[href^="/"]')]
            .some(a => a.getAttribute("href") !== href);
        if (hasOtherUser) break;

        el = parent;
    }
    return el;
}

// Los enlaces ahora son href="#": se detectan por su texto
function getInstagramTotals() {
    const links = Array.from(document.querySelectorAll("a")).filter(a => {
        const t = a.innerText || "";
        return /\d/.test(t) && t.length < 40;
    });

    const readNumber = a => {
        if (!a) return null;
        const title = a.querySelector("[title]")?.getAttribute("title");
        const raw = (title || a.innerText).replace(/[.,\s]/g, "");
        const n = parseInt(raw.match(/\d+/)?.[0] || "", 10);
        return Number.isFinite(n) ? n : null;
    };

    const followersLink = links.find(a => /seguidores|followers/i.test(a.innerText));
    const followingLink = links.find(a => /seguidos|siguiendo|following/i.test(a.innerText));

    return {
        followersTotal: readNumber(followersLink),
        followingTotal: readNumber(followingLink)
    };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "GET_TOTALS") {
        const totals = getInstagramTotals();
        sendResponse(totals);
    }

    if (msg.action === "SCRAPE") {
        scrapeUsers();
    }

    return true; // ⬅️ importante para respuestas async
});

function isVerified(userRow) {
    if (userRow.querySelector('svg[aria-label="Verificado"], svg[aria-label="Verified"], [aria-label="Verificado"], [aria-label="Verified"]')) {
        return true;
    }
    // Respaldo: el <title> dentro del svg
    return [...userRow.querySelectorAll("svg title")]
        .some(t => /verificad|verified/i.test(t.textContent));
}
