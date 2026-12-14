import { and, asc, desc, eq, gte, isNotNull, lt } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, schema } from './db';
import {
  assertCan,
  canSeeFinancialAmounts,
  getRoleDomain,
  PROJECT_DOMAINS,
  sanitizeForRole,
  type PermissionUser,
  type ProjectDomain,
} from './permissions';
import { recordAudit } from './audit';

export const TASK_STATUSES = ['todo', 'doing', 'review', 'delivered'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'À faire',
  doing: 'En cours',
  review: 'À valider',
  delivered: 'Livré',
};

export const POST_STATUSES = ['draft', 'scheduled', 'published'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  draft: 'Brouillon',
  scheduled: 'Planifié',
  published: 'Publié',
};

export const createProjectSchema = z.object({
  domain: z.enum(PROJECT_DOMAINS),
  title: z.string().trim().min(2, 'Titre du projet requis.').max(160),
  description: z.string().trim().max(800).nullable().optional(),
  ownerId: z.string().uuid().nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  budgetFcfa: z.number().int().min(0).nullable().optional(),
});

export const markProjectDeliveredSchema = z.object({
  projectId: z.string().uuid(),
  delivered: z.boolean(),
});

export const createTaskSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(2, 'Titre de la tâche requis.').max(180),
  description: z.string().trim().max(500).nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  status: z.enum(TASK_STATUSES).optional().default('todo'),
});

export const updateTaskStatusSchema = z.object({
  taskId: z.string().uuid(),
  status: z.enum(TASK_STATUSES),
});

export const addDeliverableSchema = z.object({
  projectId: z.string().uuid(),
  taskId: z.string().uuid().nullable().optional(),
  label: z.string().trim().min(2, 'Nom du livrable requis.').max(140),
  url: z.string().trim().min(3, 'Lien ou fichier requis.').max(600),
});

export const upsertContentPostSchema = z.object({
  id: z.string().uuid().optional(),
  projectId: z.string().uuid().nullable().optional(),
  platform: z.enum(['tiktok', 'youtube', 'autre']),
  title: z.string().trim().min(2, 'Titre requis.').max(180),
  notes: z.string().trim().max(600).nullable().optional(),
  scheduledAt: z.coerce.date().nullable().optional(),
  publishedUrl: z.string().trim().max(500).nullable().optional(),
  status: z.enum(POST_STATUSES).default('draft'),
});

export async function createProject(opts: {
  actor: PermissionUser;
  input: z.input<typeof createProjectSchema>;
  ip?: string | null;
}) {
  const parsed = createProjectSchema.parse(opts.input);
  assertCan(opts.actor, 'create', {
    kind: 'projects',
    domain: parsed.domain,
  });

  const canFinance = canSeeFinancialAmounts(opts.actor);
  const db = getDb();

  const created = await db.transaction(async (tx) => {
    const [project] = await tx
      .insert(schema.projects)
      .values({
        domain: parsed.domain,
        title: parsed.title,
        description: parsed.description ?? null,
        ownerId: parsed.ownerId ?? opts.actor.id,
        dueDate: parsed.dueDate ?? null,
        budgetFcfa: canFinance ? parsed.budgetFcfa ?? null : null,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'project.create',
        entity: 'projects',
        entityId: project!.id,
        afterData: project,
        ip: opts.ip,
      },
      tx
    );

    return project!;
  });

  return sanitizeForRole(opts.actor, created);
}

export async function setProjectDelivered(opts: {
  actor: PermissionUser;
  input: z.input<typeof markProjectDeliveredSchema>;
  ip?: string | null;
}) {
  const parsed = markProjectDeliveredSchema.parse(opts.input);
  const db = getDb();

  const updated = await db.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, parsed.projectId))
      .limit(1);

    const project = existingRows[0];
    if (!project) {
      throw new Error('Projet introuvable.');
    }

    assertCan(opts.actor, 'update', {
      kind: 'projects',
      domain: project.domain,
    });

    const [after] = await tx
      .update(schema.projects)
      .set({
        deliveredAt: parsed.delivered ? new Date() : null,
      })
      .where(eq(schema.projects.id, project.id))
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: parsed.delivered ? 'project.deliver' : 'project.reopen',
        entity: 'projects',
        entityId: project.id,
        beforeData: { deliveredAt: project.deliveredAt },
        afterData: { deliveredAt: after!.deliveredAt },
        ip: opts.ip,
      },
      tx
    );

    return after!;
  });

  return sanitizeForRole(opts.actor, updated);
}

export async function createTask(opts: {
  actor: PermissionUser;
  input: z.input<typeof createTaskSchema>;
  ip?: string | null;
}) {
  const parsed = createTaskSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    const projRows = await tx
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, parsed.projectId))
      .limit(1);

    const project = projRows[0];
    if (!project) {
      throw new Error('Projet introuvable.');
    }

    assertCan(opts.actor, 'create', {
      kind: 'tasks',
      domain: project.domain,
    });

    const [task] = await tx
      .insert(schema.tasks)
      .values({
        projectId: project.id,
        title: parsed.title,
        description: parsed.description ?? null,
        assigneeId: parsed.assigneeId ?? opts.actor.id,
        dueDate: parsed.dueDate ?? null,
        status: parsed.status,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'task.create',
        entity: 'tasks',
        entityId: task!.id,
        afterData: task,
        ip: opts.ip,
      },
      tx
    );

    return task!;
  });
}

export async function updateTaskStatus(opts: {
  actor: PermissionUser;
  input: z.input<typeof updateTaskStatusSchema>;
  ip?: string | null;
}) {
  const parsed = updateTaskStatusSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    const rows = await tx
      .select({
        task: schema.tasks,
        domain: schema.projects.domain,
      })
      .from(schema.tasks)
      .innerJoin(schema.projects, eq(schema.tasks.projectId, schema.projects.id))
      .where(eq(schema.tasks.id, parsed.taskId))
      .limit(1);

    const found = rows[0];
    if (!found) {
      throw new Error('Tâche introuvable.');
    }

    assertCan(opts.actor, 'update', {
      kind: 'tasks',
      domain: found.domain,
    });

    const [updated] = await tx
      .update(schema.tasks)
      .set({ status: parsed.status })
      .where(eq(schema.tasks.id, found.task.id))
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'task.update_status',
        entity: 'tasks',
        entityId: found.task.id,
        beforeData: { status: found.task.status },
        afterData: { status: updated!.status },
        ip: opts.ip,
      },
      tx
    );

    return updated!;
  });
}

export async function addProjectDeliverable(opts: {
  actor: PermissionUser;
  input: z.input<typeof addDeliverableSchema>;
  ip?: string | null;
}) {
  const parsed = addDeliverableSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    const projRows = await tx
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, parsed.projectId))
      .limit(1);

    const project = projRows[0];
    if (!project) {
      throw new Error('Projet introuvable.');
    }

    assertCan(opts.actor, 'create', {
      kind: 'deliverables',
      domain: project.domain,
    });

    const [created] = await tx
      .insert(schema.projectDeliverables)
      .values({
        projectId: project.id,
        taskId: parsed.taskId ?? null,
        label: parsed.label,
        url: parsed.url,
        createdBy: opts.actor.id,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'deliverable.create',
        entity: 'project_deliverables',
        entityId: created!.id,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );

    return created!;
  });
}

export async function listProjectsForUser(
  actor: PermissionUser,
  requestedDomain?: ProjectDomain
) {
  const roleDomain = getRoleDomain(actor.role);
  const effectiveDomain = roleDomain ?? requestedDomain;

  if (effectiveDomain) {
    assertCan(actor, 'read', { kind: 'projects', domain: effectiveDomain });
  } else {
    assertCan(actor, 'read', 'projects');
  }

  // Ensure a domain-restricted user never bypasses their domain via requestedDomain
  if (roleDomain && requestedDomain && requestedDomain !== roleDomain) {
    assertCan(actor, 'read', { kind: 'projects', domain: requestedDomain });
  }

  const db = getDb();
  const projectsRows = await db
    .select({
      id: schema.projects.id,
      domain: schema.projects.domain,
      title: schema.projects.title,
      description: schema.projects.description,
      ownerId: schema.projects.ownerId,
      ownerName: schema.users.name,
      dueDate: schema.projects.dueDate,
      budgetFcfa: schema.projects.budgetFcfa,
      deliveredAt: schema.projects.deliveredAt,
      createdAt: schema.projects.createdAt,
    })
    .from(schema.projects)
    .leftJoin(schema.users, eq(schema.projects.ownerId, schema.users.id))
    .where(effectiveDomain ? eq(schema.projects.domain, effectiveDomain) : undefined)
    .orderBy(desc(schema.projects.createdAt));

  const allTasks = await db
    .select({
      id: schema.tasks.id,
      projectId: schema.tasks.projectId,
      title: schema.tasks.title,
      description: schema.tasks.description,
      assigneeId: schema.tasks.assigneeId,
      assigneeName: schema.users.name,
      dueDate: schema.tasks.dueDate,
      status: schema.tasks.status,
      createdAt: schema.tasks.createdAt,
    })
    .from(schema.tasks)
    .leftJoin(schema.users, eq(schema.tasks.assigneeId, schema.users.id))
    .orderBy(asc(schema.tasks.dueDate), asc(schema.tasks.createdAt));

  const allDeliverables = await db
    .select()
    .from(schema.projectDeliverables)
    .orderBy(desc(schema.projectDeliverables.createdAt));

  const tasksByProject = new Map<string, typeof allTasks>();
  for (const t of allTasks) {
    const arr = tasksByProject.get(t.projectId) ?? [];
    arr.push(t);
    tasksByProject.set(t.projectId, arr);
  }

  const delivByProject = new Map<string, typeof allDeliverables>();
  for (const d of allDeliverables) {
    const arr = delivByProject.get(d.projectId) ?? [];
    arr.push(d);
    delivByProject.set(d.projectId, arr);
  }

  const combined = projectsRows.map((p) => ({
    ...p,
    tasks: tasksByProject.get(p.id) ?? [],
    deliverables: delivByProject.get(p.id) ?? [],
  }));

  return sanitizeForRole(actor, combined);
}

export async function listDeliveredProjectsInWindow(
  actor: PermissionUser,
  from: Date,
  to: Date
) {
  assertCan(actor, 'read', 'projects');
  const db = getDb();
  const rows = await db
    .select({
      id: schema.projects.id,
      domain: schema.projects.domain,
      title: schema.projects.title,
      ownerName: schema.users.name,
      deliveredAt: schema.projects.deliveredAt,
    })
    .from(schema.projects)
    .leftJoin(schema.users, eq(schema.projects.ownerId, schema.users.id))
    .where(
      and(
        isNotNull(schema.projects.deliveredAt),
        gte(schema.projects.deliveredAt, from),
        lt(schema.projects.deliveredAt, to)
      )
    )
    .orderBy(desc(schema.projects.deliveredAt));

  return sanitizeForRole(actor, rows);
}

export async function upsertContentPost(opts: {
  actor: PermissionUser;
  input: z.input<typeof upsertContentPostSchema>;
  ip?: string | null;
}) {
  assertCan(
    opts.actor,
    opts.input.id ? 'update' : 'create',
    'content_posts'
  );
  const parsed = upsertContentPostSchema.parse(opts.input);
  const db = getDb();

  return db.transaction(async (tx) => {
    if (parsed.id) {
      const before = await tx
        .select()
        .from(schema.contentPosts)
        .where(eq(schema.contentPosts.id, parsed.id))
        .limit(1);

      const [updated] = await tx
        .update(schema.contentPosts)
        .set({
          projectId: parsed.projectId ?? null,
          platform: parsed.platform,
          title: parsed.title,
          notes: parsed.notes ?? null,
          scheduledAt: parsed.scheduledAt ?? null,
          publishedUrl: parsed.publishedUrl ?? null,
          status: parsed.status,
        })
        .where(eq(schema.contentPosts.id, parsed.id))
        .returning();

      await recordAudit(
        {
          actorId: opts.actor.id,
          action: 'content_post.update',
          entity: 'content_posts',
          entityId: parsed.id,
          beforeData: before[0] ?? null,
          afterData: updated,
          ip: opts.ip,
        },
        tx
      );
      return updated!;
    }

    const [created] = await tx
      .insert(schema.contentPosts)
      .values({
        projectId: parsed.projectId ?? null,
        platform: parsed.platform,
        title: parsed.title,
        notes: parsed.notes ?? null,
        scheduledAt: parsed.scheduledAt ?? null,
        publishedUrl: parsed.publishedUrl ?? null,
        status: parsed.status,
        ownerId: opts.actor.id,
      })
      .returning();

    await recordAudit(
      {
        actorId: opts.actor.id,
        action: 'content_post.create',
        entity: 'content_posts',
        entityId: created!.id,
        afterData: created,
        ip: opts.ip,
      },
      tx
    );
    return created!;
  });
}

export async function listContentPosts(actor: PermissionUser) {
  assertCan(actor, 'read', 'content_posts');
  const db = getDb();
  return db
    .select({
      id: schema.contentPosts.id,
      projectId: schema.contentPosts.projectId,
      platform: schema.contentPosts.platform,
      title: schema.contentPosts.title,
      notes: schema.contentPosts.notes,
      scheduledAt: schema.contentPosts.scheduledAt,
      publishedUrl: schema.contentPosts.publishedUrl,
      status: schema.contentPosts.status,
      ownerId: schema.contentPosts.ownerId,
      ownerName: schema.users.name,
      createdAt: schema.contentPosts.createdAt,
    })
    .from(schema.contentPosts)
    .leftJoin(schema.users, eq(schema.contentPosts.ownerId, schema.users.id))
    .orderBy(asc(schema.contentPosts.scheduledAt), desc(schema.contentPosts.createdAt));
}

export async function getMyWorkspaceData(actor: PermissionUser) {
  const domain = getRoleDomain(actor.role);
  const db = getDb();

  const myTasks = await db
    .select({
      id: schema.tasks.id,
      projectId: schema.tasks.projectId,
      projectTitle: schema.projects.title,
      domain: schema.projects.domain,
      title: schema.tasks.title,
      description: schema.tasks.description,
      dueDate: schema.tasks.dueDate,
      status: schema.tasks.status,
    })
    .from(schema.tasks)
    .innerJoin(schema.projects, eq(schema.tasks.projectId, schema.projects.id))
    .where(
      domain
        ? and(
            eq(schema.tasks.assigneeId, actor.id),
            eq(schema.projects.domain, domain)
          )
        : eq(schema.tasks.assigneeId, actor.id)
    )
    .orderBy(asc(schema.tasks.dueDate), asc(schema.tasks.createdAt));

  const domainProjects = await listProjectsForUser(actor, domain ?? undefined);

  const myContentPosts =
    actor.role === 'influenceur' || actor.role === 'admin'
      ? await listContentPosts(actor)
      : [];

  return {
    domain,
    myTasks: sanitizeForRole(actor, myTasks),
    domainProjects,
    myContentPosts,
  };
}
