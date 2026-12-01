chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "SCRAPE") {
        scrapeUsers();
    }
});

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

    const scrollContainer = [...dialog.querySelectorAll("div")]
        .find(d => d.scrollHeight > d.clientHeight);

    const users = new Map();
    let same = 0;
    let lastSize = 0;

    while (same < 3) {
        dialog.querySelectorAll('a[href^="/"]').forEach(link => {
            const span = link.querySelector("span");
            if (!span) return;

            const username = span.innerText.trim();
            if (!username) return;

            const row = link.closest("div");
            const verified = row ? isVerified(row) : false;

            users.set(username, {
                username,
                verified
            });
        });


        chrome.runtime.sendMessage({
            action: "SCRAPE_PROGRESS",
            count: users.size
        });

        scrollContainer.scrollTo(0, scrollContainer.scrollHeight);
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

function detectType(dialog) {
    const heading = dialog.querySelector('[role="heading"]');
    if (!heading) return null;

    const text = heading.innerText.toLowerCase();
    if (text.includes("seguidores")) return "followers";
    if (text.includes("seguidos")) return "following";

    return null;
}

function getInstagramTotals() {
    const links = Array.from(document.querySelectorAll("a"));

    let followersTotal = null;
    let followingTotal = null;

    links.forEach(a => {
        const href = a.getAttribute("href") || "";
        const text = a.innerText.replace(/\./g, "").replace(/,/g, "");

        if (href.includes("/followers/")) {
            followersTotal = parseInt(text, 10);
        }

        if (href.includes("/following/")) {
            followingTotal = parseInt(text, 10);
        }
    });

    return { followersTotal, followingTotal };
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
    return !!userRow.querySelector('svg[aria-label="Verificado"]');
}
