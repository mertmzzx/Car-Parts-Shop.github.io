import { FiShield, FiBriefcase, FiUser } from "react-icons/fi";
import { useI18n } from "../i18n/I18nContext";

export default function RoleBadge({ role }) {
  const { t } = useI18n();
  if (!role) return null;

  const raw = String(role);
  const normalized = raw === "Admin" ? "Administrator" : raw;
  const key = normalized.toLowerCase();

  let label = normalized;
  let Icon = FiUser;

  if (key === "administrator") {
    label = t("roles.Administrator");
    Icon = FiShield;
  } else if (key === "salesassistant") {
    label = t("roles.SalesAssistant");
    Icon = FiBriefcase;
  } else if (key === "customer") {
    label = t("roles.Customer");
    Icon = FiUser;
  }

  return (
    <span className={`role-badge role-${key}`}>
      <Icon size={11} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
