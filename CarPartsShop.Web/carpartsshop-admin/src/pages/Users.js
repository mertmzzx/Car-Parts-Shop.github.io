import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Form,
  InputGroup,
  Pagination,
  Alert,
  Spinner,
} from "react-bootstrap";
import {
  FiSearch,
  FiX,
  FiLock,
  FiUnlock,
  FiTrash2,
  FiUsers,
  FiRefreshCw,
  FiDownload,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import RoleBadge from "../components/RoleBadge";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const roleOptions = ["SalesAssistant", "Customer"];

const AVATAR_PALETTES = [
  { bg: "#eef2ff", fg: "#4338ca" },
  { bg: "#ecfdf5", fg: "#047857" },
  { bg: "#e0f2fe", fg: "#0369a1" },
  { bg: "#fffbeb", fg: "#b45309" },
  { bg: "#fff1f2", fg: "#be123c" },
  { bg: "#f1f5f9", fg: "#334155" },
];

function getAvatarPalette(str = "") {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % AVATAR_PALETTES.length;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function getInitials(name = "", email = "") {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function readApiError(err) {
  const r = err?.response;
  if (!r) return err?.message || "Network error";
  if (typeof r.data === "string") return r.data;
  if (r.data?.detail) return r.data.detail;
  if (r.data?.message) return r.data.message;
  if (r.data?.title) return r.data.title;
  try {
    return JSON.stringify(r.data);
  } catch {
    return `HTTP ${r.status}`;
  }
}

export default function Users() {
  const { user: authUser } = useAuth();
  const { t } = useI18n();
  const { toasts, notify, dismiss } = useToasts();
  const currentEmail = (authUser?.email || "").toLowerCase();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lockingId, setLockingId] = useState(null);

  const [roleTarget, setRoleTarget] = useState(null);
  const [changingRole, setChangingRole] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/users", {
        params: { page, pageSize, search: debouncedSearch || undefined },
      });

      const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
      const mapped = items.map((u) => {
        const roles = u.roles || [];
        const role = roles.includes("Administrator")
          ? "Administrator"
          : roles.includes("SalesAssistant")
          ? "SalesAssistant"
          : "Customer";
        return {
          id: u.id,
          name:
            u.firstName || u.lastName
              ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim()
              : u.email ?? "",
          email: u.email ?? "",
          role,
          isBlocked: !!u.lockedOut,
        };
      });
      setUsers(mapped);

      const headerTotal = res.headers?.["x-total-count"];
      setTotal(
        headerTotal ? Number(headerTotal) : Number(res.data?.total ?? mapped.length)
      );
    } catch (err) {
      setError(t("users.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, pageSize, t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const confirmRoleChange = async () => {
    if (!roleTarget) return;
    setChangingRole(true);
    try {
      await http.patch(`/api/admin/users/${roleTarget.user.id}/role`, {
        role: roleTarget.newRole,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.id === roleTarget.user.id ? { ...u, role: roleTarget.newRole } : u
        )
      );
      notify(
        t("users.roleUpdated", {
          email: roleTarget.user.email,
          role: t(`roles.${roleTarget.newRole}`),
        }),
        "success",
        6000
      );
      setRoleTarget(null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 400) notify(readApiError(err) || t("users.roleInvalid"), "error");
      else if (status === 403) notify(t("users.roleForbidden"), "error");
      else if (status === 404) notify(t("users.userNotFound"), "error");
      else notify(t("users.roleFailed", { error: readApiError(err) }), "error");
    } finally {
      setChangingRole(false);
    }
  };

  const toggleBlock = async (target) => {
    const nextLocked = !target.isBlocked;
    setLockingId(target.id);
    try {
      await http.patch(`/api/admin/users/${target.id}/lock`, { locked: nextLocked });
      setUsers((prev) =>
        prev.map((row) =>
          row.id === target.id ? { ...row, isBlocked: nextLocked } : row
        )
      );
      notify(
        nextLocked
          ? t("users.blockedToast", { email: target.email })
          : t("users.unblockedToast", { email: target.email }),
        nextLocked ? "warning" : "success"
      );
    } catch (err) {
      notify(
        nextLocked
          ? t("users.blockFailed", { error: readApiError(err) })
          : t("users.unblockFailed", { error: readApiError(err) }),
        "error"
      );
    } finally {
      setLockingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/admin/users/${deleteTarget.id}`);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      setTotal((prev) => Math.max(0, prev - 1));
      notify(t("users.deletedSuccess", { email: deleteTarget.email }), "success");
      setDeleteTarget(null);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        notify(
          err?.response?.data?.detail || t("users.deleteHasOrders"),
          "warning",
          6500
        );
      } else {
        notify(t("users.deleteFailed", { error: readApiError(err) }), "error");
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);

  const handleExportCsv = () => {
    if (!users.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("users.colId") },
      { key: "name", label: t("users.colUser") },
      { key: "email", label: t("auth.emailLabel") },
      { key: "role", label: t("users.colRole"), format: (v) => t(`roles.${v}`) || v },
      {
        key: "isBlocked",
        label: t("users.colStatus"),
        format: (v) => (v ? t("users.blocked") : t("users.active")),
      },
    ];
    downloadCsv(`users-${new Date().toISOString().slice(0, 10)}.csv`, columns, users);
    notify(t("common.exportedCsv", { count: users.length }), "success");
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("users.title")}</h1>
          <p className="adm-page-subtitle">{t("users.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || users.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadUsers}
            disabled={loading}
          >
            <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
            <span>{t("common.refresh")}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <InputGroup style={{ maxWidth: 360 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("users.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("users.searchAria")}
            />
            {search && (
              <Button
                variant="outline-secondary"
                onClick={() => setSearch("")}
                aria-label={t("common.clearSearch")}
              >
                <FiX size={15} />
              </Button>
            )}
          </InputGroup>

          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted">{t("common.rows")}</span>
            <Form.Select
              size="sm"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{ width: 92 }}
              aria-label={t("users.perPageAria")}
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Form.Select>
          </div>
        </div>

        {/* Table */}
        <div className="table-responsive">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{t("users.colUser")}</th>
                <th>{t("users.colId")}</th>
                <th style={{ minWidth: 175 }}>{t("users.colRole")}</th>
                <th>{t("users.colStatus")}</th>
                <th className="text-end" style={{ minWidth: 185 }}>{t("users.colActions")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <span className="adm-skeleton rounded-circle" style={{ width: 34, height: 34 }} />
                        <div>
                          <div className="adm-skeleton mb-1" style={{ width: 130, height: 14 }} />
                          <div className="adm-skeleton" style={{ width: 170, height: 12 }} />
                        </div>
                      </div>
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 96, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 130, height: 28 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 72, height: 24, borderRadius: 999 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 118, height: 28 }} /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon"><FiUsers /></div>
                      <div className="adm-empty-title">{t("users.noUsersTitle")}</div>
                      <div className="adm-empty-desc">
                        {debouncedSearch
                          ? t("users.noUsersSearchDesc", { query: debouncedSearch })
                          : t("users.noUsersEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = (u.email || "").toLowerCase() === currentEmail;
                  const palette = getAvatarPalette(u.email || u.id);
                  const shortId =
                    String(u.id || "").length > 12
                      ? `${String(u.id).slice(0, 8)}…`
                      : u.id;
                  const isBusy = lockingId === u.id;

                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="adm-avatar"
                            style={{ background: palette.bg, color: palette.fg }}
                            aria-hidden="true"
                          >
                            {getInitials(u.name, u.email)}
                          </div>
                          <div className="adm-min-w-0">
                            <div className="fw-semibold d-flex align-items-center gap-2">
                              <span className="text-truncate" style={{ maxWidth: 220 }}>
                                {u.name}
                              </span>
                              {isSelf && (
                                <span
                                  className="adm-pill adm-pill-primary"
                                  style={{ padding: "1px 7px", fontSize: "0.68rem" }}
                                >
                                  {t("common.you")}
                                </span>
                              )}
                            </div>
                            <div className="small text-muted text-truncate" style={{ maxWidth: 240 }}>
                              {u.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="adm-code-chip" title={String(u.id)}>
                          {shortId}
                        </span>
                      </td>

                      <td>
                        {u.role === "Administrator" || isSelf ? (
                          <RoleBadge role={u.role} />
                        ) : (
                          <Form.Select
                            size="sm"
                            value={u.role}
                            aria-label={t("users.changeRoleAria", { email: u.email })}
                            style={{ maxWidth: 175 }}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              if (nextRole !== u.role) {
                                setRoleTarget({ user: u, newRole: nextRole });
                              }
                            }}
                          >
                            {roleOptions.map((role) => (
                              <option key={role} value={role}>
                                {t(`roles.${role}`)}
                              </option>
                            ))}
                          </Form.Select>
                        )}
                      </td>

                      <td>
                        <span
                          className={`adm-pill ${
                            u.isBlocked ? "adm-pill-rose" : "adm-pill-emerald"
                          }`}
                        >
                          <span className="adm-pill-dot" />
                          {u.isBlocked ? t("users.blocked") : t("users.active")}
                        </span>
                      </td>

                      <td className="text-end">
                        {!isSelf && (
                          <div className="d-inline-flex align-items-center gap-2">
                            <Button
                              size="sm"
                              variant={u.isBlocked ? "outline-success" : "outline-warning"}
                              disabled={isBusy}
                              className="d-inline-flex align-items-center gap-1"
                              onClick={() => toggleBlock(u)}
                              title={u.isBlocked ? t("users.unblockTitle") : t("users.blockTitle")}
                            >
                              {isBusy ? (
                                <Spinner size="sm" animation="border" />
                              ) : u.isBlocked ? (
                                <FiUnlock size={13} />
                              ) : (
                                <FiLock size={13} />
                              )}
                              <span>{u.isBlocked ? t("users.unblock") : t("users.block")}</span>
                            </Button>

                            <Button
                              size="sm"
                              variant="outline-danger"
                              aria-label={`${t("users.deleteTitle")} ${u.email}`}
                              title={t("users.deleteTitle")}
                              onClick={() => setDeleteTarget(u)}
                            >
                              <FiTrash2 size={14} />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{firstItem}</strong>–<strong>{lastItem}</strong>{" "}
            {t("common.of")} <strong>{total}</strong> {t("users.showingSummary")}
          </small>

          <Pagination className="mb-0" size="sm">
            <Pagination.First disabled={page === 1} onClick={() => setPage(1)} />
            <Pagination.Prev
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            />
            <Pagination.Item active>{page}</Pagination.Item>
            <Pagination.Next
              disabled={page === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
            <Pagination.Last
              disabled={page === totalPages}
              onClick={() => setPage(totalPages)}
            />
          </Pagination>
        </div>
      </div>

      {/* Confirm Role Change */}
      <ConfirmModal
        show={!!roleTarget}
        title={t("users.roleModalTitle")}
        message={
          roleTarget
            ? t("users.roleModalMessage", {
                email: roleTarget.user.email,
                from: t(`roles.${roleTarget.user.role}`),
                to: t(`roles.${roleTarget.newRole}`),
              })
            : ""
        }
        confirmLabel={t("users.roleModalConfirm")}
        variant="primary"
        busy={changingRole}
        onCancel={() => setRoleTarget(null)}
        onConfirm={confirmRoleChange}
      />

      {/* Confirm Delete */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("users.deleteModalTitle")}
        message={
          deleteTarget
            ? t("users.deleteModalMessage", { email: deleteTarget.email })
            : ""
        }
        confirmLabel={t("users.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
