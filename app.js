
const KEY = "campusFindReports";

const getItems = () => JSON.parse(localStorage.getItem(KEY) || "[]");
const saveItems = items => localStorage.setItem(KEY, JSON.stringify(items));

const safe = value =>
    String(value || "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));

function updateStats() {
    const items = getItems();
    const el = id => document.getElementById(id);

    if (el("totalCount")) el("totalCount").textContent = items.length;
    if (el("lostCount")) el("lostCount").textContent =
        items.filter(x => x.type === "Lost").length;
    if (el("foundCount")) el("foundCount").textContent =
        items.filter(x => x.type === "Found").length;
}

function renderItems() {
    const grid = document.getElementById("itemsGrid");
    if (!grid) return;

    const search = document.getElementById("searchBox");
    const q = (search?.value || "").toLowerCase();
    const filter =
        document.querySelector(".filter.active")?.dataset.filter || "All";

    const items = getItems().filter(x =>
        (filter === "All" || x.type === filter) &&
        [x.name, x.category, x.location, x.description]
            .join(" ").toLowerCase().includes(q)
    );

    grid.innerHTML = items.map(x => `
        <article class="item-card">

            ${x.image
                ? `<img class="item-image" src="${x.image}" alt="Item photo">`
                : `<div class="item-image">📦</div>`}

            <span class="tag ${x.type === "Found" ? "found" : ""}">
                ${safe(x.type)}
            </span>

            <h3>${safe(x.name)}</h3>
            <p>${safe(x.category)} · ${safe(x.date)}</p>
            <p>📍 ${safe(x.location)}</p>
            <p>${safe(x.description || "No extra description provided.")}</p>

            <p><b>Reported by:</b> ${safe(x.contactName)}</p>
            <p><b>Status:</b> ${safe(x.status || "Open")}</p>

            ${x.type === "Lost" && x.status !== "Returned" && x.status !== "Closed" ? `
                <button type="button" class="found-response-btn"
                    data-id="${safe(x.id)}">
                    I Found This Item
                </button>

                <form class="finder-form" data-id="${safe(x.id)}" hidden>
                    <h3>Finder Details</h3>

                    <input name="finderName" placeholder="Your full name" required>
                    <input name="finderBranch" placeholder="Your branch" required>
                    <input name="finderPhone" placeholder="Phone number"
                        type="tel" required>
                    <input name="finderEmail" placeholder="Email address"
                        type="email" required>

                    <button type="submit">Submit Details</button>
                    <p class="finder-message"></p>
                </form>
            ` : ""}

        </article>
    `).join("");

    const empty = document.getElementById("emptyState");
    if (empty) empty.hidden = items.length !== 0;
}

function readImage(file) {
    return new Promise((resolve, reject) => {
        if (!file) return resolve("");

        if (!file.type.startsWith("image/")) {
            return reject(new Error("Please select an image file."));
        }

        if (file.size > 500000) {
            return reject(new Error("Please choose an image smaller than 500 KB."));
        }

        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Image could not be read."));
        reader.readAsDataURL(file);
    });
}

document.addEventListener("DOMContentLoaded", () => {

    updateStats();
    renderItems();

    const search = document.getElementById("searchBox");
    if (search) search.addEventListener("input", renderItems);

    document.querySelectorAll(".filter").forEach(button => {
        button.addEventListener("click", () => {
            document.querySelectorAll(".filter")
                .forEach(b => b.classList.remove("active"));

            button.classList.add("active");
            renderItems();
        });
    });

    // Finder response form on home page
    const grid = document.getElementById("itemsGrid");

    if (grid) {
        grid.addEventListener("click", event => {
            const button = event.target.closest(".found-response-btn");
            if (!button) return;

            const form = grid.querySelector(
                `.finder-form[data-id="${button.dataset.id}"]`
            );

            if (form) {
                form.hidden = !form.hidden;
                button.textContent = form.hidden
                    ? "I Found This Item"
                    : "Close Form";
            }
        });

        grid.addEventListener("submit", event => {
            const form = event.target.closest(".finder-form");
            if (!form) return;

            event.preventDefault();

            const data = Object.fromEntries(new FormData(form).entries());
            const items = getItems();
            const item = items.find(x => x.id === form.dataset.id);

            if (!item) return;

            item.finderResponses = item.finderResponses || [];

            item.finderResponses.push({
                finderName: data.finderName,
                finderBranch: data.finderBranch,
                finderPhone: data.finderPhone,
                finderEmail: data.finderEmail,
                submittedAt: new Date().toLocaleString()
            });

            saveItems(items);

            form.querySelector(".finder-message").textContent =
                "Your details have been submitted successfully!";

            form.reset();
        });
    }

    // Report item form
    const reportForm = document.getElementById("reportForm");

    if (reportForm) {
        reportForm.addEventListener("submit", async event => {
            event.preventDefault();

            const message = document.getElementById("formMessage");
            const data = Object.fromEntries(
                new FormData(reportForm).entries()
            );

            const publicFile = reportForm.elements.image?.files[0];
            const proofFile = reportForm.elements.proofImage?.files[0];

            try {
                const image = await readImage(publicFile);
                const proofImage = await readImage(proofFile);

                // Do not save File objects directly
                delete data.image;
                delete data.proofImage;

                const items = getItems();

                items.unshift({
                    id: Date.now().toString(),
                    ...data,
                    image: image,
                    proofImage: proofImage,
                    finderResponses: [],
                    status: "Open"
                });

                saveItems(items);

                reportForm.reset();

                if (message) {
                    message.textContent =
                        "Report submitted successfully!";
                }

                updateStats();

            } catch (error) {
                if (message) message.textContent = error.message ||
                    "Unable to save. Try a smaller image.";
            }
        });
    }

    // Demo admin login
    const login = document.getElementById("loginBtn");

    if (login) {
        login.addEventListener("click", () => {
            if (
                document.getElementById("adminPassword").value === "admin123"
            ) {
                document.getElementById("adminArea").hidden = false;
                document.getElementById("loginMessage").textContent =
                    "Login successful.";
                renderAdmin();
            } else {
                document.getElementById("loginMessage").textContent =
                    "Incorrect demo password.";
            }
        });
    }
});

function renderAdmin() {
    const items = getItems();
    const el = id => document.getElementById(id);

    if (!el("adminList")) return;

    if (el("adminTotal")) el("adminTotal").textContent = items.length;
    if (el("adminLost")) el("adminLost").textContent =
        items.filter(x => x.type === "Lost").length;
    if (el("adminFound")) el("adminFound").textContent =
        items.filter(x => x.type === "Found").length;

    el("adminList").innerHTML = items.map(x => `
        <div class="admin-card">

            <h3>${safe(x.name)}
                <span class="tag ${x.type === "Found" ? "found" : ""}">
                    ${safe(x.type)}
                </span>
            </h3>

            <p>${safe(x.location)} · ${safe(x.date)}</p>
            <p>Reported by: ${safe(x.contactName)}</p>
            <p>Email: ${safe(x.email)}</p>

            ${x.proofImage ? `
                <h4>Private Proof Image</h4>
                <img src="${x.proofImage}"
                    alt="Private proof"
                    style="width:180px;max-height:180px;object-fit:contain;">
            ` : `<p>No proof image uploaded.</p>`}

            <h4>Finder Responses</h4>

            ${(x.finderResponses || []).map(f => `
                <div class="finder-admin-details">
                    <p><b>Name:</b> ${safe(f.finderName)}</p>
                    <p><b>Branch:</b> ${safe(f.finderBranch)}</p>
                    <p><b>Phone:</b> ${safe(f.finderPhone)}</p>
                    <p><b>Email:</b> ${safe(f.finderEmail)}</p>
                    <p><b>Submitted:</b> ${safe(f.submittedAt)}</p>
                </div>
            `).join("") || "<p>No finder responses yet.</p>"}

            <label>Update Status</label>

            <select aria-label="Update status"
                onchange="changeStatus('${safe(x.id)}',this.value)">
                ${["Open", "Claim requested", "Returned", "Closed"]
                    .map(s => `
                        <option ${x.status === s ? "selected" : ""}>
                            ${s}
                        </option>
                    `).join("")}
            </select>

            <button type="button" onclick="deleteItem('${safe(x.id)}')">
                Delete
            </button>

        </div>
    `).join("") || "<p>No reports yet.</p>";
}

function changeStatus(id, status) {
    const items = getItems();
    const item = items.find(x => x.id === id);

    if (item) {
        item.status = status;
        saveItems(items);
        renderAdmin();
        renderItems();
    }
}

function deleteItem(id) {
    if (confirm("Delete this report?")) {
        saveItems(getItems().filter(x => x.id !== id));
        renderAdmin();
        updateStats();
        renderItems();
    }
}
