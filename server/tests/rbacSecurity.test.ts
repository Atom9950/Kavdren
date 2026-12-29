import "dotenv/config";
import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { execSync } from "node:child_process";
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const baseDirectUrl = process.env.DIRECT_URL!;
const adminUrl = new URL(baseDirectUrl);
adminUrl.pathname = "/postgres";

const testDbName = "neondb_rbac_test";
const testDbUrl = new URL(baseDirectUrl);
testDbUrl.pathname = `/${testDbName}`;

// Point Prisma & app at the isolated test database BEFORE importing app/prisma
process.env.NODE_ENV = "test";
process.env.ALLOW_PUBLIC_SETUP = "true";
process.env.DATABASE_URL = testDbUrl.toString();
process.env.DIRECT_URL = testDbUrl.toString();

async function api(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}

async function run() {
  const adminSql = neon(adminUrl.toString());
  await adminSql.query(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  await adminSql.query(`CREATE DATABASE "${testDbName}"`);

  let server: http.Server | null = null;
  let prismaClient: any = null;

  try {
    execSync("npx prisma migrate deploy", {
      cwd: path.resolve(import.meta.dirname, ".."),
      stdio: "inherit",
      env: { ...process.env },
    });

    const { app } = await import("../src/index");
    const { prisma } = await import("../src/config/prisma");
    prismaClient = prisma;

    server = http.createServer(app);
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}/api`;

    // 1. Setup initial Admin
    const setupRes = await api(baseUrl, "/auth/setup", {
      method: "POST",
      body: {
        companyName: "Test Org",
        name: "Primary Admin",
        email: "admin@test.local",
        password: "Password123!",
      },
    });
    assert.equal(setupRes.status, 201, "Initial admin setup should succeed");
    const adminToken = setupRes.data.accessToken as string;
    const adminId = setupRes.data.user.id as string;

    // 2. Last-active-Admin rule (cannot demote or revoke the only Admin)
    const demoteLastRes = await api(baseUrl, `/users/${adminId}/role`, {
      method: "PATCH",
      token: adminToken,
      body: { roleId: null },
    });
    assert.equal(demoteLastRes.status, 409, "Cannot remove role from last active Admin");

    const revokeLastRes = await api(baseUrl, `/auth/revoke/${adminId}`, {
      method: "POST",
      token: adminToken,
    });
    assert.equal(revokeLastRes.status, 409, "Cannot revoke last active Admin");
    console.log("PASS: Last-active-Admin rule enforced");

    // 3. Create a user without a role (simulating migrated non-Admin user)
    const passwordHash = await bcrypt.hash("Password123!", 10);
    const noRoleUser = await prisma.user.create({
      data: {
        name: "Unassigned User",
        email: "norole@test.local",
        passwordHash,
        roleId: null,
        status: "active",
      },
    });

    const noRoleLogin = await api(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "norole@test.local", password: "Password123!" },
    });
    assert.equal(noRoleLogin.status, 200);
    const noRoleToken = noRoleLogin.data.accessToken as string;
    assert.equal(noRoleLogin.data.user.role, null);

    // User without role is blocked from app routes
    const noRoleProj = await api(baseUrl, "/projects", { token: noRoleToken });
    assert.equal(noRoleProj.status, 403);
    assert.equal(noRoleProj.data.code, "NO_ROLE_ASSIGNED");
    console.log("PASS: Unassigned user blocked with NO_ROLE_ASSIGNED");

    // 4. Admin creates & publishes a custom restricted role:
    //    - assigned scope, projects.view, material_requests.create, notifications, NO projects.budget/client, NO finance
    const createRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: adminToken,
      body: {
        name: "Site Requester",
        draftPolicy: {
          scope: "assigned",
          permissions: {
            "projects.view": true,
            "material_requests.create": true,
          },
          fieldAccess: {
            projects: {
              basic: "view",
              schedule: "view",
              team: "view",
              client: "hidden",
              budget: "hidden",
            },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "edit", details: "edit" },
            finance: { basic: "hidden", amounts: "hidden" },
            issues: { basic: "hidden", details: "hidden" },
            daily_logs: { basic: "hidden", details: "hidden" },
            users: { basic: "hidden", contact: "hidden" },
          },
        },
      },
    });
    assert.equal(createRoleRes.status, 201);
    const customRoleId = createRoleRes.data.role.id as string;

    // Publish custom role -> sets workspace.accessConfigured = true
    const publishRes = await api(baseUrl, `/roles/${customRoleId}/publish`, {
      method: "POST",
      token: adminToken,
    });
    assert.equal(publishRes.status, 200);
    assert.equal(publishRes.data.accessConfigured, true);

    // Assign custom role to user
    const assignRoleRes = await api(baseUrl, `/users/${noRoleUser.id}/role`, {
      method: "PATCH",
      token: adminToken,
      body: { roleId: customRoleId },
    });
    assert.equal(assignRoleRes.status, 200);

    // 5. Privilege escalation checks on custom role user
    const escRoles = await api(baseUrl, "/roles", { token: noRoleToken });
    assert.equal(escRoles.status, 403, "Non-Admin cannot list/manage roles");

    const escInvite = await api(baseUrl, "/auth/invite", {
      method: "POST",
      token: noRoleToken,
      body: { email: "x@test.local", name: "X", roleId: customRoleId },
    });
    assert.equal(escInvite.status, 403, "Non-Admin cannot invite users");

    const escAssign = await api(baseUrl, `/users/${noRoleUser.id}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: setupRes.data.user.role.id },
    });
    assert.equal(escAssign.status, 403, "Non-Admin cannot escalate own role");

    // Central stock edit blocked
    const escCentralAdd = await api(baseUrl, "/inventory", {
      method: "POST",
      token: noRoleToken,
      body: { sku: "CEM-01", name: "Cement", unit: "bag", quantity: 10 },
    });
    assert.equal(escCentralAdd.status, 403, "Cannot create central stock without central_edit");

    // Material request creator CAN select items from /inventory without seeing quantity
    await prisma.inventoryItem.create({
      data: { sku: "STL-01", name: "Steel Rod", unit: "kg", quantity: 500, minThreshold: 50 },
    });
    const invSelectRes = await api(baseUrl, "/inventory", { token: noRoleToken });
    assert.equal(invSelectRes.status, 200, "MR creator can list items for selection");
    assert.equal(invSelectRes.data.items.length, 1);
    assert.equal(invSelectRes.data.items[0].quantity, undefined, "Stock quantity is hidden");
    console.log("PASS: Privilege escalation & MR item selection enforced");

    // 6. Hidden fields, nested data, read-only fields & notifications
    const project = await prisma.project.create({
      data: {
        code: "SITE-01",
        name: "Alpha Tower",
        clientName: "Secret Client",
        budget: "950000.00",
        managerId: noRoleUser.id,
      },
    });
    const vendor = await prisma.vendor.create({ data: { name: "Acme Steel" } });
    await prisma.purchaseOrder.create({
      data: {
        code: "PO-001",
        projectId: project.id,
        vendorId: vendor.id,
        totalAmount: "45000.00",
      },
    });

    const projDetailRes = await api(baseUrl, `/projects/${project.id}`, {
      token: noRoleToken,
    });
    assert.equal(projDetailRes.status, 200);
    assert.equal(projDetailRes.data.project.name, "Alpha Tower");
    assert.equal(projDetailRes.data.project.budget, undefined, "Hidden budget field stripped");
    assert.equal(projDetailRes.data.project.clientName, undefined, "Hidden client field stripped");
    assert.deepEqual(projDetailRes.data.project.purchaseOrders, [], "Nested POs omitted when finance.view is false");

    // Reject write to view-only field (projects.basic is 'view', projects.edit is false)
    const editStatusRes = await api(baseUrl, `/projects/${project.id}/status`, {
      method: "PATCH",
      token: noRoleToken,
      body: { status: "paused" },
    });
    assert.equal(editStatusRes.status, 403, "Edit rejected when permission/field is read-only");

    // Notifications must not expose hidden amount/budget fields
    await prisma.notification.create({
      data: {
        userId: noRoleUser.id,
        title: "Site Update",
        body: "Project budget increased to $950,000",
        targetScreen: "sites",
        targetId: project.id,
      },
    });
    const notifRes = await api(baseUrl, "/notifications", { token: noRoleToken });
    assert.equal(notifRes.status, 200);
    assert.equal(notifRes.data.notifications.length, 1);
    assert.ok(
      !notifRes.data.notifications[0].body.includes("950,000"),
      "Notification body must redact hidden budget"
    );
    console.log("PASS: Hidden fields, read-only rejection & notification redaction enforced");

    // 7. Removed site access (replacing managerId removes access with no stale ProjectMember rows)
    const replaceMgrRes = await api(baseUrl, `/projects/${project.id}/members`, {
      method: "PUT",
      token: adminToken,
      body: { managerId: adminId },
    });
    assert.equal(replaceMgrRes.status, 200);

    const staleMembers = await prisma.projectMember.count({
      where: { projectId: project.id, userId: noRoleUser.id },
    });
    assert.equal(staleMembers, 0, "No stale ProjectMember rows created");

    const removedAccessRes = await api(baseUrl, `/projects/${project.id}`, {
      token: noRoleToken,
    });
    assert.equal(removedAccessRes.status, 403, "Old manager immediately loses site access");

    // Granting explicit ProjectMember restores access
    await api(baseUrl, `/projects/${project.id}/members`, {
      method: "PUT",
      token: adminToken,
      body: { memberIds: [noRoleUser.id] },
    });
    const restoredAccessRes = await api(baseUrl, `/projects/${project.id}`, {
      token: noRoleToken,
    });
    assert.equal(restoredAccessRes.status, 200, "Explicit ProjectMember grants access");
    console.log("PASS: Removed site access & ProjectMember assignment verified");

    // 8. Second active Admin allows demoting the first Admin
    const adminRoleId = setupRes.data.user.role.id as string;
    await api(baseUrl, `/users/${noRoleUser.id}/role`, {
      method: "PATCH",
      token: adminToken,
      body: { roleId: adminRoleId },
    });
    const demoteWithBackupAdmin = await api(baseUrl, `/users/${adminId}/role`, {
      method: "PATCH",
      token: adminToken,
      body: { roleId: customRoleId },
    });
    assert.equal(demoteWithBackupAdmin.status, 200, "Can demote Admin when another active Admin exists");
    console.log("PASS: Multi-Admin demotion verified");

    // 9. Split finance permissions check (using noRoleToken which is now Admin, and adminToken which is customRoleId)
    const poOnlyRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "PO Creator Only",
        draftPolicy: {
          scope: "all",
          permissions: {
            "finance.orders_view": true,
            "finance.orders_create": true,
          },
          fieldAccess: {
            projects: { basic: "view", schedule: "hidden", team: "hidden", client: "hidden", budget: "hidden" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "view", details: "hidden" },
            finance: { basic: "edit", amounts: "edit" },
            issues: { basic: "view", details: "hidden" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    assert.equal(poOnlyRoleRes.status, 201);
    const poOnlyRoleId = poOnlyRoleRes.data.role.id as string;
    await api(baseUrl, `/roles/${poOnlyRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
    });
    await api(baseUrl, `/users/${adminId}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: poOnlyRoleId },
    });

    const poListRes = await api(baseUrl, "/finance/orders", { token: adminToken });
    assert.equal(poListRes.status, 200, "PO Creator can view orders");
    const poCreateRes = await api(baseUrl, "/finance/orders", {
      method: "POST",
      token: adminToken,
      body: { projectId: project.id, vendorId: vendor.id, totalAmount: 1200 },
    });
    assert.equal(poCreateRes.status, 201, "PO Creator can create order");
    const createdPoId = poCreateRes.data.order.id as string;

    assert.equal((await api(baseUrl, "/finance/vendors", { token: adminToken })).status, 403);
    assert.equal((await api(baseUrl, "/finance/vendors", { method: "POST", token: adminToken, body: { name: "V2" } })).status, 403);
    assert.equal((await api(baseUrl, `/finance/orders/${createdPoId}/approve`, { method: "POST", token: adminToken })).status, 403);
    assert.equal((await api(baseUrl, `/finance/orders/${createdPoId}/deliver`, { method: "POST", token: adminToken })).status, 403);
    assert.equal((await api(baseUrl, "/finance/invoices", { token: adminToken })).status, 403);
    assert.equal((await api(baseUrl, "/finance/invoices", { method: "POST", token: adminToken, body: { projectId: project.id, partyName: "P", subtotal: 100 } })).status, 403);
    console.log("PASS: Split finance permissions enforced");

    // 10. Cancelled invites must be rejected on activation
    const inviteRes = await api(baseUrl, "/auth/invite", {
      method: "POST",
      token: noRoleToken,
      body: { email: "cancelled@test.local", name: "Cancelled", roleId: poOnlyRoleId },
    });
    assert.equal(inviteRes.status, 201);
    await prisma.userInvitation.updateMany({
      where: { email: "cancelled@test.local" },
      data: { cancelledAt: new Date() },
    });
    const activateCancelledRes = await api(baseUrl, "/auth/activate", {
      method: "POST",
      body: {
        email: "cancelled@test.local",
        inviteCode: inviteRes.data.inviteCode,
        password: "Password123!",
      },
    });
    assert.equal(activateCancelledRes.status, 400, "Cancelled invite must be rejected");
    console.log("PASS: Cancelled invite rejection verified");

    // 11. Create sites: unselected groups rejected on publish; Hidden rejected on create; View allowed on create then read-only; Edit allowed later
    const missingChoiceRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "Incomplete Site Creator",
        draftPolicy: {
          scope: "all",
          permissions: {
            "projects.view": true,
            "projects.create": true,
            "projects.edit": true,
          },
          fieldAccess: {
            projects: { basic: "edit", team: "edit", schedule: null, client: "view", budget: "hidden" },
          },
        },
      },
    });
    assert.equal(missingChoiceRoleRes.status, 201);
    const incompleteRoleId = missingChoiceRoleRes.data.role.id as string;
    const incompletePubRes = await api(baseUrl, `/roles/${incompleteRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
    });
    assert.equal(incompletePubRes.status, 400, "Publish must reject unselected Schedule/Client/Budget");

    // Now publish with schedule='view', client='edit', budget='hidden'
    const validSiteCreatorPub = await api(baseUrl, `/roles/${incompleteRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
      body: {
        policy: {
          scope: "all",
          permissions: {
            "projects.view": true,
            "projects.create": true,
            "projects.edit": true,
          },
          fieldAccess: {
            projects: { basic: "edit", team: "edit", schedule: "view", client: "edit", budget: "hidden" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "view", details: "hidden" },
            finance: { basic: "hidden", amounts: "hidden" },
            issues: { basic: "view", details: "hidden" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    assert.equal(validSiteCreatorPub.status, 200);

    await api(baseUrl, `/users/${adminId}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: incompleteRoleId },
    });

    // Hidden field (budget) rejected on create
    const createWithHiddenRes = await api(baseUrl, "/projects", {
      method: "POST",
      token: adminToken,
      body: {
        code: "SITE-02",
        name: "Beta Site",
        managerId: adminId,
        budget: "50000",
      },
    });
    assert.equal(createWithHiddenRes.status, 403, "Hidden budget rejected on create");

    // View field (schedule.startDate) and Edit field (client.clientCompany) allowed on create
    const createValidRes = await api(baseUrl, "/projects", {
      method: "POST",
      token: adminToken,
      body: {
        code: "SITE-02",
        name: "Beta Site",
        managerId: adminId,
        startDate: "2026-12-25",
        clientCompany: "Beta Corp",
      },
    });
    assert.equal(createValidRes.status, 201, "View schedule & Edit client allowed on create");
    const betaId = createValidRes.data.project.id as string;

    // Later update to View field (schedule.startDate) rejected (403)
    const editViewFieldRes = await api(baseUrl, `/projects/${betaId}`, {
      method: "PATCH",
      token: adminToken,
      body: { startDate: "2027-01-01" },
    });
    assert.equal(editViewFieldRes.status, 403, "View field cannot be edited after creation");

    // Later update to Edit field (client.clientCompany) allowed (200)
    const editEditableFieldRes = await api(baseUrl, `/projects/${betaId}`, {
      method: "PATCH",
      token: adminToken,
      body: { clientCompany: "Beta Corp Updated" },
    });
    assert.equal(editEditableFieldRes.status, 200, "Edit field can be updated after creation");
    console.log("PASS: Create-site Hidden/View/Edit lifecycle verified");

    // 12. Two users in the same assigned-scope role: neither can see or edit the other's sites or related records
    const siteOwnerRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "Site Owner",
        draftPolicy: {
          scope: "assigned",
          permissions: {
            "projects.view": true,
            "projects.create": true,
            "projects.edit": true,
            "daily_logs.view": true,
            "daily_logs.create": true,
            "issues.view": true,
            "issues.create": true,
            "issues.edit": true,
            "finance.orders_view": true,
            "finance.orders_create": true,
          },
          fieldAccess: {
            projects: { basic: "edit", schedule: "edit", team: "edit", client: "edit", budget: "edit" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "view", details: "hidden" },
            finance: { basic: "edit", amounts: "edit" },
            issues: { basic: "edit", details: "edit" },
            daily_logs: { basic: "edit", details: "edit" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    assert.equal(siteOwnerRoleRes.status, 201);
    const siteOwnerRoleId = siteOwnerRoleRes.data.role.id as string;
    await api(baseUrl, `/roles/${siteOwnerRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
    });

    await prisma.user.createMany({
      data: [
        { name: "Owner A", email: "ownera@test.local", passwordHash, roleId: siteOwnerRoleId, status: "active" },
        { name: "Owner B", email: "ownerb@test.local", passwordHash, roleId: siteOwnerRoleId, status: "active" },
      ],
    });
    const loginA = await api(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "ownera@test.local", password: "Password123!" },
    });
    const loginB = await api(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "ownerb@test.local", password: "Password123!" },
    });
    const tokenA = loginA.data.accessToken as string;
    const tokenB = loginB.data.accessToken as string;
    const userAId = loginA.data.user.id as string;
    const userBId = loginB.data.user.id as string;

    // Non-Admin cannot share/assign site to another user on create
    const shareAttemptRes = await api(baseUrl, "/projects", {
      method: "POST",
      token: tokenA,
      body: { code: "SHARE-1", name: "Shared", managerId: userBId },
    });
    assert.equal(shareAttemptRes.status, 403, "Non-Admin cannot assign site to another user");

    // Owner A creates Site A, Owner B creates Site B
    const siteARes = await api(baseUrl, "/projects", {
      method: "POST",
      token: tokenA,
      body: { code: "OWN-A", name: "Site A" },
    });
    assert.equal(siteARes.status, 201);
    const siteAId = siteARes.data.project.id as string;

    const memberCountA = await prisma.projectMember.count({
      where: { projectId: siteAId, userId: userAId },
    });
    assert.equal(memberCountA, 1, "Non-Admin creator automatically added as ProjectMember");

    const siteBRes = await api(baseUrl, "/projects", {
      method: "POST",
      token: tokenB,
      body: { code: "OWN-B", name: "Site B" },
    });
    assert.equal(siteBRes.status, 201);
    const siteBId = siteBRes.data.project.id as string;

    // Create related records on Site A and Site B
    const issueARes = await api(baseUrl, "/issues", {
      method: "POST",
      token: tokenA,
      body: { projectId: siteAId, title: "Issue on A" },
    });
    assert.equal(issueARes.status, 201);
    const issueBRes = await api(baseUrl, "/issues", {
      method: "POST",
      token: tokenB,
      body: { projectId: siteBId, title: "Issue on B" },
    });
    assert.equal(issueBRes.status, 201);
    const issueBId = issueBRes.data.issue.id as string;

    await api(baseUrl, "/projects/daily-logs", {
      method: "POST",
      token: tokenA,
      body: { projectId: siteAId, laborCount: 5, workSummary: "Log on A" },
    });
    await api(baseUrl, "/projects/daily-logs", {
      method: "POST",
      token: tokenB,
      body: { projectId: siteBId, laborCount: 8, workSummary: "Log on B" },
    });

    await api(baseUrl, "/finance/orders", {
      method: "POST",
      token: tokenA,
      body: { projectId: siteAId, vendorId: vendor.id, totalAmount: 1000 },
    });
    await api(baseUrl, "/finance/orders", {
      method: "POST",
      token: tokenB,
      body: { projectId: siteBId, vendorId: vendor.id, totalAmount: 2000 },
    });

    // Lists only return own site and own related records
    const listA = await api(baseUrl, "/projects", { token: tokenA });
    assert.deepEqual(listA.data.projects.map((p: any) => p.id), [siteAId]);
    const listB = await api(baseUrl, "/projects", { token: tokenB });
    assert.deepEqual(listB.data.projects.map((p: any) => p.id), [siteBId]);

    const issuesA = await api(baseUrl, "/issues", { token: tokenA });
    assert.equal(issuesA.data.issues.length, 1);
    assert.equal(issuesA.data.issues[0].projectId, siteAId);

    const ordersA = await api(baseUrl, "/finance/orders", { token: tokenA });
    assert.equal(ordersA.data.orders.length, 1);
    assert.equal(ordersA.data.orders[0].projectId, siteAId);

    // Direct API requests from Owner A targeting Site B are all rejected with 403
    assert.equal((await api(baseUrl, `/projects/${siteBId}`, { token: tokenA })).status, 403);
    assert.equal((await api(baseUrl, `/projects/${siteBId}`, { method: "PATCH", token: tokenA, body: { name: "Hacked" } })).status, 403);
    assert.equal((await api(baseUrl, `/projects/${siteBId}/status`, { method: "PATCH", token: tokenA, body: { status: "paused" } })).status, 403);
    assert.equal((await api(baseUrl, `/projects/${siteBId}/daily-logs`, { token: tokenA })).status, 403);
    assert.equal((await api(baseUrl, "/projects/daily-logs", { method: "POST", token: tokenA, body: { projectId: siteBId, laborCount: 1, workSummary: "Hack" } })).status, 403);
    assert.equal((await api(baseUrl, "/issues", { method: "POST", token: tokenA, body: { projectId: siteBId, title: "Hack" } })).status, 403);
    assert.equal((await api(baseUrl, `/issues/${issueBId}/status`, { method: "PATCH", token: tokenA, body: { status: "resolved" } })).status, 403);
    assert.equal((await api(baseUrl, "/finance/orders", { method: "POST", token: tokenA, body: { projectId: siteBId, vendorId: vendor.id, totalAmount: 999 } })).status, 403);
    assert.equal((await api(baseUrl, `/projects/${siteAId}/members`, { method: "PUT", token: tokenA, body: { memberIds: [userAId, userBId] } })).status, 403);
    console.log("PASS: Two-user same-role site isolation verified");

    // 13. Material request items must belong to same site or central stock (create & approve)
    const siteBItem = await prisma.inventoryItem.create({
      data: { sku: "SITEB-01", name: "Site B Item", unit: "pcs", quantity: 20, projectId: siteBId },
    });
    const centralItem = await prisma.inventoryItem.create({
      data: { sku: "CENT-01", name: "Central Item", unit: "pcs", quantity: 20, projectId: null },
    });

    const mrRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "MR & Stock Tester",
        draftPolicy: {
          scope: "all",
          permissions: {
            "projects.view": true,
            "inventory.view": true,
            "inventory.central_view": false,
            "material_requests.view": true,
            "material_requests.create": true,
            "material_requests.approve": true,
            "finance.orders_view": true,
            "finance.orders_approve": true,
            "finance.orders_deliver": true,
            "finance.invoices_view": true,
            "finance.invoices_pay": true,
          },
          fieldAccess: {
            projects: { basic: "view", schedule: "view", team: "view", client: "hidden", budget: "hidden" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "edit", details: "hidden" },
            finance: { basic: "view", amounts: "hidden" },
            issues: { basic: "view", details: "hidden" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    assert.equal(mrRoleRes.status, 201);
    const mrRoleId = mrRoleRes.data.role.id as string;
    const mrPubRes = await api(baseUrl, `/roles/${mrRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
    });
    // Wait: material_requests.approve requires details != hidden; let's verify that fails (400) then set details='view'
    assert.equal(mrPubRes.status, 400);
    await api(baseUrl, `/roles/${mrRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
      body: {
        policy: {
          scope: "all",
          permissions: {
            "projects.view": true,
            "inventory.view": true,
            "inventory.central_view": false,
            "material_requests.view": true,
            "material_requests.create": true,
            "material_requests.approve": true,
            "finance.orders_view": true,
            "finance.orders_approve": true,
            "finance.orders_deliver": true,
            "finance.invoices_view": true,
            "finance.invoices_pay": true,
          },
          fieldAccess: {
            projects: { basic: "view", schedule: "view", team: "view", client: "hidden", budget: "hidden" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "edit", details: "view" },
            finance: { basic: "view", amounts: "view" },
            issues: { basic: "view", details: "hidden" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    await api(baseUrl, `/users/${userAId}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: mrRoleId },
    });

    // Respect inventory.central_view=false even for scope="all"
    const allScopeInvRes = await api(baseUrl, "/inventory", { token: tokenA });
    assert.equal(allScopeInvRes.status, 200);
    assert.ok(
      !allScopeInvRes.data.items.some((i: any) => i.projectId === null),
      "All-sites role without central_view must not see central stock"
    );

    // Cross-site MR item rejected on create
    const crossSiteMrCreate = await api(baseUrl, "/inventory/requests", {
      method: "POST",
      token: tokenA,
      body: {
        projectId: siteAId,
        items: [{ inventoryItemId: siteBItem.id, quantity: 1 }],
      },
    });
    assert.equal(crossSiteMrCreate.status, 403, "Cross-site MR item rejected on create");

    // Central stock MR item allowed on create
    const validMrCreate = await api(baseUrl, "/inventory/requests", {
      method: "POST",
      token: tokenA,
      body: {
        projectId: siteAId,
        items: [{ inventoryItemId: centralItem.id, quantity: 2 }],
      },
    });
    assert.equal(validMrCreate.status, 201);

    // Nested inventoryItem in GET /inventory/requests strips hidden stock fields
    const mrListRes = await api(baseUrl, "/inventory/requests", { token: tokenA });
    assert.equal(mrListRes.status, 200);
    assert.equal(
      mrListRes.data.requests[0].items[0].inventoryItem.quantity,
      undefined,
      "Nested inventoryItem must strip hidden stock fields"
    );

    // Cross-site MR item rejected on approve (even if already in DB)
    const crossSiteMrInDb = await prisma.materialRequest.create({
      data: {
        code: "MR-CROSS-DB",
        projectId: siteAId,
        requestedById: userAId,
        items: { create: [{ inventoryItemId: siteBItem.id, quantity: 1 }] },
      },
    });
    const crossSiteMrApprove = await api(
      baseUrl,
      `/inventory/requests/${crossSiteMrInDb.id}/approve`,
      { method: "POST", token: tokenA }
    );
    assert.equal(crossSiteMrApprove.status, 403, "Cross-site MR item rejected on approve");
    console.log("PASS: MR site/central validation, nested filtering & central_view for all-sites verified");

    // 14. Field filtering on approve/reject/deliver/pay responses
    const hiddenAmtRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "Deliver & Pay Hidden Amounts",
        draftPolicy: {
          scope: "all",
          permissions: {
            "finance.orders_view": true,
            "finance.orders_deliver": true,
            "finance.invoices_view": true,
            "finance.invoices_pay": true,
          },
          fieldAccess: {
            projects: { basic: "view", schedule: "hidden", team: "hidden", client: "hidden", budget: "hidden" },
            inventory: { basic: "view", stock: "hidden" },
            material_requests: { basic: "view", details: "hidden" },
            finance: { basic: "view", amounts: "hidden" },
            issues: { basic: "view", details: "hidden" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    const hiddenAmtRoleId = hiddenAmtRoleRes.data.role.id as string;
    await api(baseUrl, `/roles/${hiddenAmtRoleId}/publish`, { method: "POST", token: noRoleToken });
    await api(baseUrl, `/users/${userAId}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: hiddenAmtRoleId },
    });

    const approvedPo = await prisma.purchaseOrder.create({
      data: { code: "PO-DEL-1", projectId: siteAId, vendorId: vendor.id, totalAmount: "777.00", status: "approved" },
    });
    const deliverRes = await api(baseUrl, `/finance/orders/${approvedPo.id}/deliver`, {
      method: "POST",
      token: tokenA,
    });
    assert.equal(deliverRes.status, 200);
    assert.equal(deliverRes.data.order.totalAmount, undefined, "Deliver response strips hidden amounts");

    const sentInv = await prisma.invoice.create({
      data: { invoiceNumber: "INV-PAY-1", projectId: siteAId, partyName: "Client", subtotal: "500.00", total: "500.00", status: "sent" },
    });
    const payRes = await api(baseUrl, `/finance/invoices/${sentInv.id}/paid`, {
      method: "POST",
      token: tokenA,
    });
    assert.equal(payRes.status, 200);
    assert.equal(payRes.data.invoice.total, undefined, "Pay response strips hidden amounts");
    console.log("PASS: Field filtering on deliver/pay responses verified");

    // 15. Create independent of Edit + View accepted on Create
    const createOnlyRoleRes = await api(baseUrl, "/roles", {
      method: "POST",
      token: noRoleToken,
      body: {
        name: "Create Only Sites & Stock",
        draftPolicy: {
          scope: "all",
          permissions: {
            "projects.view": true,
            "projects.create": true,
            "projects.edit": false,
            "inventory.view": true,
            "inventory.create": true,
            "inventory.edit": false,
            "issues.view": true,
            "issues.create": true,
            "issues.edit": false,
            "material_requests.view": true,
          },
          fieldAccess: {
            projects: { basic: "view", team: "view", schedule: "view", client: "hidden", budget: "hidden" },
            inventory: { basic: "view", stock: "view" },
            material_requests: { basic: "view", details: "hidden" },
            finance: { basic: "view", amounts: "hidden" },
            issues: { basic: "view", details: "view" },
            daily_logs: { basic: "view", details: "hidden" },
            users: { basic: "view", contact: "hidden" },
          },
        },
      },
    });
    const createOnlyRoleId = createOnlyRoleRes.data.role.id as string;
    const createOnlyPubRes = await api(baseUrl, `/roles/${createOnlyRoleId}/publish`, {
      method: "POST",
      token: noRoleToken,
    });
    assert.equal(createOnlyPubRes.status, 200, "Create independent of Edit and View accepted on requiredForCreate");

    await api(baseUrl, `/users/${userAId}/role`, {
      method: "PATCH",
      token: noRoleToken,
      body: { roleId: createOnlyRoleId },
    });
    const createStockWithView = await api(baseUrl, "/inventory", {
      method: "POST",
      token: tokenA,
      body: { sku: "VIEW-OK-1", name: "View Item", unit: "kg", quantity: 12, projectId: siteAId },
    });
    assert.equal(createStockWithView.status, 201, "Create accepts View-level fields");

    const createIssueOnly = await api(baseUrl, "/issues", {
      method: "POST",
      token: tokenA,
      body: { projectId: siteAId, title: "Issue without edit perm" },
    });
    assert.equal(createIssueOnly.status, 201, "Issues Create works without Issues Edit");

    // Nested central item in GET /inventory/requests hides quantity when central_view=false even if stock='view'
    const mrCentralCheck = await api(baseUrl, "/inventory/requests", { token: tokenA });
    assert.equal(mrCentralCheck.status, 200);
    const centralNested = mrCentralCheck.data.requests
      .flatMap((r: any) => r.items)
      .find((it: any) => it.inventoryItem.id === centralItem.id);
    assert.ok(centralNested, "Central item present in MR list");
    assert.equal(centralNested.inventoryItem.quantity, undefined, "Central item quantity stripped when central_view=false");
    console.log("PASS: Create independent of Edit (sites, stock, issues) & nested quantity stripping verified");

    // 16. Admin-only reactivate user API + Refresh higher rate limit
    const nonAdminReactivate = await api(baseUrl, `/auth/reactivate/${userBId}`, {
      method: "POST",
      token: tokenA,
    });
    assert.equal(nonAdminReactivate.status, 403, "Non-Admin cannot reactivate user");

    await api(baseUrl, `/auth/revoke/${userBId}`, { method: "POST", token: noRoleToken });
    const loginWhileRevoked = await api(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "ownerb@test.local", password: "Password123!" },
    });
    assert.equal(loginWhileRevoked.status, 401);

    const adminReactivate = await api(baseUrl, `/auth/reactivate/${userBId}`, {
      method: "POST",
      token: noRoleToken,
    });
    assert.equal(adminReactivate.status, 200);
    const loginAfterReactivate = await api(baseUrl, "/auth/login", {
      method: "POST",
      body: { email: "ownerb@test.local", password: "Password123!" },
    });
    assert.equal(loginAfterReactivate.status, 200, "Reactivated user can log in again");

    // Verify refresh has higher rate limit (> 25 calls without 429)
    let curRefresh = loginAfterReactivate.data.refreshToken as string;
    for (let i = 0; i < 30; i++) {
      const r = await api(baseUrl, "/auth/refresh", {
        method: "POST",
        body: { refreshToken: curRefresh },
      });
      assert.equal(r.status, 200, `Refresh call ${i + 1} should not hit 25-req authLimiter`);
      curRefresh = r.data.refreshToken as string;
    }
    console.log("PASS: Admin reactivate API & higher refresh rate limit verified");

    console.log("\nALL RBAC SECURITY TESTS PASSED!");
  } finally {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    if (prismaClient) {
      await prismaClient.$disconnect();
    }
    await adminSql.query(`DROP DATABASE IF EXISTS "${testDbName}" WITH (FORCE)`);
  }
}

run().catch((err) => {
  console.error("RBAC security tests failed:", err);
  process.exit(1);
});

