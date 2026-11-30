import { state, $, busy, toast, esc, closeModal } from "./state.js";

import { api } from "./api.js";

const MASTER_ROWS_PER_PAGE = 6;
let masterCurrentPage = 1;

export async function loadMaster() {
    busy(true);

    try {
        const r = await api("getMaster");

        if (!r.success) {
            throw new Error(r.message);
        }

        state.masterRows = r.rows || [];
        masterCurrentPage = 1;

        renderMaster();
    } catch (e) {
        toast(e.message || "Gagal memuat Master Data.", true);
    } finally {
        busy(false);
    }
}

export function renderMaster() {
    const q = ($("masterSearch").value || "").toLowerCase();

    const rows = state.masterRows.filter((r) => (r.upc + " " + r.sku + " " + r.name).toLowerCase().includes(q));

    const totalPages = Math.ceil(rows.length / MASTER_ROWS_PER_PAGE);

    if (masterCurrentPage > totalPages) {
        masterCurrentPage = totalPages || 1;
    }

    const startIndex = (masterCurrentPage - 1) * MASTER_ROWS_PER_PAGE;
    const pageRows = rows.slice(startIndex, startIndex + MASTER_ROWS_PER_PAGE);

    if (!rows.length) {
        $("masterRows").innerHTML = '<div class="empty">Master Data kosong.</div>';
        return;
    }

    const pages = getMasterPaginationPages(masterCurrentPage, totalPages);

    $("masterRows").innerHTML = `
        <table class="table">
            <thead>
                <tr>
                    <th>UPC</th>
                    <th>SKU</th>
                    <th>Nama Barang</th>
                    <th></th>
                </tr>
            </thead>
            <tbody>
                ${pageRows
                    .map(
                        (r) => `
                    <tr>
                        <td>${esc(r.upc)}</td>
                        <td>${esc(r.sku)}</td>
                        <td>${esc(r.name)}</td>
                        <td class="master-actions">
                            <button
                                type="button"
                                class="master-action-btn master-edit-btn"
                                data-edit-master="${esc(r.upc)}"
                                aria-label="Edit ${esc(r.name)}"
                                title="Edit barang"
                            ><svg class="master-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg></button>
                            <button
                                type="button"
                                class="master-action-btn master-delete-btn"
                                data-delete-master="${esc(r.upc)}"
                                aria-label="Hapus ${esc(r.name)}"
                                title="Hapus barang"
                            ><svg class="master-action-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg></button>
                        </td>
                    </tr>
                `,
                    )
                    .join("")}
            </tbody>
        </table>
        ${
            totalPages > 1
                ? `
            <div class="pagination" id="masterPagination">
                <div class="pagination-controls">
                    <button type="button" class="pagination-btn"
                        data-master-page="${masterCurrentPage - 1}"
                        ${masterCurrentPage === 1 ? "disabled" : ""}
                        aria-label="Halaman sebelumnya">‹</button>
                    ${pages.map((page) => (page === "..." ? '<span class="pagination-dots">…</span>' : `<button type="button" class="pagination-btn ${page === masterCurrentPage ? "active" : ""}" data-master-page="${page}">${page}</button>`)).join("")}
                    <button type="button" class="pagination-btn"
                        data-master-page="${masterCurrentPage + 1}"
                        ${masterCurrentPage === totalPages ? "disabled" : ""}
                        aria-label="Halaman berikutnya">›</button>
                </div>
            </div>
        `
                : ""
        }
    `;
}

function getMasterPaginationPages(currentPage, totalPages) {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    if (currentPage <= 3) {
        return [1, 2, 3, "...", totalPages];
    }

    if (currentPage >= totalPages - 2) {
        return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    }

    return [1, "...", currentPage, "...", totalPages];
}

export function changeMasterPage(page) {
    const q = ($("masterSearch").value || "").toLowerCase();
    const filteredRows = state.masterRows.filter((r) => (r.upc + " " + r.sku + " " + r.name).toLowerCase().includes(q));
    const totalPages = Math.ceil(filteredRows.length / MASTER_ROWS_PER_PAGE);
    const nextPage = Number(page);

    if (!Number.isInteger(nextPage) || nextPage < 1 || nextPage > totalPages) {
        return;
    }

    masterCurrentPage = nextPage;
    renderMaster();
}

export function openMaster() {
    $("modalContent").innerHTML = `
        <div class="modal-head">
            <h3>Tambah Barang</h3>

            <button
                class="close"
                data-action="close-modal"
            >
                ×
            </button>
        </div>

        <label>UPC</label>

        <input
            id="mUpc"
            class="input"
            type="text"
            inputmode="numeric"
            pattern="[0-9]*"
            autocomplete="off"
        >

        <label>SKU</label>

        <input
            id="mSku"
            class="input"
            type="text"
            inputmode="numeric"
            pattern="[0-9]*"
            autocomplete="off"
        >

        <label>Nama Barang</label>

        <input
            id="mName"
            class="input"
        >

        <button
            id="saveMasterBtn"
            class="btn btn-primary full"
        >
            Simpan
        </button>
    `;

    $("modal").classList.remove("hidden");

    $("saveMasterBtn").addEventListener("click", saveMaster);

    setTimeout(() => {
        $("mUpc").focus();
    }, 100);
}

export function editMaster(upc) {
    const row = state.masterRows.find((item) => String(item.upc) === String(upc));

    if (!row) {
        toast("Data barang tidak ditemukan.", true);
        return;
    }

    $("modalContent").innerHTML = `
        <div class="modal-head">
            <h3>Edit Barang</h3>
            <button class="close" data-action="close-modal">×</button>
        </div>

        <label>UPC</label>
        <input id="mUpc" class="input" type="text" inputmode="numeric"
            pattern="[0-9]*" autocomplete="off" value="${esc(row.upc)}">

        <label>SKU</label>
        <input id="mSku" class="input" type="text" inputmode="numeric"
            pattern="[0-9]*" autocomplete="off" value="${esc(row.sku)}">

        <label>Nama Barang</label>
        <input id="mName" class="input" value="${esc(row.name)}">

        <button id="updateMasterBtn" class="btn btn-primary full">Simpan Perubahan</button>
    `;

    $("modal").classList.remove("hidden");
    $("updateMasterBtn").addEventListener("click", () => updateMaster(row.upc));
    setTimeout(() => $("mUpc").focus(), 100);
}

async function updateMaster(oldUpc) {
    busy(true);

    try {
        const r = await api("updateMaster", {
            oldUpc,
            upc: $("mUpc").value,
            sku: $("mSku").value,
            name: $("mName").value,
        });

        if (!r.success) {
            throw new Error(r.message);
        }

        closeModal();
        toast(r.message || "Master Data berhasil diperbarui.");
        await loadMaster();
    } catch (e) {
        toast(e.message || "Gagal memperbarui Master Data.", true);
    } finally {
        busy(false);
    }
}

async function saveMaster() {
    busy(true);

    try {
        const r = await api("saveMaster", {
            upc: $("mUpc").value,
            sku: $("mSku").value,
            name: $("mName").value,
        });

        if (!r.success) {
            throw new Error(r.message);
        }

        closeModal();

        toast(r.message);

        await loadMaster();
    } catch (e) {
        toast(e.message || "Gagal menyimpan.", true);
    } finally {
        busy(false);
    }
}

export async function deleteMaster(upc) {
    const row = state.masterRows.find((r) => String(r.upc) === String(upc));

    if (!row) {
        toast("Data barang tidak ditemukan.", true);

        return;
    }

    const result = await Swal.fire({
        title: "Hapus Barang?",

        text: "Data yang dihapus tidak dapat dikembalikan.",

        icon: "warning",

        showCancelButton: true,

        confirmButtonText: "Ya, Hapus!",

        cancelButtonText: "Batal",

        confirmButtonColor: "#d33",

        cancelButtonColor: "#6c757d",

        reverseButtons: true,

        allowOutsideClick: false,

        heightAuto: false,

        customClass: {
            popup: "delete-confirm-popup",

            confirmButton: "delete-confirm-btn",

            cancelButton: "delete-cancel-btn",
        },
    });

    if (!result.isConfirmed) {
        return;
    }

    busy(true);

    try {
        const r = await api("deleteMaster", { upc });

        if (!r.success) {
            throw new Error(r.message);
        }

        await loadMaster();

        Swal.fire({
            title: "Berhasil!",

            text: r.message || "Data barang berhasil dihapus.",

            icon: "success",

            confirmButtonText: "OK",

            confirmButtonColor: "#198754",
        });
    } catch (e) {
        Swal.fire({
            title: "Gagal!",

            text: e.message || "Gagal menghapus data.",

            icon: "error",

            confirmButtonText: "OK",

            confirmButtonColor: "#d33",
        });
    } finally {
        busy(false);
    }
}
