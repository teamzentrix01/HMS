import { ROLES, ROLE_PERMISSIONS } from "./definitions.js";

/**
 * Enterprise RBAC evaluator:
 * Evaluates Role + Department + Action + Resource + Scope
 */
export function hasPermission({
  user,
  action,
  resource,
  departmentId = null,
}) {
  if (!user || !user.roleSlug) {
    return { allowed: false, reason: "Authentication required" };
  }

  // 1. Super Admin has full governance authority
  if (user.roleSlug === ROLES.SUPER_ADMIN) {
    return { allowed: true, reason: "Super Administrator full clearance" };
  }

  const roleRules = ROLE_PERMISSIONS[user.roleSlug];
  if (!roleRules) {
    return { allowed: false, reason: `Unknown role: ${user.roleSlug}` };
  }

  // 2. Strict Prohibition Check
  if (roleRules.prohibited) {
    const isProhibited = roleRules.prohibited.some(
      (rule) =>
        rule.resource === resource && rule.actions.includes(action)
    );
    if (isProhibited) {
      return {
        allowed: false,
        reason: `Explicitly prohibited by hospital clinical security governance for role: ${user.roleSlug}`,
      };
    }
  }

  // 3. Permission Allowance Check
  const isExplicitlyAllowed = roleRules.allowed?.some(
    (rule) =>
      rule.resource === resource && rule.actions.includes(action)
  );

  if (isExplicitlyAllowed) {
    // Check department scoping if user is restricted to their assigned department
    if (departmentId && user.departmentId && user.roleSlug !== ROLES.HOSPITAL_ADMIN) {
      if (user.departmentId !== departmentId) {
        return {
          allowed: false,
          reason: `Action restricted to assigned department ID ${user.departmentId}`,
        };
      }
    }
    return {
      allowed: true,
      reason: "Permission granted",
    };
  }

  return {
    allowed: false,
    reason: `Role '${user.roleSlug}' lacks permission '${action}' on '${resource}'`,
  };
}

export function enforcePermission(context) {
  const result = hasPermission(context);
  if (!result.allowed) {
    const error = new Error(`Access Denied: ${result.reason}`);
    error.status = 403;
    throw error;
  }
  return true;
}
