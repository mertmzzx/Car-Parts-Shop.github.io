import { FiShield, FiBriefcase, FiUser } from "react-icons/fi";

export default function RoleBadge({ role }) {
  if (!role) return null;

  const raw = String(role);
  const normalized = raw === "Admin" ? "Administrator" : raw;
  const key = normalized.toLowerCase();

  let label = normalized;
  let Icon = FiUser;

  if (key === "administrator") {
    label = "Administrator";
    Icon = FiShield;
  } else if (key === "salesassistant") {
    label = "Sales Assistant";
    Icon = FiBriefcase;
  } else if (key === "customer") {
    label = "Customer";
    Icon = FiUser;
  }

  return (
    <span className={`role-badge role-${key}`}>
      <Icon size={11} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
