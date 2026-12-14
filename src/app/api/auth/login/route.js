import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, roles, departmentAssignments, departments, permissions, rolePermissions, userPermissionOverrides } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { verifyPassword } from "@/lib/auth/passwords";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/logger";

export async function POST(request) {
  try {
    const { email, password, rememberMe = false } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    // Find user by email
    const userResult = await db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        passwordHash: users.passwordHash,
        firstName: users.firstName,
        lastName: users.lastName,
        status: users.status,
        roleId: users.roleId,
        roleName: roles.name,
        roleSlug: roles.slug,
      })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(
        or(
          eq(users.email, email.toLowerCase().trim()),
          eq(users.username, email.toLowerCase().trim()),
          eq(users.employeeId, email.trim().toUpperCase())
        )
      )
      .limit(1);

    if (userResult.length === 0) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const user = userResult[0];

    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Account is suspended or inactive. Contact Hospital IT." },
        { status: 403 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Fetch primary department assignment
    const deptResult = await db
      .select({
        departmentId: departments.id,
        departmentName: departments.name,
        departmentCode: departments.code,
      })
      .from(departmentAssignments)
      .innerJoin(departments, eq(departmentAssignments.departmentId, departments.id))
      .where(eq(departmentAssignments.userId, user.id))
      .limit(1);

    const primaryDept = deptResult[0] || {};

    const rolePermissionRows = await db
      .select({ module: permissions.module, action: permissions.action, resource: permissions.resource })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, user.roleId));
    const overrideRows = await db
      .select({ module: permissions.module, action: permissions.action, resource: permissions.resource, granted: userPermissionOverrides.granted })
      .from(userPermissionOverrides)
      .innerJoin(permissions, eq(userPermissionOverrides.permissionId, permissions.id))
      .where(eq(userPermissionOverrides.userId, user.id));
    const permissionMap = new Map(rolePermissionRows.map((p) => [`${p.module}:${p.action}:${p.resource}`, true]));
    overrideRows.forEach((p) => {
      const key = `${p.module}:${p.action}:${p.resource}`;
      if (p.granted) permissionMap.set(key, true); else permissionMap.delete(key);
    });

    const sessionPayload = {
      id: user.id,
      email: user.email,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId,
      roleName: user.roleName,
      roleSlug: user.roleSlug,
      departmentId: primaryDept.departmentId || null,
      departmentName: primaryDept.departmentName || null,
      departmentCode: primaryDept.departmentCode || null,
      permissions: Array.from(permissionMap.keys()),
    };

    const token = await createSessionToken(sessionPayload);
    await setSessionCookie(token, {
      maxAge: rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24,
    });

    // Update lastLoginAt
    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    // Audit log
    await logAuditEvent({
      userId: user.id,
      userEmail: user.email,
      userRole: user.roleSlug,
      action: "LOGIN",
      module: "AUTH",
      resource: "UserSession",
      resourceId: String(user.id),
      reason: "Successful staff authentication",
    });

    return NextResponse.json({
      success: true,
      user: sessionPayload,
    });
  } catch (err) {
    console.error("Login route error:", err);
    return NextResponse.json(
      { error: "Internal server error during authentication" },
      { status: 500 }
    );
  }
}
