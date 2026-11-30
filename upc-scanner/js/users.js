import { state, $, busy, toast, esc, closeModal } from "./state.js";
import { api } from "./api.js";

const USERS_ROWS_PER_PAGE = 6;
let users = [];
let usersCurrentPage = 1;
let usersSearchTerm = "";

export async function loadUsers() {
    if (state.me?.role !== "ADMIN") return;

    busy(true);
    try {
        const r = await api("getUsers");
        if (!r.success) throw new Error(r.message || "Gagal memuat data pengguna.");

        users = Array.isArray(r.rows) ? r.rows : Array.isArray(r.users) ? r.users : [];
        usersCurrentPage = 1;
        renderUsers();
    } catch (e) {
        toast(e.message || "Gagal memuat data pengguna.", true);
    } finally {
        busy(false);
    }
}

export function renderUsers() {
    const container = $("userRows");
    if (!container) return;

    const q = usersSearchTerm.trim().toLowerCase();
    const filtered = users.filter((user) =>
        [user.username, user.name, user.role, user.status]
            .map((value) => String(value || "").toLowerCase())
            .join(" ")
            .includes(q),
    );

    const totalPages = Math.ceil(filtered.length / USERS_ROWS_PER_PAGE);
    if (usersCurrentPage > totalPages) usersCurrentPage = totalPages || 1;

    if (!filtered.length) {
        container.innerHTML = '<div class="empty">Data petugas tidak ditemukan.</div>';
        return;
    }

    const start = (usersCurrentPage - 1) * USERS_ROWS_PER_PAGE;
    const pageRows = filtered.slice(start, start + USERS_ROWS_PER_PAGE);
    const pages = getUsersPaginationPages(usersCurrentPage, totalPages);

    container.innerHTML = `
        <table class="table">
            <thead>
                <tr>
                    <th>Username</th>
                    <th>Nama Petugas</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th class="user-actions-heading"></th>
                </tr>
            </thead>
            <tbody>
                ${pageRows
                    .map((user) => {
                        const username = String(user.username || "").trim();
                        const isCurrentUser =
                            username.toLowerCase() ===
                            String(state.me?.username || "")
                                .trim()
                                .toLowerCase();
                        const status = String(user.status || (user.active === false ? "NONAKTIF" : "AKTIF")).toUpperCase();
                        return `
                        <tr>
                            <td><b>${esc(username)}</b></td>
                            <td>${esc(user.name || "")}</td>
                            <td>${esc(user.role || "")}</td>
                            <td>${status === "NONAKTIF" ? "Nonaktif" : "Aktif"}</td>
                            <td class="user-actions">
                                <button type="button" class="master-action-btn master-edit-btn"
                                    data-user-action="edit" data-username="${esc(username)}"
                                    aria-label="Edit ${esc(username)}" title="Edit petugas">
                                    <svg class="master-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>
                                </button>
                                ${
                                    !isCurrentUser
                                        ? `
                                    <button type="button" class="master-action-btn master-delete-btn"
                                        data-user-action="delete" data-username="${esc(username)}"
                                        aria-label="Hapus ${esc(username)}" title="Hapus petugas">
                                        <svg class="master-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>
                                    </button>
                                `
                                        : ""
                                }
                            </td>
                        </tr>
                    `;
                    })
                    .join("")}
            </tbody>
        </table>
        ${
            totalPages > 1
                ? `
            <div class="pagination" id="usersPagination">
                <div class="pagination-controls">
                    <button type="button" class="pagination-btn" data-users-page="${usersCurrentPage - 1}" ${usersCurrentPage === 1 ? "disabled" : ""} aria-label="Halaman sebelumnya">‹</button>
                    ${pages.map((page) => (page === "..." ? '<span class="pagination-dots">…</span>' : `<button type="button" class="pagination-btn ${page === usersCurrentPage ? "active" : ""}" data-users-page="${page}">${page}</button>`)).join("")}
                    <button type="button" class="pagination-btn" data-users-page="${usersCurrentPage + 1}" ${usersCurrentPage === totalPages ? "disabled" : ""} aria-label="Halaman berikutnya">›</button>
                </div>
            </div>
        `
                : ""
        }
    `;
}

function getUsersPaginationPages(currentPage, totalPages) {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i + 1);
    if (currentPage <= 3) return [1, 2, 3, "...", totalPages];
    if (currentPage >= totalPages - 2) return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    return [1, "...", currentPage, "...", totalPages];
}

export function changeUsersPage(page) {
    const totalPages = Math.ceil(
        users.filter((user) =>
            [user.username, user.name, user.role, user.status]
                .map((v) => String(v || "").toLowerCase())
                .join(" ")
                .includes(usersSearchTerm.trim().toLowerCase()),
        ).length / USERS_ROWS_PER_PAGE,
    );
    const next = Number(page);
    if (!Number.isInteger(next) || next < 1 || next > totalPages) return;
    usersCurrentPage = next;
    renderUsers();
}

export function filterUsers(value) {
    usersSearchTerm = String(value || "");
    usersCurrentPage = 1;
    renderUsers();
}

export function openUser(username = "") {
    const existing = users.find((user) => String(user.username) === String(username));
    const isEdit = Boolean(existing);
    const isCurrentUser = isEdit && String(existing.username).toLowerCase() === String(state.me?.username || "").toLowerCase();
    const modal = $("modal");
    const content = $("modalContent");
    if (!modal || !content) return;

    content.innerHTML = `
        <div class="modal-head">
            <h3>${isEdit ? "Edit Petugas" : "Tambah Petugas"}</h3>
            <button class="close" data-action="close-modal" type="button" aria-label="Tutup">×</button>
        </div>
        <label for="uUsername">Username</label>
        <input id="uUsername" class="input" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(existing?.username || "")}">
        <label for="uName">Nama</label>
        <input id="uName" class="input" type="text" autocomplete="off" value="${esc(existing?.name || "")}">
        <label for="uPassword">${isEdit ? "Password baru (kosongkan jika tidak diubah)" : "Password"}</label>
        <input id="uPassword" class="input" type="password" autocomplete="new-password" ${isEdit ? "" : "required"}>
        <label for="uRole">Role</label>
        <select id="uRole" class="input" ${isCurrentUser ? "disabled" : ""}>
            <option value="PETUGAS" ${String(existing?.role || "PETUGAS").toUpperCase() === "PETUGAS" ? "selected" : ""}>PETUGAS</option>
            <option value="ADMIN" ${String(existing?.role || "").toUpperCase() === "ADMIN" ? "selected" : ""}>ADMIN</option>
        </select>
        <label for="uStatus">Status</label>
        <select id="uStatus" class="input" ${isCurrentUser ? "disabled" : ""}>
            <option value="AKTIF" ${String(existing?.status || "AKTIF").toUpperCase() !== "NONAKTIF" ? "selected" : ""}>Aktif</option>
            <option value="NONAKTIF" ${String(existing?.status || "").toUpperCase() === "NONAKTIF" ? "selected" : ""}>Nonaktif</option>
        </select>
        <button id="saveUserBtn" class="btn btn-primary full" type="button">${isEdit ? "Simpan Perubahan" : "Simpan"}</button>
    `;
    modal.classList.remove("hidden");
    $("saveUserBtn")?.addEventListener("click", () => saveUser(existing || null));
    window.setTimeout(() => $("uUsername")?.focus(), 100);
}

async function saveUser(existing = null) {
    const username = $("uUsername")?.value.trim() || "";
    const name = $("uName")?.value.trim() || "";
    const password = $("uPassword")?.value || "";
    const role = $("uRole")?.value || existing?.role || "PETUGAS";
    const status = $("uStatus")?.value || existing?.status || "AKTIF";

    if (!username || !name || (!existing && !password)) {
        toast("Username dan nama wajib diisi. Password wajib untuk petugas baru.", true);
        return;
    }

    busy(true);
    try {
        const payload = { username, name, password, role, status };
        if (existing) payload.id = existing.id;
        const r = await api("saveUser", payload);
        if (!r.success) throw new Error(r.message || "Gagal menyimpan petugas.");
        closeModal();
        toast(r.message || (existing ? "Petugas berhasil diperbarui." : "Petugas berhasil ditambahkan."));
        await loadUsers();
    } catch (e) {
        toast(e.message || "Gagal menyimpan petugas.", true);
    } finally {
        busy(false);
    }
}

export function bindUserActions() {
    const container = $("userRows");
    if (!container) return;

    container.addEventListener("click", async (event) => {
        const pageButton = event.target.closest("[data-users-page]");
        if (pageButton && !pageButton.disabled) {
            changeUsersPage(pageButton.dataset.usersPage);
            return;
        }

        const button = event.target.closest("[data-user-action]");
        if (!button) return;

        const action = button.dataset.userAction;
        const username = button.dataset.username;
        if (!username) return;

        if (action === "edit") {
            openUser(username);
            return;
        }

        if (action !== "delete") return;
        if (
            username.toLowerCase() ===
            String(state.me?.username || "")
                .trim()
                .toLowerCase()
        ) {
            toast("Akun yang sedang digunakan tidak dapat dihapus.", true);
            return;
        }
        if (!window.confirm(`Hapus pengguna "${username}"?`)) return;

        busy(true);
        try {
            const r = await api("deleteUser", { username });
            if (!r.success) throw new Error(r.message || "Gagal menghapus pengguna.");
            toast(r.message || "Pengguna berhasil dihapus.");
            await loadUsers();
        } catch (e) {
            toast(e.message || "Gagal menghapus pengguna.", true);
        } finally {
            busy(false);
        }
    });
}
