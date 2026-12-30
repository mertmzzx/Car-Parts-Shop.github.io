import { useEffect, useMemo, useState } from "react";
import { Row, Col, Badge, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsBoxSeam,
  BsCurrencyEuro,
  BsClockHistory,
  BsGeoAlt,
  BsArrowRight,
  BsPerson,
  BsCheckCircleFill,
  BsTrophy,
} from "react-icons/bs";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { getMyOrders } from "../../services/orderService";
import { getMyAddress } from "../../services/addressService";
import { getMyRewards } from "../../services/userService";
import { formatMoney, formatDateShort, getStatusMeta } from "../../utilities/format";

export default function AccountOverview() {
  const { user } = useAuth();
  const { t, lang } = useI18n();
  const [orders, setOrders] = useState([]);
  const [address, setAddress] = useState(null);
  const [rewards, setRewards] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [ordRes, addrRes, rewRes] = await Promise.allSettled([
          getMyOrders(),
          getMyAddress(),
          getMyRewards(),
        ]);
        if (!alive) return;
        if (ordRes.status === "fulfilled") setOrders(ordRes.value || []);
        if (addrRes.status === "fulfilled") setAddress(addrRes.value || null);
        if (rewRes.status === "fulfilled") setRewards(rewRes.value || null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const stats = useMemo(() => {
    const totalOrders = orders.length;
    const totalSpent = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
    const activeOrders = orders.filter((o) => {
      const m = getStatusMeta(o.status, t);
      return !m.cancelled && m.stepIndex < 3;
    }).length;
    return { totalOrders, totalSpent, activeOrders };
  }, [orders, t]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 3),
    [orders]
  );

  const fullName =
    user?.firstName && user?.lastName
      ? `${user.firstName} ${user.lastName}`
      : user?.firstName || user?.email?.split("@")[0] || t("common.customer");

  return (
    <div className="vstack gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2">
        <div>
          <div className="section-eyebrow">{t("account.dashboardEyebrow")}</div>
          <h1 className="h3 fw-bold mb-1">{t("account.welcomeBack", { name: fullName })}</h1>
          <p className="text-muted small mb-0">{t("account.dashboardSub")}</p>
        </div>
        <Button as={Link} to="/products" size="sm" className="btn-brand rounded-pill px-3">
          {t("account.shopParts")} <BsArrowRight className="ms-1" />
        </Button>
      </div>

      {/* Tiered Loyalty / Rewards Card */}
      {rewards && (() => {
        const tierKey = String(rewards.tier || "Bronze").toLowerCase();
        const perkKey =
          tierKey === "platinum"
            ? "rewards.perkPlatinum"
            : tierKey === "gold"
            ? "rewards.perkGold"
            : tierKey === "silver"
            ? "rewards.perkSilver"
            : "rewards.perkBronze";
        return (
          <div className={`rewards-card is-${tierKey}`}>
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
              <div>
                <div className="rewards-eyebrow d-inline-flex align-items-center gap-1 mb-1">
                  <BsTrophy size={13} /> {t("rewards.eyebrow")}
                </div>
                <h2 className="h4 fw-bold mb-0 rewards-title">
                  {t("rewards.title", { tier: rewards.tier })}
                </h2>
                <div className="small rewards-sub mt-1">{t(perkKey)}</div>
              </div>
              <div className="text-sm-end">
                <div className="rewards-points tabular-nums">
                  {t("rewards.points", { points: rewards.points })}
                </div>
                <div className="small rewards-sub">{t("rewards.simNote")}</div>
              </div>
            </div>

            <div className="d-flex justify-content-between small rewards-sub mb-1">
              <span>
                {rewards.nextTier
                  ? t("rewards.nextTier", { points: rewards.pointsToNextTier, tier: rewards.nextTier })
                  : t("rewards.maxTier")}
              </span>
              <span className="fw-bold tabular-nums">{rewards.progressPercent}%</span>
            </div>
            <div className="rewards-progress-track">
              <div
                className="rewards-progress-fill"
                style={{ width: `${rewards.progressPercent}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* KPI Row */}
      <Row className="g-3">
        <Col xs={6} lg={3}>
          <div className="kpi-card">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="kpi-icon blue"><BsBoxSeam size={18} /></span>
            </div>
            {loading ? (
              <div className="skeleton skeleton-text lg mb-1" style={{ width: "45%" }} />
            ) : (
              <div className="kpi-value">{stats.totalOrders}</div>
            )}
            <div className="kpi-label">{t("account.totalOrders")}</div>
          </div>
        </Col>

        <Col xs={6} lg={3}>
          <div className="kpi-card">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="kpi-icon emerald"><BsCurrencyEuro size={18} /></span>
            </div>
            {loading ? (
              <div className="skeleton skeleton-text lg mb-1" style={{ width: "70%" }} />
            ) : (
              <div className="kpi-value">{formatMoney(stats.totalSpent, lang)}</div>
            )}
            <div className="kpi-label">{t("account.totalSpent")}</div>
          </div>
        </Col>

        <Col xs={6} lg={3}>
          <div className="kpi-card">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="kpi-icon amber"><BsClockHistory size={18} /></span>
            </div>
            {loading ? (
              <div className="skeleton skeleton-text lg mb-1" style={{ width: "40%" }} />
            ) : (
              <div className="kpi-value">{stats.activeOrders}</div>
            )}
            <div className="kpi-label">{t("account.inProgress")}</div>
          </div>
        </Col>

        <Col xs={6} lg={3}>
          <div className="kpi-card">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="kpi-icon slate"><BsGeoAlt size={18} /></span>
            </div>
            {loading ? (
              <div className="skeleton skeleton-text lg mb-1" style={{ width: "60%" }} />
            ) : (
              <div className="kpi-value fs-5 d-flex align-items-center gap-1" style={{ paddingTop: 4 }}>
                {address ? (
                  <>
                    <BsCheckCircleFill className="text-success" size={16} /> {t("account.saved")}
                  </>
                ) : (
                  <span className="text-muted">{t("account.notSet")}</span>
                )}
              </div>
            )}
            <div className="kpi-label">{t("account.deliveryAddress")}</div>
          </div>
        </Col>
      </Row>

      {/* Recent Orders */}
      <div>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h5 fw-bold mb-0">{t("account.recentOrders")}</h2>
          {orders.length > 0 && (
            <Link to="/account/orders" className="small fw-semibold">
              {t("common.viewAll")} →
            </Link>
          )}
        </div>

        {loading ? (
          <div className="vstack gap-2">
            <div className="skeleton" style={{ height: 68, borderRadius: 12 }} />
            <div className="skeleton" style={{ height: 68, borderRadius: 12 }} />
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="empty-state py-4">
            <div className="empty-state-icon" style={{ width: 48, height: 48 }}>
              <BsBoxSeam size={22} />
            </div>
            <div className="fw-bold mb-1">{t("account.noOrdersYet")}</div>
            <p className="text-muted small mb-3">{t("account.noOrdersHint")}</p>
            <Button as={Link} to="/products" size="sm" className="btn-brand px-3">
              {t("account.exploreCatalog")}
            </Button>
          </div>
        ) : (
          <div className="vstack gap-2">
            {recentOrders.map((o) => {
              const meta = getStatusMeta(o.status, t);
              const itemCount = (o.items || []).reduce((s, it) => s + (it.quantity || 0), 0);
              return (
                <div
                  key={o.id}
                  className="order-card d-flex flex-wrap justify-content-between align-items-center gap-3"
                >
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <span className="fw-bold">{t("account.orderNumber", { id: o.id })}</span>
                      <Badge bg={meta.tone} pill className="fw-semibold">
                        {meta.label}
                      </Badge>
                    </div>
                    <div className="text-muted small">
                      {formatDateShort(o.createdAt, lang)} · {itemCount}{" "}
                      {itemCount === 1 ? t("common.item") : t("common.items")}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-3 ms-auto">
                    <span className="fw-bold tabular-nums">{formatMoney(o.total, lang)}</span>
                    <Button
                      as={Link}
                      to={`/account/orders/${o.id}`}
                      state={{ order: o }}
                      size="sm"
                      variant="outline-primary"
                      className="rounded-pill px-3"
                    >
                      {t("common.details")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <Row className="g-3">
        <Col sm={6}>
          <Link to="/account/addresses" className="text-decoration-none d-block h-100">
            <div className="kpi-card d-flex align-items-center gap-3 h-100">
              <span className="kpi-icon blue"><BsGeoAlt size={18} /></span>
              <div className="min-w-0">
                <div className="fw-bold text-dark">{t("account.manageAddress")}</div>
                <div className="text-muted small text-truncate">
                  {address ? `${address.addressLine1}, ${address.city}` : t("account.addDefaultAddr")}
                </div>
              </div>
              <BsArrowRight className="ms-auto text-muted flex-shrink-0" />
            </div>
          </Link>
        </Col>
        <Col sm={6}>
          <Link to="/account/profile" className="text-decoration-none d-block h-100">
            <div className="kpi-card d-flex align-items-center gap-3 h-100">
              <span className="kpi-icon emerald"><BsPerson size={18} /></span>
              <div className="min-w-0">
                <div className="fw-bold text-dark">{t("account.profileSecurity")}</div>
                <div className="text-muted small text-truncate">{t("account.profileSecurityHint")}</div>
              </div>
              <BsArrowRight className="ms-auto text-muted flex-shrink-0" />
            </div>
          </Link>
        </Col>
      </Row>
    </div>
  );
}
